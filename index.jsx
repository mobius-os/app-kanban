import { useEffect, useRef, useState, useCallback } from 'react'
import { Alert, AppShell, Button, ErrorState, LoadingState } from '@mobius/ui'
import { CSS } from './theme.js'
import { listBoards, listBoardsWithStatus, includeSharedBoards, createBoard, loadUi, migrateLegacy, saveLastBoardId, seedFirstBoard } from './storage.js'
import { deleteBoard, resumeBoardCleanups } from './boardDeletion.js'
import { configureSync, recoverMemberships, loadShareMap, listInvitations, acceptInvitation, joinWithInvite, declineInvitation, leaveBoard, deleteSharedObject, removeShareEntry } from './sync.js'
import { sharingFromBoards } from './publication.js'
import { createBoardLoadCoordinator } from './request-guard.js'
import { appVisible, onAppVisibilityChange } from './visibility.js'
import { parseMentionIntent } from './comments.js'
import { parseOpenIntent } from './cardFromChat.js'
import Home from './ui/Home.jsx'
import Board from './ui/Board.jsx'
import MakeCard from './ui/MakeCard.jsx'

// Invitations only render on the home view and arrive rarely, so they are
// fetched on entering home and then at this slow cadence while it stays shown.
const INVITATION_POLL_MS = 30_000
const NO_BOARDS = []

function sameInvitations(left, right) {
  return left === right || JSON.stringify(left) === JSON.stringify(right)
}

// Boards plus the sharing details that make joined boards discoverable even
// before their local copy exists.
async function readBoardDirectory() {
  const [listing, loadedMap] = await Promise.all([listBoardsWithStatus(), loadShareMap()])
  const map = sharingFromBoards(listing.boards, loadedMap)
  return { listing, map, boards: includeSharedBoards(listing.boards, map) }
}

// Finish what a board deleted before a reload, a closed frame or while
// offline still owes; its tile is gone, so nothing else would retry it. That
// can also bring a board back, when the server refuses its delete.
async function resumeCleanups(refresh) {
  const owed = await resumeBoardCleanups().catch(e => {
    window.mobius?.signal?.('error', { message: String(e?.message || e), source: 'delete-board' })
    return true
  })
  if (owed) refresh()
}

function useAppVisible() {
  const [visible, setVisible] = useState(appVisible)
  useEffect(() => {
    setVisible(appVisible())
    return onAppVisibilityChange(setVisible)
  }, [])
  return visible
}

const LoadingBoards = () => <LoadingState className="kb-loading" label="Loading boards…" />

// With boards on screen a failed refresh is a message above them; without any
// it is the whole view.
function BoardsLoadError({ hasBoards, onRetry }) {
  const title = 'Boards couldn’t be loaded'
  if (!hasBoards) return <ErrorState className="kb-load-error" title={title} onRetry={onRetry}>We couldn’t read your boards. Try again to load them.</ErrorState>
  return <Alert className="kb-load-error" tone="danger" title={title} actions={<Button size="sm" onClick={onRetry}>Try again</Button>}>
    Your last loaded boards are still here. Try refreshing the list.
  </Alert>
}

// A component the app adds to Möbius's screens (mobius.json `contributes`)
// is drawn by this same module in its own frame.
export const appBlockSessions = true

export default function App({ appId, token, blockSession }) {
  configureSync(token, appId)
  if (blockSession?.features?.includes('component-v1')) {
    return <MakeCard appId={appId} session={blockSession} readBoardDirectory={readBoardDirectory} />
  }
  return <Kanban appId={appId} token={token} />
}

