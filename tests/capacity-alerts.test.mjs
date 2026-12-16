import test from 'node:test'
import assert from 'node:assert/strict'
import { alertCapacity, forgetCapacityAlerts, watchCapacityAlertConflicts, capacityAlertMessage, formatBytes, CAPACITY_ALERTS_PATH } from '../capacityAlerts.js'

const capacity = ({ board = false, files = false } = {}) => ({
  bytes: board ? 1.9 * 1048576 : 100 * 1024, limit: 2 * 1048576, share: board ? 0.95 : 0.05, nearlyFull: board,
  files: files ? 460 : 10, fileLimit: 500, fileBytes: 20 * 1048576, fileByteLimit: 100 * 1048576,
  fileShare: files ? 0.92 : 0.02, filesNearlyFull: files,
})

function harness({ sendable = true } = {}) {
  const files = {}
  const pushes = []
  const storage = {
    async get(path) { return structuredClone(files[path] ?? null) },
    async set(path, value) { files[path] = structuredClone(value) },
  }
  const notify = async push => { if (sendable) pushes.push(push); return sendable }
  const look = (state, boardId = 'b1') => alertCapacity({ storage, notify, boardId, boardTitle: 'Roadmap', capacity: capacity(state) })
  return { files, pushes, look, storage }
}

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
  assert.deepEqual(h.files[CAPACITY_ALERTS_PATH].b1, { board: false, files: false })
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
  assert.equal(offline.files[CAPACITY_ALERTS_PATH], undefined)
})

test('sizes read in KB below a megabyte and MB above it', () => {
  assert.equal(formatBytes(250 * 1024), '250 KB')
  assert.equal(formatBytes(2 * 1048576), '2 MB')
  assert.equal(formatBytes(1.85 * 1048576), '1.9 MB')
  assert.match(capacityAlertMessage('board', '', capacity({ board: true })).body, /^1\.9 MB of 2 MB used\./u)
})

test('overlapping looks warn once and keep each board’s record', async () => {
  const h = harness()
  await Promise.all([h.look({ board: true }), h.look({ board: true }), h.look({ files: true }, 'b2')])
  assert.equal(h.pushes.length, 2)
  assert.equal(h.files[CAPACITY_ALERTS_PATH].b1.board, true)
  assert.equal(h.files[CAPACITY_ALERTS_PATH].b2.files, true)
})

test('forgetting an alert while delivery is pending does not leave a deleted board behind', async () => {
  const h = harness()
  await Promise.all([h.look({ board: true }), forgetCapacityAlerts(h.storage, 'b1')])
  assert.equal(h.files[CAPACITY_ALERTS_PATH]?.b1, undefined)
})

test('an unreadable alert log does not authorize resending or replacing it', async () => {
  const h = harness()
  await h.look({ board: true })
  const read = h.storage.get
  h.storage.get = async () => { throw new Error('unavailable') }
  await assert.rejects(h.look({ files: true }, 'b2'), /unavailable/)
  assert.equal(h.pushes.length, 1)
  h.storage.get = read
  assert.deepEqual(await h.look({ board: true }), [])
})

test('a concurrent remote edit survives a write conflict without sending twice', async () => {
  const h = harness()
  let version = 'v1'
  h.storage.getWithVersion = async path => ({ value: await h.storage.get(path), version })
  h.storage.durableWrite = async (path, value, options) => {
    assert.equal(options.ifMatch, version)
    if (version === 'v1') {
      version = 'v2'
      h.files[path] = { other: { files: true } }
      throw Object.assign(new Error('changed'), { code: 'conflict' })
    }
    await h.storage.set(path, value)
  }
  await h.look({ board: true })
  assert.equal(h.pushes.length, 1)
  assert.equal(h.files[CAPACITY_ALERTS_PATH].b1.board, true)
  assert.deepEqual(h.files[CAPACITY_ALERTS_PATH].other, { files: true })
})

// The Möbius storage runtime as the alert log meets it: a conditional write is
// queued first and sent at once, unless the server is unavailable; then it
// stays queued (coalesced with later writes) and is sent by a later drain,
// whose conflict reaches onConflict listeners after the caller returned.
function runtime() {
  const files = {}
  const versions = {}
  const pushes = []
  const listeners = []
  let queued = null
  const accept = (path, value) => {
    files[path] = structuredClone(value)
    versions[path] = (versions[path] || 0) + 1
  }
  const stale = op => (op.ifNoneMatch ? Object.hasOwn(files, op.path) : op.ifMatch !== `v${versions[op.path]}`)
  const report = op => Promise.all(listeners.map(cb => cb({ path: op.path, conflictContext: op.conflictContext })))
  const storage = {
    async getWithVersion(path) {
      return { value: structuredClone(files[path] ?? null), version: Object.hasOwn(files, path) ? `v${versions[path]}` : undefined }
    },
    async durableWrite(path, data, { ifMatch, ifNoneMatch, conflictContext }) {
      const contexts = [...storage.conflictContextItems(queued?.conflictContext), conflictContext]
      queued = { path, data: structuredClone(data), ifMatch, ifNoneMatch,
        conflictContext: contexts.length > 1 ? { kind: 'mobius-conflict-context-batch', version: 1, items: contexts } : conflictContext }
      if (r.unavailable) return { durability: 'queued' }
      const op = queued
      queued = null
      if (stale(op)) {
        r.reported = report(op)
        throw Object.assign(new Error('changed'), { code: 'conflict' })
      }
      accept(path, op.data)
      return { durability: 'synced' }
    },
    onConflict(cb) { listeners.push(cb); return () => {} },
    conflictContextItems(context) {
      return context?.kind === 'mobius-conflict-context-batch' ? context.items : context == null ? [] : [context]
    },
  }
  const r = {
    files, pushes, storage, accept, unavailable: false, reported: null,
    async drain() {
      const op = queued
      queued = null
      if (!op) return
      if (stale(op)) return report(op)
      accept(op.path, op.data)
    },
    notify: async push => { pushes.push(push); return true },
    look: (state, boardId, notify = r.notify) => alertCapacity({ storage, notify, boardId, boardTitle: 'Roadmap', capacity: capacity(state) }),
  }
  watchCapacityAlertConflicts(storage, { authoritativeVersionedReads: true })
  return r
}

