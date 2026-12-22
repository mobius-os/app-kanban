// The Home | Comments | Activity tab list.
import { useRef } from 'react'

const CARD_TABS = [['home', 'Home'], ['comments', 'Comments'], ['activity', 'Activity']]

// Home | Comments | Activity across the top of an open card. Arrow keys move
// between the tabs and only the selected one is in the Tab order, as in any
// tab list; each tab names a panel the Board renders (kb-card-panel-<id>).
export function CardTabs({ tab, counts, onChange }) {
  const listRef = useRef(null)
  const step = event => {
    const offset = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!offset) return
    event.preventDefault()
    const index = CARD_TABS.findIndex(([id]) => id === tab)
    const [next] = CARD_TABS[(index + offset + CARD_TABS.length) % CARD_TABS.length]
    onChange(next)
    listRef.current?.querySelector(`#kb-card-tab-${next}`)?.focus()
  }
  return <div ref={listRef} className="kb-card-tabs" role="tablist" aria-label="Card sections" onKeyDown={step}>
    {CARD_TABS.map(([id, label]) => <button
      key={id}
      id={`kb-card-tab-${id}`}
      type="button"
      role="tab"
      className="kb-card-tab"
      aria-selected={tab === id}
      aria-controls={`kb-card-panel-${id}`}
      tabIndex={tab === id ? 0 : -1}
      onClick={() => onChange(id)}
    >
      {label}
      {counts[id] > 0 && <span className="kb-view-count">{counts[id]}</span>}
    </button>)}
  </div>
}
