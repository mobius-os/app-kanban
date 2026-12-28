import test from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './ui-source.mjs'
import { alertCapacity, forgetCapacityAlerts, capacityAlertMessage, capacityAlertsPath, formatBytes, OLD_CAPACITY_ALERTS_PATH } from '../capacityAlerts.js'
import { deleteBoard } from '../boardDeletion.js'
import { boardPath } from '../storage.js'
import { createDevice, createServer } from './storage-runtime.mjs'

const capacity = ({ board = false, files = false } = {}) => ({
  bytes: board ? 1.9 * 1048576 : 100 * 1024, limit: 2 * 1048576, share: board ? 0.95 : 0.05, nearlyFull: board,
  files: files ? 460 : 10, fileLimit: 500, fileBytes: 20 * 1048576, fileByteLimit: 100 * 1048576,
  fileShare: files ? 0.92 : 0.02, filesNearlyFull: files,
})

// One device looking at boards. `frame` is the app as loaded by one frame:
// loading it again starts with nothing in memory, like a reload.
const loadFrame = (() => { let loads = 0; return () => import(`../capacityAlerts.js?load=${++loads}`) })()
const thisFrame = { alertCapacity, forgetCapacityAlerts }

function harness({ sendable = true, files = {}, older = false } = {}) {
  const server = createServer(files)
  const storage = createDevice(server, { older })
  const pushes = []
  const notify = async push => { if (sendable) pushes.push(push); return sendable }
  const look = (state, boardId = 'b1', { frame = thisFrame, ...options } = {}) =>
    frame.alertCapacity({ storage, notify, boardId, boardTitle: 'Roadmap', capacity: capacity(state), ...options })
  return { server, storage, files, pushes, look }
}

// A notification service that answers only when `answer` is called.
function slowNotify(pushes) {
  const asked = Promise.withResolvers()
  const reply = Promise.withResolvers()
  return { asked: asked.promise, answer: reply.resolve,
    notify: push => { pushes.push(push); asked.resolve(); return reply.promise } }
}

const tags = pushes => pushes.map(push => push.tag.replace('kanban-capacity:', ''))
const b1 = capacityAlertsPath('b1')
const b2 = capacityAlertsPath('b2')

test('a board passing 90% tells its owner once, not on every look', async () => {
  const h = harness()
  assert.deepEqual(await h.look({}), [])
  assert.deepEqual(await h.look({ board: true }), ['board'])
  assert.deepEqual(await h.look({ board: true }), [])
  assert.equal(h.pushes.length, 1)
  assert.equal(h.pushes[0].tag, 'kanban-capacity:b1:board')
  assert.equal(h.pushes[0].title, '“Roadmap” is 95% full')
})

test('after making room, filling up again tells the owner again', async () => {
  const h = harness()
  await h.look({ board: true })
  await h.look({})
  assert.deepEqual(h.files[b1], { board: false, files: false })
  assert.deepEqual(await h.look({ board: true }), ['board'])
  assert.equal(h.pushes.length, 2)
})

test('board text and attachments are told separately, per board', async () => {
  const h = harness()
  assert.deepEqual(await h.look({ board: true, files: true }), ['board', 'files'])
  assert.deepEqual(await h.look({ files: true }, 'b2'), ['files'])
  assert.match(h.pushes[1].body, /^460 of 500 files, 20 MB of 100 MB\./u)
})

test('a push that could not be sent is tried again on the next look', async () => {
  const offline = harness({ sendable: false })
  assert.deepEqual(await offline.look({ board: true }), [])
  assert.equal(offline.files[b1], undefined)
})

test('a warning tried again is the same send, and each new warning is a new one', async () => {
  const h = harness()
  const attempts = []
  let sendable = false
  const notify = async push => { attempts.push(push); return sendable }
  const key = i => attempts[i].idempotencyKey
  await h.look({ board: true }, 'b1', { notify })
  sendable = true
  assert.deepEqual(await h.look({ board: true, files: true }, 'b1', { notify }), ['board', 'files'])
  await h.look({ files: true }, 'b2', { notify })
  await h.look({}, 'b1', { notify })
  await h.look({ board: true }, 'b1', { notify })
  assert.deepEqual(attempts.map(push => push.tag), ['b1:board', 'b1:board', 'b1:files', 'b2:files', 'b1:board'].map(t => `kanban-capacity:${t}`))
  assert.match(key(0), /^[A-Za-z0-9_.:-]{1,128}$/u)
  assert.equal(key(1), key(0), 'the retry of an unsent warning reuses its key')
  assert.equal(new Set(attempts.slice(1).map(push => push.idempotencyKey)).size, 4, 'other warnings, and filling up again, get new keys')
})

