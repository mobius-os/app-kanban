import { configureSync as configureFixture } from '../sync.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

import { boardAccess } from '../domain.js'
import { applyBoardOp, cardMoveAnchor, hasCardCompletion } from '../operations.js'
import {
  applyPendingBoardOps,
  enqueuePendingBoardOp,
  readPendingBoardOps,
  readRecoveredBoardOps,
  replayPendingBoardOps,
} from '../pendingOps.js'
import { casMutate } from '../storage.js'
import { acceptSharedPoll, cacheSubscriptionIsAuthoritative, rememberSharedState } from '../sync.js'
import { createBoardRepository, replayOutcomeForBoardError } from '../boardRepository.js'
import { CSS } from '../theme.js'
import { allUiSource, readSource } from './ui-source.mjs'

function memoryStorage() {
  const values = new Map()
  return {
    async list(prefix) {
      return [...values.entries()]
        .filter(([path]) => path.startsWith(prefix))
        .map(([path, content]) => ({ path, name: path.split('/').at(-1), content: structuredClone(content) }))
    },
    async set(path, value) { values.set(path, structuredClone(value)) },
    async durableWrite(path, value) { values.set(path, structuredClone(value)) },
    async remove(path) { values.delete(path) },
  }
}

const boardDoc = () => ({
  v: 1,
  id: 'board',
  title: 'Board',
  createdAt: '2026-01-01T00:00:00.000Z',
  columns: [{ id: 'todo', name: 'To do', color: null, cardIds: ['a'] }],
  cards: {
    a: { id: 'a', title: 'A', notes: '', label: 'none', due: '', checklist: [], assignee: '' },
  },
})

test('a shared snapshot received during a canceled drag renders after the next version-only poll', async () => {
  // Exercise the Board effect itself, with only its IO and timers substituted.
  const source = readSource('ui/sync/useSharedBoardPoll.js')
  const start = source.indexOf('  // Shared boards: poll')
  const end = '}, [share, boardId, loadAttempt, publishAvailability])'
  const effect = source.slice(start, source.indexOf(end, start) + end.length)
  const polls = [
    { version: 1, doc: boardDoc() },
    { version: 2, doc: { ...boardDoc(), title: 'Collaborator edit' } },
    { version: 2 },
  ]
  const timers = []
  const rendered = []
  const share = { host: 'peer.example', oid: 'board', transport: 'kanban/1' }
  const boardRef = { current: null }
  const dragRef = { current: null }
  let cleanup
  const values = {
    useEffect: callback => { cleanup = callback() }, share, boardId: 'board', loadAttempt: 0,
    publishAvailability() {}, lastInteractionAtRef: { current: 0 },
    confirmedSharedRef: { current: null }, pollRenderedRef: { current: null },
    pendingEntriesRef: { current: [] }, pendingRef: { current: 0 },
    replayingRef: { current: false }, dragRef, boardRef,
    window: { mobius: { storage: { set: async () => {} } } },
    boardPath: () => 'boards/board.json',
    appVisible: () => true, onAppVisibilityChange: () => () => {},
    pullShared: async () => polls.shift(), acceptSharedPoll, applyPendingBoardOps,
    createSharedRefreshLifecycle: () => ({
      shouldContinue: () => true,
      refresh: async ({ pull, integrate }) => integrate(await pull()),
    }),
    sharedBoardPollDelay: () => 1,
    setTimeout: callback => { timers.push(callback); return timers.length },
    clearTimeout: () => {},
    setBoard: value => { boardRef.current = value; rendered.push(value.title) },
    setMembers: () => {}, setSyncNote: () => {}, memberRecords: () => null,
  }
  Function(...Object.keys(values), effect)(...Object.values(values))
  const nextPoll = async () => {
    await new Promise(resolve => setImmediate(resolve))
    const timer = timers.shift()
    assert.ok(timer, 'poll scheduled')
    timer()
    await new Promise(resolve => setImmediate(resolve))
  }
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(rendered, ['Board'])
  dragRef.current = { cardId: 'a' }
  await nextPoll()
  assert.deepEqual(rendered, ['Board'], 'drag suppresses rendering without losing confirmation')
  dragRef.current = null // pointer canceled or dropped outside: no board mutation
  await nextPoll()
  assert.deepEqual(rendered, ['Board', 'Collaborator edit'])
  cleanup?.()
})

