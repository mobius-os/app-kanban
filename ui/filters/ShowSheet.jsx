// The phone's Show sheet: the card views and the filters in one place.
import { Modal } from '@mobius/ui'
import { BoardViewSwitch } from './BoardViewSwitch.jsx'
import { FilterControls } from './FilterControls.jsx'

export function ShowSheet({ filters, views, labelNames }) {
  const { showOpen, setShowOpen } = filters
  const { boardView, viewCounts, chooseBoardView } = views
  return (
    <Modal open={showOpen} onClose={() => setShowOpen(false)} title="Show" className="kb-show-sheet">
      <BoardViewSwitch view={boardView} counts={viewCounts} onChange={chooseBoardView} />
      <FilterControls filters={filters} labelNames={labelNames} />
    </Modal>
  )
}
