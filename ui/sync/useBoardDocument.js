// The board document: what is on screen, loading it, writing to it and keeping
// it in step with its authority (this Möbius, or the host of a shared board).
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRecoveryCopy } from './useRecoveryCopy.jsx'
import { getBoard, subscribeBoard } from '../../storage.js'
import { applyPendingBoardOps, readPendingBoardOps } from '../../pendingOps.js'
import { cacheSubscriptionIsAuthoritative } from '../../sync.js'
import { useSharedBoardPoll } from './useSharedBoardPoll.js'
import { useBoardWrites } from './useBoardWrites.js'

export function useBoardDocument({ boardId, share, online, setSyncNote, setMembers, noteActivity, setSavedTick, markSeenRef, dragRef }) {
  const [board, setBoard] = useState(null)
  const [availability, setAvailability] = useState({ kind: 'loading', message: '' })
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [queuedCount, setQueuedCount] = useState(0)
  // Unread mentions of you per card, as the board's own sync reports them.
  const [myMentions, setMyMentions] = useState({})
  // The limits the board's host enforces, known from its first poll.
  const [sharedLimits, setSharedLimits] = useState(null)
  const boardRef = useRef(null)
  const pendingRef = useRef(0)
  const writeChain = useRef(Promise.resolve())
  const confirmedSharedRef = useRef(null)
  const availabilityRef = useRef(availability)
  const shareRef = useRef(share)
  const onlineRef = useRef(online)
  const replayingRef = useRef(false)
  const pendingEntriesRef = useRef([])
  boardRef.current = board
  shareRef.current = share
  onlineRef.current = online
  const publishAvailability = useCallback(next => {
    availabilityRef.current = next
    setAvailability(next)
  }, [])
  const { recoveredCount, setRecoveredCount, recoveryButton } = useRecoveryCopy({ boardId, queuedCount, setSyncNote })

  useEffect(() => {
    setSharedLimits(null)
  }, [share?.hosted, share?.oid])

  useEffect(() => {
    let unsub = null
    let alive = true
    const loading = { kind: 'loading', message: '' }
    publishAvailability(loading)
    Promise.all([getBoard(boardId), readPendingBoardOps(boardId)]).then(([doc, pendingEntries]) => {
      if (!alive) return
      pendingEntriesRef.current = pendingEntries
      if (doc) {
        const initial = applyPendingBoardOps(doc, pendingEntries)
        boardRef.current = initial
        setBoard(initial)
        if (!shareRef.current) {
          const ready = { kind: 'ready', message: '' }
          publishAvailability(ready)
        } else if (availabilityRef.current.kind === 'unavailable') {
          const reconnecting = { kind: 'reconnecting', message: 'Reconnecting — showing your last copy' }
          publishAvailability(reconnecting)
        }
      } else if (!shareRef.current) {
        const unavailable = { kind: 'unavailable', message: 'This board couldn’t be loaded. Your saved data is unchanged.' }
        publishAvailability(unavailable)
      }
      setQueuedCount(pendingEntries.length)
      unsub = subscribeBoard(boardId, async v => {
        const held = () => !cacheSubscriptionIsAuthoritative(shareRef.current) || pendingRef.current > 0 || dragRef.current
        if (!v || held()) return
        const writes = writeChain.current
        const queued = await readPendingBoardOps(boardId)
        // `v` lacks an edit made during that read, even one already saved, and
        // would undo it on screen. Saving an edit refreshes the board anyway.
        if (!alive || held() || writeChain.current !== writes) return
        pendingEntriesRef.current = queued
        setQueuedCount(queued.length)
        const next = applyPendingBoardOps(v, queued)
        boardRef.current = next
        setBoard(next)
      })
    }).catch(err => {
      if (!alive) return
      if (availabilityRef.current.kind !== 'terminal') {
        const unavailable = { kind: 'unavailable', message: 'This board couldn’t be loaded. Your saved data is unchanged.' }
        publishAvailability(unavailable)
      }
      window.mobius?.signal?.('error', { message: String(err?.message || err), source: 'board-load' })
    })
    return () => { alive = false; unsub?.() }
  }, [boardId, loadAttempt, publishAvailability])

  const store = {
    boardRef, shareRef, onlineRef, availabilityRef, writeChain, pendingRef, pendingEntriesRef, confirmedSharedRef,
    replayingRef, dragRef, setBoard, setSyncNote, setQueuedCount, setRecoveredCount, setMembers, setMyMentions, setSharedLimits,
  }
  useSharedBoardPoll({ share, boardId, loadAttempt, publishAvailability, store })
  const { mutate, queueOperation } = useBoardWrites({ boardId, share, online, queuedCount, noteActivity, setSavedTick, markSeenRef, store })

  return {
    board, setBoard, boardRef, shareRef, onlineRef, writeChain, pendingEntriesRef, confirmedSharedRef,
    availability, availabilityRef, setLoadAttempt, queuedCount, recoveredCount, recoveryButton,
    myMentions, setMyMentions, sharedLimits, mutate, queueOperation,
  }
}