for (const outcome of ['landed', 'rejected']) {
  test(`a card added while a queued change is being sent stays on screen (${outcome})`, async () => {
    const source = readSource('ui/sync/useBoardWrites.js')
    const hook = source.slice(source.indexOf('export function')).replace('export function', 'return function')
    const storage = memoryStorage()
    const card = id => ({ ...boardDoc().cards.a, id, title: id })
    const queued = await enqueuePendingBoardOp('board', { type: 'add-card', columnId: 'todo', card: card('offline') }, storage)
    let saved = boardDoc()
    let answer
    const replayHeld = new Promise(resolve => { answer = resolve })
    let first = true
    const repository = {
      async mutate(boardId, operation) {
        if (first) {
          first = false
          await replayHeld
          if (outcome === 'rejected') throw Object.assign(new Error('refused'), { code: 'rejected' })
        }
        saved = applyBoardOp(structuredClone(saved), operation)
        return { authority: 'private', doc: structuredClone(saved) }
      },
      read: async () => ({ authority: 'private', doc: structuredClone(saved) }),
    }
    const ref = current => ({ current })
    const drawn = []
    const store = {
      boardRef: ref(applyPendingBoardOps(saved, [queued])), shareRef: ref(null), onlineRef: ref(true), availabilityRef: ref({ kind: 'ready' }),
      writeChain: ref(Promise.resolve()), pendingRef: ref(0), pendingEntriesRef: ref([queued]), confirmedSharedRef: ref(null),
      replayingRef: ref(false), dragRef: ref(null), setBoard: doc => drawn.push(Object.keys(doc.cards)),
      setSyncNote() {}, setQueuedCount() {}, setRecoveredCount() {},
    }
    let retry
    const scope = {
      useCallback: callback => callback, useEffect: run => run(), window: { mobius: { online: true, storage } },
      applyPendingBoardOps, boardAccess, applyBoardOp, rememberSharedState,
      enqueuePendingBoardOp: (id, op) => enqueuePendingBoardOp(id, op, storage),
      replayPendingBoardOps: (id, mutate, options) => replayPendingBoardOps(id, mutate, { ...options, storage }),
      createBoardRepository: () => repository, getBoard: async () => structuredClone(saved),
      isRetryableBoardError: () => false, replayOutcomeForBoardError: error => ({ status: 'discarded', error }),
      setInterval: callback => { retry = callback },
    }
    const useBoardWrites = Function(...Object.keys(scope), hook)(...Object.values(scope))
    const { mutate } = useBoardWrites({ boardId: 'board', share: null, online: true, queuedCount: 1,
      noteActivity() {}, setSavedTick() {}, markSeenRef: ref(() => {}), store })
    await new Promise(resolve => setImmediate(resolve))

    assert.equal(mutate({ type: 'add-card', columnId: 'todo', card: card('new') }), true)
    answer()
    for (let turn = 0; turn < 3; turn++) {
      await new Promise(resolve => setTimeout(resolve, 5))
      retry()
    }
    await store.writeChain.current
    assert.ok(drawn.every(cards => cards.includes('new')), `drawn: ${JSON.stringify(drawn)}`)
    const expected = outcome === 'landed' ? ['a', 'offline', 'new'] : ['a', 'new']
    assert.deepEqual(Object.keys(saved.cards), expected)
    assert.deepEqual(drawn.at(-1), expected, 'the board ends up complete')
  })
}

