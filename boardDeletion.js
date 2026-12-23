// Deleting a board deletes everything this Möbius kept about it: the board,
// its attachment files and its cards' activity (private boards), edits still
// queued for it or kept for recovery, the assignment changes it noticed, its
// capacity alerts, and the personal view choices remembered for it. A shared
// board's own records live on its host, which deletes them
// (collaboration/service.py). Keep this list in step with every per-board
// path the app writes.
import { boardPath, assignmentLogPath, CLEANUP_PREFIX, cleanupPath, forgetBoardViews } from './storage.js'
import { activityPrefix } from './activity.js'
import { commentsPrefix } from './comments.js'
import { attachmentPrefix } from './attachments.js'
import { boardQueuePrefixes, forgetLegacyQueue } from './pendingOps.js'
import { capacityAlertsPath, forgetCapacityAlerts } from './capacityAlerts.js'

export const boardDataPrefixes = boardId => [activityPrefix(boardId), commentsPrefix(boardId), attachmentPrefix(boardId), ...boardQueuePrefixes(boardId)]

// Deleting a board first saves a record that its cleanup is owed, so a reload,
// a closed frame or a lost connection cannot strand files once the board is
// gone. While the record says `deleteBoard`, the board itself still has to go
// and stays hidden (storage.js listBoardsWithStatus). That delete is sent only
// once the server holds the record: a record still in the outbox can be refused
// after the board is gone. Kanban resumes owed cleanups when it opens or
// reconnects. Joining the board again cancels its cleanup.
const saveRecord = (id, storage, step = {}) => storage.durableWrite(cleanupPath(id), { boardId: id, ...step })

// What the server holds at `path`, or null when it did not say (offline, or an
// error). Unknown never counts as absent: it keeps the board's data and its
// cleanup record.
async function readServer(storage, path) {
  try {
    const { value, version, offline } = await storage.getWithVersion(path)
    // An older runtime hides a file behind its unsent removal but still reports
    // the server's version, so a version alone means the file is there.
    return offline ? null : { value, exists: value != null || version != null }
  } catch {
    return null
  }
}

// How many files the server still keeps about a board, or null when unknown.
// Listings hide files whose removal is unsent, and a removal the server refuses
// settles like one that worked, so count only with an empty outbox on both
// sides of a fresh listing. An older runtime cannot say its listing is fresh.
async function countFilesLeft(id, storage) {
  if (typeof storage.listWithStatus !== 'function' || await storage.pendingCount() !== 0) return null
  const [log, alerts, ...listings] = await Promise.all([
    readServer(storage, assignmentLogPath(id)),
    readServer(storage, capacityAlertsPath(id)),
    ...boardDataPrefixes(id).map(prefix => storage.listWithStatus(prefix)),
  ])
  const answered = log && alerts && listings.every(listing => listing.complete === true && listing.source === 'server')
  if (!answered || await storage.pendingCount() !== 0) return null
  return listings.reduce((count, listing) => count + listing.entries.length, Number(log.exists) + Number(alerts.exists))
}

// Prefixes run concurrently. Keep one removal in flight per prefix, and finish
// the other files even when one removal fails.
async function removeFiles(storage, prefix) {
  let failure
  for (const item of await storage.list(prefix) || []) {
    try {
      await storage.remove(`${prefix}${item.name}`)
    } catch (error) {
      failure ??= error || new Error('File removal failed')
    }
  }
  if (failure) throw failure
}

// Call only for a board confirmed absent from the server. Resolves whether
// everything is confirmed gone, which is what retires the cleanup record.
async function cleanUpBoard(id, storage) {
  // A board created with this id from now on is a new one and must be kept.
  await saveRecord(id, storage)
  forgetLegacyQueue(id)
  const results = await Promise.allSettled([
    ...boardDataPrefixes(id).map(prefix => removeFiles(storage, prefix)),
    storage.remove(assignmentLogPath(id)),
    forgetCapacityAlerts(storage, id),
    forgetBoardViews(id, storage),
  ])
  const failed = results.find(result => result.status === 'rejected')
  const left = failed ? null : await countFilesLeft(id, storage)
  if (failed || left) throw new Error(`The board was deleted, but some of what was kept about it could not be: ${failed ? failed.reason?.message || failed.reason : `${left} file(s)`}`)
  if (left === null) return false
  await storage.remove(cleanupPath(id))
  return true
}