test('a warning sent but not recorded is sent again as the same send', async () => {
  const h = harness()
  h.server.refused.set(b1, 403)
  assert.deepEqual(await h.look({ board: true }), ['board'])
  assert.equal(h.files[b1], undefined)
  h.server.refused.clear()
  assert.deepEqual(await h.look({ board: true }), ['board'])
  assert.deepEqual(h.files[b1], { board: true, files: false })
  assert.equal(h.pushes[1].idempotencyKey, h.pushes[0].idempotencyKey, 'the repeat reuses the unrecorded warning\'s key')
  assert.deepEqual(await h.look({ board: true }), [])
  await h.look({})
  await h.look({ board: true })
  assert.equal(h.pushes.length, 3)
  assert.notEqual(h.pushes[2].idempotencyKey, h.pushes[0].idempotencyKey, 'filling up again is a new send')
})

test('a kept key is dropped once another device has recorded the warning', async () => {
  const h = harness()
  h.server.refused.set(b1, 403)
  assert.deepEqual(await h.look({ board: true }), ['board'])
  h.server.refused.clear()
  const other = createDevice(h.server)
  await other.set(b1, { board: true, files: false })
  assert.deepEqual(await h.look({ board: true }), [], 'already warned elsewhere')
  await other.set(b1, { board: false, files: false })
  assert.deepEqual(await h.look({ board: true }), ['board'])
  assert.notEqual(h.pushes[1].idempotencyKey, h.pushes[0].idempotencyKey, 'the later warning is a new send')
})

test('a warning is still sent with a key where randomUUID is missing, as over plain http', async () => {
  const h = harness()
  Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true })
  try {
    assert.deepEqual(await h.look({ board: true }), ['board'])
  } finally {
    delete crypto.randomUUID
  }
  assert.equal(typeof crypto.randomUUID, 'function')
  assert.match(h.pushes[0].idempotencyKey, /^[A-Za-z0-9_.:-]{1,128}$/u)
})

test('sizes read in KB below a megabyte and MB above it', () => {
  assert.equal(formatBytes(250 * 1024), '250 KB')
  assert.equal(formatBytes(2 * 1048576), '2 MB')
  assert.equal(formatBytes(1.85 * 1048576), '1.9 MB')
  assert.match(capacityAlertMessage('board', '', capacity({ board: true })).body, /^1\.9 MB of 2 MB used\./u)
})

test('overlapping looks at one board warn once', async () => {
  const h = harness()
  await Promise.all([h.look({ board: true }), h.look({ board: true }), h.look({ files: true }, 'b2')])
  assert.deepEqual(tags(h.pushes).sort(), ['b1:board', 'b2:files'])
  assert.deepEqual([h.files[b1], h.files[b2]], [{ board: true, files: false }, { board: false, files: true }])
})

test('a warning whose flag is still unsent is not repeated after a reload, whatever other boards save', async () => {
  const h = harness()
  h.server.refused.set(b1, 503)
  await h.look({ board: true })
  assert.equal(h.files[b1], undefined)
  h.server.refused.clear()
  const reloaded = await loadFrame()
  await h.look({ files: true }, 'b2', { frame: reloaded })
  await h.look({ board: true }, 'b1', { frame: reloaded })
  assert.deepEqual(tags(h.pushes), ['b1:board', 'b2:files'])
  assert.deepEqual(h.files[b1], { board: true, files: false })
})

test('deleting a board after a reload also removes a flag that was still unsent', async () => {
  const h = harness({ files: { [boardPath('b1')]: {} } })
  h.server.refused.set(b1, 503)
  await h.look({ board: true })
  await h.storage.set(b2, { board: true, files: false })
  h.server.refused.clear()
  const { forgetCapacityAlerts: forget } = await loadFrame()
  await forget(h.storage, 'b1')
  await h.storage.drain()
  assert.deepEqual(Object.keys(h.files).filter(path => path.startsWith('capacity-alerts')), [b2])
})

