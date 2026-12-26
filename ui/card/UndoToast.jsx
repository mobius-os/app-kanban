// Offered after a person is taken off a card.
import { Button } from '@mobius/ui'
import { hasAssignment } from '../../assignment.js'

export function UndoToast({ assignmentUndo, nameForRef, undoAssignment }) {
  return assignmentUndo && (
    <div className="m-toast kb-undo-toast" role="status">
      <span className="m-toast__text">{hasAssignment(assignmentUndo.to)
        ? `Replaced ${nameForRef(assignmentUndo.from)} with ${nameForRef(assignmentUndo.to)}`
        : `Removed ${nameForRef(assignmentUndo.from)} from this card`}</span>
      <Button variant="ghost" size="sm" onClick={undoAssignment}>Undo</Button>
    </div>
  )
}