test('a board change read before an edit or drag never replaces what is on screen', async () => {
  const source = readSource('ui/sync/useBoardDocument.js')
  const start = source.indexOf('  useEffect(() => {\n    let unsub = null')
  const end = '}, [boardId, loadAttempt, publishAvailability])'
  const effect = source.slice(start, source.indexOf(end, start) + end.length)
  const settle = () => new Promise(resolve => setImmediate(resolve))

  // Delivers a change from elsewhere, runs `during` while its queue is being
  // read, and returns the title left on screen.
  const deliver = async during => {
    const values = {
      useEffect: callback => { callback() }, boardId: 'board', loadAttempt: 0, publishAvailability() {},
      shareRef: { current: null }, pendingRef: { current: 0 }, dragRef: { current: null },
      writeChain: { current: Promise.resolve() }, pendingEntriesRef: { current: [] },
      boardRef: { current: null }, availabilityRef: { current: { kind: 'loading' } },
      setBoard() {}, setQueuedCount() {}, window: {},
      getBoard: async () => ({ ...boardDoc(), title: 'Loaded' }), readPendingBoardOps: async () => [],
      applyPendingBoardOps, cacheSubscriptionIsAuthoritative,
      subscribeBoard: (id, callback) => { values.receive = callback },
    }
    Function(...Object.keys(values), effect)(...Object.values(values))
    await settle()
    const received = values.receive({ ...boardDoc(), title: 'Change from elsewhere' })
    during?.(values)
    await received
    return values.boardRef.current.title
  }
  const edit = values => {
    values.boardRef.current = { ...values.boardRef.current, title: 'My edit' }
    values.pendingRef.current += 1
    values.writeChain.current = Promise.resolve()
  }

  assert.equal(await deliver(), 'Change from elsewhere')
  assert.equal(await deliver(edit), 'My edit')
  assert.equal(await deliver(values => { edit(values); values.pendingRef.current -= 1 }), 'My edit', 'even if the edit is already saved')
  assert.equal(await deliver(values => { values.dragRef.current = {} }), 'Loaded')
})

test.afterEach(() => { delete globalThis.window })

test('the former browser queue migrates into per-operation app storage without losing intent', async () => {
  const appStorage = memoryStorage()
  const legacyValues = new Map([[
    'kanban:pending-board-ops:v1:board',
    JSON.stringify([{ id: 'legacy-1', op: { type: 'rename-board', title: 'Recovered' } }]),
  ]])
  globalThis.window = {
    localStorage: {
      getItem: key => legacyValues.get(key) ?? null,
      removeItem: key => legacyValues.delete(key),
    },
  }

  const migrated = await readPendingBoardOps('board', appStorage)
  assert.deepEqual(migrated, [
    { id: 'legacy-1', op: { type: 'rename-board', title: 'Recovered' } },
  ])
  assert.equal(legacyValues.has('kanban:pending-board-ops:v1:board'), false)
})

test('checklist text edits apply and trim through the shared operation', () => {
  const doc = boardDoc()
  doc.cards.a.checklist = [{ id: 'item', text: 'Old text', done: false }]
  applyBoardOp(doc, { type: 'update-checklist-item', cardId: 'a', itemId: 'item', text: '  New text  ' })
  assert.equal(doc.cards.a.checklist[0].text, 'New text')
})

test('card completion accepts any link, or none, without duplicating notes', () => {
  const doc = boardDoc()
  doc.columns.push({ id: 'done', name: 'Done', color: null, cardIds: [] })
  doc.cards.b = { id: 'b', title: 'B', notes: '', label: 'none', due: '', checklist: [], assignee: '' }
  doc.columns[0].cardIds.push('b')
  const booking = { type: 'complete-card', cardId: 'a', summary: 'Booked the table', link: 'https://example.com/booking/42' }
  applyBoardOp(doc, booking)
  applyBoardOp(doc, booking)
  assert.equal(doc.cards.a.notes.match(/^Link: https:\/\/example\.com\/booking\/42$/gmu).length, 1)
  assert.doesNotMatch(doc.cards.a.notes, /^PR:/mu)
  assert.equal(hasCardCompletion(doc.cards.a.notes, booking.link), true)

  const plain = { type: 'complete-card', cardId: 'b', summary: 'Sent the invitations' }
  applyBoardOp(doc, plain)
  applyBoardOp(doc, plain)
  assert.equal(doc.cards.b.notes, '✅ Done — Sent the invitations')
  assert.equal(hasCardCompletion(doc.cards.b.notes, '', plain.summary), true)
  assert.equal(hasCardCompletion(doc.cards.b.notes, '', 'Something else'), false)
  assert.deepEqual(doc.columns.at(-1).cardIds, ['a', 'b'])
})

