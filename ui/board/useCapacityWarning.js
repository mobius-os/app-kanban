// How full a shared board is, and telling its owner when it is nearly so.
import { useEffect, useMemo, useRef, useState } from 'react'
import { boardCapacity } from '../../domain.js'
import { alertCapacity } from '../../capacityAlerts.js'
import { notifyOwner } from '../../sync.js'

export function useCapacityWarning({ boardId, board, share, sharedLimits, availability, availabilityRef }) {
  // Bumped to look again after a look that could not read its flags.
  const [look, setLook] = useState(0)
  const unreadRef = useRef(false)
  // Only a shared board has a size limit that matters (private boards can grow to ~50 MB).
  // Measuring walks the whole board, so it runs only when the board changes.
  const capacity = useMemo(() => share && sharedLimits && board ? boardCapacity(board, sharedLimits) : null, [board, share, sharedLimits])
  // Only a board its host still answers for: a revoked or unreachable one warns nobody.
  const capacityAlert = capacity && availability.kind === 'ready' ? `${capacity.nearlyFull}/${capacity.filesNearlyFull}` : ''
  useEffect(() => {
    const storage = window.mobius?.storage
    if (!capacityAlert || !storage) return undefined
    let current = true
    // The ref learns that access was lost before the next render does.
    const isCurrent = () => current && availabilityRef.current.kind === 'ready'
    alertCapacity({ storage, notify: notifyOwner, boardId, boardTitle: board?.title, capacity, isCurrent })
      .catch(() => { if (current) unreadRef.current = true })
    return () => { current = false }
  }, [boardId, capacityAlert, look])

  // Every successful poll of a shared board reports it ready, as a new object.
  useEffect(() => {
    if (availability.kind !== 'ready' || !unreadRef.current) return
    unreadRef.current = false
    setLook(count => count + 1)
  }, [availability])

  return capacity
}
