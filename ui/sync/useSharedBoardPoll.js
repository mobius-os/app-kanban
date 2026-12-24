// Shared boards: keeps the board on screen in step with its host.
import { useEffect, useRef } from 'react'
import { acceptSharedPoll, createSharedRefreshLifecycle, pullShared, sharedBoardPollDelay } from '../../sync.js'
import { appVisible, onAppVisibilityChange } from '../../visibility.js'
import { boardPath } from '../../storage.js'
import { applyPendingBoardOps } from '../../pendingOps.js'
import { memberRecords } from '../people/memberRecords.js'
import { hostLimits } from '../../domain.js'

function sameCounts(left, right) {
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every(key => left[key] === right[key])
}

function sameMembers(left, right) {
  return left === right || JSON.stringify(left) === JSON.stringify(right)
}

export function useSharedBoardPoll({ share, boardId, loadAttempt, publishAvailability, store }) {
  const {
    boardRef, confirmedSharedRef, pendingEntriesRef, pendingRef, replayingRef, dragRef,
    setBoard, setSyncNote, setMembers, setMyMentions, setSharedLimits,
  } = store
  // The confirmed snapshot and board object last rendered by polling. A newer
  // confirmation may arrive while a drag suppresses rendering.
  const pollRenderedRef = useRef(null)
  const lastInteractionAtRef = useRef(Date.now())

  useEffect(() => {
    if (!share) return undefined
    const markInteraction = () => { lastInteractionAtRef.current = Date.now() }
    window.addEventListener('pointerdown', markInteraction, { passive: true })
    window.addEventListener('keydown', markInteraction)
    return () => {
      window.removeEventListener('pointerdown', markInteraction)
      window.removeEventListener('keydown', markInteraction)
    }
  }, [Boolean(share)])

  // Shared boards: poll the shared object and fold newer documents in.
  useEffect(() => {
    if (!share) return undefined
    let alive = true
    let pulling = false
    let timer = null
    confirmedSharedRef.current = null
    lastInteractionAtRef.current = Date.now()
    const refresh = createSharedRefreshLifecycle({
      onSignal: error => window.mobius?.signal?.('error', {
        message: String(error?.message || error),
        source: 'shared-board-poll',
      }),
      onAvailability: next => {
        if (!alive) return
        publishAvailability(next)
      },
    })
    const schedule = () => {
      if (!alive || !refresh.shouldContinue()) return
      clearTimeout(timer)
      timer = setTimeout(tick, sharedBoardPollDelay(lastInteractionAtRef.current))
    }
    const tick = async () => {
      if (!alive) return
      if (!appVisible()) return
      if (pulling) {
        schedule()
        return
      }
      pulling = true
      try {
        await refresh.refresh({
          pull: () => pullShared(share, confirmedSharedRef.current?.version ?? -1),
          hasCachedBoard: () => Boolean(boardRef.current),
          integrate: async state => {
            if (!alive) return false
            const previous = confirmedSharedRef.current
            const confirmed = acceptSharedPoll(previous, share, state)
            if (!confirmed) return false
            confirmedSharedRef.current = confirmed
            if (confirmed !== previous) {
              window.mobius?.storage?.set(boardPath(boardId), confirmed.doc).catch(() => {})
            }
            // A version-only response is safe to skip only if this confirmed
            // snapshot, not merely the old board object, reached the screen.
            const unchanged = confirmed === pollRenderedRef.current?.confirmed
              && pendingEntriesRef.current.length === 0
              && boardRef.current === pollRenderedRef.current.board
            if (!unchanged && pendingRef.current === 0 && !replayingRef.current && !dragRef.current) {
              const rendered = applyPendingBoardOps(confirmed.doc, pendingEntriesRef.current)
              boardRef.current = rendered
              pollRenderedRef.current = { confirmed, board: rendered }
              setBoard(rendered)
            }
            if (state.my_mentions && typeof state.my_mentions === 'object') {
              setMyMentions(current => sameCounts(current, state.my_mentions) ? current : state.my_mentions)
            }
            if (state.object) {
              const nextMembers = memberRecords(state.object)
              if (nextMembers) setMembers(current => sameMembers(current, nextMembers) ? current : nextMembers)
              const limits = hostLimits(state.object)
              setSharedLimits(current => current && Object.keys(limits).every(key => current[key] === limits[key]) ? current : limits)
            }
            if (pendingEntriesRef.current.length === 0) setSyncNote('')
            return true
          },
        })
      } finally {
        pulling = false
        schedule()
      }
    }
    tick()
    // Hidden ticks stop the loop (see tick); becoming visible restarts it at
    // the fast cadence. This covers the shell hiding the frame as well as tab
    // visibility.
    const stopVisibility = onAppVisibilityChange(visible => {
      if (!visible || !refresh.shouldContinue()) return
      lastInteractionAtRef.current = Date.now()
      clearTimeout(timer)
      tick()
    })
    return () => { alive = false; clearTimeout(timer); stopVisibility() }
  }, [share, boardId, loadAttempt, publishAvailability])
}
