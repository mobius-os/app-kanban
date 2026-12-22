// One card as it shows on the board.
import { AtSign, Paperclip, PullRequestOpen, SquareCheckCheckboxChecked } from '@openai/apps-sdk-ui/components/Icon'
import { cardDisplayName, checklistProgress, dueDateStatus, formatDueDate, labelDisplayName } from '../../domain.js'
import { cardPullUrls } from '../../operations.js'
import { LABELS } from './labels.js'
import { LinkifiedText } from '../text/LinkifiedText.jsx'
import { CardTileAttachment } from '../card/AttachmentImage.jsx'
import { dueTone } from '../card/dueDates.js'
import { MemberAvatar } from '../people/MemberAvatar.jsx'

// A card on the board reads top to bottom like the open card: the full title,
// the start of the description, one attachment, then a details row (label,
// due date, checklist, pull requests, attachment count, person) when any of
// those are set.
export function Card({ boardId, share, card, labelNames, mine, changed, mentions = 0, assigneeLabel, assigneeMember, lifted, onOpen, onDragStart, canWrite }) {
  const dueStatus = dueDateStatus(card.due)
  const progress = checklistProgress(card.checklist)
  const assignee = (assigneeLabel ?? card.assignee)?.trim()
  const notePreview = String(card.notes || '').trim()
  const attachments = card.attachments || []
  // A card with a file and no title is shown by its picture alone.
  const shownTitle = card.title || (attachments.length ? '' : cardDisplayName(card))
  const pullCount = cardPullUrls(card).length
  const labelled = card.label && card.label !== 'none' && LABELS[card.label]
  const hasDetails = Boolean(mentions || labelled || dueStatus || progress.total || pullCount || attachments.length || assignee)
  // On a phone a person who is the card's only detail sits beside the title instead of on a row of their own.
  const personOnly = Boolean(assignee) && !(mentions || labelled || dueStatus || progress.total || pullCount || attachments.length)
  return (
    <div
      className={`kb-card${mine ? ' is-mine' : ''}${personOnly ? ' is-person-only' : ''}${lifted ? ' kb-lifted' : ''}${canWrite ? '' : ' kb-readonly'}`}
      data-card-id={card.id}
      onPointerDown={canWrite ? e => { if (!e.target.closest('a')) onDragStart(e, card.id) } : undefined}
    >
      <button type="button" className="kb-card-open" aria-label={`Open card details: ${cardDisplayName(card)}`} onClick={() => onOpen(card.id)} />
      {(shownTitle || changed) && <div className={`kb-card-title${card.title ? '' : ' is-placeholder'}`}>
        {changed && <span className="kb-card-new" role="img" aria-label="Changed since you last looked" />}
        <LinkifiedText text={shownTitle} compactLinks />
      </div>}
      {notePreview && <div className="kb-card-notes">{notePreview}</div>}
      <CardTileAttachment boardId={boardId} share={share} attachments={attachments} />
      {hasDetails && <div className="kb-card-meta">
        {/* Purple means you: unread mentions of you, cleared by opening the card's Comments tab. */}
        {mentions > 0 && <span className="kb-card-mention" role="img" aria-label={`Mentioned you ${mentions === 1 ? 'once' : `${mentions} times`}`}>
          <AtSign aria-hidden="true" />{mentions}
        </span>}
        {labelled && <span className="kb-card-label" role="img" style={{ '--kb-lc': LABELS[card.label] }} title={labelDisplayName(card.label, labelNames)}
          aria-label={`Label: ${labelDisplayName(card.label, labelNames)}`}>{labelNames?.[card.label] || ''}</span>}
        {dueStatus && <span className={`kb-due kb-due-${dueStatus} kb-due-tone-${dueTone(card.due)}`}>{formatDueDate(card.due)}</span>}
        {progress.total > 0 && <span className={`kb-card-count${progress.done === progress.total ? ' is-complete' : ''}`} role="img" aria-label={`Checklist: ${progress.done} of ${progress.total} done`}>
          <SquareCheckCheckboxChecked aria-hidden="true" />{progress.done}/{progress.total}
        </span>}
        {pullCount > 0 && <span className="kb-card-count" role="img" aria-label={`${pullCount} pull request${pullCount === 1 ? '' : 's'}`}>
          <PullRequestOpen aria-hidden="true" />{pullCount}
        </span>}
        {attachments.length > 0 && <span className="kb-card-count" role="img" aria-label={`${attachments.length} attachment${attachments.length === 1 ? '' : 's'}`}>
          <Paperclip aria-hidden="true" />{attachments.length}
        </span>}
        <span className="kb-card-meta-spacer" />
        {assignee && <MemberAvatar member={assigneeMember || { name: assignee }} className="kb-avatar" presence={false} />}
      </div>}
    </div>
  )
}
