// The sideways-scrolling row of lists, its edge arrows and the card being dragged.
import { ChevronLeft, ChevronRight, Plus } from '@openai/apps-sdk-ui/components/Icon'
import { ListLane } from './ListLane.jsx'
import { cardDisplayName } from '../../domain.js'

export function BoardLanes({ board, access, view, drags, lists, scroll, listMenu, renderCard, addCard }) {
  const { drag } = drags
  const { addColumn } = lists
  const { boardScrollRef, animateColumns, boardEdges, scrollLists } = scroll
  return (
    <>
      <div className={`kb-board${animateColumns ? ' kb-board-enter' : ''}${board.columns.length === 0 ? ' kb-board-empty' : ''}`} ref={boardScrollRef}>
        {board.columns.length === 0 && <div className="kb-empty-board-state">
          <div className="kb-empty-board-title">No lists yet</div>
          <div className="kb-empty">Add a list to start organizing this board.</div>
          <button className="kb-btn kb-btn-primary" disabled={!access.canWrite} onClick={addColumn}>
            <Plus /> Add list
          </button>
        </div>}
        {board.columns.map((col, columnIndex) => <ListLane
          key={col.id}
          col={col}
          columnIndex={columnIndex}
          board={board}
          access={access}
          view={view}
          drags={drags}
          lists={lists}
          listMenu={listMenu}
          renderCard={renderCard}
          addCard={addCard}
        />)}
        {access.canWrite && board.columns.length > 0 && <button className="kb-addcol" onClick={addColumn}><Plus /> Add list</button>}
      </div>
      {boardEdges.before && <button type="button" className="kb-board-edge is-before" aria-label="Show earlier lists" title="Earlier lists" onClick={() => scrollLists(-1)}><ChevronLeft aria-hidden="true" /></button>}
      {boardEdges.after && <button type="button" className="kb-board-edge is-after" aria-label="Show more lists" title="More lists" onClick={() => scrollLists(1)}><ChevronRight aria-hidden="true" /></button>}

      {drag?.moved && (
        <div
          className="kb-card kb-ghost"
          style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.w }}
        >
          <div className="kb-card-title">{cardDisplayName(board.cards[drag.cardId])}</div>
        </div>
      )}
    </>
  )
}