test('a flag cleared by another device stays cleared, so filling up again warns again', async () => {
  const h = harness()
  h.server.refused.set(b1, 503)
  await h.look({ board: true })
  h.server.refused.clear()
  await h.storage.drain()
  await createDevice(h.server).set(b1, { board: false, files: false })
  await h.look({ files: true }, 'b2')
  assert.deepEqual(h.files[b1], { board: false, files: false })
  assert.deepEqual(await h.look({ board: true }), ['board'])
})

for (const older of [false, true]) {
  test(`a flag that waited unsent never replaces another device’s newer one on ${older ? 'an older' : 'the current'} runtime`, async () => {
    const h = harness({ older })
    h.server.refused.set(b1, 503)
    await h.look({ board: true })
    h.server.refused.clear()
    await createDevice(h.server).set(b1, { board: false, files: false })
    await h.storage.drain()
    assert.deepEqual(h.files[b1], { board: false, files: false })
    assert.deepEqual(tags(h.pushes), ['b1:board'])
  })
}

for (const [name, fail, recover] of [
  ['its flags cannot be read', server => server.unreadable.add(b1), server => server.unreadable.clear()],
  ['the old shared file cannot be read', server => server.unreadable.add(OLD_CAPACITY_ALERTS_PATH), server => server.unreadable.clear()],
  ['Kanban is offline', server => { server.online = false }, server => { server.online = true }],
]) {
  test(`nothing is sent while ${name}, and the next look decides`, async () => {
    for (const warned of [false, true]) {
      const h = harness({ files: warned ? { [OLD_CAPACITY_ALERTS_PATH]: { b1: { board: true, files: false } } } : {} })
      fail(h.server)
      await assert.rejects(h.look({ board: true }))
      assert.deepEqual(h.pushes, [])
      assert.equal(h.files[b1], undefined)
      recover(h.server)
      assert.deepEqual(await h.look({ board: true }), warned ? [] : ['board'])
    }
  })
}

test('a warning recorded by an older version is not repeated, and its board moves to its own file', async () => {
  const old = { b1: { board: true, files: false }, other: { board: true, files: true } }
  const h = harness({ files: { [OLD_CAPACITY_ALERTS_PATH]: structuredClone(old) } })
  assert.deepEqual(await h.look({ board: true }), [])
  assert.deepEqual(await h.look({}), [])
  assert.deepEqual(h.files[b1], { board: false, files: false })
  assert.deepEqual(await h.look({ board: true }), ['board'])
  assert.deepEqual(h.files[OLD_CAPACITY_ALERTS_PATH], old)
})

test('a deleted board’s old flags are gone from both files, so the same id starts unwarned', async () => {
  const h = harness({ files: { [boardPath('b1')]: {}, [b1]: { board: true, files: false },
    [OLD_CAPACITY_ALERTS_PATH]: { b1: { board: true, files: true }, other: { board: true, files: false } } } })
  assert.deepEqual(await deleteBoard('b1', h.storage), { complete: true })
  assert.deepEqual(h.files, { [OLD_CAPACITY_ALERTS_PATH]: { other: { board: true, files: false } } })
  assert.deepEqual(await h.look({ board: true }), ['board'])
})

test('a slow warning delays no deletion, and a deleted board’s warnings send and record nothing more', async () => {
  const h = harness({ files: { [boardPath('b1')]: {}, [boardPath('b2')]: {}, [b2]: { board: true, files: false } } })
  const slow = slowNotify(h.pushes)
  const first = h.look({ board: true, files: true }, 'b1', { notify: slow.notify })
  const waiting = h.look({ board: true, files: true })
  await slow.asked
  assert.deepEqual(await deleteBoard('b2', h.storage), { complete: true })
  assert.deepEqual(await deleteBoard('b1', h.storage), { complete: true })
  slow.answer(true)
  await Promise.all([first, waiting])
  assert.deepEqual(tags(h.pushes), ['b1:board'])
  assert.deepEqual(Object.keys(h.files).filter(path => path.includes('b1') || path.includes('b2')), [])
})

test('a board nobody looks at any more is not warned about, but what was sent or seen is recorded', async () => {
  const h = harness()
  const slow = slowNotify(h.pushes)
  let current = true
  const look = h.look({ board: true, files: true }, 'b1', { notify: slow.notify, isCurrent: () => current })
  await slow.asked
  current = false
  slow.answer(true)
  assert.deepEqual(await look, ['board'])
  assert.deepEqual(h.files[b1], { board: true, files: false })
  await h.look({}, 'b1', { isCurrent: () => false })
  assert.deepEqual(h.files[b1], { board: false, files: false })
})

