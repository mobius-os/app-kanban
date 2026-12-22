// The open card’s description.
// The description preview height lives in ui/card/cardSections.styles.js (.kb-notes-display.is-clamped).
// `text` is the full description when known. While a shared card's moved-out
// description is still loading, the board's preview is shown read-only: an
// edit started from the preview would save a truncated text.
// `maxLength` (shared boards only) refuses a longer text before it is sent;
// the editor keeps the text and says why, so nothing vanishes unsaved.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CardSection, ShowMore } from './CardSection.jsx'
import { InlineCardText } from './InlineCardText.jsx'
import { LinkifiedText } from '../text/LinkifiedText.jsx'

export function DescriptionSection({ cardId, text, canWrite, editable, loading, maxLength, conflict, error, onEditStart, onCommit, onKeepMine, onUseTheirs, onDirtyChange }) {
  const [expanded, setExpanded] = useState(false)
  const [overflows, setOverflows] = useState(false)
  const [refusedLength, setRefusedLength] = useState(0)
  const bodyRef = useRef(null)
  useEffect(() => { setExpanded(false); setRefusedLength(0) }, [cardId])
  useLayoutEffect(() => {
    const body = bodyRef.current?.querySelector('.kb-notes-display')
    if (!body) return undefined
    const measure = () => setOverflows(body.scrollHeight > body.clientHeight + 1)
    measure()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    observer?.observe(body)
    return () => observer?.disconnect()
  }, [text, expanded, editable])
  if (!canWrite && !text) return null
  // An older description may already be longer than the limit: it can still
  // be edited, just not made longer (the host applies the same rule).
  const commit = value => {
    if (maxLength && value.length > maxLength && value.length > (text || '').length) {
      setRefusedLength(value.length)
      return false
    }
    setRefusedLength(0)
    return onCommit(value) === false ? false : value
  }
  const clamp = expanded ? '' : ' is-clamped'
  return <CardSection title="Description" loading={loading}>
    <div className="kb-description" ref={bodyRef}>
      {canWrite && editable ? <InlineCardText
        key={cardId}
        className={`kb-notes-display kb-editable-field${clamp}`}
        value={text}
        placeholder="Add a description…"
        label="Card description"
        links
        onFocus={onEditStart}
        onCommit={commit}
        onCancel={() => setRefusedLength(0)}
        onDirtyChange={onDirtyChange}
      /> : <div className={`kb-notes-display${text ? '' : ' kb-notes-empty'}${clamp}`}>
        {text ? <LinkifiedText text={text} /> : 'Add a description…'}
      </div>}
    </div>
    {(overflows || expanded) && <ShowMore expanded={expanded} onToggle={() => setExpanded(value => !value)} more="Show more" />}
    {conflict && <div className="kb-notes-conflict" role="alert">
      <p>Someone else changed this description while you were editing.</p>
      <div className="kb-notes-conflict-actions">
        <button type="button" className="kb-btn kb-btn-quiet" onClick={onUseTheirs}>Use theirs</button>
        <button type="button" className="kb-btn kb-btn-primary" onClick={onKeepMine}>Keep mine</button>
      </div>
    </div>}
    {refusedLength > 0 && <p className="kb-attachment-error" role="alert">
      Not saved: this description has {refusedLength.toLocaleString()} characters. A shared board keeps at most {maxLength.toLocaleString()}, and a longer one can be edited but not made longer. Make it shorter or move the long part into an attachment.
    </p>}
    {error && <p className="kb-attachment-error" role="alert">{error}</p>}
  </CardSection>
}
