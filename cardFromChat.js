// "Make a card" from a chat reply or a chat's sidebar menu
// (mobius.json `contributes`, ui/MakeCard.jsx). What the shell hands over is
// untrusted text; the card is written exactly as the board writes one.
import { MAX_NOTES_CHARS } from './activity.js'
import { boardAccess, blankCard } from './domain.js'
import { boardError, createBoardRepository, isRetryableBoardError } from './boardRepository.js'
import { enqueuePendingBoardOp, readPendingBoardOps } from './pendingOps.js'

export const MAX_SUGGESTED_TITLE = 60
// Control and bidirectional-override characters never belong in a card.
const UNSAFE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu
const ID = /^[A-Za-z0-9_-]{1,128}$/u

export const plain = value => String(value ?? '').replace(/\r\n?/gu, '\n').replace(UNSAFE, '')
const safeId = value => (typeof value === 'string' || Number.isSafeInteger(value)) && ID.test(String(value)) ? String(value) : ''

// The shell's item as this component uses it, or null when it carries nothing
// to make a card from.
export function readItem(item) {
  if (!item || typeof item !== 'object') return null
  if (item.kind === 'message') {
    const text = plain(item.text).trim()
    return text ? { kind: item.kind, text, chatId: safeId(item.chatId) } : null
  }
  if (item.kind === 'chat') {
    const name = plain(item.name).replace(/\s+/gu, ' ').trim()
    return { kind: 'chat', name, id: safeId(item.id) }
  }
  return null
}

function shorten(text, max) {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/u, '')}…`
}

// A short title from the first sentence that says something, without the
// Markdown marks a reply's text can still start with.
export function suggestTitle(item) {
  if (!item) return ''
  if (!item.text) return shorten(item.name || '', MAX_SUGGESTED_TITLE)
  const line = item.text.split('\n')
    .map(row => row.replace(/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)]\s+|```\S*|\|)*/u, '').replace(/[*_`~]+/gu, '').replace(/\s+/gu, ' ').trim())
    .find(row => /[\p{L}\p{N}]/u.test(row)) || ''
  return shorten(line.replace(/^(.+?[.!?])\s.*$/u, '$1'), MAX_SUGGESTED_TITLE)
}

// A link back to the chat the card came from, on this Möbius.
function backLink(origin, item) {
  const chatId = item.chatId || (item.kind === 'chat' ? item.id : '')
  return chatId && /^https?:\/\/[^/\s]+$/u.test(String(origin || '')) ? `Chat: ${origin}/shell/?chat=${encodeURIComponent(chatId)}` : ''
}

const roomForText = link => MAX_NOTES_CHARS - (link ? link.length + 2 : 0)

// Whether the text is longer than a card's description can hold.
export const isClipped = (item, origin) => (item.text || '').length > roomForText(backLink(origin, item))

// The card's notes: the whole text, then the link back, within the longest
// description a board keeps.
export function cardNotes(item, origin) {
  if (!item) return ''
  const link = backLink(origin, item)
  const text = item.text || ''
  if (!text) return link
  const tail = link ? `\n\n${link}` : ''
  const room = roomForText(link)
  const body = text.length <= room ? text : `${text.slice(0, room - 1).replace(/[\ud800-\udbff]$/u, '')}…`
  return body + tail
}

// The board to offer first: the one last opened, when a card can go there,
// else the first that takes one.
export function defaultBoardId(boards, shareMap, lastBoardId, online) {
  const usable = boards.filter(board => boardAccess(shareMap[board.id] || null, online).canWrite)
  return (usable.find(board => board.id === lastBoardId) || usable[0])?.id || null
}

// A new card with this id, title and notes at the end of the list.
export const addCardOperation = ({ id, columnId, title, notes }) =>
  ({ type: 'add-card', columnId, card: blankCard(id, { title, notes }) })

// Writes `op` the way the board's own edits are written: through the board
// repository when its authority answers (activity, sharing, permissions),
// else into this board's durable queue, which the board replays when it next
// opens. Behind already-queued edits it queues too, so edits land in order.
// The card id makes the add idempotent: a retry or a replay never adds it twice.
// Resolves `{ status: 'saved' | 'queued' }`; throws a refusal.
export async function writeCard(boardId, op, { share = null, online = true, storage = globalThis.window?.mobius?.storage, request } = {}) {
  const access = boardAccess(share, online)
  if (!access.canWrite) throw boardError(share?.role === 'viewer' ? 'This shared board is read-only.' : 'Reconnect to add to a shared board.', 'read-only')
  const queue = async () => { await enqueuePendingBoardOp(boardId, op, storage); return { status: 'queued' } }
  if ((await readPendingBoardOps(boardId, storage)).length || (!share && !online)) return queue()
  try {
    await createBoardRepository({ storage, ...(request ? { request } : {}) }).mutate(boardId, op)
    return { status: 'saved' }
  } catch (error) {
    if (!isRetryableBoardError(error)) throw error
    return queue()
  }
}

// An intent that opens Kanban on a board, or on one of its cards.
export const openIntent = (boardId, cardId) => cardId ? `card:${boardId}:${cardId}` : `board:${boardId}`
const OPEN_INTENT = /^(?:board:([A-Za-z0-9_-]{1,128})|card:([A-Za-z0-9_-]{1,128}):([A-Za-z0-9_-]{1,128}))$/u
export function parseOpenIntent(intent) {
  const match = OPEN_INTENT.exec(String(intent || ''))
  if (!match) return null
  return match[1] ? { boardId: match[1], cardId: null } : { boardId: match[2], cardId: match[3] }
}
