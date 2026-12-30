// The open card: owns what is loaded and in progress for it, and lays out its
// sheet. It stays mounted while no card is open, so an upload or a save that
// outlives the sheet keeps its state.
import { useEffect, useRef } from 'react'
import { X } from '@openai/apps-sdk-ui/components/Icon'
import { Button } from '@mobius/ui'
import { useCardDescription } from './useCardDescription.js'
import { useCardComments } from './useCardComments.js'
import { useCardAttachments } from './useCardAttachments.js'
import { usePullStatuses } from './usePullStatuses.js'
import { MAX_NOTES_CHARS, cardTimeline, entryAuthorship } from '../../activity.js'
import { cardAssignmentTimeline } from '../../assignment.js'
import { MemberAvatar } from '../people/MemberAvatar.jsx'
import { StatusPill } from './StatusPill.jsx'
import { LABELS, columnColor } from '../lists/labels.js'
import { SaveControl } from './SaveControl.jsx'
import { CardTabs } from './CardTabs.jsx'
import { hasExternalNotes } from '../../operations.js'
import { CardTitleEditor } from './CardTitleEditor.jsx'
import { AssigneePicker } from './AssigneePicker.jsx'
import { LabelChip } from './LabelChip.jsx'
import { DueChip } from './DueChip.jsx'
import { CopyCardButton } from './CopyCardButton.jsx'
import { DescriptionSection } from './DescriptionSection.jsx'
import { AttachedNotice, AttachmentsSection } from './AttachmentsSection.jsx'
import { ChecklistSection } from './ChecklistSection.jsx'
import { PullRequestSection } from './PullRequestSection.jsx'
import { CardFooter } from './CardFooter.jsx'
import { CardComments } from './CardComments.jsx'
import { CardActivity } from './CardActivity.jsx'

