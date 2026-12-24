// The open card’s attachments, and the note that says where a pasted file went.
import { useEffect, useRef, useState } from 'react'
import { Paperclip, Plus, Trash } from '@openai/apps-sdk-ui/components/Icon'
import { MAX_CARD_ATTACHMENTS, isPreviewImage } from '../../attachments.js'
import { CardSection, ShowMore } from './CardSection.jsx'
import { AttachmentImage, fileBadge } from './AttachmentImage.jsx'

export const ATTACHMENT_PREVIEW_ITEMS = 3

// Attachments show their first row of files and "Show N more", like the
// checklist. A card without attachments shows the add action on the heading
// line instead, beside a visible reminder that files can be pasted or dropped:
// a tooltip alone never reaches touch or keyboard users. Each card mounts its
// own section (keyed by card), so a file added past the first row expands the
// list to show it.
export function AttachmentsSection({ boardId, share, attachments, canWrite, busy, error, onPick, onPreview, onDownload, onRemove }) {
  const count = attachments.length
  const [expanded, setExpanded] = useState(false)
  const shownCount = useRef(count)
  useEffect(() => {
    if (count > shownCount.current && count > ATTACHMENT_PREVIEW_ITEMS) setExpanded(true)
    shownCount.current = count
  }, [count])
  if (!count && !canWrite) return null
  const full = count >= MAX_CARD_ATTACHMENTS
  const addProps = {
    type: 'button',
    disabled: busy || full,
    onClick: onPick,
    title: full ? `Limit of ${MAX_CARD_ATTACHMENTS} reached` : 'Images or files. You can also drop or paste them onto the card.',
  }
  const errorLine = error && <p className="kb-attachment-error" role="alert">{error}</p>
  if (!count) return <section className="kb-section" aria-label="Attachments">
    <div className="kb-section-line">
      <h3>Attachments</h3>
      {canWrite && <span className="kb-attach-hint">Paste <span className="kb-attach-hint-drop">or drop </span>files here</span>}
      <button className="kb-detail-chip is-empty" {...addProps}><Plus aria-hidden="true" />{busy ? 'Adding files…' : 'Add attachment'}</button>
    </div>
    {errorLine}
  </section>
  const visible = expanded ? attachments : attachments.slice(0, ATTACHMENT_PREVIEW_ITEMS)
  const hidden = count - ATTACHMENT_PREVIEW_ITEMS
  return <CardSection title="Attachments" meta={<span className="kb-section-count">{count}</span>}>
    <div className="kb-attachment-tiles">
      {visible.map(attachment => {
        const image = isPreviewImage(attachment)
        const name = attachment.name || (image ? 'Image' : 'Attachment')
        return <figure className="kb-attachment-tile" key={attachment.id}>
          <button type="button" className="kb-attachment-open" aria-label={image ? `Preview ${name}` : `Download ${name}`} title={name}
            onClick={() => (image ? onPreview(attachment) : onDownload(attachment))}>
            {image
              ? <AttachmentImage boardId={boardId} share={share} attachment={attachment} className="kb-attachment-thumb" alt="" />
              : <span className="kb-attachment-thumb kb-attachment-file" aria-hidden="true">{fileBadge(attachment)}</span>}
            <figcaption>{name}</figcaption>
          </button>
          {canWrite && <button type="button" className="kb-iconbtn kb-attachment-remove" aria-label={`Remove ${name}`} onClick={() => onRemove(attachment)}><Trash /></button>}
        </figure>
      })}
    </div>
    {(hidden > 0 || canWrite) && <div className="kb-section-actions">
      {hidden > 0 && <ShowMore expanded={expanded} onToggle={() => setExpanded(value => !value)} more={`Show ${hidden} more`} less="Show fewer" />}
      {canWrite && <button className="kb-quiet-action" {...addProps}><Paperclip aria-hidden="true" />{busy ? 'Adding files…' : 'Add attachment'}</button>}
    </div>}
    {errorLine}
  </CardSection>
}

// A file pasted or dropped while Comments or Activity is showing lands on the
// Home tab, out of sight. This line says so where the person is looking.
export function AttachedNotice({ names, onView }) {
  const text = names.length === 1
    ? `“${names[0]}” was added to this card’s attachments`
    : `${names.length} files were added to this card’s attachments`
  return <div className="kb-attach-notice" role="status">
    <Paperclip aria-hidden="true" />
    <span>{text}</span>
    <button type="button" className="kb-quiet-action" onClick={onView}>View</button>
  </div>
}
