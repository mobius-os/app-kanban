// The open card’s title.
import { canBeUntitled } from '../../domain.js'
import { InlineCardText } from './InlineCardText.jsx'

export function CardTitleEditor({ card, canWrite, autoFocus, onCommit, onCancel, onDirtyChange }) {
  const commitTitle = value => {
    const title = value.trim()
    // A blank title is refused unless a file already says what the card is;
    // an empty new card stays unsaved.
    if (!title && !canBeUntitled(card)) return card.title || ''
    if (title !== card.title && onCommit(title) === false) return false
    return title
  }

  return (
    <div className="kb-detail-field kb-title-field">
      {canWrite ? (
        <InlineCardText
          key={card.id}
          className="kb-title-display kb-editable-field"
          value={card.title}
          autoFocus={autoFocus}
          placeholder="Card title…"
          label="Card title"
          onCommit={commitTitle}
          onCancel={() => {
            if (!card.title) onCancel?.()
          }}
          onDirtyChange={onDirtyChange}
        />
      ) : (
        <div className="kb-title-display">{card.title}</div>
      )}
    </div>
  )
}