// Runs the board view's own capacity hook, with only React and the alert
// module's surroundings substituted. `render` applies new props the way React
// would: an effect runs again only when its inputs change, and a state change
// renders again. `publish` is the ref write that comes before that render.
function boardView({ storage, notify }) {
  const source = readSource('ui/board/useCapacityWarning.js')
  const slots = []
  let next = 0
  let changed = false
  const slot = initial => (slots[next++] ??= initial)
  const pending = []
  const scope = {
    window: { mobius: { storage } }, notifyOwner: notify, alertCapacity, boardCapacity: () => state.capacity,
    useMemo: make => make(),
    useRef: current => slot({ current }),
    useState(value) {
      const cell = slot({ value })
      return [cell.value, update => { cell.value = update(cell.value); changed = true }]
    },
    useEffect(run, deps) {
      const effect = slot({})
      if (effect.deps?.every((dep, i) => Object.is(dep, deps[i]))) return
      pending.push(() => { effect.cleanup?.(); Object.assign(effect, { deps, cleanup: run() }) })
    },
  }
  const hook = source.slice(source.indexOf('export function')).replace('export function', 'return function')
  const useCapacityWarning = Function(...Object.keys(scope), hook)(...Object.values(scope))
  const state = { availability: { kind: 'ready' }, capacity: capacity() }
  const availabilityRef = { current: state.availability }
  const board = { title: 'Roadmap' }
  const view = {
    render(props = {}) {
      Object.assign(state, props)
      do {
        changed = false
        next = 0
        useCapacityWarning({ boardId: 'b1', board, share: {}, sharedLimits: {}, availability: state.availability, availabilityRef })
        for (const run of pending.splice(0)) run()
      } while (changed)
    },
    publish(availability) { availabilityRef.current = state.availability = availability },
    poll(kind) { view.publish({ kind }); view.render() },
    leave() { for (const effect of slots) effect.cleanup?.() },
  }
  view.render()
  return view
}
// Looks run in order, so one more settles every earlier one.
const settled = h => h.look({})

for (const [name, end] of [
  ['the view is left', view => view.leave()],
  ['access to the shared board is lost', view => view.publish({ kind: 'terminal' })],
  ['the board’s host stops answering', view => view.publish({ kind: 'reconnecting' })],
  ['a lost board is only loading again', view => { view.poll('terminal'); view.poll('loading') }],
]) {
  test(`a check waiting behind a slow warning sends nothing once ${name}`, async () => {
    const h = harness()
    const slow = slowNotify(h.pushes)
    const view = boardView({ storage: h.storage, notify: slow.notify })
    view.render({ capacity: capacity({ board: true }) })
    await slow.asked
    view.render({ capacity: capacity({ board: true, files: true }) })
    end(view)
    slow.answer(true)
    await settled(h)
    assert.deepEqual(tags(h.pushes), ['b1:board'])
  })
}

test('a check that could not read its flags runs again after the next successful poll, and only then', async () => {
  const h = harness()
  let reads = 0
  const storage = { ...h.storage, getWithVersion: path => { if (path === b1) reads++; return h.storage.getWithVersion(path) } }
  const notify = async push => { h.pushes.push(push); return true }
  h.server.unreadable.add(b1)
  const view = boardView({ storage, notify })
  view.render({ capacity: capacity({ board: true }) })
  const settle = () => new Promise(resolve => setTimeout(resolve, 10))
  await settle()
  assert.deepEqual(h.pushes, [])
  h.server.unreadable.clear()
  view.render()
  await settle()
  assert.deepEqual(h.pushes, [])
  view.poll('ready')
  await settle()
  assert.deepEqual(tags(h.pushes), ['b1:board'])
  const after = reads
  view.poll('ready')
  await settle()
  assert.equal(reads, after, 'a check that succeeded is not repeated by polling')
})

test('a warning that could not be sent is due again after reconnecting', async () => {
  const h = harness()
  let sendable = false
  const view = boardView({ storage: h.storage, notify: async push => { if (sendable) h.pushes.push(push); return sendable } })
  view.render({ capacity: capacity({ board: true }) })
  await settled(h)
  sendable = true
  view.poll('reconnecting')
  view.poll('ready')
  await settled(h)
  assert.deepEqual(tags(h.pushes), ['b1:board'])
})
