// "Make a card" from a chat: what it takes from untrusted chat text, and that
// it writes through the board's own repository and offline queue.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer, createDevice } from './storage-runtime.mjs'
import { activityPath, MAX_NOTES_CHARS } from '../activity.js'
import { createBoardRepository, replayOutcomeForBoardError } from '../boardRepository.js'
import { readPendingBoardOps, replayPendingBoardOps } from '../pendingOps.js'
import { addCardOperation, cardNotes, defaultBoardId, isClipped, openIntent, parseOpenIntent, readItem, suggestTitle, writeCard } from '../cardFromChat.js'

const board = () => ({ v: 1, id: 'b1', title: 'Errands', createdAt: '2026-01-01T00:00:00.000Z',
  columns: [{ id: 'todo', name: 'To do', color: null, cardIds: [] }, { id: 'done', name: 'Done', color: 'green', cardIds: [] }], cards: {} })
const setup = () => {
  const server = createServer({ 'boards/b1.json': board() })
  return { server, storage: createDevice(server) }
}
const op = (id = 'c1') => addCardOperation({ id, columnId: 'todo', title: 'Buy flour', notes: 'Rest the dough overnight.' })

test('a reply becomes a card in the chosen list, with its activity, through the board repository', async () => {
  const { server, storage } = setup()
  assert.deepEqual(await writeCard('b1', op(), { storage }), { status: 'saved' })
  const saved = server.files['boards/b1.json']
  assert.deepEqual(saved.columns[0].cardIds, ['c1'])
  assert.equal(saved.cards.c1.title, 'Buy flour')
  assert.equal(saved.cards.c1.notes, 'Rest the dough overnight.')
  assert.deepEqual(saved.cards.c1.checklist, [])
  assert.equal(server.files[activityPath('b1', 'c1')].entries[0].type, 'created')
})

test('pressing twice, or a retry after an uncertain answer, makes one card', async () => {
  const { server, storage } = setup()
  await Promise.all([writeCard('b1', op(), { storage }), writeCard('b1', op(), { storage })])
  await writeCard('b1', op(), { storage })
  assert.deepEqual(server.files['boards/b1.json'].columns[0].cardIds, ['c1'])
})

test('a card made while another pane edits the board keeps both changes', async () => {
  const { server, storage } = setup()
  let raced = false
  server.onRequest = async (method, path) => {
    if (method !== 'PUT' || path !== 'boards/b1.json' || raced) return
    raced = true
    await createBoardRepository({ storage: createDevice(server) }).mutate('b1', addCardOperation({ id: 'other', columnId: 'todo', title: 'From the board', notes: '' }))
  }
  await writeCard('b1', op(), { storage })
  assert.deepEqual(server.files['boards/b1.json'].columns[0].cardIds.sort(), ['c1', 'other'])
})

test('offline, the card waits in the board queue and lands once when the board replays it', async () => {
  const { server, storage } = setup()
  server.online = false
  assert.deepEqual(await writeCard('b1', op(), { storage, online: false }), { status: 'queued' })
  assert.deepEqual(server.files['boards/b1.json'].columns[0].cardIds, [])
  server.online = true
  await storage.drain()
  assert.equal((await readPendingBoardOps('b1', storage)).length, 1)
  const repo = createBoardRepository({ storage })
  const replay = async () => replayPendingBoardOps('b1', async queued => {
    try { return { status: 'landed', doc: (await repo.mutate('b1', queued)).doc } } catch (error) { return replayOutcomeForBoardError(error) }
  }, { storage })
  await replay()
  await writeCard('b1', op(), { storage })
  assert.deepEqual(server.files['boards/b1.json'].columns[0].cardIds, ['c1'])
  assert.equal((await readPendingBoardOps('b1', storage)).length, 0)
})

test('behind edits the board already queued, the card queues too so edits land in order', async () => {
  const { server, storage } = setup()
  server.online = false
  await writeCard('b1', op('first'), { storage, online: false })
  server.online = true
  await storage.drain()
  assert.deepEqual(await writeCard('b1', op('second'), { storage }), { status: 'queued' })
  assert.deepEqual((await readPendingBoardOps('b1', storage)).map(entry => entry.op.card.id), ['first', 'second'])
})

