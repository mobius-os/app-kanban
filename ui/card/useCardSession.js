// Which card is open, or being created, and what belongs to that one visit.
import { useEffect, useRef, useState } from 'react'
import { useModalFocus } from '../modalFocus.js'
import { markMentionsRead } from '../../sync.js'
import { uid } from '../../storage.js'
import { blankCard } from '../../domain.js'

export function useCardSession({ boardId, board, share, cardRequest, onCardRequestHandled, myMentions, setMyMentions }) {
  const [openCardId, setOpenCardId] = useState(null)
  const [draftCard, setDraftCard] = useState(null)
  // The card Add card opened, for as long as that sheet stays open: it keeps
  // its "New card" label and Done button after its first save creates it.
  const [newCardId, setNewCardId] = useState(null)
  // Files added while Comments or Activity was showing, named on those tabs.
  const [attachNotice, setAttachNotice] = useState(null)
  const [previewAttachment, setPreviewAttachment] = useState(null)
  // The picture viewer is the foremost dialog while open, so Escape closes the
  // picture rather than the card underneath it.
  const lightboxRef = useModalFocus(Boolean(previewAttachment), () => setPreviewAttachment(null))
  const [confirmDeleteCard, setConfirmDeleteCard] = useState(false)
  const [cardTab, setCardTab] = useState('home')
  // The tab a requested card asked for; any other open starts on Home.
  const requestedTabRef = useRef(null)
  const handledCardRequestRef = useRef(null)
  // An upload finishes after the draft may have been edited; the save that
  // follows must read the draft as it is then, not as it was at the paste.
  const draftCardRef = useRef(null)
  draftCardRef.current = draftCard
  const cardSheetRef = useModalFocus(Boolean(openCardId), () => { setOpenCardId(null); setDraftCard(null) })
  // Every card opens on Home, except one a mention notification opens on Comments.
  useEffect(() => {
    setConfirmDeleteCard(false)
    setCardTab(requestedTabRef.current || 'home')
    requestedTabRef.current = null
    setNewCardId(id => (id === openCardId ? id : null))
    setAttachNotice(null)
  }, [openCardId])
  useEffect(() => {
    if (!attachNotice) return undefined
    const timer = setTimeout(() => setAttachNotice(null), 6000)
    return () => clearTimeout(timer)
  }, [attachNotice])
  // A requested card opens once the board has it: a mention notification's
  // on its Comments tab, one just made from a chat on its first tab.
  useEffect(() => {
    if (!cardRequest || handledCardRequestRef.current === cardRequest || !board?.cards?.[cardRequest.cardId]) return
    handledCardRequestRef.current = cardRequest
    // One-shot: the App forgets it, so coming back to this board never replays it.
    onCardRequestHandled?.()
    setDraftCard(null)
    const tab = cardRequest.tab || 'comments'
    if (openCardId === cardRequest.cardId) { setCardTab(tab); return }
    requestedTabRef.current = tab
    setOpenCardId(cardRequest.cardId)
  }, [cardRequest, board, openCardId, onCardRequestHandled])
  // Seeing a card's comments clears its @ badge, here and on this owner's other devices.
  useEffect(() => {
    if (cardTab !== 'comments' || !openCardId || !share || !myMentions[openCardId]) return
    setMyMentions(({ [openCardId]: _read, ...rest }) => rest)
    markMentionsRead(share, openCardId).then(setMyMentions).catch(() => {})
  }, [cardTab, openCardId, share, myMentions])
  const deleteCardButtonRef = useRef(null)
  const closeDeleteCardConfirm = () => {
    setConfirmDeleteCard(false)
    requestAnimationFrame(() => deleteCardButtonRef.current?.focus())
  }
  const cardDeleteConfirmRef = useModalFocus(confirmDeleteCard, closeDeleteCardConfirm)

  const addCard = colId => {
    const card = blankCard(uid())
    setDraftCard({ boardId, columnId: colId, card })
    setNewCardId(card.id)
    setOpenCardId(card.id)
  }

  const showCard = id => { setDraftCard(null); setOpenCardId(id) }
  const closeCard = () => { setOpenCardId(null); setDraftCard(null) }

  return {
    openCardId, setOpenCardId, draftCard, setDraftCard, draftCardRef, newCardId, cardTab, setCardTab,
    attachNotice, setAttachNotice, previewAttachment, setPreviewAttachment, lightboxRef, cardSheetRef,
    confirmDeleteCard, setConfirmDeleteCard, deleteCardButtonRef, closeDeleteCardConfirm, cardDeleteConfirmRef,
    addCard, showCard, closeCard,
  }
}
