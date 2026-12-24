// What the board document does not carry for a card, cached per card, and the
// count of landed saves. It outlives the card sheet: writes report here.
import { useEffect, useRef, useState } from 'react'
import { mergeActivity } from '../../activity.js'

export function useCardDetailsStore({ boardId, setSyncNote }) {
  // What the board document does not carry for the open card: a long shared
  // description's full text and the card's activity (boardRepository.readCard).
  // The ref is the source of truth for chained saves; state drives rendering.
  const [cardDetails, setCardDetails] = useState(null)
  const cardDetailsRef = useRef(null)
  const detailsCacheRef = useRef(new Map())
  const [savedTick, setSavedTick] = useState(0)

  const showDetails = details => {
    cardDetailsRef.current = details
    setCardDetails(details)
    if (details?.cardId && details.status !== 'loading') detailsCacheRef.current.set(details.cardId, details)
  }
  const updateDetails = (cardId, change) => {
    const current = cardDetailsRef.current
    if (current?.cardId === cardId) showDetails(change(current))
    else if (detailsCacheRef.current.has(cardId)) detailsCacheRef.current.set(cardId, change(detailsCacheRef.current.get(cardId)))
  }
  // A committed edit's activity joins the open card's timeline without a re-read.
  // A private board writes it after the edit; if that fails the edit stands,
  // and the owner is told rather than left with a silently incomplete history.
  const noteActivity = result => {
    if (result?.status === 'saved' && result.cardId && result.entries?.length) {
      updateDetails(result.cardId, details => ({ ...details, activity: mergeActivity(details.activity, result.entries) }))
    } else if (result?.status === 'unsupported' && result.cardId) {
      updateDetails(result.cardId, details => ({ ...details, status: 'unsupported' }))
    } else if (result?.status === 'failed') {
      setSyncNote('Saved, but this change couldn’t be added to the card’s activity')
      window.mobius?.signal?.('error', { message: 'Card activity could not be saved.', source: 'activity' })
    }
  }

  useEffect(() => {
    detailsCacheRef.current = new Map()
  }, [boardId])

  return { cardDetails, cardDetailsRef, detailsCacheRef, showDetails, updateDetails, noteActivity, savedTick, setSavedTick }
}
