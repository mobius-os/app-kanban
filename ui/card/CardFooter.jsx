// The last row of the open card’s Home tab.
// The last row of a card's Home tab: Delete on the left and, on the right,
// Done while the card is being created or the day an existing card was made.
import { Trash } from '@openai/apps-sdk-ui/components/Icon'

export function CardFooter({ deleteRef, onDelete, created, onDone }) {
  if (!onDelete && !created && !onDone) return null
  return <div className="kb-card-footer">
    {onDelete && <button ref={deleteRef} type="button" className="kb-btn kb-delete-card" onClick={onDelete}>
      <Trash aria-hidden="true" />
      Delete card
    </button>}
    {onDone
      ? <button type="button" className="kb-btn kb-btn-primary kb-card-done" onClick={onDone}>Done</button>
      : created && <span className="kb-card-created">{created}</span>}
  </div>
}
