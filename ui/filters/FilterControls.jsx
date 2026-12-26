// Filtering by text and label, in the desktop filter bar and the phone's sheet.
import { Button, SearchField } from '@mobius/ui'
import { labelDisplayName, labelsInOrder } from '../../domain.js'
import { LABELS } from '../lists/labels.js'

export function FilterControls({ filters, labelNames }) {
  const { filterText, setFilterText, filterLabels, setFilterLabels, hasFilters } = filters
  return <>
    <SearchField
      className="kb-filter-input"
      placeholder="Filter title, notes, or person…"
      label="Filter cards by title, notes, or person"
      value={filterText}
      onChange={setFilterText}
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
    {hasFilters && <Button variant="ghost" size="sm" className="kb-clear-filters" onClick={() => { setFilterText(''); setFilterLabels([]) }}>Clear filters</Button>}
  </>
}