test('a shared board he may only view, or cannot reach offline, is refused and nothing is written', async () => {
  const { server, storage } = setup()
  const viewer = { transport: 'kanban/1', host: 'peer.example', oid: 'a'.repeat(32), role: 'viewer' }
  await assert.rejects(writeCard('b1', op(), { storage, share: viewer }), { code: 'read-only' })
  await assert.rejects(writeCard('b1', op(), { storage, share: { ...viewer, role: 'editor' }, online: false }), { code: 'read-only' })
  assert.deepEqual(server.files['boards/b1.json'].columns[0].cardIds, [])
  assert.equal((await readPendingBoardOps('b1', storage)).length, 0)
})

test('a missing list is a refusal, not a queued edit', async () => {
  const { storage } = setup()
  await assert.rejects(writeCard('b1', addCardOperation({ id: 'x', columnId: 'gone', title: 'T', notes: '' }), { storage }), { code: 'missing-column' })
  assert.equal((await readPendingBoardOps('b1', storage)).length, 0)
})

test('chat text is checked: control characters go, ids must be plain, unknown items are ignored', () => {
  assert.equal(readItem(null), null)
  assert.equal(readItem({ kind: 'composer', draft: 'x' }), null)
  assert.equal(readItem({ kind: 'message', text: '  \n ' }), null)
  assert.deepEqual(readItem({ kind: 'message', text: 'a\u202eb\u0007', chatId: '../x' }), { kind: 'message', text: 'ab', chatId: '' })
  assert.deepEqual(readItem({ kind: 'chat', id: 'c-1', name: '  Trip \n plans ' }), { kind: 'chat', id: 'c-1', name: 'Trip plans' })
  assert.equal(readItem({ kind: 'app', id: 12, name: 'Notes' }), null)
})

test('the suggested title is the first line that says something, short and without Markdown marks', () => {
  assert.equal(suggestTitle(readItem({ kind: 'message', text: '\n## **Bake** the `bread`\nMore' })), 'Bake the bread')
  assert.equal(suggestTitle(readItem({ kind: 'message', text: '---\n- 1. first step' })), 'first step')
  assert.equal(suggestTitle(readItem({ kind: 'message', text: 'Feed it tonight. Then mix at 8 a.m. and bake.' })), 'Feed it tonight.')
  const long = suggestTitle(readItem({ kind: 'message', text: 'word '.repeat(40) }))
  assert.ok(long.length <= 60 && long.endsWith('…') && !long.includes('  '))
  assert.equal(suggestTitle(readItem({ kind: 'chat', id: 'c1', name: 'Trip plans' })), 'Trip plans')
})

test('notes hold the whole text and a link back to the chat, within a board description', () => {
  const origin = 'https://home.example'
  assert.equal(cardNotes(readItem({ kind: 'message', text: 'Line one\nLine two', chatId: 'c1' }), origin),
    'Line one\nLine two\n\nChat: https://home.example/shell/?chat=c1')
  assert.equal(cardNotes(readItem({ kind: 'chat', id: 'c1', name: 'Trip' }), origin), 'Chat: https://home.example/shell/?chat=c1')
  assert.equal(cardNotes(readItem({ kind: 'message', text: 'Hi', chatId: 'c1' }), 'null'), 'Hi')
  const huge = cardNotes(readItem({ kind: 'message', text: '😀'.repeat(MAX_NOTES_CHARS), chatId: 'c1' }), origin)
  assert.equal(isClipped(readItem({ kind: 'message', text: 'Hi', chatId: 'c1' }), origin), false)
  assert.equal(isClipped(readItem({ kind: 'message', text: 'a'.repeat(MAX_NOTES_CHARS), chatId: 'c1' }), origin), true)
  assert.ok(huge.length <= MAX_NOTES_CHARS && huge.endsWith('/shell/?chat=c1') && !/[\ud800-\udbff]…/u.test(huge))
})

test('the board offered first is the last one opened, unless a card cannot go there', () => {
  const boards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  const viewer = { role: 'viewer' }
  assert.equal(defaultBoardId(boards, {}, 'b', true), 'b')
  assert.equal(defaultBoardId(boards, { b: viewer }, 'b', true), 'a')
  assert.equal(defaultBoardId(boards, { a: { role: 'editor' } }, null, false), 'b')
  assert.equal(defaultBoardId([], {}, 'b', true), null)
})

test('open intents name a board or a card, and nothing else', () => {
  assert.deepEqual(parseOpenIntent(openIntent('b1', 'c1')), { boardId: 'b1', cardId: 'c1' })
  assert.deepEqual(parseOpenIntent(openIntent('b1')), { boardId: 'b1', cardId: null })
  assert.equal(parseOpenIntent('card:b1:../x'), null)
  assert.equal(parseOpenIntent('mention:abc:c1'), null)
})
