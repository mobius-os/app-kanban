// The open card’s list, and moving it to another one.
import { Check, ChevronDown } from '@openai/apps-sdk-ui/components/Icon'
import { usePopover } from '../menu/popover.jsx'

export function StatusPill({ columns, columnId, colorFor, canWrite, onMove }) {
  const { rootRef, menuRef, open, setOpen, toggle, layer, menuClass } = usePopover()
  const current = columns.find(column => column.id === columnId)
  if (!current) return null
  return <div className="kb-status-pill-wrap" ref={rootRef}>
    <button
      type="button"
      className="kb-status-pill"
      aria-haspopup="menu"
      aria-expanded={open}
      aria-label={`Status: ${current.name}${canWrite ? '. Change status' : ''}`}
      disabled={!canWrite}
      onClick={toggle}
    >
      <span className="kb-status-dot" style={{ background: colorFor(current) }} aria-hidden="true" />
      <span className="kb-status-name">{current.name}</span>
      {canWrite && <ChevronDown aria-hidden="true" />}
    </button>
    {open && layer(<div ref={menuRef} className={menuClass} role="menu" aria-label="Move card to">
      {columns.map(column => <button
        key={column.id}
        type="button"
        role="menuitemradio"
        aria-checked={column.id === columnId}
        onClick={() => { setOpen(false); if (column.id !== columnId) onMove(column.id) }}
      >
        <span className="kb-status-dot" style={{ background: colorFor(column) }} aria-hidden="true" />
        <span className="kb-menu-label">{column.name}</span>
        {column.id === columnId && <Check aria-hidden="true" />}
      </button>)}
    </div>)}
  </div>
}