test('card completion preserves fresh notes, uses an exact marker, and moves atomically', () => {
  const doc = boardDoc()
  doc.columns.push({ id: 'done', name: 'Done', color: null, cardIds: [] })
  doc.cards.a.notes = [
    'Collaborator note added after discovery',
    'Reference: https://github.com/mobius-os/app-kanban/pull/19',
    '✅ Done — A different change\nPR: https://github.com/mobius-os/app-kanban/pull/190',
  ].join('\n\n')

  const op = {
    type: 'complete-card', cardId: 'a', summary: 'Shipped the exact task',
    prUrl: 'https://github.com/mobius-os/app-kanban/pull/19',
  }
  applyBoardOp(doc, op)
  doc.cards.later = { id: 'later', title: 'Later' }
  doc.columns[1].cardIds.push('later')
  applyBoardOp(doc, op)

  assert.match(doc.cards.a.notes, /Collaborator note added after discovery/)
  assert.equal(doc.cards.a.notes.match(/PR: https:\/\/github\.com\/mobius-os\/app-kanban\/pull\/19$/gmu).length, 1)
  assert.equal(hasCardCompletion(doc.cards.a.notes, op.prUrl), true)
  assert.deepEqual(doc.columns[0].cardIds, [])
  assert.deepEqual(doc.columns[1].cardIds, ['a', 'later'])
})

test('offline reconnect conflict rebases every queued operation or retains an explicit failure', async () => {
  const uiStorage = memoryStorage()
  await enqueuePendingBoardOp('board', {
    type: 'add-card',
    columnId: 'todo',
    card: { id: 'b', title: 'B', notes: '', label: 'none', due: '', checklist: [], assignee: '' },
  }, uiStorage)
  await enqueuePendingBoardOp('board', {
    type: 'update-card', cardId: 'a', patch: { title: 'A edited offline' },
  }, uiStorage)

  let server = boardDoc()
  let version = 1
  let firstWrite = true
  globalThis.window = { mobius: { storage: {
    async getWithVersion() {
      return { value: structuredClone(server), version: `v${version}` }
    },
    async durableWrite(_path, value, options) {
      assert.equal(options.ifMatch, `v${version}`)
      if (firstWrite) {
        firstWrite = false
        server.cards.concurrent = { id: 'concurrent', title: 'Concurrent', due: '', checklist: [], assignee: '' }
        server.columns[0].cardIds.unshift('concurrent')
        version += 1
        throw Object.assign(new Error('conflict'), { code: 'conflict' })
      }
      server = structuredClone(value)
      version += 1
      return { synced: true }
    },
  } } }

  const result = await replayPendingBoardOps(
    'board',
    async op => ({ status: 'landed', doc: await casMutate('board', doc => applyBoardOp(doc, op)) }),
    { storage: uiStorage },
  )
  assert.equal(result.ok, true)
  assert.deepEqual(await readPendingBoardOps('board', uiStorage), [])
  assert.equal(server.cards.a.title, 'A edited offline')
  assert.equal(server.cards.b.title, 'B')
  assert.equal(server.cards.concurrent.title, 'Concurrent')
  assert.deepEqual(server.columns[0].cardIds, ['concurrent', 'a', 'b'])
})

