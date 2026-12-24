// Offered after a person is taken off a card.
import { hasAssignment } from '../../assignment.js'

export function UndoToast({ assignmentUndo, nameForRef, undoAssignment }) {
  return assignmentUndo && (
    <div className="kb-undo-toast" role="status">
      <span>{hasAssignment(assignmentUndo.to)
        ? `Replaced ${nameForRef(assignmentUndo.from)} with ${nameForRef(assignmentUndo.to)}`
        : `Removed ${nameForRef(assignmentUndo.from)} from this card`}</span>
      <button type="button" className="kb-undo-action" onClick={undoAssignment}>Undo</button>
    </div>
  )
}
