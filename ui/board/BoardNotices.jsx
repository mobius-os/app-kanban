// Messages between the header and the lists: changed cards, a board that can no
// longer be opened, a nearly full shared board and edits waiting to be recovered.
import { Check } from '@openai/apps-sdk-ui/components/Icon'
import { Alert, Button } from '@mobius/ui'
import { formatBytes } from '../../capacityAlerts.js'

export function BoardNotices({ boardView, changedIds, onMarkAllSeen, availability, capacity, recoveredCount, recoveryButton }) {
  const messages = [
    availability.kind === 'terminal' && <Alert key="closed" tone="danger" title={availability.message} />,
    capacity?.nearlyFull && <Alert key="full" tone="warning" title={`This board is almost full: ${formatBytes(capacity.bytes)} of ${formatBytes(capacity.limit)}.`}>
      When it’s full, no one can save changes to it. To make room, move long descriptions into attachments, delete finished cards or move them to another board, or split this board in two.
    </Alert>,
    capacity?.filesNearlyFull && <Alert key="files" tone="warning" title={`This board’s attachment space is almost used up: ${capacity.files} of ${capacity.fileLimit} files, ${formatBytes(capacity.fileBytes)} of ${formatBytes(capacity.fileByteLimit)}.`}>
      New files can’t be added once it’s full. Remove attachments you no longer need, or keep new files on another board.
    </Alert>,
    recoveryButton && <Alert key="recovery" tone="warning" title={recoveredCount > 0 ? 'A recovery copy is ready to download.' : 'Unsynced edits are kept on this instance.'} actions={recoveryButton} />,
  ].filter(Boolean)
  return <>
    {boardView === 'changed' && changedIds.size > 0 && <div className="kb-view-note" role="status">
      <span>{changedIds.size === 1 ? '1 card changed' : `${changedIds.size} cards changed`} since you last looked. Opening a card marks it as seen.</span>
      <Button variant="ghost" size="sm" icon={<Check aria-hidden="true" />} onClick={onMarkAllSeen}>Mark all as seen</Button>
    </div>}
    {messages.length > 0 && <div className="kb-notices">{messages}</div>}
  </>
}