test('terminal queued operations are archived without blocking later changes', async () => {
  const uiStorage = memoryStorage()
  await enqueuePendingBoardOp('board', { type: 'update-card', cardId: 'gone', patch: { title: 'Gone' } }, uiStorage)
  await enqueuePendingBoardOp('board', { type: 'update-card', cardId: 'a', patch: { title: 'Landed' } }, uiStorage)
  const discarded = []
  const result = await replayPendingBoardOps('board', async op => {
    if (op.cardId === 'gone') return { status: 'discarded', error: new Error('Card no longer exists.') }
    const doc = boardDoc()
    applyBoardOp(doc, op)
    return { status: 'landed', doc }
  }, { storage: uiStorage, onDiscarded: error => discarded.push(error.message) })
  assert.equal(result.ok, true)
  assert.equal(result.discarded, 1)
  assert.equal((await readRecoveredBoardOps('board', uiStorage))[0].op.patch.title, 'Gone')
  assert.deepEqual(discarded, ['Card no longer exists.'])
  assert.equal(result.doc.cards.a.title, 'Landed')
  assert.deepEqual(await readPendingBoardOps('board', uiStorage), [])
})

test('malformed authority metadata retains durable queued intent for repair', async () => {
  const queueStorage = memoryStorage()
  const op = { type: 'update-card', cardId: 'a', patch: { title: 'Keep me' } }
  await enqueuePendingBoardOp('board', op, queueStorage)
  const repository = createBoardRepository({ storage: {
    async getWithVersion() { return { value: { byBoard: [] }, version: 'bad-map' } },
  } })
  const result = await replayPendingBoardOps('board', async pending => {
    try {
      return { status: 'landed', doc: (await repository.mutate('board', pending)).doc }
    } catch (error) {
      return replayOutcomeForBoardError(error)
    }
  }, { storage: queueStorage })
  assert.equal(result.ok, false)
  assert.equal(result.pending, 1)
  assert.deepEqual((await readPendingBoardOps('board', queueStorage))[0].op, op)
})

test('shared poll/write/subscription race keeps the versioned poll as sole authority', () => {
  const share = { oid: 'shared', transport: 'kanban/1', host: 'peer.example', role: 'editor' }
  const before = { title: 'Before' }
  const optimistic = { title: 'Optimistic' }
  const newest = { title: 'Authoritative v10' }
  let rendered = optimistic
  let cursor = 9
  let pending = 1

  // A newer poll resolves during the optimistic write. Its cursor advances even
  // though rendering is suppressed until the write settles.
  cursor = 10
  if (pending === 0) rendered = newest
  assert.equal(rendered, optimistic)

  // The shared write fails. The cursor must force a full re-pull, and an older
  // unversioned cache notification is not allowed to replace either authority.
  cursor = rememberSharedState(null, share, null)?.version ?? -1
  rendered = before
  assert.equal(cursor, -1)
  if (cacheSubscriptionIsAuthoritative(share)) rendered = { title: 'Old cache' }
  assert.equal(rendered, before)

  pending = 0
  if (pending === 0) rendered = newest
  assert.deepEqual(rendered, newest)
  assert.equal(cacheSubscriptionIsAuthoritative(null), true)
})

