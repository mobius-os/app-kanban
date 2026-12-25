// An attached picture, shown large over everything else.
import { Button } from '@mobius/ui'
import { AttachmentImage } from './AttachmentImage.jsx'

export function Lightbox({ boardId, share, previewAttachment, setPreviewAttachment, lightboxRef }) {
  return previewAttachment && (
    <>
      <div className="kb-scrim kb-lightbox-scrim" onClick={() => setPreviewAttachment(null)} />
      {/* The viewer box covers most of the screen above the backdrop, so a
          tap anywhere except on the picture itself closes it. */}
      <div ref={lightboxRef} tabIndex={-1} className="kb-lightbox" role="dialog" aria-modal="true" aria-label={`Preview ${previewAttachment.name || 'image'}`}
        onClick={event => { if (!event.target.closest('.kb-lightbox-image')) setPreviewAttachment(null) }}>
        <Button variant="outline" className="kb-lightbox-close" onClick={() => setPreviewAttachment(null)}>Close</Button>
        <AttachmentImage boardId={boardId} share={share} attachment={previewAttachment} className="kb-lightbox-image" alt={previewAttachment.name || 'Card image'} />
        <div className="kb-lightbox-caption">{previewAttachment.name || 'Image'}</div>
      </div>
    </>
  )
}
