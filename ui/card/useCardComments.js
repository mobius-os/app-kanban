// Posting a comment on the open card.
import { useEffect, useState } from 'react'
import { mentionedMemberIds } from '../../comments.js'
import { createBoardRepository } from '../../boardRepository.js'
import { mergeActivity } from '../../activity.js'

export function useCardComments({ boardId, openCardId, details, sync, setSyncNote, markSeenRef, mentionables }) {
  const { updateDetails, setSavedTick } = details
  const { setBoard, boardRef } = sync
  const [commentPosting, setCommentPosting] = useState(false)
  const [commentError, setCommentError] = useState('')

  useEffect(() => {
    setCommentPosting(false)
    setCommentError('')
  }, [boardId, openCardId])

  // A comment goes straight to the card's record (boardRepository.addComment):
  // the host stamps who and when and records the 'commented' activity with it.
  // A failure keeps the text in the composer and says why.
  const postComment = async (text, id) => {
    const cardId = openCardId
    if (!cardId || !boardRef.current?.cards?.[cardId]) return false
    setCommentPosting(true)
    setCommentError('')
    try {
      const mentions = mentionedMemberIds(text, mentionables)
      const result = await createBoardRepository({ storage: window.mobius.storage }).addComment(boardId, cardId, text, { id, mentions })
      if (result.status === 'unsupported') {
        updateDetails(cardId, details => ({ ...details, status: 'unsupported' }))
        return false
      }
      updateDetails(cardId, details => ({
        ...details,
        comments: result.comments,
        ...(result.activity ? { activity: mergeActivity(details.activity, result.activity) } : {}),
      }))
      if (result.activityStatus === 'failed') {
        setSyncNote('Posted, but this comment couldn’t be added to the card’s activity')
      }
      // The host bumped the card's comment count; show it without waiting for
      // a poll, and mark our own comment seen so the card is not flagged to us.
      if (result.card && boardRef.current?.cards?.[cardId]) {
        const next = structuredClone(boardRef.current)
        next.cards[cardId] = { ...next.cards[cardId], commentsCount: result.card.commentsCount }
        boardRef.current = next
        setBoard(next)
        markSeenRef.current([cardId], next)
      }
      setSavedTick(tick => tick + 1)
      return true
    } catch (error) {
      setCommentError(String(error?.message || 'The comment could not be posted.'))
      return false
    } finally {
      setCommentPosting(false)
    }
  }

  return { commentPosting, commentError, postComment }
}
