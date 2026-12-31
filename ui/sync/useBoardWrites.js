// Every write to the board: applied at once, then saved in order, and kept in a
// durable queue while the board's authority cannot be reached.
import { useCallback, useEffect } from 'react'
import { applyPendingBoardOps, enqueuePendingBoardOp, replayPendingBoardOps } from '../../pendingOps.js'
import { boardAccess } from '../../domain.js'
import { applyBoardOp } from '../../operations.js'
import { createBoardRepository, isRetryableBoardError, replayOutcomeForBoardError } from '../../boardRepository.js'
import { rememberSharedState } from '../../sync.js'
import { getBoard } from '../../storage.js'

export function useBoardWrites({ boardId, share, online, queuedCount, noteActivity, setSavedTick, markSeenRef, store }) {
  const {
    boardRef, shareRef, onlineRef, availabilityRef, writeChain, pendingRef, pendingEntriesRef, confirmedSharedRef,
    replayingRef, dragRef, setBoard, setSyncNote, setQueuedCount, setRecoveredCount,
  } = store

  // Keeps an operation in this board's durable queue; the replay below sends
  // it once the board's authority answers again. Returns the queue length.
  const queueOperation = useCallback(async operation => {
    const queued = await enqueuePendingBoardOp(boardId, operation)
    pendingEntriesRef.current = [...pendingEntriesRef.current, queued]
      .sort((left, right) => left.id.localeCompare(right.id))
    setQueuedCount(pendingEntriesRef.current.length)
    return pendingEntriesRef.current.length
  }, [boardId])

  const mutate = useCallback((operation, onCommit) => {
    const entry = shareRef.current
    if (availabilityRef.current.kind === 'terminal') return false
    if (!boardAccess(entry, onlineRef.current).canWrite) return false
    const current = boardRef.current
    if (!current) return false
    const before = structuredClone(current)
    const apply = base => applyBoardOp(base, operation)
    const optimistic = apply(structuredClone(current)) || current

    // Offline intent belongs to the app. Each operation gets its own app-
    // storage document, avoiding the browser-only queue that could become
    // stranded or be overwritten by another frame.
    const runtimeOnline = onlineRef.current && window.mobius?.online !== false
    const alreadyQueued = pendingEntriesRef.current.length > 0
    if (alreadyQueued || (!entry && !runtimeOnline)) {
      boardRef.current = optimistic
      setBoard(optimistic)
      markSeenRef.current([operation.cardId || operation.card?.id].filter(Boolean), optimistic)
      pendingRef.current += 1
      writeChain.current = writeChain.current.catch(() => {}).then(async () => {
        const count = await queueOperation(operation)
        setSyncNote(`${count} change${count === 1 ? '' : 's'} waiting to sync`)
      }).catch(error => {
        boardRef.current = before
        setBoard(before)
        setSyncNote('Offline change was not saved')
        window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'offline-queue' })
      }).finally(() => { pendingRef.current -= 1 })
      return true
    }

    boardRef.current = optimistic
    setBoard(optimistic)
    const ownCardIds = [operation.cardId || operation.card?.id].filter(Boolean)
    markSeenRef.current(ownCardIds, optimistic)
    pendingRef.current += 1
    const onErr = e => {
      window.mobius?.signal?.('error', { message: String(e?.message || e), source: 'save' })
      if (entry) setSyncNote('Reconnecting — retrying the latest shared board')
    }
    let settled = null
    writeChain.current = writeChain.current.catch(() => {}).then(async () => {
      try {
        const landed = await createBoardRepository({ storage: window.mobius.storage }).mutate(boardId, operation, { sharedState: confirmedSharedRef.current })
        if (landed.authority === 'shared') confirmedSharedRef.current = rememberSharedState(confirmedSharedRef.current, shareRef.current, landed)
        settled = landed.doc
        markSeenRef.current(ownCardIds, landed.doc)
        noteActivity(landed.activity)
        setSavedTick(tick => tick + 1)
        onCommit?.()
        return
      } catch (error) {
        const retryable = isRetryableBoardError(error)
        if (entry) confirmedSharedRef.current = null
        if (!retryable) {
          window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'save' })
          settled = before
          setSyncNote(String(error?.message || 'Change could not be applied'))
          return
        }
        onErr(error)
      }
      // The connection can disappear after the click but before durableWrite.
      // Convert that unconfirmed attempt into our own replayable queue.
      try {
        await queueOperation(operation)
        setSyncNote('Change saved locally — reconnecting')
        settled = optimistic
      } catch (error) {
        settled = before
        window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'offline-queue' })
      }
    }).finally(() => {
      pendingRef.current -= 1
      if (pendingRef.current === 0) {
        if (entry) {
          if (settled && !dragRef.current) {
            const base = confirmedSharedRef.current?.doc || settled
            const rendered = applyPendingBoardOps(base, pendingEntriesRef.current)
            boardRef.current = rendered
            setBoard(rendered)
          }
        } else {
          getBoard(boardId).then(v => {
            if (v && pendingRef.current === 0 && !dragRef.current) {
              const rendered = applyPendingBoardOps(v, pendingEntriesRef.current)
              boardRef.current = rendered
              setBoard(rendered)
            }
          }).catch(() => {})
        }
      }
    })
    return true
  }, [boardId, queueOperation])

  // Reconnect replay is serialized with ordinary writes and retains an op until
  // the local or shared authority confirms it landed. The interval also retries
  // transient reconnects without requiring another online/offline transition.
  useEffect(() => {
    if (!online) return undefined
    let alive = true
    const flush = () => {
      if (!alive || replayingRef.current || pendingEntriesRef.current.length === 0) return
      replayingRef.current = true
      writeChain.current = writeChain.current.catch(() => {}).then(async () => {
        const result = await replayPendingBoardOps(
          boardId,
          async op => {
            try {
              const landed = await createBoardRepository({ storage: window.mobius.storage }).mutate(boardId, op, { sharedState: confirmedSharedRef.current })
              if (landed.authority === 'shared') confirmedSharedRef.current = rememberSharedState(confirmedSharedRef.current, shareRef.current, landed)
              noteActivity(landed.activity)
              return { status: 'landed', doc: landed.doc }
            } catch (error) {
              window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'offline-replay' })
              return replayOutcomeForBoardError(error)
            }
          },
          {
            onLanded: (landed, remaining) => {
              pendingEntriesRef.current = remaining
              // A newer edit is in neither copy yet. It redraws the board once
              // it is saved or, if it joins the queue, once it is replayed.
              if (!alive || dragRef.current || pendingRef.current > 0) return
              const rendered = remaining.reduce(
                (doc, entry) => applyBoardOp(doc, entry.op) || doc,
                structuredClone(confirmedSharedRef.current?.doc || landed),
              )
              boardRef.current = rendered
              setBoard(rendered)
            },
            onDiscarded: error => {
              setRecoveredCount(count => count + 1)
              setSyncNote(`${String(error?.message || 'A change could not be applied')} — saved for recovery.`)
            },
          },
        )
        if (!alive) return
        pendingEntriesRef.current = result.entries
        setQueuedCount(result.pending)
        if (result.discarded) {
          try {
            const fresh = await createBoardRepository({ storage: window.mobius.storage }).read(boardId)
            if (fresh.authority === 'shared') confirmedSharedRef.current = rememberSharedState(confirmedSharedRef.current, shareRef.current, fresh)
            if (pendingRef.current === 0) {
              const rendered = applyPendingBoardOps(confirmedSharedRef.current?.doc || fresh.doc, result.entries)
              boardRef.current = rendered
              setBoard(rendered)
            }
            setSyncNote(`${result.discarded} rejected change${result.discarded === 1 ? '' : 's'} saved for recovery`)
          } catch (error) {
            confirmedSharedRef.current = null
            setSyncNote('Rejected edits saved for recovery — refreshing the board')
            window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'offline-refresh' })
          }
        } else {
          setSyncNote(result.error || (result.ok ? '' : `${result.pending} change${result.pending === 1 ? '' : 's'} could not sync — retrying`))
        }
      }).finally(() => { replayingRef.current = false })
    }
    flush()
    const timer = setInterval(flush, 3000)
    return () => { alive = false; clearInterval(timer) }
  }, [boardId, online, share, queuedCount])

  return { mutate, queueOperation }
}
