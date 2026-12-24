// One list menu, shown in each list's header and, on a phone, at the end of the
// list tabs for the list in view (the phone hides the list header).
import { Check, ChevronLeft } from '@openai/apps-sdk-ui/components/Icon'
import { MenuButton } from '../menu/popover.jsx'
import { LIST_COLOURS, columnColor } from './labels.js'

export function ListMenu({ col, columnIndex, board, lists, setListFolded }) {
  const { recolorColumn, startRenameList, reorderColumn, setConfirmDeleteCol } = lists
  return <MenuButton key={col.id} label={`List options for ${col.name}`} className="kb-col-menu">{({ page, setPage }) => page === 'colour' ? <>
    <button type="button" className="kb-menu-back" data-keep-open onClick={() => setPage('main')}><ChevronLeft aria-hidden="true" />Back</button>
    <div className="kb-menu-heading">List colour</div>
    {LIST_COLOURS.map(([key, name]) => <button key={name} type="button" role="menuitemradio" aria-checked={(col.color || null) === key}
      onClick={() => recolorColumn(col.id, key)}>
      <span className="kb-chip-swatch" style={{ background: columnColor({ color: key }) }} aria-hidden="true" />
      <span className="kb-menu-label">{name}</span>
      {(col.color || null) === key && <Check aria-hidden="true" />}
    </button>)}
  </> : <>
    <button type="button" role="menuitem" onClick={() => startRenameList(col.id)}>Rename list</button>
    <button type="button" role="menuitem" data-keep-open aria-haspopup="menu" onClick={() => setPage('colour')}>
      <span className="kb-menu-label">Change colour</span>
      <span className="kb-chip-swatch" style={{ background: columnColor(col) }} aria-hidden="true" />
    </button>
    <button type="button" role="menuitem" onClick={() => setListFolded(col.id, true)}>Fold list</button>
    <div className="kb-menu-separator" />
    <button type="button" role="menuitem" disabled={columnIndex === 0} onClick={() => reorderColumn(col.id, -1)}>Move left</button>
    <button type="button" role="menuitem" disabled={columnIndex === board.columns.length - 1} onClick={() => reorderColumn(col.id, 1)}>Move right</button>
    <div className="kb-menu-separator" />
    <button type="button" role="menuitem" className="kb-menu-danger"
      aria-label={`Delete list ${col.name}`}
      onClick={() => setConfirmDeleteCol(col.id)}
    >Delete list…</button>
  </>}</MenuButton>
}
