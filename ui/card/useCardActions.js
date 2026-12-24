// Edits to a card, saved ones and the draft Add card opened alike.
import { applyBoardOp } from '../../operations.js'
import { uid } from '../../storage.js'

export function useCardActions({ boardId, boardRef, mutate, session }) {
  const { setOpenCardId, draftCard, setDraftCard, draftCardRef } = session

  // A new card joins the board the first time something in it is saved: its
  // title or a file. Whatever was chosen before that travels with it. The
  // caller names the draft it means, so a save that finishes after that draft
  // was closed or replaced never creates another one.
  const createDraftCard = (cardId, fields = {}) => {
    const draft = draftCardRef.current
    if (!draft || draft.boardId !== boardId || draft.card.id !== cardId) return false
    const saved = mutate({ type: 'add-card', columnId: draft.columnId, card: { ...draft.card, ...fields } })
    if (!saved) return false
    draftCardRef.current = null
    setDraftCard(null)
    window.mobius?.signal?.('item_created', { type: 'card' })
    return true
  }

  // Draft edits use the same operations as saved cards, without creating
  // an empty board record. All fields travel together when the card is created.
  const mutateCard = operation => {
    if (draftCard?.boardId === boardId && draftCard.card.id === operation.cardId) {
      setDraftCard(current => {
        if (!current || current.card.id !== operation.cardId) return current
        const doc = { columns: [], cards: { [current.card.id]: structuredClone(current.card) } }
        applyBoardOp(doc, operation)
        return { ...current, card: doc.cards[current.card.id] }
      })
      return true
    }
    return mutate(operation)
  }

  const updateCard = (cardId, patch) => {
    return mutateCard({ type: 'update-card', cardId, patch })
  }

  const addCheckItem = (cardId, text) => {
    const item = { id: uid(), text, done: false }
    mutateCard({ type: 'add-checklist-item', cardId, item })
  }

  const editCheckItem = (cardId, itemId, text) => {
    mutateCard({ type: 'update-checklist-item', cardId, itemId, text })
  }

  const toggleCheckItem = (cardId, itemId) => {
    const item = (draftCard?.card.id === cardId ? draftCard.card : boardRef.current?.cards[cardId])?.checklist?.find(candidate => candidate.id === itemId)
    if (item) mutateCard({ type: 'set-checklist-item', cardId, itemId, done: item.done !== true })
  }

  const removeCheckItem = (cardId, itemId) => {
    mutateCard({ type: 'delete-checklist-item', cardId, itemId })
  }

  // The card's files and activity go with it wherever the deletion lands,
  // including a replay of a queued edit (boardRepository.mutate).
  const deleteCard = cardId => {
    setOpenCardId(null)
    mutate({ type: 'delete-card', cardId }, () => window.mobius?.signal?.('item_deleted'))
  }

  const moveCard = (cardId, toColId, beforeCardId = null) => {
    mutate({ type: 'move-card', cardId, toColumnId: toColId, beforeCardId })
  }

  return { createDraftCard, mutateCard, updateCard, addCheckItem, editCheckItem, toggleCheckItem, removeCheckItem, deleteCard, moveCard }
}
