// The open card’s Activity tab.
// The Activity tab: the card's whole history, newest first, grouped by day.
import { Clock } from '@openai/apps-sdk-ui/components/Icon'
import { Button } from '@mobius/ui'
import { describeAssignmentEvent, restorableAssignment } from '../../assignment.js'
import { DelayedSpinner } from './CardSection.jsx'
import { formatActivityClock, formatActivityTime, groupByDay } from '../../activity.js'
import { EmptyTab } from './EmptyTab.jsx'

export function CardActivity({ card, timeline, status, canWrite, nameFor, onRestore }) {
  const restoreEvent = timeline.find(item => item.event && !item.event.observed)?.event
  const restore = canWrite && restoreEvent ? restorableAssignment(restoreEvent, card) : null
  const restoreButton = restore && <Button variant="ghost" size="sm" className="kb-activity-restore" onClick={() => onRestore(restore)}>
    {nameFor(restore) === 'you' ? 'Put me back' : `Restore ${nameFor(restore)}`}
  </Button>
  return <section className="kb-card-activity" aria-label="Activity">
    {status === 'loading' && <DelayedSpinner label="Loading activity" />}
    {status === 'unsupported' && <p className="kb-activity-note">Full activity appears once this board’s host updates Kanban. Assignment changes are shown below.</p>}
    {status === 'error' && <p className="kb-activity-note">Activity couldn’t be loaded right now.</p>}
    {timeline.length > 0 && <div className="kb-activity-days" tabIndex={0} aria-label="Card activity, newest first">
      {groupByDay(timeline, item => item.at).map(({ day, items }, index) => <div key={`${day}-${index}`} className="kb-day-group">
        {day && <h4 className="kb-day-break">{day}</h4>}
        <ol className="kb-activity-list">
          {items.map(item => <ActivityRow key={item.key} item={item} nameFor={nameFor}
            action={item.event === restoreEvent ? restoreButton : null} />)}
        </ol>
      </div>)}
    </div>}
    {timeline.length === 0 && status !== 'loading' && <EmptyTab icon={Clock} title="No changes yet">
      Moves, edits, assignments and comments on this card will show up here.
    </EmptyTab>}
  </section>
}

function ActivityRow({ item, nameFor, action }) {
  return <li className={`kb-activity-item is-${item.kind}`}>
    <span className="kb-activity-dot" aria-hidden="true" />
    <div className="kb-activity-copy">
      {item.text === undefined
        ? <span>{describeAssignmentEvent(item.event, nameFor)}</span>
        : <span><strong>{item.actor}</strong> {item.text}</span>}
      <small>
        <time dateTime={item.at} title={formatActivityTime(item.at)}>{formatActivityClock(item.at)}</time>
        {item.kind === 'observed' && <> · changed outside Kanban</>}
      </small>
    </div>
    {action}
  </li>
}
