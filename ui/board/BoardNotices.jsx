// Messages between the header and the lists: changed cards, a board that can no
// longer be opened, a nearly full shared board and edits waiting to be recovered.
import { Check } from '@openai/apps-sdk-ui/components/Icon'
import { formatBytes } from '../../capacityAlerts.js'

export function BoardNotices({ boardView, changedIds, onMarkAllSeen, availability, capacity, recoveredCount, recoveryButton }) {
  return <>
    {boardView === 'changed' && changedIds.size > 0 && <div className="kb-view-note" role="status">
      <span>{changedIds.size === 1 ? '1 card changed' : `${changedIds.size} cards changed`} since you last looked. Opening a card marks it as seen.</span>
      <button type="button" className="kb-quiet-action" onClick={onMarkAllSeen}><Check aria-hidden="true" />Mark all as seen</button>
    </div>}
    {availability.kind === 'terminal' && <div className="kb-recovery" role="alert">
      <span>{availability.message}</span>
    </div>}
    {capacity?.nearlyFull && <div className="kb-capacity-warning" role="status">
      <strong>This board is almost full: {formatBytes(capacity.bytes)} of {formatBytes(capacity.limit)}.</strong>
      <span> When it’s full, no one can save changes to it. To make room, move long descriptions into attachments, delete finished cards or move them to another board, or split this board in two.</span>
    </div>}
    {capacity?.filesNearlyFull && <div className="kb-capacity-warning" role="status">
      <strong>This board’s attachment space is almost used up: {capacity.files} of {capacity.fileLimit} files, {formatBytes(capacity.fileBytes)} of {formatBytes(capacity.fileByteLimit)}.</strong>
      <span> New files can’t be added once it’s full. Remove attachments you no longer need, or keep new files on another board.</span>
    </div>}
    {recoveryButton && <div className="kb-recovery" role="status">
      <span>{recoveredCount > 0 ? 'A recovery copy is ready to download.' : 'Unsynced edits are kept on this instance.'}</span>{recoveryButton}
    </div>}
  </>
}
