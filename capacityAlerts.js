// A shared board's in-app warning shows only while someone looks at it, so
// Kanban also tells its owner once when a board passes BOARD_NEARLY_FULL_SHARE
// of a host limit (domain.js boardCapacity). It tells them again only after the
// board dropped back below that share and filled up a second time. Each
// member's Kanban tells its own owner.

export const CAPACITY_ALERTS_PATH = 'capacity-alerts.json'

const KINDS = ['board', 'files']

export function formatBytes(bytes) {
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1048576).toFixed(1).replace(/\.0$/u, '')} MB`
}

const percent = share => `${Math.min(100, Math.floor(share * 100))}%`

export function capacityAlertMessage(kind, boardTitle, capacity) {
  const name = `“${boardTitle || 'Kanban board'}”`
  return kind === 'board'
    ? {
      title: `${name} is ${percent(capacity.share)} full`,
      body: `${formatBytes(capacity.bytes)} of ${formatBytes(capacity.limit)} used. When it’s full, no one can save changes to it. Make room by deleting finished cards or moving them to another board, or by moving long descriptions into attachments.`,
    }
    : {
      title: `${name}: attachment space is ${percent(capacity.fileShare)} used`,
      body: `${capacity.files} of ${capacity.fileLimit} files, ${formatBytes(capacity.fileBytes)} of ${formatBytes(capacity.fileByteLimit)}. New files can’t be added once it’s full. Remove attachments you no longer need.`,
    }
}

// The alert log is one document for every board. Each board's looks run in
// order, so a second look sees the first one's result, while edits to the log
// are serialized separately: deleting one board never waits on another
// board's notification.
const chains = new Map()
function inOrder(key, task) {
  const run = (chains.get(key) || Promise.resolve()).then(task)
  const tail = run.catch(() => {})
  chains.set(key, tail)
  tail.then(() => { if (chains.get(key) === tail) chains.delete(key) })
  return run
}
const LOG = 'log'
const boardTurn = boardId => `board:${boardId}`

// Deleting or leaving a board stops the looks already asked for it: one that
// has not sent yet stays silent, and none records a flag afterwards.
const stops = new Map()
export function stopCapacityAlerts(boardId) {
  stops.set(boardId, (stops.get(boardId) || 0) + 1)
}

// Edits this app made to the log that the server has not confirmed. A write
// that only queued is not on the server, so the next fresh read would miss it:
// apply these on top of every read, and rewrite them with every save until one
// is confirmed. By board: `forget` removes its entry, then `flags` are set.
const unconfirmed = new Map()
const EDITS = 'kanban-capacity-alerts'
const INSTANCE = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

function mergeEdit(edits, { boardId, forget, flags }) {
  const previous = edits.get(boardId)
  edits.set(boardId, forget ? { forget: true } : { forget: previous?.forget, flags: { ...previous?.flags, ...flags } })
}

function withEdits(saved, edits) {
  let next = saved || {}
  for (const [boardId, { forget, flags }] of edits) {
    if (forget && Object.hasOwn(next, boardId)) {
      const { [boardId]: _, ...rest } = next
      next = rest
    }
    if (flags) next = { ...next, [boardId]: { board: false, files: false, ...next[boardId], ...flags } }
  }
  return next
}

function versioned(storage) {
  return typeof storage.getWithVersion === 'function' && typeof storage.durableWrite === 'function'
}

async function readAlerts(storage) {
  const saved = versioned(storage)
    ? (await storage.getWithVersion(CAPACITY_ALERTS_PATH)).value
    : await storage.get(CAPACITY_ALERTS_PATH)
  return withEdits(saved, unconfirmed)
}

// Write every unconfirmed edit onto the server's current copy under
// compare-and-swap, so other boards' entries and other devices' edits survive.
// Only the log is retried, never a push. The edits travel with the write, so a
// conflict that arrives after it queued can be replayed
// (watchCapacityAlertConflicts). Resolves to the write's durability.
async function saveEdits(storage) {
  const edits = [...unconfirmed]
  if (!versioned(storage)) {
    await storage.set(CAPACITY_ALERTS_PATH, withEdits(await storage.get(CAPACITY_ALERTS_PATH), edits))
    for (const [boardId, edit] of edits) if (unconfirmed.get(boardId) === edit) unconfirmed.delete(boardId)
    return 'synced'
  }
  for (let attempt = 0; attempt < 6; attempt++) {
    const { value, version } = await storage.getWithVersion(CAPACITY_ALERTS_PATH)
    try {
      const result = await storage.durableWrite(CAPACITY_ALERTS_PATH, withEdits(value, edits), {
        ...(version ? { ifMatch: version } : { ifNoneMatch: true }),
        conflictContext: { kind: EDITS, from: INSTANCE, edits: edits.map(([boardId, edit]) => ({ boardId, ...edit })) },
      })
      if (result?.durability !== 'synced') return 'queued'
      for (const [boardId, edit] of edits) if (unconfirmed.get(boardId) === edit) unconfirmed.delete(boardId)
      return 'synced'
    } catch (error) {
      if (error?.code !== 'conflict') throw error
    }
  }
  throw new Error(`Could not save ${CAPACITY_ALERTS_PATH} after repeated conflicts.`)
}

// `notify` resolves to whether the push was sent; one that failed stays due
// and is tried again the next time the board is looked at.
export function alertCapacity({ storage, notify, boardId, boardTitle, capacity }) {
  const stop = stops.get(boardId)
  const stopped = () => stops.get(boardId) !== stop
  return inOrder(boardTurn(boardId), async () => {
    const previous = (await readAlerts(storage))[boardId] || {}
    const full = { board: Boolean(capacity.nearlyFull), files: Boolean(capacity.filesNearlyFull) }
    const sent = []
    for (const kind of KINDS) {
      if (!full[kind] || previous[kind]) continue
      if (stopped()) return sent
      const message = capacityAlertMessage(kind, boardTitle, capacity)
      if (await notify({ ...message, tag: `kanban-capacity:${boardId}:${kind}` })) sent.push(kind)
    }
    const recorded = Object.fromEntries(KINDS.map(kind => [kind, full[kind] && (Boolean(previous[kind]) || sent.includes(kind))]))
    const flags = Object.fromEntries(KINDS.filter(kind => recorded[kind] !== Boolean(previous[kind])).map(kind => [kind, recorded[kind]]))
    if (Object.keys(flags).length) await inOrder(LOG, () => {
      if (stopped()) return
      mergeEdit(unconfirmed, { boardId, flags })
      return saveEdits(storage)
    })
    return sent
  })
}

export function forgetCapacityAlerts(storage, boardId) {
  stopCapacityAlerts(boardId)
  return inOrder(LOG, async () => {
    if (!unconfirmed.has(boardId) && !Object.hasOwn(await readAlerts(storage), boardId)) return
    mergeEdit(unconfirmed, { boardId, forget: true })
    return saveEdits(storage)
  })
}

// A queued edit can meet another device's write only after its caller
// returned. The runtime reports that conflict here (and also one a save is
// already retrying). This app's own edits are still unconfirmed until a save
// is confirmed, so saving again replays them; edits refused from an earlier
// frame are replayed unless a newer edit of the same board is pending. Only
// the log is written: nothing is sent again.
export function watchCapacityAlertConflicts(storage, features = globalThis.window?.mobius?.runtimeFeatures) {
  if (typeof storage?.onConflict !== 'function' || typeof storage.conflictContextItems !== 'function') return () => {}
  return storage.onConflict(conflict => {
    // Only an authoritative versioned read is a safe base for the replay;
    // otherwise the conflict stays preserved for a later frame.
    if (conflict?.path !== CAPACITY_ALERTS_PATH || features?.authoritativeVersionedReads !== true) return false
    const items = storage.conflictContextItems(conflict.conflictContext).filter(item => item?.kind === EDITS && Array.isArray(item.edits))
    if (!items.length) return false
    const refused = new Map()
    for (const item of items) if (item.from !== INSTANCE) item.edits.forEach(edit => mergeEdit(refused, edit))
    return inOrder(LOG, async () => {
      for (const [boardId, edit] of refused) if (!unconfirmed.has(boardId)) unconfirmed.set(boardId, edit)
      // A replay that queues carries the same edits, so a further conflict is
      // reported again; this one is resolved either way.
      if (unconfirmed.size) await saveEdits(storage)
      return true
    }).catch(() => false)
  })
}
