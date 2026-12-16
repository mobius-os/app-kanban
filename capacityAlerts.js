// A shared board's in-app warning shows only while someone looks at it, so
// Kanban also tells its owner once when a board passes BOARD_NEARLY_FULL_SHARE
// of a host limit (domain.js boardCapacity). It tells them again only after the
// board dropped back below that share and filled up a second time. Each
// member's Kanban tells its own owner.

import { updateDocument } from './storage.js'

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

// A look and a deletion both edit the same document. Order them locally,
// including delivery, so a second look sees the first one's result.
let alertChain = Promise.resolve()
function inOrder(task) {
  const result = alertChain.then(task)
  alertChain = result.catch(() => {})
  return result
}

function versioned(storage) {
  return typeof storage.getWithVersion === 'function' && typeof storage.durableWrite === 'function'
}

async function editAlerts(storage, update) {
  if (versioned(storage)) return updateDocument(CAPACITY_ALERTS_PATH, update, storage)
  const next = update(await storage.get(CAPACITY_ALERTS_PATH))
  if (next !== undefined) await storage.set(CAPACITY_ALERTS_PATH, next)
}

// `notify` resolves to whether the push was sent; one that failed stays due
// and is tried again the next time the board is looked at.
export function alertCapacity({ storage, notify, boardId, boardTitle, capacity }) {
  return inOrder(async () => {
    const saved = versioned(storage)
      ? (await storage.getWithVersion(CAPACITY_ALERTS_PATH)).value
      : await storage.get(CAPACITY_ALERTS_PATH)
    const previous = saved?.[boardId] || {}
    const full = { board: Boolean(capacity.nearlyFull), files: Boolean(capacity.filesNearlyFull) }
    const sent = []
    for (const kind of KINDS) {
      if (!full[kind] || previous[kind]) continue
      const message = capacityAlertMessage(kind, boardTitle, capacity)
      if (await notify({ ...message, tag: `kanban-capacity:${boardId}:${kind}` })) sent.push(kind)
    }
    const recorded = Object.fromEntries(KINDS.map(kind => [kind, full[kind] && (Boolean(previous[kind]) || sent.includes(kind))]))
    const changed = KINDS.filter(kind => recorded[kind] !== Boolean(previous[kind]))
    // Retry only the document edit, never the push. Preserve concurrent
    // updates to other boards and to flags this look didn't change.
    if (changed.length) await editAlerts(storage, current => {
      const flags = { board: false, files: false, ...current?.[boardId] }
      for (const kind of changed) flags[kind] = recorded[kind]
      return { ...current, [boardId]: flags }
    })
    return sent
  })
}

export function forgetCapacityAlerts(storage, boardId) {
  return inOrder(() => editAlerts(storage, saved => {
    if (!saved || !Object.hasOwn(saved, boardId)) return
    const { [boardId]: _, ...rest } = saved
    return rest
  }))
}
