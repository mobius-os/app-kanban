// Deleting a board: its side data goes only once the server says the board is
// gone, and the cleanup record goes only once the server says nothing is left.
import test, { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { deleteBoard, resumeBoardCleanups } from '../boardDeletion.js'
import { activityPath } from '../activity.js'
import { capacityAlertsPath } from '../capacityAlerts.js'
import { assignmentLogPath, boardPath, listBoards } from '../storage.js'
import { acceptInvitation, configureSync, leaveBoard, recoverMemberships } from '../sync.js'
import { createDevice, createServer } from './storage-runtime.mjs'

const board = boardPath('b')
const log = assignmentLogPath('b')
const alerts = capacityAlertsPath('b')
const record = 'board-cleanups/b.json'
const history = 'activity/b/'
const boardDoc = title => ({ v: 1, title, columns: [], cards: {} })
const recordNames = server => Object.keys(server.files).filter(path => path.startsWith('board-cleanups/'))
const leftAbout = server => Object.keys(server.files).filter(path => /\/b[./]/u.test(path)).sort()

function boardWithHistory(names, extra = {}) {
  return createServer({ [board]: boardDoc('B'), [boardPath('keep')]: boardDoc('Keep'), [activityPath('keep', 'c1')]: {},
    ...Object.fromEntries(names.map(name => [history + name, {}])), ...extra })
}

async function shownBoards(storage) {
  globalThis.window = { ...globalThis.window, mobius: { storage } }
  return (await listBoards()).map(item => item.id)
}
afterEach(() => { if (globalThis.window) delete globalThis.window.mobius; delete globalThis.fetch })

// Holds the next matching request back until the returned `release` is called.
function hold(server, method, path) {
  const held = Promise.withResolvers()
  const release = Promise.withResolvers()
  server.onRequest = async (...request) => {
    if (request[0] !== method || request[1] !== path) return
    server.onRequest = async () => {}
    held.resolve()
    await release.promise
  }
  return { reached: held.promise, release: release.resolve }
}

test('board cleanup bounds outstanding removals on a long history', async () => {
  const server = boardWithHistory(Array.from({ length: 60 }, (_, i) => `${i}.json`))
  const storage = createDevice(server)
  let active = 0
  let peak = 0
  const remove = async path => {
    peak = Math.max(peak, ++active)
    try { return await storage.remove(path) } finally { active-- }
  }
  assert.deepEqual(await deleteBoard('b', { ...storage, remove }), { complete: true })
  assert.deepEqual(leftAbout(server), [])
  assert.ok(server.files[boardPath('keep')] && server.files[activityPath('keep', 'c1')])
  assert.ok(peak <= 8, 'expected a bounded number of outstanding removals')
})

test('cleanup finishes every removal before reporting an individual error', async () => {
  const server = boardWithHistory(['bad', 'last'])
  const storage = createDevice(server)
  const remove = async path => {
    if (path.endsWith('bad')) throw new Error('failed removal')
    return storage.remove(path)
  }
  await assert.rejects(deleteBoard('b', { ...storage, remove }), /failed removal/)
  assert.deepEqual(leftAbout(server), [`${history}bad`, record])
})

test('a cleanup interrupted after the board is gone resumes when Kanban reopens', async () => {
  const server = boardWithHistory(['1.json', '2.json', '3.json'])
  const storage = createDevice(server)
  const closed = Promise.withResolvers()
  const remove = path => {
    if (path !== `${history}2.json`) return storage.remove(path)
    closed.resolve()
    return new Promise(() => {})
  }
  void deleteBoard('b', { ...storage, remove })
  await closed.promise
  assert.deepEqual(leftAbout(server), [`${history}2.json`, `${history}3.json`, record])

  await resumeBoardCleanups(storage)
  assert.deepEqual(leftAbout(server), [])
})

test('a delete interrupted before the board went is finished when Kanban reopens', async () => {
  const server = boardWithHistory(['1.json'])
  const storage = createDevice(server)
  const closed = Promise.withResolvers()
  void deleteBoard('b', { ...storage, remove: () => { closed.resolve(); return new Promise(() => {}) } })
  await closed.promise
  assert.ok(server.files[board])

  await resumeBoardCleanups(storage)
  assert.deepEqual(leftAbout(server), [])
})

for (const deleting of [{}, { deleteBoard: true }]) {
  test(`a board whose presence cannot be read keeps its data and its record ${JSON.stringify(deleting)}`, async () => {
    const server = boardWithHistory(['1.json'], { [record]: { boardId: 'b', ...deleting } })
    server.unreadable.add(board)
    await resumeBoardCleanups(createDevice(server))
    assert.deepEqual(leftAbout(server), [`${history}1.json`, record, board])
  })
}

test('a board that is still there keeps its data when only its cleanup is owed', async () => {
  const server = boardWithHistory(['1.json'], { [record]: { boardId: 'b' } })
  await resumeBoardCleanups(createDevice(server))
  assert.deepEqual(leftAbout(server), [`${history}1.json`, record, board])
})

test('a board is not deleted when the server refuses its cleanup record', async () => {
  const server = boardWithHistory(['1.json'])
  server.refused.set(record, 413)
  const storage = createDevice(server)
  await assert.rejects(deleteBoard('b', storage), /413/)
  assert.deepEqual(leftAbout(server), [`${history}1.json`, board])
  assert.deepEqual(await shownBoards(storage), ['b', 'keep'])
})

test('a board deleted offline is hidden at once and deleted after reconnecting', async () => {
  const server = boardWithHistory(['known.json'])
  const storage = createDevice(server)
  await storage.list(history)
  await shownBoards(storage)
  server.online = false
  assert.deepEqual(await deleteBoard('b', storage), { complete: false })
  assert.deepEqual(await shownBoards(storage), ['keep'])
  server.files[`${history}added-elsewhere.json`] = {}

  server.online = true
  assert.equal(await resumeBoardCleanups(storage), true)
  assert.deepEqual(leftAbout(server), [])
  assert.deepEqual(await shownBoards(storage), ['keep'])
})

test('a board deleted offline comes back untouched when its cleanup record is refused', async () => {
  const server = boardWithHistory(['1.json'])
  const storage = createDevice(server)
  await shownBoards(storage)
  server.online = false
  await deleteBoard('b', storage)
  server.refused.set(record, 413)
  server.online = true
  assert.equal(await resumeBoardCleanups(storage), true)
  assert.deepEqual(leftAbout(server), [`${history}1.json`, board])
  assert.deepEqual(await shownBoards(storage), ['b', 'keep'])
})

test('a record that lands while the records are being listed is not missed', async () => {
  const server = boardWithHistory(['1.json'])
  const storage = createDevice(server)
  server.online = false
  await deleteBoard('b', storage)
  server.online = true
  const saving = hold(server, 'PUT', record)
  const reconnected = storage.drain()
  await saving.reached
  const { request } = server
  server.request = async (...args) => {
    const answer = await request(...args)
    if (args[0] === 'LIST' && args[1] === 'board-cleanups/') await reconnected
    return answer
  }
  const pass = resumeBoardCleanups(storage)
  await new Promise(resolve => setTimeout(resolve, 20))
  saving.release()
  await pass
  assert.deepEqual(leftAbout(server), [])
})

test('a removal still waiting to be sent does not count as done', async () => {
  const server = boardWithHistory(['1.json'])
  const storage = createDevice(server)
  server.refused.set(`${history}1.json`, 503)
  assert.deepEqual(await deleteBoard('b', storage), { complete: false })
  assert.deepEqual((await storage.listWithStatus(history)).entries, [], 'the listing hides the file')
  assert.deepEqual(leftAbout(server), [`${history}1.json`, record])

  server.refused.set(`${history}1.json`, 403)
  await assert.rejects(resumeBoardCleanups(storage), /1\.json rejected/)
  assert.deepEqual(leftAbout(server), [`${history}1.json`, record])

  server.refused.clear()
  await resumeBoardCleanups(storage)
  assert.deepEqual(leftAbout(server), [])
})

for (const listedBefore of [false, true]) {
  test(`a failed listing does not count as empty, ${listedBefore ? 'with' : 'without'} an empty last copy`, async () => {
    const server = boardWithHistory([])
    const storage = createDevice(server)
    if (listedBefore) await storage.list(history)
    server.files[`${history}unseen.json`] = {}
    server.unreadable.add(history)
    assert.deepEqual(await deleteBoard('b', storage), { complete: false })
    assert.deepEqual(leftAbout(server), [`${history}unseen.json`, record])

    server.unreadable.clear()
    await resumeBoardCleanups(storage)
    assert.deepEqual(leftAbout(server), [])
  })
}

test('nothing is deleted while offline, when the board cannot be looked up', async () => {
  const server = boardWithHistory(['1.json'], { [record]: { boardId: 'b' } })
  const storage = createDevice(server)
  await storage.listWithStatus('board-cleanups/', { includeContent: true })
  await storage.list(history)
  server.online = false
  await resumeBoardCleanups(storage)
  assert.equal(await storage.pendingCount(), 0)
})

test('reconnecting during a pass runs one fresh pass after it', async () => {
  const server = boardWithHistory(['1.json'])
  const storage = createDevice(server)
  let listed = 0
  let running = 0
  const firstRead = Promise.withResolvers()
  const listWithStatus = async (prefix, options) => {
    if (prefix !== 'board-cleanups/') return storage.listWithStatus(prefix, options)
    assert.equal(++running, 1, 'passes never overlap')
    const listing = await storage.listWithStatus(prefix, options)
    if (++listed === 1) await firstRead.promise
    running--
    return listing
  }
  const app = { ...storage, listWithStatus }
  server.online = false
  const startup = resumeBoardCleanups(app)
  while (!running) await new Promise(resolve => setTimeout(resolve, 1))
  // Another device deleted the board and could not finish.
  delete server.files[board]
  server.files[record] = { boardId: 'b' }
  server.online = true
  const reconnect = [resumeBoardCleanups(app), resumeBoardCleanups(app)]
  firstRead.resolve()
  await startup
  await Promise.all(reconnect)
  assert.deepEqual(leftAbout(server), [])
  assert.equal(listed, 2)
})

test('an older runtime deletes the files it can see and keeps the record', async () => {
  const server = boardWithHistory(['known.json'])
  const older = createDevice(server, { older: true })
  assert.deepEqual(await deleteBoard('b', older), { complete: false })
  assert.deepEqual(leftAbout(server), [record])

  // Its failed listing looks the same as an empty one.
  server.files[`${history}unseen.json`] = {}
  server.unreadable.add(history)
  await resumeBoardCleanups(createDevice(server, { older: true }))
  assert.deepEqual(leftAbout(server), [`${history}unseen.json`, record])

  server.unreadable.clear()
  await resumeBoardCleanups(createDevice(server))
  assert.deepEqual(leftAbout(server), [])
})

test('an older runtime finishes a board delete made offline', async () => {
  const server = boardWithHistory(['1.json'])
  const older = createDevice(server, { older: true })
  server.online = false
  await deleteBoard('b', older)
  server.online = true
  await resumeBoardCleanups(older)
  assert.deepEqual(leftAbout(server), [record])
})

for (const older of [false, true]) {
  test(`a board whose removal is unsent, then refused, keeps its data on ${older ? 'an older' : 'the current'} runtime`, async () => {
    const server = boardWithHistory(['1.json'])
    server.refused.set(board, 503)
    const storage = createDevice(server, { older })
    assert.deepEqual(await deleteBoard('b', storage), { complete: false })
    await resumeBoardCleanups(storage)
    server.refused.set(board, 403)
    await assert.rejects(resumeBoardCleanups(storage), /could not be deleted/)
    assert.deepEqual(leftAbout(server), [`${history}1.json`, record, board])
    assert.deepEqual(await shownBoards(storage), ['b', 'keep'])
  })
}

for (const older of [false, true]) {
  test(`a board the server refuses to delete keeps everything and stays listed on ${older ? 'an older' : 'the current'} runtime`, async () => {
    const server = boardWithHistory(['1.json'], { [log]: {} })
    server.refused.set(board, 403)
    const storage = createDevice(server, { older })
    await assert.rejects(deleteBoard('b', storage), /could not be deleted/)
    assert.deepEqual(leftAbout(server), [`${history}1.json`, log, record, board].sort())
    assert.deepEqual(await shownBoards(storage), ['b', 'keep'])
  })
}

for (const path of [`${history}1.json`, log, alerts]) {
  test(`a refused removal of ${path} is reported, and the rest still goes`, async () => {
    const server = boardWithHistory(['1.json', '2.json'], { [log]: {}, [alerts]: {} })
    server.refused.set(path, 403)
    await assert.rejects(deleteBoard('b', createDevice(server)), /some of what was kept about it could not be: .+ rejected \(403\)/)
    assert.deepEqual(leftAbout(server), [path, record].sort())
  })
}

test('a new board with a deleted board’s id is kept', async () => {
  const server = boardWithHistory([])
  const older = createDevice(server, { older: true })
  await deleteBoard('b', older)
  assert.deepEqual(recordNames(server), [record])
  server.files[board] = boardDoc('New')
  server.files[`${history}new.json`] = {}
  await resumeBoardCleanups(older)
  assert.deepEqual(await shownBoards(older), ['b', 'keep'])
  assert.deepEqual(leftAbout(server), [`${history}new.json`, record, board])
})

test('a retired record in this device’s last copy cannot delete a new board', async () => {
  const server = boardWithHistory(['new.json'], { [record]: { boardId: 'b', deleteBoard: true } })
  const storage = createDevice(server)
  await storage.listWithStatus('board-cleanups/', { includeContent: true })
  delete server.files[record]
  server.unreadable.add('board-cleanups/')
  await resumeBoardCleanups(storage)
  assert.deepEqual(leftAbout(server), [`${history}new.json`, board])
})

// Leaves the shared board `b`, with `failing` answering 503 so that its delete
// stays unfinished, then lets the server recover.
const membership = { id: 'b', transport: 'kanban/1', host: 'peer.example', role: 'editor', label: 'B' }
const unsentEdit = 'pending-board-ops/b/edit.json'
async function leaveWithFailure(failing) {
  configureSync('fixture', 1)
  const server = boardWithHistory([], { [alerts]: { board: true, files: false }, 'shared.json': { byBoard: { b: { ...membership, oid: 'b' } } } })
  const storage = createDevice(server)
  globalThis.window = { ...globalThis.window, mobius: { storage, signal() {} } }
  globalThis.fetch = async url => Response.json(url.endsWith('/boards') ? { joined: [membership] }
    : { membership, version: 1, doc: boardDoc('B') })
  server.refused.set(failing, 503)
  await leaveBoard('b', membership)
  assert.deepEqual(await deleteBoard('b', storage), { complete: false })
  server.refused.clear()
  await storage.drain()
  return { server, storage }
}

for (const failing of [record, board]) {
  test(`a shared board joined again after ${failing} failed to save is shown and keeps its unsent edits`, async () => {
    const { server, storage } = await leaveWithFailure(failing)
    await acceptInvitation(membership)
    assert.deepEqual((await shownBoards(storage)).sort(), ['b', 'keep'])
    await storage.durableWrite(unsentEdit, {})
    await resumeBoardCleanups(storage)
    assert.deepEqual(leftAbout(server), [board, unsentEdit].sort())
  })
}

test('a join restored at startup cancels the unfinished delete of its board', async () => {
  const { server, storage } = await leaveWithFailure(record)
  await recoverMemberships(storage)
  await storage.durableWrite(unsentEdit, {})
  await resumeBoardCleanups(storage)
  assert.deepEqual(leftAbout(server), [board, unsentEdit].sort())
  assert.deepEqual((await shownBoards(storage)).sort(), ['b', 'keep'])
})

test('a join whose membership is still unsent keeps its board', async () => {
  const { server, storage } = await leaveWithFailure(record)
  server.refused.set('shared.json', 503)
  await recoverMemberships(storage)
  await resumeBoardCleanups(storage)
  assert.deepEqual(leftAbout(server), [record, board, alerts])
})

test('a leave that is still unsent does not cancel the delete that follows it', async () => {
  const { server, storage } = await leaveWithFailure(record)
  await recoverMemberships(storage)
  server.refused.set('shared.json', 503)
  await leaveBoard('b', membership)
  await resumeBoardCleanups(storage)
  assert.deepEqual(leftAbout(server), [record, board, alerts])

  server.refused.clear()
  await resumeBoardCleanups(storage)
  assert.deepEqual(leftAbout(server), [])
})
