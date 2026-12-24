// The open card’s due date chip.
import { Calendar, Plus } from '@openai/apps-sdk-ui/components/Icon'
import { usePopover } from '../menu/popover.jsx'
import { dueChipText, dueTone, localIsoDate } from './dueDates.js'

function shortDate(iso) {
  const [year, month, day] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day)))
}

export function DueChip({ due, canWrite, onChange }) {
  const { rootRef, menuRef, open, setOpen, toggle, layer, menuClass } = usePopover()
  if (!canWrite && !due) return null
  const choose = value => { onChange(value); setOpen(false) }
  const quick = [['Today', 0], ['Tomorrow', 1], ['In a week', 7]]
  return <div className="kb-chip-wrap" ref={rootRef}>
    <button
      type="button"
      className={`kb-detail-chip${due ? ` kb-due-chip is-${dueTone(due)}` : ' is-empty'}`}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-label={due ? `${dueChipText(due)}. Change due date` : 'Add due date'}
      disabled={!canWrite}
      onClick={toggle}
    >
      {due ? <><Calendar aria-hidden="true" />{dueChipText(due)}</> : <><Plus aria-hidden="true" />Due date</>}
    </button>
    {open && layer(<div ref={menuRef} className={menuClass} role="menu" aria-label="Choose due date">
      <div className="kb-menu-heading">Due date</div>
      {quick.map(([label, days]) => {
        const value = localIsoDate(days)
        return <button key={label} type="button" role="menuitemradio" aria-checked={due === value} onClick={() => choose(value)}>
          <span className="kb-menu-label">{label}</span>
          <span className="kb-menu-meta">{shortDate(value)}</span>
        </button>
      })}
      <label className="kb-menu-date">
        <span>Pick a date</span>
        <input type="date" value={due || ''} onChange={event => { if (event.target.value) choose(event.target.value) }} />
      </label>
      {due && <><div className="kb-menu-separator" /><button type="button" role="menuitem" className="kb-menu-danger" onClick={() => choose('')}>Remove due date</button></>}
    </div>)}
  </div>
}
