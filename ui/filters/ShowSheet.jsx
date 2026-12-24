// The phone's Show sheet: the card views and the filters in one place.
import { BoardViewSwitch } from './BoardViewSwitch.jsx'
import { FilterControls } from './FilterControls.jsx'

export function ShowSheet({ filters, views, labelNames }) {
  const { showOpen, setShowOpen, showSheetRef } = filters
  const { boardView, viewCounts, chooseBoardView } = views
  return showOpen && (
    <>
      <div className="kb-scrim" onClick={() => setShowOpen(false)} />
      <div ref={showSheetRef} tabIndex={-1} className="kb-sheet kb-show-sheet" role="dialog" aria-modal="true" aria-label="Show cards">
        <div className="kb-sheet-grab" />
        <div className="kb-sheet-row kb-sheet-row-between">
          <h3>Show</h3>
          <button className="kb-btn kb-btn-quiet" onClick={() => setShowOpen(false)}>Close</button>
        </div>
        <BoardViewSwitch view={boardView} counts={viewCounts} onChange={chooseBoardView} />
        <FilterControls filters={filters} labelNames={labelNames} />
      </div>
    </>
  )
}
