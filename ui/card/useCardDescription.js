// The open card's description: loading it, saving it as an edit of the text the
// editor started from, the conflict choice, and the save button's state.
import { useEffect, useRef, useState } from 'react'
import { createBoardRepository, isRetryableBoardError } from '../../boardRepository.js'
import { boardAccess } from '../../domain.js'
import { applyBoardOp } from '../../operations.js'
import { MAX_NOTES_CHARS } from '../../activity.js'

export function useCardDescription({ boardId, openCardId, board, syncNote, setSyncNote, details, sync, updateCard }) {
  const { cardDetailsRef, detailsCacheRef, showDetails, updateDetails, noteActivity, savedTick, setSavedTick } = details
  const { setBoard, boardRef, shareRef, onlineRef, writeChain, pendingEntriesRef, queueOperation } = sync
  // The toolbar's save control: 'dirty' while the title or description editor
  // holds unsaved text, 'saving' from commit until the save lands (savedTick)
  // or fails, else 'idle' (each landed save still flashes ✓ Saved).
  const [cardSaveState, setCardSaveState] = useState('idle')
  // A description conflict waits for the owner's choice: a board refresh
  // never clears it (only opening another card or choosing does). The ref
  // lets the details loader see it without reloading on every change.
  const [notesConflict, setNotesConflictState] = useState(null)
  const notesConflictRef = useRef(null)
  const setNotesConflict = conflict => {
    notesConflictRef.current = conflict
    setNotesConflictState(conflict)
  }
  const [notesError, setNotesError] = useState('')
  // The description text and version the open editor started from (see saveCardNotes).
  const notesEditBaseRef = useRef(null)

  useEffect(() => {
    notesEditBaseRef.current = null
  }, [boardId])

  useEffect(() => {
    setNotesConflict(null)
    setNotesError('')
    setCardSaveState('idle')
  }, [boardId, openCardId])

  const noteCardEditing = dirty => setCardSaveState(state => (dirty ? 'dirty' : state === 'dirty' ? 'idle' : state))

  // A landed save (any card edit bumps savedTick), a refused description
  // (notesError/notesConflict), or a queue/offline note settles 'saving'.
  useEffect(() => {
    setCardSaveState(state => (state === 'saving' ? 'idle' : state))
  }, [savedTick, notesError, notesConflict, syncNote])

  // The newest description edit for a card still waiting in the queue.
  const queuedNotesFor = cardId => pendingEntriesRef.current.findLast(({ op }) => op?.type === 'update-card'
    && op.cardId === cardId && typeof op.patch?.notes === 'string')?.op.patch.notes

  // Loads on open and again when the card's description changes on the board
  // (someone else saved it) or a queued edit of it lands; a cached copy shows
  // at once in the meantime. While a conflict waits for a choice, the sheet
  // keeps showing the owner's text and the newest saved text becomes "theirs"
  // for that choice.
  const openCardSaved = Boolean(openCardId && board?.cards?.[openCardId])
  // `commentsCount` is in the key so another member's comment (which bumps it
  // on the board card) re-reads the open card's details, like the checklist.
  const openCardNotesKey = openCardSaved
    ? `${board.cards[openCardId].notes}\u0000${board.cards[openCardId].notesLength ?? ''}\u0000${queuedNotesFor(openCardId) ?? ''}\u0000${board.cards[openCardId].commentsCount ?? ''}`
    : ''
  useEffect(() => {
    if (!openCardSaved) { showDetails(null); return undefined }
    let alive = true
    const cardId = openCardId
    const cached = detailsCacheRef.current.get(cardId)
    if (cardDetailsRef.current?.cardId !== cardId) showDetails(cached || { cardId, status: 'loading', notes: null, notesVersion: null, activity: [], comments: [] })
    createBoardRepository({ storage: window.mobius.storage }).readCard(boardId, cardId)
      .then(details => {
        if (!alive) return
        const conflict = notesConflictRef.current
        if (conflict?.cardId === cardId && typeof details.notes === 'string') {
          setNotesConflict({ ...conflict, theirs: details.notes, notesVersion: details.notesVersion })
          updateDetails(cardId, current => ({ ...current, activity: details.activity }))
          return
        }
        showDetails({ cardId, ...details })
      })
      .catch(() => {
        if (alive && cardDetailsRef.current?.cardId === cardId && cardDetailsRef.current.status === 'loading') {
          showDetails({ cardId, status: 'error', notes: null, notesVersion: null, activity: [], comments: [] })
        }
      })
    return () => { alive = false }
  }, [boardId, openCardId, openCardSaved, openCardNotesKey])

  // A shared card's description is saved beside the board as an edit of the
  // text its editor started from, so a concurrent edit becomes a visible
  // choice instead of a silent overwrite. The start is captured on focus: the
  // board refreshes while someone types and reloads the details, so the
  // newest known version would accept any stale text. When the host cannot be
  // reached the edit joins the board's queue, carrying that same start, like
  // any other change. Drafts, private boards and hosts without card details
  // save through the board as before.
  // The sheet shows the owner's newest intent: a description edit still
  // waiting in the queue, else the saved text. A later edit starts from it.
  const shownNotes = (details, card) => queuedNotesFor(card?.id)
    ?? (details && typeof details.notes === 'string' ? details.notes : card?.notes || '')
  const beginNotesEdit = cardId => {
    const details = cardDetailsRef.current?.cardId === cardId ? cardDetailsRef.current : null
    notesEditBaseRef.current = { cardId, version: details?.notesVersion ?? null,
      text: shownNotes(details, boardRef.current?.cards?.[cardId]) }
  }
  const notesEditBase = cardId => (notesEditBaseRef.current?.cardId === cardId ? notesEditBaseRef.current : null)

  const saveCardNotes = (cardId, notes, from) => {
    const entry = shareRef.current
    const details = cardDetailsRef.current?.cardId === cardId ? cardDetailsRef.current : null
    if (!entry || !boardRef.current?.cards?.[cardId] || details?.status !== 'ok' || !Number.isInteger(from?.version)) {
      return updateCard(cardId, { notes })
    }
    if (!boardAccess(entry, onlineRef.current).canWrite) return false
    setNotesError('')
    setNotesConflict(null)
    const savedText = details.notes
    updateDetails(cardId, current => ({ ...current, notes }))
    const operation = { type: 'update-card', cardId, patch: { notes }, notesVersion: from.version, notesBefore: from.text }
    const keepForLater = async () => {
      await queueOperation(operation)
      const queuedBoard = applyBoardOp(structuredClone(boardRef.current), operation) || boardRef.current
      boardRef.current = queuedBoard
      setBoard(queuedBoard)
      setSyncNote('Change saved locally — reconnecting')
    }
    const refuse = message => {
      updateDetails(cardId, current => (current.notes === notes ? { ...current, notes: savedText } : current))
      setNotesError(message)
    }
    writeChain.current = writeChain.current.catch(() => {}).then(async () => {
      let result
      try {
        // Behind queued changes, the description waits its turn like any edit.
        if (pendingEntriesRef.current.length) return await keepForLater()
        try {
          result = await createBoardRepository({ storage: window.mobius.storage }).saveNotes(boardId, cardId, notes, from)
        } catch (error) {
          window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'save-description' })
          if (isRetryableBoardError(error)) return await keepForLater()
          // Too long: the text stays in the editor so it can be shortened and saved.
          if (error?.code === 'notes-too-long') {
            return setNotesError(`A description can be at most ${MAX_NOTES_CHARS.toLocaleString()} characters. Put longer text in an attachment.`)
          }
          return refuse(String(error?.message || 'The description could not be saved.'))
        }
      } catch (error) {
        window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'offline-queue' })
        return refuse(`The description wasn’t saved: ${String(error?.message || error)}`)
      }
      if (result.status === 'conflict') {
        setNotesConflict({ cardId, mine: notes, theirs: result.notes, notesVersion: result.notesVersion })
        return
      }
      if (Number.isInteger(result.notesVersion)) updateDetails(cardId, current => ({ ...current, notesVersion: result.notesVersion }))
      noteActivity(result.activity)
      const card = boardRef.current?.cards?.[cardId]
      if (result.card && card) {
        const next = structuredClone(boardRef.current)
        const { notesLength, ...rest } = next.cards[cardId]
        next.cards[cardId] = { ...rest, notes: result.card.notes, ...(Number.isInteger(result.card.notesLength) ? { notesLength: result.card.notesLength } : {}) }
        boardRef.current = next
        setBoard(next)
      }
      setSavedTick(tick => tick + 1)
    })
    return notes
  }

  const resolveNotesConflict = keepMine => {
    const conflict = notesConflictRef.current
    if (!conflict) return
    setNotesConflict(null)
    updateDetails(conflict.cardId, current => ({ ...current, notes: conflict.theirs, notesVersion: conflict.notesVersion }))
    // Keep mine deliberately replaces the newest text the conflict knows of.
    if (keepMine) saveCardNotes(conflict.cardId, conflict.mine, { version: conflict.notesVersion, text: conflict.theirs })
  }

  return {
    cardSaveState, setCardSaveState, noteCardEditing, notesConflict, notesError,
    shownNotes, beginNotesEdit, notesEditBase, saveCardNotes, resolveNotesConflict,
  }
}