function Kanban({ appId, token }) {
  const [boards, setBoards] = useState(null)
  const [shareMap, setShareMap] = useState({ byBoard: {} })
  const [invitations, setInvitations] = useState([])
  const [openId, setOpenId] = useState(null)
  const [resolved, setResolved] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [directoryUnavailable, setDirectoryUnavailable] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [online, setOnline] = useState(() => window.mobius?.online !== false)
  // A tapped mention notification: its board and card, until the boards are known.
  const [mentionTarget, setMentionTarget] = useState(null)
  const [cardRequest, setCardRequest] = useState(null)
  const [openTarget, setOpenTarget] = useState(null)
  const visible = useAppVisible()
  const navRef = useRef(null)
  // The current history entry owns its board destination independently from
  // the visible route. Back can show the gallery without destroying the
  // destination that Forward must restore; switching boards updates that same
  // entry in place.
  const boardEntryDestinationRef = useRef(null)
  const navigationIntentRef = useRef(0)
  const readySignalled = useRef(false)
  const boardLoadCoordinatorRef = useRef(null)
  if (!boardLoadCoordinatorRef.current) boardLoadCoordinatorRef.current = createBoardLoadCoordinator()

  const refreshInvitations = useCallback(async () => {
    try {
      const next = await listInvitations()
      setInvitations(current => sameInvitations(current, next) ? current : next)
      return next
    } catch {
      // Invitations are additive UI: a temporary federation failure must not
      // disturb local boards or erase an invitation already on screen.
      return null
    }
  }, [])

  const refresh = useCallback(async () => {
    const isCurrent = boardLoadCoordinatorRef.current.beginRefresh()
    if (!isCurrent) return null
    try {
      const { listing, map, boards: b } = await readBoardDirectory()
      if (!isCurrent()) return null
      setBoards(b)
      setLoadError(false)
      setDirectoryUnavailable(!listing.complete && b.length === 0)
      setShareMap(map)
      setResolved(true)
      if (!readySignalled.current) {
        readySignalled.current = true
        window.mobius?.signal?.('app_ready', { item_count: b.length })
      }
      return b
    } catch (e) {
      if (!isCurrent()) return null
      setLoadError(true)
      setResolved(true)
      window.mobius?.signal?.('error', { message: String(e?.message || e), source: 'list' })
      return null
    }
  }, [])

  useEffect(() => {
    const isCurrent = boardLoadCoordinatorRef.current.beginStartup()
    // Membership recovery asks the sharing service about joins and hosted
    // boards that never reached the local share map. Saved boards and sharing
    // details already describe the usual launch, so recovery runs alongside
    // the listing and blocks only when the launch cannot be decided without it.
    // It resolves true when it changed the share map, false when it completed
    // without a change, and null when it could not run.
    const recovery = recoverMemberships().catch(error => {
      window.mobius?.signal?.('error', {source:'membership-recovery',message:String(error?.message || error)})
      return null
    })
    resumeCleanups(refresh)
    ;(async () => {
      try {
        await migrateLegacy()
        if (!isCurrent()) return
        let [directory, ui] = await Promise.all([readBoardDirectory(), loadUi()])
        if (!isCurrent()) return
        const lastBoardMissing = Boolean(ui.lastBoardId) && !directory.boards.some(board => board.id === ui.lastBoardId)
        let recoveryCompleted = false
        if (directory.boards.length === 0 || lastBoardMissing) {
          // A recovered membership may be the board to reopen, or the reason
          // this instance is not actually empty and must not be seeded.
          const recovered = await recovery
          recoveryCompleted = recovered !== null
          if (recovered) directory = await readBoardDirectory()
          if (!isCurrent()) return
        } else {
          // refresh() is queued behind this startup and guarded by the same
          // coordinator, so a late recovery cannot overwrite a newer listing.
          recovery.then(changed => { if (changed) void refresh() })
        }
        const { listing: boardListing, map } = directory
        let b = directory.boards
        setDirectoryUnavailable(!boardListing.complete && b.length === 0)
        // Seed only after a current server-authoritative empty listing. A cold
        // or cached offline empty result may be missing boards created elsewhere.
        if (b.length === 0 && boardListing.complete && boardListing.source === 'server') {
          await seedFirstBoard()
          if (!isCurrent()) return
          b = await listBoards()
          if (!isCurrent()) return
        }
        setBoards(b)
        setLoadError(false)
        setShareMap(map)
        if (ui.lastBoardId && b.some(board => board.id === ui.lastBoardId)) {
          // This is intentionally plain state, not nav.open: system Back from
          // the launch board must leave the app rather than reveal home.
          setOpenId(ui.lastBoardId)
          boardEntryDestinationRef.current = ui.lastBoardId
          saveLastBoardId(ui.lastBoardId).catch(() => {})
        } else if (ui.lastBoardId && recoveryCompleted && boardListing.complete && boardListing.source === 'server') {
          // The saved board is gone (deleted or left elsewhere). Forget it so
          // later launches do not wait on recovery looking for it again.
          saveLastBoardId(null).catch(() => {})
        }
        if (!readySignalled.current) {
          readySignalled.current = true
          window.mobius?.signal?.('app_ready', { item_count: b.length })
        }
      } catch (e) {
        if (!isCurrent()) return
        setLoadError(true)
        setDirectoryUnavailable(window.mobius?.online === false && boards === null)
        window.mobius?.signal?.('error', { message: String(e?.message || e), source: 'initial-load' })
      } finally {
        // The loading root remains the only rendered view until the launch
        // destination has been decided, preventing a home-gallery flash.
        if (isCurrent()) {
          setResolved(true)
          if (boardLoadCoordinatorRef.current.finishStartup()) void refresh()
        }
      }
    })()
    let wasOnline = window.mobius?.online !== false
    const updateOnlineStatus = (next) => {
      setOnline(next)
      if (next && !wasOnline) { refresh(); resumeCleanups(refresh) }
      wasOnline = next
    }
    const unsubscribeOnline = typeof window.mobius?.onOnlineChange === 'function'
      ? window.mobius.onOnlineChange(updateOnlineStatus)
      : null
    let t = null
    if (!unsubscribeOnline) {
      t = setInterval(() => {
        const next = window.mobius?.online !== false
        updateOnlineStatus(next)
      }, 3000)
    }
    return () => {
      try { unsubscribeOnline?.() } catch {}
      if (t) clearInterval(t)
    }
  }, [refresh, loadAttempt])

  const homeShown = resolved && !openId && boards !== null
  useEffect(() => {
    if (!homeShown || !visible || !online) return undefined
    refreshInvitations()
    const timer = setInterval(refreshInvitations, INVITATION_POLL_MS)
    return () => clearInterval(timer)
  }, [homeShown, visible, online, refreshInvitations])

  const showBoard = useCallback(id => {
    navigationIntentRef.current += 1
    boardEntryDestinationRef.current = id
    setOpenId(id)
    saveLastBoardId(id).catch(e => {
      window.mobius?.signal?.('error', { message: String(e?.message || e), source: 'save-ui' })
    })
  }, [])

  const showHome = useCallback(async () => {
    const intent = ++navigationIntentRef.current
    try {
      await saveLastBoardId(null)
    } catch (e) {
      window.mobius?.signal?.('error', { message: String(e?.message || e), source: 'save-ui' })
    }
    // A slow preference write must not visually rewind a newer Back/Forward
    // decision. saveLastBoardId serializes the durable choices separately;
    // this guard owns only which destination is still current in this frame.
    if (navigationIntentRef.current !== intent) return false
    setOpenId(null)
    refresh()
    return true
  }, [refresh])

  const closeBoard = useCallback(async () => {
    if (navRef.current) {
      // This board was entered from home; closing its sentinel reveals that
      // same home entry without adding another history item.
      navRef.current.close()
      navRef.current = null
      await showHome()
      return
    }

    const previousId = openId
    const nav = window.mobius?.nav
    if (!previousId || !nav?.open) {
      await showHome()
      return
    }

    // Home entered from a direct launch board gets its own sentinel, so Back
    // can return to that board while system Back on the launch board itself
    // still leaves the app normally.
    let handle = null
    handle = nav.open('kanban-home', {
      onBack: () => { navRef.current = null; showBoard(previousId) },
      onForward: () => { navRef.current = handle; void showHome() },
    })
    navRef.current = handle
    const { status } = await handle.outcome
    if (navRef.current !== handle) { handle.close(); return }
    if (status !== 'owned') { navRef.current = null; return }
    await showHome()
  }, [openId, showBoard, showHome])

  const openBoard = useCallback(async id => {
    const nav = window.mobius?.nav
    if (!nav?.open) { showBoard(id); return } // degraded/legacy mount: plain state nav
    navRef.current?.close()
    let handle = null
    handle = nav.open('kanban-board', {
      onBack: () => { navRef.current = null; void showHome() },
      onForward: () => {
        navRef.current = handle
        if (boardEntryDestinationRef.current) showBoard(boardEntryDestinationRef.current)
      },
    })
    navRef.current = handle
    const { status } = await handle.outcome
    if (navRef.current !== handle) { handle.close(); return }
    if (status !== 'owned') { navRef.current = null; return }
    showBoard(id)
  }, [showBoard, showHome])

  useEffect(() => {
    const onIntent = event => {
      if (event.source !== window.parent || event.data?.type !== 'moebius:app-intent') return
      const target = parseMentionIntent(event.data.intent)
      if (target) setMentionTarget(target)
      const opened = parseOpenIntent(event.data.intent)
      if (opened) { setOpenTarget(opened); refresh() }
    }
    window.addEventListener('message', onIntent)
    return () => window.removeEventListener('message', onIntent)
  }, [refresh])
  useEffect(() => {
    if (!mentionTarget || !resolved) return
    const boardId = Object.keys(shareMap.byBoard).find(id => shareMap.byBoard[id]?.oid === mentionTarget.oid)
    if (!boardId) return
    setMentionTarget(null)
    setCardRequest({ boardId, cardId: mentionTarget.cardId })
    if (openId !== boardId) openBoard(boardId)
  }, [mentionTarget, resolved, shareMap, openId, openBoard])
  // "Open card" or "Open board" after making a card from a chat.
  useEffect(() => {
    if (!openTarget || !resolved || !boards?.some(board => board.id === openTarget.boardId)) return
    setOpenTarget(null)
    if (openTarget.cardId) setCardRequest({ boardId: openTarget.boardId, cardId: openTarget.cardId, tab: 'home' })
    if (openId !== openTarget.boardId) openBoard(openTarget.boardId)
  }, [openTarget, resolved, boards, openId, openBoard])

  const cardRequestHandled = useCallback(() => setCardRequest(null), [])

  // Switching within the board surface deliberately keeps the current nav
  // handle. A board entered from home still has exactly one Back sentinel;
  // a board selected from the launch board still has none.
  const switchBoard = useCallback(id => { showBoard(id) }, [showBoard])

  const onCreate = useCallback(async () => {
    try {
      const id = await createBoard('New board')
      window.mobius?.signal?.('item_created', { type: 'board' })
      await refresh()
      openBoard(id)
    } catch (e) {
      window.mobius?.signal?.('error', { message: String(e?.message || e), source: 'create-board' })
    }
  }, [refresh, openBoard])

  const onCreateInBoard = useCallback(async () => {
    try {
      const id = await createBoard('New board')
      window.mobius?.signal?.('item_created', { type: 'board' })
      await refresh()
      switchBoard(id)
    } catch (e) {
      window.mobius?.signal?.('error', { message: String(e?.message || e), source: 'create-board' })
    }
  }, [refresh, switchBoard])

  const onDelete = useCallback(async id => {
    try {
      const entry = sharingFromBoards(await listBoards(), await loadShareMap()).byBoard[id]
      if (entry?.hosted) {
        await deleteSharedObject(entry.oid)
        await removeShareEntry(id)
      } else if (entry) {
        await leaveBoard(id, entry)
      }
      await deleteBoard(id)
      window.mobius?.signal?.('item_deleted')
    } catch (e) {
      window.mobius?.signal?.('error', { message: String(e?.message || e), source: 'delete-board' })
    }
    refresh()
  }, [refresh])

  const onAccept = useCallback(async inv => {
    const { boardId } = await acceptInvitation(inv)
    window.mobius?.signal?.('item_created', { type: 'joined-board' })
    await refresh()
    openBoard(boardId)
  }, [refresh, openBoard])

  const onDecline = useCallback(async inv => {
    await declineInvitation(inv)
    setInvitations(list => list.filter(i => !(i.id === inv.id && i.host === inv.host)))
  }, [])

  const onJoin = useCallback(async invite => {
    const { boardId } = await joinWithInvite(invite)
    window.mobius?.signal?.('item_created', { type: 'joined-board' })
    await refresh()
    openBoard(boardId)
  }, [refresh, openBoard])

  // Stable props let the memoized Board skip renders caused by App-only state.
  const onBoardRenamed = useCallback((id, title) => {
    setBoards(list => list?.map(board => board.id === id ? { ...board, title } : board))
  }, [])
  const onShared = useCallback(entry => {
    setShareMap(m => ({ byBoard: { ...m.byBoard, [openId]: entry } }))
  }, [openId])

  return (
    <AppShell className="kb-root" width="wide" bodyClassName="kb-body">
      <style>{CSS}</style>
      {resolved && directoryUnavailable && !online && <Alert className="kb-load-error" title="No boards are available offline yet">Reconnect to load your boards.</Alert>}
      {resolved && loadError && !(directoryUnavailable && !online) && <BoardsLoadError hasBoards={Boolean(boards)} onRetry={() => {
        setLoadError(false)
        if (boards === null) { setResolved(false); setLoadAttempt(attempt => attempt + 1) }
        else refresh()
      }} />}
      {!resolved ? <LoadingBoards /> : openId ? (
        <Board
          key={openId}
          token={token}
          boardId={openId}
          boards={boards || NO_BOARDS}
          shareMap={shareMap.byBoard}
          onAllBoards={closeBoard}
          onSwitchBoard={switchBoard}
          onCreateBoard={onCreateInBoard}
          onBoardRenamed={onBoardRenamed}
          online={online}
          share={shareMap.byBoard[openId] || null}
          onShared={onShared}
          cardRequest={cardRequest?.boardId === openId ? cardRequest : null}
          onCardRequestHandled={cardRequestHandled}
        />
      ) : boards ? (
        <Home
          boards={boards}
          shareMap={shareMap.byBoard}
          invitations={invitations}
          online={online}
          onOpen={openBoard}
          onCreate={onCreate}
          onDelete={onDelete}
          onAccept={onAccept}
          onDecline={onDecline}
          onJoin={onJoin}
        />
      ) : null}
    </AppShell>
  )
}
