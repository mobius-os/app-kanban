// "Make a card", opened from a chat reply or a chat's menu in the sidebar.
// Nothing is written until the owner presses the button; the card is written by
// cardFromChat.js the way the board writes one.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CSS } from '../theme.js'
import { boardAccess } from '../domain.js'
import { createBoardRepository } from '../boardRepository.js'
import { loadUi, migrateLegacy, seedFirstBoard, uid } from '../storage.js'
import { recoverMemberships } from '../sync.js'
import { addCardOperation, cardNotes, defaultBoardId, isClipped, openIntent, readItem, suggestTitle, writeCard } from '../cardFromChat.js'

const NOTES_SAY = {
  message: 'Description: the whole reply',
  chat: 'Description: a link to this chat',
}

function useOnline() {
  const [online, setOnline] = useState(() => window.mobius?.online !== false)
  useEffect(() => {
    const unsubscribe = window.mobius?.onOnlineChange?.(setOnline)
    return () => { try { unsubscribe?.() } catch {} }
  }, [])
  return online
}

// The lists of one board, read from its authority (a shared board's host).
function useLists(boardId, attempt) {
  const [lists, setLists] = useState({ boardId: null, columns: null, failed: false })
  useEffect(() => {
    if (!boardId) return undefined
    let alive = true
    setLists({ boardId, columns: null, failed: false })
    createBoardRepository({ storage: window.mobius.storage }).read(boardId)
      .then(state => alive && setLists({ boardId, columns: state.doc.columns.map(({ id, name }) => ({ id, name })), failed: false }))
      .catch(() => alive && setLists({ boardId, columns: null, failed: true }))
    return () => { alive = false }
  }, [boardId, attempt])
  return lists.boardId === boardId ? lists : { boardId, columns: null, failed: false }
}