export function OpenCard({ token, boardId, board, share, online, access, session, sync, people, actions, assignments, details, syncNote, setSyncNote, markSeenRef }) {
  const {
    openCardId, draftCard, setDraftCard, newCardId, cardTab, setCardTab, attachNotice, setAttachNotice,
    cardSheetRef, closeCard, setOpenCardId, setPreviewAttachment, confirmDeleteCard, setConfirmDeleteCard,
    deleteCardButtonRef, closeDeleteCardConfirm, cardDeleteConfirmRef,
  } = session
  const { displayMembers, memberAvatars, selfMember, myLabel, nameForRef, mentionables } = people
  const {
    createDraftCard, updateCard, moveCard, mutateCard, addCheckItem, editCheckItem, toggleCheckItem, removeCheckItem, deleteCard,
  } = actions
  const { assignmentLog, assignCard } = assignments
  const { cardDetails, savedTick } = details
  const { mutate } = sync
  const description = useCardDescription({ boardId, openCardId, board, syncNote, setSyncNote, details, sync, updateCard })
  const {
    cardSaveState, setCardSaveState, noteCardEditing, notesConflict, notesError,
    shownNotes, beginNotesEdit, notesEditBase, saveCardNotes, resolveNotesConflict,
  } = description
  const { commentPosting, commentError, postComment } = useCardComments({ boardId, openCardId, details, sync, setSyncNote, markSeenRef, mentionables })
  const attachments = useCardAttachments({ boardId, access, sync, session, createDraftCard })
  const {
    attachmentBusy, attachmentError, attachmentDropActive, setAttachmentDropActive,
    attachFiles, attachFromInput, attachFromPaste, removeAttachment, downloadAttachment,
  } = attachments
  const { pullStatuses, setPullStatusRefresh } = usePullStatuses({ linkedCard: board.cards[openCardId], online, token })

  const fileInputRef = useRef(null)

  const isDraftCard = draftCard?.boardId === boardId && draftCard.card.id === openCardId
  const openCard_ = openCardId ? board.cards[openCardId] || (isDraftCard ? draftCard.card : null) : null
  // Deleted elsewhere while open: its sheet is gone, so no card is open.
  const openCardGone = Boolean(openCardId) && !openCard_
  useEffect(() => { if (openCardGone) closeCard() }, [openCardGone])
  const isNewCard = newCardId !== null && newCardId === openCardId
  // A saved card's title commit edits it; a draft's first commit creates it.
  const commitCardTitle = title => (isDraftCard ? createDraftCard(openCard_.id, { title }) : updateCard(openCard_.id, { title }))
  const patchOpenCard = patch => isDraftCard
    ? setDraftCard(current => ({ ...current, card: { ...current.card, ...patch } }))
    : updateCard(openCard_.id, patch)
  // A new card's list is the one whose Add card was pressed, until it is changed.
  const openCardColumn = openCard_ ? board.columns.find(column => (isDraftCard ? column.id === draftCard.columnId : column.cardIds.includes(openCard_.id))) : null
  const moveOpenCard = columnId => (isDraftCard
    ? setDraftCard(current => ({ ...current, columnId }))
    : moveCard(openCard_.id, columnId, null))
  // A card that is not on the board yet has nothing to delete.
  const canDeleteOpenCard = access.canWrite && !isDraftCard
  const openDetails = openCard_ && cardDetails?.cardId === openCard_.id ? cardDetails : null
  // A shared card's long description loads separately; until it has, only a
  // shortened preview is known, so neither editing nor copying may use it.
  const openCardFullNotesKnown = !hasExternalNotes(openCard_) || openDetails?.status === 'ok'
  // Activity by someone on a shared board names them as the board shows them;
  // on a private board every entry is this owner's (or their agent's).
  const authorContext = { shared: Boolean(share), memberIds: selfMember?.member_ids || (selfMember?.member_id ? [selfMember.member_id] : []) }
  const activityActor = entry => entryAuthorship(entry, authorContext).label
  const openTimeline = openCard_ && !isDraftCard ? cardTimeline({
    card: openCard_,
    activity: openDetails?.activity || [],
    assignmentTimeline: cardAssignmentTimeline(openCard_, assignmentLog?.observed),
    actorName: activityActor,
  }) : []
  // A comment names its author like activity does; on a private board every
  // comment is the owner's. Own comments get the tinted bubble.
  const ownComment = comment => entryAuthorship(comment, authorContext).own
  const commentAvatar = comment => {
    // Never borrow someone's avatar merely because a peer claimed their host.
    // A photo needs the verified member id and a host that is not a join-time
    // claim: yours, or the board host's own (it serves this board).
    const mid = comment.by?.member_id
    const member = mid && (displayMembers || []).find(m => m.member_id === mid || m.member_ids?.includes(mid))
    const own = ownComment(comment)
    return <MemberAvatar member={{ name: own ? 'You' : (comment.by?.name || 'Unverified author'),
      avatar: member && (own || member.host_owner === true) ? memberAvatars[member.host] || '' : '' }} small presence={false} />
  }
  const openCommentCount = openDetails?.comments?.length
    || (Number.isInteger(openCard_?.commentsCount) && openCard_.commentsCount > 0 ? openCard_.commentsCount : 0)
  // A card has the same frame from the moment Add card opens it: three tabs
  // sharing one sheet. Hidden panels stay mounted, so a draft comment or an
  // open list survives a switch. A card not yet saved has nothing to load.
  const cardPanel = id => ({
    id: `kb-card-panel-${id}`, role: 'tabpanel', 'aria-labelledby': `kb-card-tab-${id}`, hidden: cardTab !== id,
  })
  const openDetailsStatus = isDraftCard ? 'ok' : (openDetails?.status || 'loading')
  const attachedNotice = attachNotice && attachNotice.cardId === openCard_?.id
    ? <AttachedNotice names={attachNotice.names} onView={() => { setCardTab('home'); setAttachNotice(null) }} />
    : null
  const createdLabel = openCard_?.createdAt && !Number.isNaN(Date.parse(openCard_.createdAt))
    ? `Created ${new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: new Date(openCard_.createdAt).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }).format(new Date(openCard_.createdAt))}`
    : ''

  return openCard_ && (
    <>
      <div className="kb-scrim" onClick={closeCard} />
      <div
        ref={cardSheetRef}
        tabIndex={-1}
        className={`kb-sheet kb-card-sheet${attachmentDropActive ? ' is-dropping' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={isDraftCard ? 'New card' : 'Card details'}
        onPaste={attachFromPaste}
        onDragOver={event => { if (access.canWrite && event.dataTransfer?.types?.includes('Files')) { event.preventDefault(); setAttachmentDropActive(true) } }}
        onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setAttachmentDropActive(false) }}
        onDrop={event => { if (!event.dataTransfer?.files?.length) return; event.preventDefault(); setAttachmentDropActive(false); if (access.canWrite) attachFiles(event.dataTransfer.files) }}
      >
        <div className="kb-card-toolbar">
          {openCardColumn && <StatusPill columns={board.columns} columnId={openCardColumn.id} colorFor={columnColor} canWrite={access.canWrite}
            onMove={moveOpenCard} />}
          {isNewCard && <span className="kb-card-new-label">New card</span>}
          <span className="kb-card-toolbar-spacer" />
          <SaveControl state={cardSaveState} tick={savedTick} />
          <button type="button" className="kb-iconbtn kb-card-close" aria-label="Close card" title="Close. Your changes are already saved." onClick={closeCard}><X /></button>
        </div>
        <CardTabs tab={cardTab} onChange={setCardTab} counts={{ comments: openCommentCount, activity: openTimeline.length }} />
        <div className="kb-card-panels">
        <div className="kb-card-panel kb-card-panel-home" {...cardPanel('home')}>
          <CardTitleEditor card={openCard_} canWrite={access.canWrite} autoFocus={isNewCard && !openCard_.title} onDirtyChange={noteCardEditing} onCommit={title => {
            setCardSaveState('saving')
            const saved = commitCardTitle(title)
            if (saved === false) setCardSaveState('idle')
            return saved
          }} onCancel={() => { if (isDraftCard) { setDraftCard(null); setOpenCardId(null) } }} />
          <div className="kb-detail-chips">
            <AssigneePicker
              card={openCard_}
              canWrite={access.canWrite}
              members={displayMembers}
              share={share}
              chip
              onUpdate={patch => isDraftCard ? patchOpenCard(patch) : assignCard(openCard_.id, { label: patch.assignee, host: patch.assigneeHost })}
            />
            <LabelChip label={openCard_.label} labels={LABELS} names={board.labelNames} canWrite={access.canWrite}
              onChange={label => patchOpenCard({ label })} onRename={(color, name) => mutate({ type: 'name-label', color, name })} />
            <DueChip due={openCard_.due} canWrite={access.canWrite} onChange={due => patchOpenCard({ due })} />
            {!isDraftCard && <CopyCardButton key={openCard_.id} title={openCard_.title}
              notes={shownNotes(openDetails, openCard_)} ready={openCardFullNotesKnown} />}
          </div>

          <DescriptionSection
            cardId={openCard_.id}
            text={shownNotes(openDetails, openCard_)}
            canWrite={access.canWrite}
            editable={openCardFullNotesKnown}
            loading={hasExternalNotes(openCard_) && (!openDetails || openDetails.status === 'loading')}
            maxLength={share && openDetails?.status === 'ok' ? MAX_NOTES_CHARS : null}
            conflict={notesConflict?.cardId === openCard_.id}
            error={notesError}
            onEditStart={() => beginNotesEdit(openCard_.id)}
            onDirtyChange={noteCardEditing}
            onCommit={notes => {
              setCardSaveState('saving')
              return saveCardNotes(openCard_.id, notes, notesEditBase(openCard_.id))
            }}
            onKeepMine={() => resolveNotesConflict(true)}
            onUseTheirs={() => resolveNotesConflict(false)}
          />

          {access.canWrite && <input
            ref={fileInputRef}
            className="kb-visually-hidden"
            type="file"
            multiple
            tabIndex={-1}
            disabled={attachmentBusy}
            onChange={attachFromInput}
          />}
          <AttachmentsSection
            key={openCard_.id}
            boardId={boardId}
            share={share}
            attachments={openCard_.attachments || []}
            canWrite={access.canWrite}
            busy={attachmentBusy}
            error={attachmentError}
            onPick={() => fileInputRef.current?.click()}
            onPreview={attachment => setPreviewAttachment(attachment)}
            onDownload={downloadAttachment}
            onRemove={attachment => removeAttachment(openCard_.id, attachment)}
          />

          <ChecklistSection
            checklist={Array.isArray(openCard_.checklist) ? openCard_.checklist : []}
            canWrite={access.canWrite}
            onAdd={text => addCheckItem(openCard_.id, text)}
            onToggle={itemId => toggleCheckItem(openCard_.id, itemId)}
            onDelete={itemId => removeCheckItem(openCard_.id, itemId)}
            onEdit={(itemId, text) => editCheckItem(openCard_.id, itemId, text)}
          />

          <PullRequestSection card={openCard_} canWrite={access.canWrite} online={online} statuses={pullStatuses}
            onUpdate={(previousUrl, nextUrl) => mutateCard({ type: 'edit-pull-request', cardId: openCard_.id, previousUrl, nextUrl })}
            onRefresh={() => setPullStatusRefresh(value => value + 1)} />

          {canDeleteOpenCard && confirmDeleteCard
            ? <div ref={cardDeleteConfirmRef} tabIndex={-1} className="kb-col-confirm kb-card-delete-confirm" role="alertdialog" aria-modal="true" aria-label="Delete card">
              <div className="kb-col-confirm-copy">Delete this card{share ? ' for everyone on this board' : ''}? This can’t be undone.</div>
              <div className="kb-col-confirm-actions">
                <Button variant="outline" size="sm" onClick={closeDeleteCardConfirm}>Cancel</Button>
                <Button color="danger" size="sm" onClick={() => deleteCard(openCard_.id)}>Delete</Button>
              </div>
            </div>
            : <CardFooter
              deleteRef={deleteCardButtonRef}
              onDelete={canDeleteOpenCard ? () => setConfirmDeleteCard(true) : null}
              created={isDraftCard ? '' : createdLabel}
              onDone={isNewCard ? closeCard : null}
            />}
        </div>
        <div className="kb-card-panel kb-card-panel-comments" {...cardPanel('comments')}>
          <CardComments
            card={openCard_}
            comments={openDetails?.comments || []}
            status={openDetailsStatus}
            canWrite={access.canWrite && !isDraftCard}
            emptyHint={isDraftCard ? 'Comments open as soon as the card has a title or a file.' : ''}
            notice={attachedNotice}
            posting={commentPosting}
            postError={commentError}
            actorName={activityActor}
            avatarFor={commentAvatar}
            isOwn={ownComment}
            onPost={postComment}
            mentionables={mentionables}
            selfLabel={myLabel}
            active={cardTab === 'comments'}
          />
        </div>
        <div className="kb-card-panel" {...cardPanel('activity')}>
          <CardActivity
            card={openCard_}
            timeline={openTimeline}
            status={openDetailsStatus}
            canWrite={access.canWrite}
            nameFor={nameForRef}
            onRestore={ref => assignCard(openCard_.id, ref)}
          />
          {attachedNotice}
        </div>
        </div>
      </div>
    </>
  )
}
