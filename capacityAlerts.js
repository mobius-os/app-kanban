// A shared board's in-app warning shows only while someone looks at it, so
// Kanban also tells its owner once when a board passes BOARD_NEARLY_FULL_SHARE
// of a host limit (domain.js boardCapacity). It tells them again only after the
// board dropped back below that share and filled up a second time. Each
// member's Kanban tells its own owner.

import { updateDocument } from './storage.js'

// Which warnings were sent, one file per board, so boards never overwrite each
// other. Two devices writing one board's file at once can lose a flag, which
// costs one repeated push.
export const capacityAlertsPath = id => `capacity-alerts/${id}.json`

// Older versions kept every board's flags in this one file. It still answers
// for a board that has no file of its own yet, and only ever shrinks: a board's
// entry goes when the board is deleted or joined again.
export const OLD_CAPACITY_ALERTS_PATH = 'capacity-alerts.json'

const KINDS = ['board', 'files']

// A fresh key per warning owed. Not crypto.randomUUID: it exists only on
// https or localhost, and Möbius can be opened over plain http.
const newKey = () => 'kanban-capacity-' + Array.from(
  crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0'),
).join('')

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

// What is saved at `path`, with this device's own unsent change on top (which
// a versioned read leaves out). Rejects when the server could not be asked: a
// plain read would answer null then, as if nothing had ever been saved.
async function readSaved(storage, path) {
  const { offline } = await storage.getWithVersion(path)
  if (offline) throw new Error(`${path} cannot be read while offline.`)
  return storage.get(path)
}

// Looks at one board run in order, so a second look sees what the first one
// recorded. Forgetting a board drops its queue: a look still in it sends and
// records nothing more, and later looks do not wait for it. A queue also keeps
// the idempotency key of each warning still owed, so trying it again on a later
// look is the same send; the key goes once its flag is saved or the board has room.
const queues = new Map()

// `notify` resolves to whether the push was sent; one that failed stays due
// and is tried again the next time the board is looked at. `isCurrent` says
// whether the viewer still has the board open: a push not sent by then stays
// due too, but what was already sent or seen is still recorded. Rejects only
// when the flags could not be read, before sending anything, so the caller can
// look again.
export function alertCapacity({ storage, notify, boardId, boardTitle, capacity, isCurrent = () => true }) {
  const queue = queues.get(boardId) || { tail: Promise.resolve(), keys: {} }
  queues.set(boardId, queue)
  const forgotten = () => queues.get(boardId) !== queue
  const look = queue.tail.then(async () => {
    const path = capacityAlertsPath(boardId)
    const previous = await readSaved(storage, path) || (await readSaved(storage, OLD_CAPACITY_ALERTS_PATH))?.[boardId] || {}
    const full = { board: Boolean(capacity.nearlyFull), files: Boolean(capacity.filesNearlyFull) }
    const sent = []
    for (const kind of KINDS) {
      // No room or already warned elsewhere: a later warning is a new send.
      if (!full[kind] || previous[kind]) delete queue.keys[kind]
      if (!full[kind] || previous[kind] || !isCurrent() || forgotten()) continue
      const message = capacityAlertMessage(kind, boardTitle, capacity)
      queue.keys[kind] ||= newKey()
      if (await notify({ ...message, tag: `kanban-capacity:${boardId}:${kind}`, idempotencyKey: queue.keys[kind] })) sent.push(kind)
    }
    const recorded = Object.fromEntries(KINDS.map(kind => [kind, full[kind] && (Boolean(previous[kind]) || sent.includes(kind))]))
    if (KINDS.some(kind => recorded[kind] !== Boolean(previous[kind]))) {
      // A sent warning keeps its key until its flag is saved: if the save fails,
      // the next look sends it again as the same send.
      await updateDocument(path, () => (forgotten() ? undefined : recorded), storage)
        .then(() => { for (const kind of sent) delete queue.keys[kind] }, () => {})
    }
    return sent
  })
  queue.tail = look.catch(() => {})
  return look
}

// For a board that was deleted, or joined again: nothing was sent about it yet.
export async function forgetCapacityAlerts(storage, boardId) {
  queues.delete(boardId)
  await storage.remove(capacityAlertsPath(boardId))
  await updateDocument(OLD_CAPACITY_ALERTS_PATH, saved => {
    if (!saved || !Object.hasOwn(saved, boardId)) return undefined
    const { [boardId]: _, ...rest } = saved
    return rest
  }, storage)
}