// `readBoardDirectory` lists boards exactly as the app's home does (index.jsx).
export default function MakeCard({ appId, session, readBoardDirectory }) {
  const item = useMemo(() => readItem(session.data?.data?.item), [session])
  const online = useOnline()
  const root = useRef(null)
  const openButton = useRef(null)
  const cardId = useRef(uid())
  const busy = useRef(false)
  const [directory, setDirectory] = useState(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [boardId, setBoardId] = useState(null)
  const [columnId, setColumnId] = useState(null)
  const [title, setTitle] = useState(() => suggestTitle(item))
  const [phase, setPhase] = useState({ kind: 'form' })
  const lists = useLists(boardId, attempt)

  const report = useCallback(extra => {
    if (root.current) session.setState({ view: { height: Math.ceil(root.current.offsetHeight), active: false, ...extra } })
  }, [session])
  useLayoutEffect(() => {
    report()
    const observer = new ResizeObserver(() => report())
    observer.observe(root.current)
    return () => observer.disconnect()
  }, [report])
  const close = () => { if (!busy.current || phase.kind === 'done') report({ done: true }) }
  // The pressed button is gone once the card is made; the keyboard moves on.
  useEffect(() => { if (phase.kind === 'done') openButton.current?.focus() }, [phase.kind])

  const load = useCallback(async () => {
    setLoadFailed(false)
    try {
      const [{ listing, map, boards }, ui] = await Promise.all([readBoardDirectory(), loadUi()])
      const canStart = boards.length === 0 && listing.complete && listing.source === 'server'
      setDirectory({ boards, byBoard: map.byBoard, lastBoardId: ui.lastBoardId, canStart })
      setBoardId(current => boards.some(entry => entry.id === current) ? current : defaultBoardId(boards, map.byBoard, ui.lastBoardId, window.mobius?.online !== false))
    } catch {
      setLoadFailed(true)
    }
  }, [readBoardDirectory])
  useEffect(() => { load() }, [load, attempt])
  useEffect(() => {
    const columns = lists.columns
    if (columns) setColumnId(current => columns.some(column => column.id === current) ? current : columns[0]?.id || null)
  }, [lists.columns])

  const share = boardId ? directory?.byBoard[boardId] || null : null
  const access = boardAccess(share, online)
  const board = directory?.boards.find(entry => entry.id === boardId) || null
  const list = lists.columns?.find(column => column.id === columnId) || null
  const starting = Boolean(directory?.canStart)
  const ready = item && title.trim() && phase.kind !== 'saving' && (starting || (board && access.canWrite && list))

  const make = async event => {
    event.preventDefault()
    if (!ready || busy.current) return
    busy.current = true
    setPhase({ kind: 'saving' })
    try {
      let target = { boardId, boardTitle: board?.title, columnId, listName: list?.name, share }
      if (starting) {
        // As on the app's first launch: a joined board found now means this
        // owner is not without boards, so let them choose instead of seeding.
        await migrateLegacy()
        if (await recoverMemberships().catch(() => null)) { busy.current = false; setPhase({ kind: 'form' }); setAttempt(n => n + 1); return }
        const { listing, boards } = await readBoardDirectory()
        if (boards.length || !listing.complete || listing.source !== 'server') { busy.current = false; setPhase({ kind: 'form' }); setAttempt(n => n + 1); return }
        await seedFirstBoard()
        const { doc } = await createBoardRepository({ storage: window.mobius.storage }).read('welcome')
        target = { boardId: 'welcome', boardTitle: doc.title, columnId: doc.columns[0]?.id, listName: doc.columns[0]?.name, share: null }
      }
      const op = addCardOperation({ id: cardId.current, columnId: target.columnId, title: title.trim(), notes: cardNotes(item, window.location.origin) })
      const { status } = await writeCard(target.boardId, op, { share: target.share, online })
      window.mobius?.signal?.('item_created', { type: 'card' })
      setPhase({ kind: 'done', status, ...target })
    } catch (error) {
      // The card keeps its id, so trying again never makes a second one.
      busy.current = false
      // A board or list deleted meanwhile leaves the choice.
      if (['missing-board', 'missing-column'].includes(error?.code)) setAttempt(n => n + 1)
      setPhase({ kind: 'error', message: String(error?.message || 'The card could not be made.') })
    }
  }

  const open = cardTarget => {
    window.parent.postMessage({ type: 'moebius:open-app', appId: Number(appId) || appId,
      intent: openIntent(phase.boardId, cardTarget ? cardId.current : null) }, window.location.origin)
    close()
  }

  const closeButton = <button type="button" className="kb-btn kb-btn-quiet kb-mc-btn" onClick={close}>Close</button>
  let body
  if (!item) {
    body = <div className="kb-mc-actions"><p className="kb-mc-note">There is nothing here to make a card from.</p>{closeButton}</div>
  } else if (phase.kind === 'done') {
    body = <div className="kb-mc-actions">
      <button type="button" className="kb-btn kb-btn-primary kb-mc-btn" ref={openButton} onClick={() => open(true)}>Open card</button>
      <button type="button" className="kb-btn kb-mc-btn kb-mc-secondary" onClick={() => open(false)}>Open board</button>
      {closeButton}
    </div>
  } else if (loadFailed) {
    body = <div className="kb-mc-actions">
      <p className="kb-mc-note" role="alert">Your boards couldn’t be loaded.</p>
      <button type="button" className="kb-btn kb-mc-btn kb-mc-secondary" onClick={() => setAttempt(n => n + 1)}>Try again</button>
      {closeButton}
    </div>
  } else if (!directory) {
    body = <div className="kb-mc-actions"><p className="kb-mc-note"><span className="kb-loading-spinner kb-mc-spinner" aria-hidden="true" />Loading boards…</p>{closeButton}</div>
  } else {
    const noBoards = directory.boards.length === 0
    const viewOnly = !noBoards && !directory.boards.some(entry => boardAccess(directory.byBoard[entry.id] || null, online).canWrite)
    body = <form className="kb-mc-form" onSubmit={make}>
      <label className="kb-mc-field">
        <span className="kb-mc-label">Card title</span>
        <input className="kb-input kb-mc-input" value={title} maxLength={500} onChange={event => setTitle(event.target.value)}
          placeholder="Card title" disabled={phase.kind === 'saving'} />
      </label>
      {noBoards ? <p className="kb-mc-note">{starting ? 'You have no boards yet. This starts “My board”.' : 'No boards are available offline yet. Reconnect to load your boards.'}</p>
        : <div className="kb-mc-row">
          <label className="kb-mc-field">
            <span className="kb-mc-label">Board</span>
            <select className="kb-input kb-mc-input" value={boardId || ''} disabled={phase.kind === 'saving'}
              onChange={event => { setBoardId(event.target.value); setColumnId(null); setPhase({ kind: 'form' }) }}>
              {boardId ? null : <option value="">Choose a board</option>}
              {directory.boards.map(entry => {
                const why = boardAccess(directory.byBoard[entry.id] || null, online)
                return <option key={entry.id} value={entry.id} disabled={!why.canWrite}>
                  {entry.title}{why.canWrite ? '' : ` (${why.status.toLowerCase().replace(/ —.*$/u, '')})`}
                </option>
              })}
            </select>
          </label>
          <label className="kb-mc-field">
            <span className="kb-mc-label">List</span>
            <select className="kb-input kb-mc-input" value={columnId || ''} onChange={event => setColumnId(event.target.value)}
              disabled={!lists.columns?.length || phase.kind === 'saving'}>
              {lists.columns?.length ? lists.columns.map(column => <option key={column.id} value={column.id}>{column.name}</option>)
                : <option value="">{!boardId ? '—' : lists.failed ? 'Unavailable' : lists.columns ? 'No lists' : 'Loading…'}</option>}
            </select>
          </label>
        </div>}
      {viewOnly ? <p className="kb-mc-note">These boards are view only here, so a card can’t be added.</p> : null}
      {!viewOnly && board && !access.canWrite ? <p className="kb-mc-note">{access.status}.</p> : null}
      {boardId && lists.failed ? <p className="kb-mc-note" role="alert">This board couldn’t be read. <button type="button" className="kb-mc-link" onClick={() => setAttempt(n => n + 1)}>Try again</button></p> : null}
      {phase.kind === 'error' ? <p className="kb-mc-note kb-mc-error" role="alert">{phase.message}</p> : null}
      <div className="kb-mc-actions">
        <button type="submit" className="kb-btn kb-btn-primary kb-mc-btn" disabled={!ready}>{phase.kind === 'saving' ? 'Making…' : 'Make card'}</button>
        <button type="button" className="kb-btn kb-btn-quiet kb-mc-btn" onClick={close} disabled={phase.kind === 'saving'}>Cancel</button>
        <span className="kb-mc-note kb-mc-hint">{isClipped(item, window.location.origin) ? 'Description: the start of this reply, which is too long to fit whole' : NOTES_SAY[item.kind] || ''}</span>
      </div>
    </form>
  }

  return <div ref={root} className="kb-mc" onKeyDown={event => { if (event.key === 'Escape') close() }}>
    <style>{CSS}</style>
    {/* Always here, so a screen reader hears it change. */}
    <p className="kb-mc-status" role="status">
      {phase.kind !== 'done' ? null : phase.status === 'saved'
        ? <>Card added to <strong>{phase.boardTitle}</strong>{phase.listName ? <> · {phase.listName}</> : null}.</>
        : <>Card saved on this device. It joins <strong>{phase.boardTitle}</strong> when Kanban syncs.</>}
    </p>
    {body}
  </div>
}
