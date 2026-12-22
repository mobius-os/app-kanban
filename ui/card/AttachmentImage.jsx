// An attached picture, and the one attachment a board card shows.
// `unavailable` replaces the grey "Unavailable" box when the picture can't be
// loaded (for example while the board is reconnecting).
import { useEffect, useState } from 'react'
import { isPreviewImage, loadCardAttachment } from '../../attachments.js'

export function AttachmentImage({ boardId, share, attachment, className, alt = '', unavailable = null }) {
  const [src, setSrc] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    setSrc(''); setFailed(false)
    loadCardAttachment({ boardId, share, attachment }).then(value => {
      if (alive) setSrc(value)
    }).catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [boardId, share?.host, share?.oid, attachment.id, attachment.path])
  if (failed) return unavailable || <span className={`${className} kb-image-missing`} role="img" aria-label="Image unavailable" />
  if (!src) return <span className={`${className} kb-image-loading`} aria-hidden="true" />
  return <img className={className} src={src} alt={alt} />
}

export function fileBadge(attachment) {
  const extension = String(attachment.name || '').split('.').pop()
  return extension && extension.length <= 5 && extension !== attachment.name ? extension.toLocaleUpperCase() : 'FILE'
}

// A board card shows one attachment: its first picture, or, when it has only
// files, the first file's name. The details row counts all of them.
export function CardTileAttachment({ boardId, share, attachments }) {
  const attachment = attachments.find(isPreviewImage) || attachments[0]
  if (!attachment) return null
  const fileLine = <div className="kb-card-file">
    <span className="kb-card-file-badge">{fileBadge(attachment)}</span>
    <span className="kb-card-file-name">{attachment.name || 'Attachment'}</span>
  </div>
  // A picture that can't be reached shrinks to its file line instead of an empty box.
  if (isPreviewImage(attachment)) return <AttachmentImage boardId={boardId} share={share} attachment={attachment} className="kb-card-picture" alt="" unavailable={fileLine} />
  return fileLine
}
