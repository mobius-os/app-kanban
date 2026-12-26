// One list: folded to a rail, or its header, cards and Add card.
import { Plus } from '@openai/apps-sdk-ui/components/Icon'
import { Button } from '@mobius/ui'
import { listIsFolded } from '../../domain.js'
import { LABELS } from './labels.js'

export function ListLane({ col, columnIndex, board, access, view, drags, lists, listMenu, renderCard, addCard }) {
  const { cardVisible, narrowed, hasFilters, boardView, listFolds, setListFolded } = view
  const { drag, columnDrag, startColumnDrag } = drags
  const { renamingColumnId, setRenamingColumnId, renameColumn, confirmDeleteCol, setConfirmDeleteCol, columnConfirmRef, deleteColumn } = lists
  const showGap = drag && drag.moved && drag.overCol === col.id
  const allCards = col.cardIds.map(id => board.cards[id]).filter(Boolean)
  const cards = allCards.filter(cardVisible)
  const dragOthers = columnDrag ? board.columns.filter(column => column.id !== columnDrag.columnId) : []
  const columnDragClass = !columnDrag ? ''
    : columnDrag.columnId === col.id ? ' kb-col-dragging'
      : dragOthers[columnDrag.overIndex]?.id === col.id ? ' kb-col-drop-before'
        : columnDrag.overIndex >= dragOthers.length && dragOthers.at(-1)?.id === col.id ? ' kb-col-drop-after' : ''
  const columnDragStyle = columnDrag?.columnId === col.id ? { transform: `translateX(${columnDrag.dx}px) rotate(0.6deg)` } : null
  if (listIsFolded(col, listFolds)) return (
    <section
      data-col-id={col.id}
      className={`kb-col kb-col-folded${showGap ? ' kb-drop' : ''}${columnDragClass}`}
      style={{ '--kb-col-index': columnIndex, ...columnDragStyle }}
      aria-label={`${col.name}, folded`}
      onPointerDown={event => startColumnDrag(event, col.id)}
    >
      <button type="button" className="kb-col-unfold" aria-label={`Open list ${col.name}, ${narrowed ? `${cards.length} of ` : ''}${allCards.length} card${allCards.length === 1 ? '' : 's'}`}
        title={`Open ${col.name}`} onClick={() => setListFolded(col.id, false)}>
        <span className="kb-col-status" aria-hidden="true" style={{ background: col.color ? (LABELS[col.color] || 'var(--muted)') : 'var(--muted)' }} />
        <span className="kb-col-folded-name">{col.name}</span>
        {/* Only the cards that match: "97/206" is wider than the folded list. */}
        <span className="kb-count">{cards.length}</span>
      </button>
    </section>
  )
  const cardNodes = []
  let dropPosition = 0
  for (const card of cards) {
    if (showGap && card.id !== drag.cardId && drag.overIndex === dropPosition) {
      cardNodes.push(<div key={`gap-${dropPosition}`} className="kb-gap" style={{ height: drag.h }} />)
    }
    cardNodes.push(renderCard(card))
    if (card.id !== drag?.cardId) dropPosition += 1
  }
  if (showGap && drag.overIndex >= dropPosition) {
    cardNodes.push(<div key={`gap-${dropPosition}`} className="kb-gap" style={{ height: drag.h }} />)
  }
  return (
    <section
      data-col-id={col.id}
      className={`kb-col${showGap ? ' kb-drop' : ''}${columnDragClass}${renamingColumnId === col.id ? ' is-renaming' : ''}`}
      style={{ '--kb-col-index': columnIndex, ...columnDragStyle }}
      aria-label={col.name}
    >
      <div className="kb-col-head" onPointerDown={event => startColumnDrag(event, col.id)} title={access.canWrite ? 'Drag to move this list' : undefined}>
        <span
          className="kb-col-status"
          style={{ background: col.color ? (LABELS[col.color] || 'var(--muted)') : 'var(--muted)' }}
          aria-hidden="true"
        />
        <input
          className="kb-col-name"
          defaultValue={col.name}
          key={`c-${col.id}-${col.name}`}
          aria-label="List name"
          readOnly={!access.canWrite}
          onBlur={e => {
            setRenamingColumnId(null)
            if (e.target.value.trim() && e.target.value !== col.name) renameColumn(col.id, e.target.value.trim())
          }}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
        />
        <span className="kb-count">{narrowed ? `${cards.length}/${allCards.length}` : allCards.length}</span>
        {access.canWrite && listMenu(col, columnIndex)}
      </div>
      {access.canWrite && confirmDeleteCol === col.id && (
        <div ref={columnConfirmRef} tabIndex={-1} className="kb-col-confirm" role="alertdialog" aria-modal="true" aria-label={`Delete list ${col.name}`}>
          <div className="kb-col-confirm-copy">
            Delete <strong>“{col.name}”</strong>{allCards.length ? ` and its ${allCards.length} card${allCards.length === 1 ? '' : 's'}` : ''}?
          </div>
          <div className="kb-col-confirm-actions">
            <Button variant="outline" size="sm" onClick={() => setConfirmDeleteCol(null)}>Cancel</Button>
            <Button color="danger" size="sm" onClick={() => deleteColumn(col.id)}>Delete</Button>
          </div>
        </div>
      )}
      <div className="kb-cards">
        {cardNodes}
        {cards.length === 0 && !showGap && (
          <div className="kb-empty">{!allCards.length ? 'Nothing here yet'
            : hasFilters ? 'No matching cards'
              : boardView === 'mine' ? 'Nothing of yours here'
                : boardView === 'changed' ? 'Nothing changed here'
                : 'Nothing unassigned here'}</div>
        )}
        {/* Only a truly empty list: a card added while filters or a view hide the others could vanish at once. */}
        {!allCards.length && !showGap && access.canWrite && <button className="kb-empty-add" onClick={() => addCard(col.id)}>
          <Plus /> Add a card
        </button>}
      </div>
      {access.canWrite && <button className="kb-addcard" onClick={() => addCard(col.id)}>
        <Plus /> Add card
      </button>}
    </section>
  )
}
