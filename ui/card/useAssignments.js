// Who a card is assigned to over time: recording each change, offering Undo, and
// noticing changes that reach a shared board without a history entry.
import { useEffect, useState } from 'react'
import { loadAssignmentLog, subscribeAssignmentLog, uid, updateAssignmentLog } from '../../storage.js'
import { assignmentRef, cardAssignment, createAssignmentEvent, hasAssignment, nextAssignmentLog, sameAssignment } from '../../assignment.js'

export function useAssignments({ boardId, share, board, boardRef, confirmedSharedRef, mutate, actorRef }) {
  const [assignmentLog, setAssignmentLog] = useState(null)
  const [assignmentUndo, setAssignmentUndo] = useState(null)

  // Changes that reach this board without a history entry are noticed here and
  // kept on this Möbius only. Private boards have no other editors.
  useEffect(() => {
    setAssignmentLog(null)
    setAssignmentUndo(null)
    if (!share) return undefined
    let active = true
    loadAssignmentLog(boardId).then(log => { if (active) setAssignmentLog(log) }).catch(() => {})
    const unsubscribe = subscribeAssignmentLog(boardId, log => { if (active) setAssignmentLog(log) })
    return () => { active = false; unsubscribe() }
  }, [boardId, share?.host, share?.oid])

  useEffect(() => {
    if (!share || !board) return undefined
    const timer = setTimeout(() => {
      const confirmed = confirmedSharedRef.current
      if (!confirmed) return
      updateAssignmentLog(boardId, log => nextAssignmentLog(log, confirmed, { makeId: uid }))
        .then(log => { if (log) setAssignmentLog(log) })
        .catch(error => window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'assignment-log' }))
    }, 800)
    return () => clearTimeout(timer)
  }, [board, boardId, share?.host, share?.oid])

  useEffect(() => {
    if (!assignmentUndo) return undefined
    const timer = setTimeout(() => setAssignmentUndo(null), 8000)
    return () => clearTimeout(timer)
  }, [assignmentUndo])

  // Every assignment change on a saved card records who made it. Taking a
  // person off a card also offers an immediate Undo.
  const assignCard = (cardId, target, { offerUndo = true } = {}) => {
    const card = boardRef.current?.cards?.[cardId]
    if (!card) return false
    const from = cardAssignment(card)
    const to = assignmentRef(target)
    if (sameAssignment(from, to) && from.label === to.label) return true
    const event = sameAssignment(from, to) ? null : createAssignmentEvent({ id: uid(), by: actorRef, from, to })
    const saved = mutate({ type: 'assign-card', cardId, assignee: to.label, assigneeHost: to.host, ...(event ? { event } : {}) })
    if (saved && event && offerUndo && hasAssignment(from)) {
      setAssignmentUndo({ id: event.id, cardId, from, to })
    } else if (saved && event) setAssignmentUndo(null)
    return saved
  }

  const undoAssignment = () => {
    const undo = assignmentUndo
    setAssignmentUndo(null)
    const card = undo && boardRef.current?.cards?.[undo.cardId]
    // Someone may have changed it again since; never overwrite their newer choice.
    if (card && sameAssignment(cardAssignment(card), undo.to)) assignCard(undo.cardId, undo.from, { offerUndo: false })
  }

  return { assignmentLog, assignmentUndo, assignCard, undoAssignment }
}