test('component-level viewer and keyboard contract gates writes, reorders, and manages modal focus', async () => {
  const mutationEntries = [
    'add-card', 'update-card', 'add-checklist-item', 'set-checklist-item',
    'delete-checklist-item', 'delete-card', 'move-card', 'add-column',
    'rename-column', 'delete-column', 'move-column', 'rename-board',
  ]
  let writes = 0
  for (const operation of mutationEntries) {
    if (boardAccess({ role: 'viewer' }, true).canWrite) writes += 1
    assert.equal(boardAccess({ role: 'viewer' }, true).canWrite, false, operation)
  }
  assert.equal(writes, 0)

  const doc = boardDoc()
  doc.cards.b = { id: 'b', title: 'B' }
  doc.cards.c = { id: 'c', title: 'C' }
  doc.columns[0].cardIds = ['a', 'b', 'c']
  const upAnchor = cardMoveAnchor(doc.columns[0].cardIds, 'b', -1)
  applyBoardOp(doc, { type: 'move-card', cardId: 'b', toColumnId: 'todo', beforeCardId: upAnchor })
  assert.deepEqual(doc.columns[0].cardIds, ['b', 'a', 'c'])
  applyBoardOp(doc, { type: 'move-card', cardId: 'b', toColumnId: 'todo', beforeCardId: 'vanished' })
  assert.deepEqual(doc.columns[0].cardIds, ['a', 'c', 'b'])

  const openSource = readSource('ui/card/OpenCard.jsx')
  const appSource = await readFile(new URL('../index.jsx', import.meta.url), 'utf8')
  const focusSource = await readFile(new URL('../ui/modalFocus.js', import.meta.url), 'utf8')
  const themeSource = CSS
  const inlineText = readSource('ui/card/InlineCardText.jsx')
  assert.match(readSource('ui/sync/useBoardWrites.js'), /if \(!boardAccess\(entry, onlineRef\.current\)\.canWrite\) return false/)
  const sheetSource = openSource.slice(openSource.indexOf('className="kb-card-toolbar"'))
  const inOrder = markers => markers.every((marker, index) => {
    const at = sheetSource.indexOf(marker)
    return at >= 0 && (index === 0 || sheetSource.indexOf(markers[index - 1]) < at)
  })
  const heading = sheetSource.slice(0, sheetSource.indexOf('<CardTitleEditor'))
  assert.match(heading, /\{openCardColumn && <StatusPill columns=\{board\.columns\} columnId=\{openCardColumn\.id\}/,
    'every card, new or saved, is headed by a status control showing its list')
  assert.match(heading, /\{isNewCard && <span className="kb-card-new-label">New card<\/span>\}/,
    'only a card that is being created also says New card')
  assert.equal(heading.match(/>New card</g).length, 1, 'New card is never the unconditional heading')
  assert.ok(inOrder(['<StatusPill', 'kb-card-close', '<CardTitleEditor', '<AssigneePicker', '<LabelChip', '<DueChip']),
    'the card header reads status then close; the details row reads assignee, label, then due date')
  assert.ok(inOrder(['<DescriptionSection', '<AttachmentsSection', '<ChecklistSection', '<PullRequestSection', '<CardFooter', '<CardComments', '<CardActivity']),
    'Home reads description, attachments, checklist, pull request, then delete; Comments and Activity follow as their own tabs')
  assert.equal(sheetSource.match(/<AssigneePicker/g).length, 1, 'one assignee control for every screen size')
  assert.equal(sheetSource.match(/<DueChip/g).length, 1, 'one due-date control for every screen size')
  assert.equal(sheetSource.match(/<StatusPill/g).length, 1, 'one status control for every screen size')
  assert.match(readSource('ui/card/CardFooter.jsx'), /className="kb-card-footer"/)
  assert.match(readSource('ui/card/CardTitleEditor.jsx'), /className="kb-title-display kb-editable-field"/)
  assert.match(readSource('ui/card/DescriptionSection.jsx'), /<LinkifiedText text=\{text\} \/>/)
  assert.match(inlineText, /contentEditable="plaintext-only"/)
  assert.match(inlineText, /role="textbox"[\s\S]*tabIndex=\{0\}/)
  assert.match(inlineText, /document\.activeElement === editorRef\.current[\s\S]*if \(!isFocused && !dirtyRef\.current\) renderText\(savedText\)/)
  assert.match(readSource('ui/card/DescriptionSection.jsx'), /label="Card description"[\s\S]*links/)
  assert.match(readSource('ui/lists/CardTile.jsx'), /className="kb-card-open"[^\n]*aria-label=/)
  assert.match(inlineText, /event\.key === 'Escape'[\s\S]*onCancel\?\.\(\)/)
  assert.match(themeSource, /\.kb-notes-display \{[^}]*flex: 0 0 auto;[^}]*max-height: none/)
  assert.match(inlineText, /data-modal-inline-editor/)
  assert.match(readSource('ui/card/useCardSession.js'), /setDraftCard\(\{ boardId, columnId: colId, card \}\)/)
  assert.match(openSource, /isDraftCard \? createDraftCard\(openCard_\.id, \{ title \}\) : updateCard\(openCard_\.id, \{ title \}\)/)
  assert.doesNotMatch(allUiSource(), /onCancel=\{\(\) => \{ mutate\(\{ type: 'delete-card'/)
  assert.match(readSource('ui/card/CardFooter.jsx'), /color="danger" size="sm" className="kb-delete-card"/)
  assert.match(openSource, /className="kb-iconbtn kb-card-close" aria-label="Close card"/)
  assert.doesNotMatch(heading, />Done</, 'closing a card is not labelled like the Done list')
  assert.doesNotMatch(allUiSource(), /kb-card-more-heading/)
  assert.doesNotMatch(allUiSource(), /<h3>Position<\/h3>/, 'cards reorder by drag and drop, not a Position section')
  assert.match(readSource('ui/card/StatusPill.jsx'), /role="menuitemradio"\s*aria-checked=\{column\.id === columnId\}/)
  assert.match(readSource('ui/card/AssigneePicker.jsx'), /function AssigneePicker/)
  assert.match(readSource('ui/card/AssigneePicker.jsx'), />Assign to me</)
  assert.match(readSource('ui/card/AssigneePicker.jsx'), /placeholder=\{share \? 'Search people…' : 'Search or enter a name…'\}/)
  // The board's own controls; the "Make a card" form a chat draws (ui/MakeCard.jsx) picks its board and list with plain selects.
  assert.doesNotMatch(allUiSource().replace(readSource('ui/MakeCard.jsx'), ''), /<select/)
  assert.match(readSource('ui/header/BoardHeader.jsx'), /<BoardPresence members=\{displayMembers\}/)
  assert.match(readSource('ui/share/ShareSheet.jsx'), /await onRefreshMembers\?\.\(\)/)
  // Board cards read like the open card: title, the start of the description, one attachment, then details.
  const tile = readSource('ui/lists/CardTile.jsx')
  assert.ok(['kb-card-title${', 'className="kb-card-notes"', '<CardTileAttachment', 'className="kb-card-meta"']
    .every((marker, index, markers) => tile.indexOf(marker) > (index ? tile.indexOf(markers[index - 1]) : -1)),
    'a board card reads title, description, attachment, then the details row')
  assert.match(readSource('ui/card/AttachmentsSection.jsx'), /Add attachment/)
  assert.match(openSource, /onPaste=\{attachFromPaste\}/)
  assert.match(readSource('ui/card/useCardAttachments.js'), /consumeAttachmentPaste/)
  assert.match(readSource('ui/card/useCardAttachments.js'), /MAX_CARD_ATTACHMENTS/)
  assert.match(readSource('ui/card/useCardAttachments.js'), /loadCardAttachment/)
  assert.match(themeSource, /\.kb-col-status \{[^}]*margin-right: 4px;/s)
  assert.match(appSource, /const INVITATION_POLL_MS = 30_000/)
  assert.match(appSource, /if \(!homeShown \|\| !visible \|\| !online\) return undefined/, 'invitations poll only on a visible, online home view')
  assert.match(focusSource, /event\.key === 'Escape'/)
  assert.match(focusSource, /closest\?\.\('\[data-modal-inline-editor\]'\)/)
  assert.match(focusSource, /event\.key !== 'Tab'/)
  assert.match(focusSource, /if \(!isTopmost\(\)\) return/)
  assert.match(focusSource, /opener\.focus\(\)/)
  assert.match(focusSource, /if \(!dialog\?\.contains\(document\.activeElement\)\) \{/, 'preserve autofocus in new-card editor instead of blurring it to mobile Done')
  assert.match(themeSource, /@media \(any-pointer: coarse\) \{\s*\.kb-status-pill::after \{[^}]*inset: -5px 0;/, 'a 36px button keeps a taller touch target')
  assert.match(themeSource, /\.kb-menu-trigger \{ width: 44px; height: 44px; \}/, 'the list menu keeps a 44px touch target on phones')
  assert.match(themeSource, /\.kb-input, \.kb-col-name \{ font-size: 16px; \}/)
  assert.match(themeSource, /\.kb-swatches \{ flex-wrap: nowrap; gap: 4px; overflow-x: auto;/)
  assert.match(themeSource, /\.kb-sheet \{[^}]*top: max\(8px, env\(safe-area-inset-top\)\)/s)
})

test.beforeEach(() => configureFixture('fixture', 1))

test('card-title links open directly and pull-request status stays informational', async () => {
  const homeSource = readSource('ui/card/OpenCard.jsx')
  const themeSource = CSS
  const storageSource = await readFile(new URL('../storage.js', import.meta.url), 'utf8')
  // The title area may start with the "changed" dot; the title itself stays a linkified title.
  assert.match(readSource('ui/lists/CardTile.jsx'), /kb-card-title[^]{0,260}?<LinkifiedText text=\{shownTitle\}/)
  assert.match(readSource('ui/lists/CardTile.jsx'), /if \(!e\.target\.closest\('a'\)\) onDragStart/)
  assert.match(readSource('ui/card/usePullStatuses.js'), /pullRequestStatus\(response\.status/)
  const partsSource = readSource('ui/card/PullRequestSection.jsx')
  assert.match(partsSource, /kb-pr-status/)
  assert.match(homeSource, /setPullStatusRefresh/)
  assert.match(partsSource, /function PullRequestSection/)
  assert.match(homeSource, /type: 'edit-pull-request'/)
  assert.match(partsSource, /Add pull request/)
  assert.match(storageSource, /pullRequestUrls/)
  assert.doesNotMatch(allUiSource(), /moveCard\(card\.id, done\.id, null\)/)
  assert.match(themeSource, /\.kb-pr-line/)
})

test('new cards expose details before a title and keep draft edits in the eventual add', async () => {
  const source = readSource('ui/card/useCardActions.js')
  const openSource = readSource('ui/card/OpenCard.jsx')
  const sheet = openSource.slice(openSource.indexOf('className="kb-card-toolbar"'))
  assert.doesNotMatch(sheet, /\{!isDraftCard && <>/, 'nothing on the card is held back until it is saved')
  for (const field of ['<DueChip', '<DescriptionSection', '<ChecklistSection', '<PullRequestSection', '<AttachmentsSection']) {
    assert.ok(sheet.includes(field), field + ' is visible for drafts')
  }
  assert.match(source, /applyBoardOp\(doc, operation\)/)
  assert.match(source, /card: \{ \.\.\.draft\.card, \.\.\.fields \}/)
  const draft = { columns: [], cards: { draft: { id: 'draft', title: '', checklist: [] } } }
  for (const op of [
    { type: 'update-card', patch: { notes: 'Details first', due: '2026-10-01' } },
    { type: 'add-checklist-item', item: { id: 'item', text: 'First step', done: false } },
    { type: 'set-checklist-item', itemId: 'item', done: true },
    { type: 'edit-pull-request', previousUrl: null, nextUrl: 'https://github.com/example/repo/pull/1' },
  ]) applyBoardOp(draft, { ...op, cardId: 'draft' })
  const board = { columns: [{ id: 'todo', cardIds: [] }], cards: {} }
  applyBoardOp(board, { type: 'add-card', columnId: 'todo', card: { ...draft.cards.draft, title: 'Title last' } })
  assert.equal(board.cards.draft.notes, 'Details first')
  assert.equal(board.cards.draft.due, '2026-10-01')
  assert.equal(board.cards.draft.checklist[0].done, true)
  assert.equal(board.cards.draft.pullRequestUrls.length, 1)
})

test('checklist text editors are not given checkbox dimensions', async () => {
  const source = CSS
  assert.match(source, /\.kb-check-toggle input\[type="checkbox"\] \{ width: 18px/)
  assert.doesNotMatch(source, /\.kb-check-toggle input\s*\{/)
})

test('existing card saves propagate acceptance to native editors', async () => {
  const source = readSource('ui/card/useCardActions.js')
  assert.match(source, /const updateCard = \(cardId, patch\) => \{\s*return mutateCard\(/)
})