test('a warning whose record only queued is not sent again, and another board’s record keeps it', async () => {
  const r = runtime()
  r.unavailable = true
  assert.deepEqual(await r.look({ board: true }, 'qa'), ['board'])
  r.unavailable = false
  assert.deepEqual(await r.look({ board: true }, 'qa'), [])
  assert.deepEqual(await r.look({ files: true }, 'qb'), ['files'])
  await r.drain()
  assert.equal(r.pushes.length, 2)
  assert.equal(r.files[CAPACITY_ALERTS_PATH].qa.board, true)
  assert.equal(r.files[CAPACITY_ALERTS_PATH].qb.files, true)
})

test('deleting a board removes its record even while that record is only queued', async () => {
  const r = runtime()
  r.unavailable = true
  await r.look({ board: true }, 'qc')
  r.unavailable = false
  await forgetCapacityAlerts(r.storage, 'qc')
  await r.drain()
  assert.equal(Object.hasOwn(r.files[CAPACITY_ALERTS_PATH] || {}, 'qc'), false)
})

test('a deletion refused after it queued is replayed onto the newer log, without sending', async () => {
  const r = runtime()
  await r.look({ board: true }, 'qd')
  r.unavailable = true
  await forgetCapacityAlerts(r.storage, 'qd')
  r.unavailable = false
  r.accept(CAPACITY_ALERTS_PATH, { ...r.files[CAPACITY_ALERTS_PATH], other: { board: true, files: false } })
  assert.deepEqual(await r.drain(), [true])
  assert.equal(Object.hasOwn(r.files[CAPACITY_ALERTS_PATH], 'qd'), false)
  assert.deepEqual(r.files[CAPACITY_ALERTS_PATH].other, { board: true, files: false })
  assert.equal(r.pushes.length, 1)
})

test('edits refused before a reload are replayed, and other conflicts stay preserved', async () => {
  const r = runtime()
  r.accept(CAPACITY_ALERTS_PATH, { gone: { board: true, files: false }, kept: { board: false, files: true } })
  const refused = { kind: 'kanban-capacity-alerts', from: 'an earlier frame', edits: [{ boardId: 'gone', forget: true }] }
  let listener
  r.storage.onConflict = cb => { listener = cb; return () => {} }
  watchCapacityAlertConflicts(r.storage, { authoritativeVersionedReads: true })
  assert.equal(await listener({ path: CAPACITY_ALERTS_PATH, conflictContext: refused }), true)
  assert.deepEqual(r.files[CAPACITY_ALERTS_PATH], { kept: { board: false, files: true } })
  assert.equal(await listener({ path: 'ui.json', conflictContext: null }), false)
})

test('deleting one board does not wait for another board’s warning to be sent', async () => {
  const r = runtime()
  r.accept(CAPACITY_ALERTS_PATH, { qf: { board: true, files: false } })
  let release
  const held = r.look({ board: true }, 'qe', () => new Promise(resolve => { release = resolve }))
  const deletion = forgetCapacityAlerts(r.storage, 'qf').then(() => 'deleted')
  assert.equal(await Promise.race([deletion, new Promise(resolve => setTimeout(resolve, 100, 'waiting'))]), 'deleted')
  release(true)
  assert.deepEqual(await held, ['board'])
  assert.deepEqual(r.files[CAPACITY_ALERTS_PATH], { qe: { board: true, files: false } })
})

test('a warning waiting behind the same board’s warning is not sent once the board is deleted', async () => {
  const r = runtime()
  let release
  const first = r.look({ board: true }, 'qg', push => { r.pushes.push(push); return new Promise(resolve => { release = resolve }) })
  const second = r.look({ board: true, files: true }, 'qg')
  await new Promise(resolve => setTimeout(resolve, 0))
  const deletion = forgetCapacityAlerts(r.storage, 'qg')
  release(true)
  await Promise.all([first, second, deletion])
  assert.deepEqual(r.pushes.map(push => push.tag), ['kanban-capacity:qg:board'])
  assert.equal(Object.hasOwn(r.files[CAPACITY_ALERTS_PATH] || {}, 'qg'), false)
})
