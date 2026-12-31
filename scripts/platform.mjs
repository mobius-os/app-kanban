// How Kanban code outside the browser reaches this Möbius: the agent helper
// (kanban.mjs, with the turn's credentials) and Kanban's own agent tools
// (agentTools.mjs, with the service's app token) share this transport, so both
// follow the same board rules (boardRepository.js).
import { createBoardRepository } from '../boardRepository.js'
import { configureSync, recoverMemberships } from '../sync.js'

const reservedIds = new Set(['__proto__', 'prototype', 'constructor'])
export const validId = value => typeof value === 'string'
  && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(value)
  && !reservedIds.has(value)

export function createRequest(base, token) {
  return async (path, options = {}) => fetch(new URL(path, base), { ...options, signal: AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/json', ...options.headers, Authorization: `Bearer ${token}` } })
}

export async function checked(response) {
  if (!response.ok) {
    const error = new Error(`Kanban request failed (${response.status}): ${await response.text()}`)
    if ([409, 412].includes(response.status)) error.code = 'conflict'
    throw error
  }
  return response
}

export function createStorage(request, appId) {
  const root = `/api/storage/apps/${appId}/`
  return {
    async getWithVersion(path) {
      const response = await request(root + path, { headers: { 'X-Mobius-Version': '1' } })
      if (response.status === 404) return { value: null, version: null }
      await checked(response)
      const version = response.headers.get('ETag')
      if (!version) throw new Error('Storage read lacks a version; cannot safely change this board.')
      return { value: await response.json(), version }
    },
    async durableWrite(path, value, condition = {}) {
      const headers = { 'Content-Type': 'application/json' }
      if (condition.ifMatch) headers['If-Match'] = condition.ifMatch
      if (condition.ifNoneMatch) headers['If-None-Match'] = '*'
      await checked(await request(root + path, { method: 'PUT', headers, body: JSON.stringify(value) }))
    },
    async set(path, value) { return this.durableWrite(path, value) },
    async writeBytes(path, mime, bytes) {
      await checked(await request(root + path, { method: 'PUT', headers: { 'Content-Type': mime }, body: bytes }))
    },
    async remove(path) {
      const response = await request(root + path, { method: 'DELETE' })
      if (response.status !== 404) await checked(response)
    },
    async list(prefix) {
      const entries = []
      let cursor = null
      do {
        const query = new URLSearchParams(cursor ? { cursor } : {})
        const page = await (await checked(await request(`/api/storage/apps-list/${appId}/${prefix}?${query}`))).json()
        entries.push(...page.entries)
        cursor = page.next_cursor
      } while (cursor)
      return entries
    },
  }
}

export async function openRepository({ request, storage, token, appId }) {
  configureSync(token, appId)
  try {
    await recoverMemberships(storage, request)
  } catch {
    // Discovery is repairable; it must not make private boards depend on peers.
    // The repository still requires authority confirmation for every shared write.
    console.error('Membership discovery unavailable; using recorded board authorities.')
  }
  return createBoardRepository({ storage, request, via: 'agent' })
}
