// All | Mine | Changed | Unassigned, as a switch and as the phone’s Show chip.
import { ChevronDown, Filter } from '@openai/apps-sdk-ui/components/Icon'

const BOARD_VIEW_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'Mine' },
  { id: 'changed', label: 'Changed' },
  { id: 'unassigned', label: 'Unassigned' },
]

// Phones show one chip instead of the view switch and filter button: it names
// the cards being shown and opens both in one sheet. A purple dot means cards
// changed since you last looked.
export function ShowCardsChip({ view, counts, filtered, open, onOpen }) {
  const label = BOARD_VIEW_OPTIONS.find(option => option.id === view)?.label || 'All'
  const changedElsewhere = view !== 'changed' && counts.changed > 0
  return (
    <button
      type="button"
      className={`kb-show-chip${filtered ? ' is-filtered' : ''}${view === 'mine' || view === 'changed' ? ' is-you' : ''}`}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={`Showing ${label.toLocaleLowerCase()} cards, ${counts[view]}${filtered ? ', filtered' : ''}${changedElsewhere ? `, ${counts.changed} changed since you last looked` : ''}. Change what is shown.`}
      onClick={onOpen}
    >
      <span>{label}</span>
      <span className="kb-show-count" aria-hidden="true">{counts[view]}</span>
      {filtered && <Filter aria-hidden="true" />}
      <ChevronDown aria-hidden="true" />
      {changedElsewhere && <span className="kb-show-dot" aria-hidden="true" />}
    </button>
  )
}

export function BoardViewSwitch({ view, counts, onChange }) {
  return (
    <div className="kb-view-switch" role="group" aria-label="Show cards">
      {BOARD_VIEW_OPTIONS.map(option => (
        <button
          key={option.id}
          type="button"
          // Purple marks what is about you: your cards, and what changed since you looked.
          className={`kb-view-option${(option.id === 'mine' || option.id === 'changed') && counts[option.id] > 0 ? ' is-you' : ''}`}
          aria-pressed={view === option.id}
          aria-label={`${option.id === 'mine' ? 'My cards' : option.id === 'changed' ? 'Cards changed since you last looked' : `${option.label} cards`}, ${counts[option.id]}`}
          onClick={() => onChange(option.id)}
        >
          <span>{option.label}</span>
          <span className="kb-view-count" aria-hidden="true">{counts[option.id]}</span>
        </button>
      ))}
    </div>
  )
}