// Rejects when the server refused the record or the board's removal; the board
// then keeps its data. Every cleanup is attempted, and one that failed is
// reported as an error while the record retries it later. Resolves
// { complete } so a delete still waiting on the server is known.
export async function deleteBoard(id, storage = globalThis.window?.mobius?.storage) {
  const { durability } = await saveRecord(id, storage, { deleteBoard: true })
  if (durability !== 'synced') return { complete: false }
  // A refused removal rejects, and on older Möbius versions settles like one that
  // worked: either way the server says below whether the board is still there.
  let removal = null
  try { removal = await storage.remove(boardPath(id)) } catch (error) { if (error?.code !== 'dead_letter') throw error }
  const board = removal?.queued ? null : await readServer(storage, boardPath(id))
  if (!board) return { complete: false }
  if (board.exists) {
    await saveRecord(id, storage) // shows the board again
    throw new Error('The board could not be deleted, so everything kept about it stays.')
  }
  return { complete: await cleanUpBoard(id, storage) }
}

// Deleting a shared board starts by leaving it, so a membership found later means
// it was joined again: its local copy and unsent edits are in use. Null when
// unknown, or while a join or leave is still unsent, which only this device's
// own copy shows.
async function isJoined(id, storage) {
  const [server, local] = await Promise.all([readServer(storage, 'shared.json'), storage.get('shared.json')])
  if (!server) return null
  const [saved, shown] = [server.value, local].map(map => Boolean(map?.byBoard?.[id]))
  return saved === shown ? saved : null
}

async function resumeOwedCleanups(storage) {
  // A record that lands while the records are listed would be missing from the
  // list. A removal settles only after every change queued before it was sent.
  const unsent = await storage.pendingCount() > 0
  if (unsent) await storage.remove(`${CLEANUP_PREFIX}none`)
  const listing = typeof storage.listWithStatus === 'function'
    ? await storage.listWithStatus(CLEANUP_PREFIX, { includeContent: true })
    : { entries: await storage.list(CLEANUP_PREFIX) }
  let failure
  for (const item of listing.entries || []) {
    let id
    try { id = decodeURIComponent(item.name.replace(/\.json$/u, '')) } catch { continue }
    try {
      const [board, joined] = await Promise.all([readServer(storage, boardPath(id)), isJoined(id, storage)])
      if (!board || joined === null) continue
      if (joined) {
        await forgetCapacityAlerts(storage, id)
        await storage.remove(cleanupPath(id))
        continue
      }
      if (!board.exists) { await cleanUpBoard(id, storage); continue }
      // A record from a cached listing may be long retired, and its board since
      // created again, so ask the server before deleting a board.
      const record = listing.source === 'server' ? item.content : (await readServer(storage, cleanupPath(id)))?.value
      if (record?.deleteBoard) await deleteBoard(id, storage)
    } catch (error) {
      failure ??= error
    }
  }
  if (failure) throw failure
  return unsent || listing.entries?.length > 0
}

let lastPass = Promise.resolve()
let nextPass = null

// Finish every cleanup a deleted board still owes. Resolves whether there was
// any, so a boards list read before it may be out of date. One pass runs at a
// time. A call during a pass gets one fresh pass after it, shared with other
// such calls: the running pass may have read its list before a reconnect.
export function resumeBoardCleanups(storage = globalThis.window?.mobius?.storage) {
  if (!storage) return Promise.resolve(false)
  nextPass ??= lastPass.then(() => {
    nextPass = null
    return resumeOwedCleanups(storage)
  })
  lastPass = nextPass.catch(() => {})
  return nextPass
}
