import { Trash } from '@openai/apps-sdk-ui/components/Icon'
import { Button } from '@mobius/ui'

// The last row of a card's Home tab: Delete on the left and, on the right,
// Done while the card is being created or the day an existing card was made.
export function CardFooter({ deleteRef, onDelete, created, onDone }) {
  if (!onDelete && !created && !onDone) return null
  return <div className="kb-card-footer">
    {onDelete && <Button ref={deleteRef} variant="ghost" color="danger" size="sm" className="kb-delete-card" onClick={onDelete}>
      <Trash aria-hidden="true" />
      Delete card
    </Button>}
    {onDone
      ? <Button className="kb-card-done" onClick={onDone}>Done</Button>
      : created && <span className="kb-card-created">{created}</span>}
  </div>
}
