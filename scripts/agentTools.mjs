#!/usr/bin/env node
// Kanban's two agent tools, list_boards and add_card. Only the service runs
// this (agent_tools.py), after checking that the request is a tool call: it
// passes the call on stdin and any uploaded files as open descriptors, with the
// service's own app token in the environment. Prints `{ status, body }`.
import { readSync } from 'node:fs'
import { MAX_NOTES_CHARS } from '../activity.js'
import { MAX_ATTACHMENT_BYTES } from '../attachments.js'
import { addCardOperation, openIntent, parseOpenIntent, plain } from '../cardFromChat.js'
import { attachBytes, MAX_FILE_NAME_CHARS } from './cardFiles.mjs'
import { createRequest, createStorage, openRepository, validId } from './platform.mjs'

// As long as the "Make a card" form allows.
const MAX_TITLE_CHARS = 500

const refusal = (status, detail) => Object.assign(new Error(detail), { refusal: { status, body: { detail } } })

// Refusals that left the board unchanged, in this tool's own words: a shared
// board's host is another person's Möbius, so its text is never passed on.
const REFUSALS = {
  'read-only': [403, 'This shared board is read-only for this Möbius, so no card was added.'],
  'delegated-action': [403, 'A helper agent cannot change a shared board, so no card was added.'],
  'missing-board': [404, 'There is no board with this boardId. Use list_boards to see the boards.'],
  'missing-column': [404, 'This board has no list with this columnId. Use list_boards to see its lists.'],
  'publication-pending': [409, 'Sharing this board is not finished yet, so no card was added. Try again later.'],
  'migration-required': [409, 'This shared board needs a new invitation from its host, so no card was added.'],
  'membership-unavailable': [409, 'This Möbius is no longer a member of this shared board, so no card was added.'],
  'board-too-large': [413, 'This shared board is full, so no card was added.'],
}

const shellPath = (appId, boardId, cardId) => {
  const intent = openIntent(boardId, cardId)
  return `/shell/?app=${appId}${parseOpenIntent(intent) ? `&intent=${intent}` : ''}`
}

async function listBoards({ repository }) {
  const boards = await repository.list()
  return { boards: await Promise.all(boards.map(async board => {
    if (board.status === 'unavailable') return { id: board.id, status: 'unavailable' }
    const shared = board.authority === 'shared'
    const canAddCards = !shared || (await repository.authority(board.id))?.role === 'editor'
    return { id: board.id, title: board.title, status: 'ok', shared, canAddCards, columns: board.columns }
  })) }
}

function readCard({ boardId, columnId, title, notes = '', ...others }) {
  const unknown = Object.keys(others)
  if (unknown.length) throw refusal(400, 'add_card takes only boardId, columnId, title, notes, files and requestId.')
  if (!validId(boardId)) throw refusal(400, 'boardId must be a board id from list_boards.')
  if (!validId(columnId)) throw refusal(400, 'columnId must be a list id from list_boards.')
  if (typeof title !== 'string') throw refusal(400, 'title must be text.')
  if (typeof notes !== 'string') throw refusal(400, 'notes must be text.')
  const card = { boardId, columnId, title: plain(title).replace(/\s+/gu, ' ').trim(), notes: plain(notes).trim() }
  if (!card.title) throw refusal(400, 'title must not be empty.')
  if (card.title.length > MAX_TITLE_CHARS) throw refusal(400, `title can be at most ${MAX_TITLE_CHARS} characters.`)
  if (card.notes.length > MAX_NOTES_CHARS) throw refusal(400, `notes can be at most ${MAX_NOTES_CHARS} characters.`)
  return card
}

// The file's bytes, or null when it is larger than a card's file may be.
function readUpload(fd) {
  const bytes = Buffer.alloc(MAX_ATTACHMENT_BYTES + 1)
  let size = 0
  while (size < bytes.length) {
    const read = readSync(fd, bytes, size, bytes.length - size, null)
    if (!read) break
    size += read
  }
  return size > MAX_ATTACHMENT_BYTES ? null : bytes.subarray(0, size)
}

async function attachUpload(kanban, boardId, cardId, { name, id, fd, reason }) {
  if (reason) return reason
  const bytes = readUpload(fd)
  if (!bytes) return 'This file is larger than 5 MB.'
  if (!bytes.length) return 'This file is empty.'
  try {
    await attachBytes(kanban, { boardId, cardId, id, name: plain(name).slice(0, MAX_FILE_NAME_CHARS), bytes })
    return null
  } catch {
    return 'Kanban could not save this file on the card.'
  }
}

async function addCard(kanban, { arguments: args, cardId, files }) {
  const { boardId, columnId, title, notes } = readCard(args)
  const op = addCardOperation({ id: cardId, columnId, title, notes })
  let saved
  try {
    saved = await kanban.repository.mutate(boardId, op)
  } catch (error) {
    if (Object.hasOwn(REFUSALS, error?.code)) throw refusal(...REFUSALS[error.code])
    throw error
  }
  const card = saved.doc.cards[cardId]
  const column = saved.doc.columns.find(item => item.cardIds.includes(cardId))
  if (!card || !column) throw new Error('The card was not confirmed.')
  const attachedFiles = []
  const failedFiles = []
  // One at a time: each file joins the card as the one before it left it.
  for (const file of files) {
    const reason = await attachUpload(kanban, boardId, cardId, file)
    if (reason) failedFiles.push({ name: file.name, reason })
    else attachedFiles.push(file.name)
  }
  return {
    status: card.createdAt === op.card.createdAt ? 'saved' : 'already-saved',
    card: { id: cardId, title: card.title },
    board: { id: boardId, title: saved.doc.title, shared: saved.authority === 'shared' },
    column: { id: column.id, name: column.name },
    path: shellPath(kanban.appId, boardId, cardId),
    attachedFiles, failedFiles,
  }
}

async function openKanban() {
  const { API_BASE_URL: base, APP_TOKEN: token, APP_ID } = process.env
  const appId = Number(APP_ID)
  const send = createRequest(base, token)
  // A shared board's history says when an agent made an edit. These requests
  // carry the app's token, like the board screen's, so they say it themselves.
  const request = (path, options) => send(path.includes('/service/boards/')
    ? `${path}${path.includes('?') ? '&' : '?'}via=agent` : path, options)
  const storage = createStorage(request, appId)
  return { appId, request, storage, repository: await openRepository({ request, storage, token, appId }) }
}

async function run() {
  let raw = ''
  for await (const chunk of process.stdin) raw += chunk
  const call = JSON.parse(raw)
  if (call.tool === 'list_boards') {
    if (Object.keys(call.arguments).length) throw refusal(400, 'list_boards takes no input.')
    return listBoards(await openKanban())
  }
  readCard(call.arguments) // Refused before anything is contacted.
  return addCard(await openKanban(), call)
}

let result
try {
  result = { status: 200, body: await run() }
} catch (error) {
  // Any other failure may hold a server's or a peer's words, so it is not
  // described; agent_tools.py answers for a call without a result.
  result = error.refusal || null
}
console.log(JSON.stringify(result))
