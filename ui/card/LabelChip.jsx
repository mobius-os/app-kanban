// The open card’s label chip, and naming the board’s labels.
import { useEffect, useState } from 'react'
import { Check, ChevronLeft, Pencil, Plus } from '@openai/apps-sdk-ui/components/Icon'
import { Input } from '@mobius/ui'
import { usePopover } from '../menu/popover.jsx'
import { MAX_LABEL_NAME_CHARS, labelDisplayName, labelsInOrder } from '../../domain.js'

const capitalize = value => value ? value.charAt(0).toLocaleUpperCase() + value.slice(1) : value

// Labels are chosen here, and named here too: the names belong to the board,
// so naming "red" as "Urgent" names it on every card.
export function LabelChip({ label, labels, names, canWrite, onChange, onRename }) {
  const { rootRef, menuRef, open, setOpen, toggle, layer, menuClass } = usePopover()
  const [page, setPage] = useState('choose')
  useEffect(() => { if (open) setPage('choose') }, [open])
  useEffect(() => {
    if (open) menuRef.current?.querySelector(page === 'names' ? 'input' : 'button')?.focus()
  }, [page])
  const current = label && label !== 'none' && labels[label] ? label : ''
  if (!canWrite && !current) return null
  const choose = name => { onChange(name); setOpen(false) }
  const commitName = (color, input) => {
    const name = input.value.trim()
    if (name !== (names?.[color] || '')) onRename(color, name)
  }
  const colors = Object.entries(labels).filter(([name]) => name !== 'none')
  const choices = labelsInOrder(colors.map(([name]) => name), names).map(name => [name, labels[name]])
  return <div className="kb-chip-wrap" ref={rootRef}>
    <button
      type="button"
      className={`kb-detail-chip${current ? '' : ' is-empty'}`}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-label={current ? `Label: ${labelDisplayName(current, names)}. Change label` : 'Add label'}
      disabled={!canWrite}
      onClick={toggle}
    >
      {current
        ? <><span className="kb-chip-swatch" style={{ background: labels[current] }} aria-hidden="true" />{labelDisplayName(current, names)}</>
        : <><Plus aria-hidden="true" />Label</>}
    </button>
    {open && page === 'choose' && layer(<div ref={menuRef} className={menuClass} role="menu" aria-label="Choose label">
      <div className="kb-menu-heading">Label</div>
      {choices.map(([name, color]) => <button
        key={name}
        type="button"
        role="menuitemradio"
        aria-checked={current === name}
        onClick={() => choose(name)}
      >
        <span className="kb-chip-swatch" style={{ background: color }} aria-hidden="true" />
        <span className={`kb-menu-label${names?.[name] ? '' : ' is-unnamed'}`}>{labelDisplayName(name, names)}</span>
        {current === name && <Check aria-hidden="true" />}
      </button>)}
      <div className="kb-menu-separator" />
      <button type="button" role="menuitem" onClick={() => setPage('names')}><Pencil aria-hidden="true" /><span className="kb-menu-label">Edit label names</span></button>
      {current && <button type="button" role="menuitem" className="kb-menu-danger" onClick={() => choose('none')}>Remove label</button>}
    </div>)}
    {open && page === 'names' && layer(<div ref={menuRef} className={`${menuClass} kb-label-names`} role="dialog" aria-label="Label names">
      <button type="button" className="kb-menu-back" onClick={() => setPage('choose')}><ChevronLeft aria-hidden="true" />Back</button>
      <div className="kb-menu-heading">Label names for this board</div>
      {colors.map(([name, color]) => <label className="kb-label-name-row" key={name}>
        <span className="kb-chip-swatch" style={{ background: color }} aria-hidden="true" />
        <Input
          className="kb-input"
          defaultValue={names?.[name] || ''}
          placeholder={capitalize(name)}
          maxLength={MAX_LABEL_NAME_CHARS}
          aria-label={`Name for the ${name} label`}
          onBlur={event => commitName(name, event.currentTarget)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() } }}
        />
      </label>)}
      <p className="kb-label-names-hint">Everyone on this board sees these names. Leave one empty to keep just the colour.</p>
    </div>)}
  </div>
}
