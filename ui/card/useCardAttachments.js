// The open card's files: adding by picker, paste or drop, saving and removing.
import { useEffect, useState } from 'react'
import {
  MAX_CARD_ATTACHMENTS, consumeAttachmentPaste, deleteCardAttachment, loadCardAttachment, saveCardAttachment,
  uploadFilesToCard,
} from '../../attachments.js'
import { uid } from '../../storage.js'

export function useCardAttachments({ boardId, access, sync, session, createDraftCard }) {
  const { boardRef, shareRef, mutate } = sync
  const { openCardId, draftCardRef, setAttachNotice } = session
  const [attachmentBusy, setAttachmentBusy] = useState(false)
  const [attachmentError, setAttachmentError] = useState('')
  const [attachmentDropActive, setAttachmentDropActive] = useState(false)

  useEffect(() => { setAttachmentError('') }, [openCardId])

  const attachFiles = async filesInput => {
    const files = [...(filesInput || [])]
    const cardId = openCardId
    const savedCard = () => boardRef.current?.cards[cardId]
    const isDraft = () => draftCardRef.current?.card.id === cardId
    if (!cardId || !(savedCard() || isDraft()) || files.length === 0 || attachmentBusy) return
    const existing = savedCard()?.attachments || []
    if (existing.length + files.length > MAX_CARD_ATTACHMENTS) {
      setAttachmentError(`A card can hold up to ${MAX_CARD_ATTACHMENTS} attachments.`)
      return
    }
    setAttachmentBusy(true); setAttachmentError('')
    try {
      // A file is enough to make a new card real. The card is created only
      // after the upload, so a refused file never leaves an empty card.
      const { added } = await uploadFilesToCard({
        cardId,
        files,
        upload: file => saveCardAttachment({ boardId, share: shareRef.current, id: uid(), file }),
        isSaved: () => Boolean(savedCard()),
        isDraft,
        createDraft: createDraftCard,
        attach: (id, attachment) => mutate({ type: 'attach-file', cardId: id, attachment }),
        discard: attachment => deleteCardAttachment({ share: shareRef.current, attachment }),
      })
      if (added.length) {
        setAttachNotice({ cardId, names: added })
        window.mobius?.signal?.('item_created', { type: 'card-attachment' })
      }
    } catch (error) {
      setAttachmentError(String(error?.message || 'The file could not be attached.'))
      window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'attach-file' })
    } finally {
      setAttachmentBusy(false)
    }
  }

  const attachFromInput = event => {
    const files = [...(event.target.files || [])]
    event.target.value = ''
    attachFiles(files)
  }

  const attachFromPaste = event => {
    const files = consumeAttachmentPaste(event, access.canWrite)
    if (!files.length) return
    attachFiles(files)
  }

  // The file itself is deleted with the edit that removes it (boardRepository.mutate).
  const removeAttachment = (cardId, attachment) => {
    mutate({ type: 'remove-file', cardId, attachmentId: attachment.id })
  }

  const downloadAttachment = async attachment => {
    setAttachmentError('')
    try {
      const url = await loadCardAttachment({ boardId, share: shareRef.current, attachment })
      const link = document.createElement('a')
      link.href = url
      link.download = attachment.name || 'attachment'
      link.click()
    } catch (error) {
      setAttachmentError(String(error?.message || 'The attachment could not be downloaded.'))
    }
  }

  return { attachmentBusy, attachmentError, attachmentDropActive, setAttachmentDropActive, attachFiles, attachFromInput, attachFromPaste, removeAttachment, downloadAttachment }
}
