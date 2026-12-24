// Filtering by text and label, in the desktop filter bar and the phone's sheet.
import { labelDisplayName, labelsInOrder } from '../../domain.js'
import { LABELS } from '../lists/labels.js'

export function FilterControls({ filters, labelNames }) {
  const { filterText, setFilterText, filterLabels, setFilterLabels, hasFilters } = filters
  return <>
    <input
      className="kb-input kb-filter-input"
      type="search"
      placeholder="Filter title, notes, or person…"
      aria-label="Filter cards by title, notes, or person"
      value={filterText}
      onChange={event => setFilterText(event.target.value)}
    />
    <div className="kb-filter-labels" aria-label="Filter by label">
      {labelsInOrder(Object.keys(LABELS), labelNames).map(name => {
        const color = LABELS[name]
        const active = filterLabels.includes(name)
        return <button
          key={name}
          className={`kb-filter-label-btn${active ? ' kb-on' : ''}`}
          aria-label={name === 'none' ? 'Filter unlabeled cards' : `Filter ${labelDisplayName(name, labelNames)} cards`}
          aria-pressed={active}
          onClick={() => setFilterLabels(labels =>
            labels.includes(name) ? labels.filter(label => label !== name) : [...labels, name],
          )}
        >
          <span
            className={`kb-filter-dot${name === 'none' ? ' kb-none' : ''}`}
            style={name === 'none' ? undefined : { background: color }}
          />
          <span>{name === 'none' ? 'Unlabeled' : labelDisplayName(name, labelNames)}</span>
        </button>
      })}
    </div>
    {hasFilters && <button className="kb-btn kb-btn-quiet kb-clear-filters" onClick={() => { setFilterText(''); setFilterLabels([]) }}>Clear filters</button>}
  </>
}
