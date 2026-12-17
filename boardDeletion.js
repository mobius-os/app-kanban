// Deleting a board deletes everything this Möbius kept about it: the board,
// its attachment files and its cards' activity (private boards), edits still
// queued for it or kept for recovery, the assignment changes it noticed, its
// capacity alerts, and the personal view choices remembered for it. A shared
// board's own records live on its host, which deletes them
// (collaboration/service.py). Keep this list in step with every per-board
// path the app writes.
import { boardPath, assignmentLogPath, forgetBoardViews } from './storage.js'
import { activityPrefix } from './activity.js'
import { commentsPrefix } from './comments.js'
import { attachmentPrefix } from './attachments.js'
import { boardQueuePrefixes, forgetLegacyQueue } from './pendingOps.js'
import { forgetCapacityAlerts } from './capacityAlerts.js'

export const boardDataPrefixes = boardId => [activityPrefix(boardId), commentsPrefix(boardId), attachmentPrefix(boardId), ...boardQueuePrefixes(boardId)]

// Deleting a board first records that its cleanup is owed, so a reload, a
// closed frame or an offline delete cannot strand files once the board tile is
// gone. The record stays until a fresh server listing shows every board
// directory empty; Kanban resumes owed cleanups when it opens or reconnects.
const CLEANUP_PREFIX = 'board-cleanups/'
const cleanupPath = id => `${CLEANUP_PREFIX}${encodeURIComponent(String(id))}.json`

// An older runtime without listing status only offers its plain listing.
async function listPrefix(storage, prefix) {
  return typeof storage.listWithStatus === 'function'
    ? storage.listWithStatus(prefix)
    : { entries: await storage.list(prefix), complete: true, source: 'server' }
}
const isFresh = listing => listing?.complete === true && listing.source === 'server'

// Resolves true once the directory is confirmed empty, false when that cannot
// be confirmed yet (removals still queued, or no fresh listing), and throws
// when a removal failed or a removed file is still on the server.
async function removePrefix(storage, prefix) {
  const listing = await listPrefix(storage, prefix)
  if (!Array.isArray(listing?.entries)) throw new Error(`Could not list ${prefix}`)
  if (isFresh(listing) && listing.entries.length === 0) return true

  // Prefixes already run concurrently. Keep one removal in flight per
  // prefix, and finish the other files even when one removal fails.
  let failure
  let queued = false
  for (const item of listing.entries) {
    try {
      if ((await storage.remove(`${prefix}${item.name}`))?.queued) queued = true
    } catch (error) {
      failure ??= error || new Error('File removal failed')
    }
  }
  if (failure) throw failure
  if (queued) return false

  // A cached listing can miss files added elsewhere, and a removal the server
  // refused still settles as synced, so only a fresh listing proves cleanup.
  const after = await listPrefix(storage, prefix)
  if (!isFresh(after) || !Array.isArray(after.entries)) return false
  if (after.entries.length) throw new Error(`${after.entries.length} file(s) in ${prefix} could not be removed`)
  return true
}

async function cleanUpBoard(id, storage) {
  forgetLegacyQueue(id)
  const results = await Promise.allSettled([
    ...boardDataPrefixes(id).map(prefix => removePrefix(storage, prefix)),
    storage.remove(assignmentLogPath(id)).then(result => !result?.queued),
    forgetCapacityAlerts(storage, id).then(() => true),
    forgetBoardViews(id, storage).then(() => true),
  ])
  const failed = results.find(result => result.status === 'rejected')
  if (failed) throw new Error(`The board was deleted, but some of what was kept about it could not be: ${failed.reason?.message || failed.reason}`)
  const complete = results.every(result => result.value === true)
  if (complete) await storage.remove(cleanupPath(id))
  return complete
}

// The board goes first and every cleanup is attempted. Any that failed is
// reported as an error; the cleanup record retries what remains later.
// Resolves { complete } so a cleanup still waiting on the server is known.
export async function deleteBoard(id, storage = globalThis.window?.mobius?.storage) {
  await storage.set(cleanupPath(id), { boardId: id, requestedAt: new Date().toISOString() })
  await storage.remove(boardPath(id))
  return { complete: await cleanUpBoard(id, storage) }
}

let resuming = null

// Finish every cleanup a deleted board still owes. One pass runs at a time.
export function resumeBoardCleanups(storage = globalThis.window?.mobius?.storage) {
  if (!storage) return Promise.resolve()
  resuming ??= (async () => {
    const listing = await listPrefix(storage, CLEANUP_PREFIX)
    let failure
    for (const item of Array.isArray(listing?.entries) ? listing.entries : []) {
      let id
      try { id = decodeURIComponent(item.name.replace(/\.json$/u, '')) } catch { continue }
      // The record is written just before the board is removed. A board that
      // is still here was never deleted, so its data stays.
      try {
        if (await storage.get(boardPath(id)) != null) continue
        await cleanUpBoard(id, storage)
      } catch (error) {
        failure ??= error
      }
    }
    if (failure) throw failure
  })().finally(() => { resuming = null })
  return resuming
}
