// The phone's list tabs, with Add card and the list menu for the list in view.
import { Plus } from '@openai/apps-sdk-ui/components/Icon'
import { listIsFolded } from '../../domain.js'
import { LABELS } from './labels.js'

export function ListBar({ board, access, scroll, listFolds, setListFolded, addCard, listMenu }) {
  const { boardScrollRef, activeColumnId, setActiveColumnId, listNavRef } = scroll
  const activeColumnIndex = Math.max(0, board.columns.findIndex(column => column.id === activeColumnId))
  const activeColumn = board.columns[activeColumnIndex]
  return (
    <div className="kb-list-bar">
      <nav className="kb-list-nav" aria-label="Jump to list" ref={listNavRef}>
        {board.columns.map(column => <button
          key={column.id}
          className="kb-list-jump"
          aria-current={column.id === activeColumn?.id ? 'true' : undefined}
          aria-label={`Go to list ${column.name}`}
          onClick={() => {
            // Going to a folded list opens it: a phone shows one list at a time.
            if (listIsFolded(column, listFolds)) setListFolded(column.id, false)
            setActiveColumnId(column.id)
            requestAnimationFrame(() => {
              const lane = Array.from(boardScrollRef.current?.children || [])
                .find(element => element.dataset.colId === column.id)
              lane?.scrollIntoView({ block: 'nearest', inline: 'start', behavior: 'auto' })
            })
          }}
        >
          <span className="kb-col-status" aria-hidden="true" style={{ background: LABELS[column.color] || 'var(--muted)' }} />
          <span className="kb-list-jump-name">{column.name}</span>
          <span className="kb-list-jump-count">{column.cardIds.length}</span>
        </button>)}
      </nav>
      {access.canWrite && activeColumn && <button className="kb-iconbtn kb-list-bar-add" aria-label={`Add card to ${activeColumn.name}`} onClick={() => addCard(activeColumn.id)}><Plus /></button>}
      {access.canWrite && activeColumn && <div className="kb-list-bar-menu">{listMenu(activeColumn, activeColumnIndex)}</div>}
    </div>
  )
}
