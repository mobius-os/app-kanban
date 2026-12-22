// Menus that open from a trigger: a popover on a desktop, a bottom sheet on a phone.
// On a phone the menu becomes a bottom sheet in document.body: the card sheet
// is transformed, so a fixed menu inside it would be positioned against it.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DotsHorizontal } from '@openai/apps-sdk-ui/components/Icon'
import { useModalFocus } from '../modalFocus.js'

const PHONE = '(max-width: 640px)'

// A press outside an open menu closes it, except a press on its backdrop: the
// backdrop closes the menu on its own click, which also ends the tap there. If
// the press closed the menu, the backdrop would vanish under the finger and a
// touch screen would deliver the tap to whatever lies beneath (a card opens).
export function pressedOutside(event, ...refs) {
  if (event.target.closest?.('[data-layer-backdrop]')) return false
  return refs.every(ref => !ref.current?.contains(event.target))
}

export function usePopover() {
  const rootRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [sheet, setSheet] = useState(false)
  const menuRef = useModalFocus(open, () => setOpen(false))
  useEffect(() => {
    if (!open) return undefined
    const closeOnOutsidePress = event => {
      if (pressedOutside(event, rootRef, menuRef)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePress)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress)
  }, [open])
  const toggle = () => {
    setSheet(typeof window.matchMedia === 'function' && window.matchMedia(PHONE).matches)
    setOpen(value => !value)
  }
  const layer = menu => (sheet ? createPortal(<>
    <div className="kb-popover-backdrop" data-layer-backdrop aria-hidden="true" onClick={() => setOpen(false)} />
    {menu}
  </>, document.body) : menu)
  const menuClass = `kb-popover-menu${sheet ? ' is-sheet' : ''}`
  return { rootRef, menuRef, open, setOpen, toggle, layer, menuClass }
}

// A ••• trigger whose menu closes after an item is chosen. `children` renders
// the items for the current page (`main` when it opens); an item that only
// switches page carries `data-keep-open`.
export function MenuButton({ label, className = '', children }) {
  const { rootRef, menuRef, open, setOpen, toggle, layer, menuClass } = usePopover()
  const [page, setPage] = useState('main')
  useEffect(() => { if (open) setPage('main') }, [open])
  useEffect(() => {
    if (open) menuRef.current?.querySelector('button:not(:disabled)')?.focus()
  }, [page])
  return <div className={`kb-menu-button${className ? ` ${className}` : ''}`} ref={rootRef}>
    <button type="button" className="kb-iconbtn kb-menu-trigger" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open}
      onPointerDown={event => event.stopPropagation()} onClick={toggle}>
      <DotsHorizontal aria-hidden="true" />
    </button>
    {open && layer(<div ref={menuRef} className={`${menuClass} kb-menu-end`} role="menu" aria-label={label}
      onClick={event => { if (event.target.closest('button:not(:disabled):not([data-keep-open])')) setOpen(false) }}>
      {children({ page, setPage })}
    </div>)}
  </div>
}
