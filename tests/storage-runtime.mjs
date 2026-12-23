// A small stand-in for the Möbius storage runtime and the server behind it,
// with the guarantees and the gaps board cleanup has to live with
// (tests/board-cleanup.test.mjs).

// The app's files on the server, by path. `refused` paths answer every write
// and removal with that status; `unreadable` paths answer reads and listings
// with 503. `onRequest(method, path)` can hold a request back.
export function createServer(files = {}) {
  const versions = {}
  let revision = 0
  const server = {
    files, online: true, refused: new Map(), unreadable: new Set(), onRequest: async () => {},
    async request(method, path, { value, ifMatch, ifNoneMatch } = {}) {
      if (!server.online) throw new TypeError('Failed to fetch')
      await server.onRequest(method, path)
      if (!server.online) throw new TypeError('Failed to fetch')
      const exists = Object.hasOwn(files, path)
      const version = `"${versions[path] ?? 0}"`
      if (method === 'GET' || method === 'LIST') {
        if (server.unreadable.has(path)) return { status: 503 }
        if (method === 'GET') return exists ? { status: 200, value: structuredClone(files[path]), version } : { status: 404 }
        return { status: 200, entries: Object.keys(files).filter(name => name.startsWith(path)).sort()
          .map(name => ({ name: name.slice(path.length), path: name, type: 'file', content: structuredClone(files[name]) })) }
      }
      if (server.refused.has(path)) return { status: server.refused.get(path) }
      if (method === 'DELETE') return { status: delete files[path] && exists ? 200 : 404 }
      if (ifNoneMatch ? exists : ifMatch && (!exists || ifMatch !== version)) return { status: 412 }
      files[path] = structuredClone(value)
      versions[path] = ++revision
      return { status: 200, version: `"${revision}"` }
    },
  }
  return server
}

// One device: writes and removals queue in an outbox that is sent in order, one
// the server refuses is dropped and rejects. Listings and plain reads show the
// outbox on top of what the server (or the last copy) holds. `older` is the
// runtime from before listings had a status, where only durableWrite rejects.
export function createDevice(server, { older = false } = {}) {
  let outbox = []
  let sending = Promise.resolve()
  const cache = new Map()
  const snapshots = new Map()
  const newest = path => outbox.findLast(op => op.path === path)

  async function send() {
    for (const op of [...outbox]) {
      if (!outbox.includes(op)) continue
      let status = 503
      try { ({ status } = await server.request(op.method, op.path, op)) } catch {}
      if (status >= 500) return
      op.status = op.method === 'DELETE' && status === 404 ? 200 : status
      outbox = outbox.filter(item => item !== op)
      if (op.status >= 400) cache.delete(op.path)
    }
  }
  const drain = () => (sending = sending.then(send))
  async function change(method, path, value = null, conditions = {}) {
    const op = { method, path, value: structuredClone(value), ...conditions }
    outbox = [...outbox.filter(item => item.path !== path), op]
    cache.set(path, op.value)
    await drain()
    return op
  }
  const refusal = ({ path, status }) => Object.assign(new Error(`${path} rejected (${status})`), { status, code: status === 412 ? 'conflict' : 'dead_letter' })
  const settled = op => {
    if (op.status >= 400 && !older) throw refusal(op)
    return op.status ? { synced: true } : { queued: true }
  }

  async function listWithStatus(prefix) {
    let answer = { status: 503 }
    try { answer = await server.request('LIST', prefix) } catch {}
    if (answer.status === 200) snapshots.set(prefix, answer.entries)
    const entries = new Map((snapshots.get(prefix) || []).map(item => [item.path, item]))
    for (const op of outbox.filter(item => item.path.startsWith(prefix))) {
      if (op.method === 'DELETE') entries.delete(op.path)
      else entries.set(op.path, { name: op.path.slice(prefix.length), path: op.path, type: 'file', content: structuredClone(op.value) })
    }
    const source = answer.status === 200 ? 'server' : snapshots.has(prefix) ? 'cache' : 'derived'
    return { entries: [...entries.values()], complete: source !== 'derived', source }
  }

  const storage = {
    drain,
    async get(path) {
      try {
        const { status, value } = await server.request('GET', path)
        if (status < 500) cache.set(path, value ?? null)
      } catch {}
      return structuredClone(newest(path)?.value ?? cache.get(path) ?? null)
    },
    async getWithVersion(path) {
      if (!server.online) return { value: await storage.get(path), version: null, offline: true }
      const { status, value = null, version } = await server.request('GET', path)
      if (status >= 500) throw new Error(`HTTP ${status}`)
      return { value: older && newest(path) ? structuredClone(newest(path).value) : value, version }
    },
    async set(path, value) { return settled(await change('PUT', path, value)) },
    async remove(path) { return settled(await change('DELETE', path)) },
    async durableWrite(path, value, conditions) {
      const op = await change('PUT', path, value, conditions)
      if (op.status >= 400) throw refusal(op)
      return { durability: op.status ? 'synced' : 'queued' }
    },
    async list(prefix) { return (await listWithStatus(prefix)).entries },
    async pendingCount() { return outbox.length },
    ...(older ? {} : { listWithStatus }),
  }
  return storage
}
