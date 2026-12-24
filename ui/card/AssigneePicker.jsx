// Choosing who a card belongs to.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, MagnifyingGlassSearch, Plus, User } from '@openai/apps-sdk-ui/components/Icon'
import { useModalFocus } from '../modalFocus.js'
import { collaboratorForHost, selfCollaborator } from '../../sync.js'
import { cardAssigneeLabel } from '../../domain.js'
import { MemberAvatar, memberLabel } from '../people/MemberAvatar.jsx'
import { pressedOutside } from '../menu/popover.jsx'

// `chip` is the card sheet's details row; the default is the labelled picker.
export function AssigneePicker({ card, canWrite, members, share, onUpdate, chip = false }) {
  const rootRef = useRef(null)
  const searchRef = useRef(null)
  const [open, setOpen] = useState(false)
  const menuRef = useModalFocus(open, () => setOpen(false))
  const [query, setQuery] = useState('')
  const [menuStyle, setMenuStyle] = useState(undefined)
  const joined = (members || []).filter(member => !member.pending && member.host)
  const selectedMember = collaboratorForHost(joined, card.assigneeHost)
  const selectedLabel = cardAssigneeLabel(card, joined)
  const selfMember = selfCollaborator(joined, share)
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const visibleMembers = joined.filter(member => {
    if (!normalizedQuery) return true
    return [memberLabel(member), member.name, member.handle, member.host]
      .some(value => String(value || '').toLocaleLowerCase().includes(normalizedQuery))
  })
  const privateName = !share ? query.trim() : ''

  useEffect(() => {
    if (!open) return undefined
    const closeOnOutsidePress = event => {
      if (pressedOutside(event, rootRef, menuRef)) setOpen(false)
    }
    const prevWidth = window.innerWidth
    const closeOnResize = () => { if (window.innerWidth !== prevWidth) setOpen(false) }
    document.addEventListener('pointerdown', closeOnOutsidePress)
    window.addEventListener('resize', closeOnResize)
    requestAnimationFrame(() => searchRef.current?.focus())
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress)
      window.removeEventListener('resize', closeOnResize)
    }
  }, [open])

  const choose = patch => {
    onUpdate(patch)
    setQuery('')
    setOpen(false)
  }
  const chooseMember = member => choose({ assignee: memberLabel(member), assigneeHost: member.host })
  const chooseMe = () => {
    if (selfMember) chooseMember(selfMember)
    else if (!share) choose({ assignee: 'Me', assigneeHost: '' })
  }
  const togglePicker = () => {
    if (open) {
      setOpen(false)
      return
    }
    const rect = rootRef.current?.getBoundingClientRect()
    const mobile = window.matchMedia('(max-width: 640px)').matches
    const menuHeight = Math.min(420, window.innerHeight * 0.58)
    setMenuStyle(!mobile && rect ? {
      top: `${Math.max(16, Math.min(rect.bottom + 6, window.innerHeight - menuHeight - 16))}px`,
      left: `${Math.max(16, Math.min(chip ? rect.left : rect.right - 320, window.innerWidth - 336))}px`,
    } : undefined)
    setOpen(true)
  }

  // A viewer has nothing to choose, so an empty chip would only look actionable.
  if (chip && !canWrite && !selectedLabel) return null
  return (
    <div className={chip ? 'kb-chip-wrap kb-assignee-picker' : 'kb-assignee-picker'} ref={rootRef}>
      {chip ? <button
        type="button"
        className={`kb-detail-chip${selectedLabel ? ' kb-assignee-chip' : ' is-empty'}`}
        aria-label={selectedLabel ? `Assignee: ${selectedLabel}. Change assignee` : 'Add assignee'}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={!canWrite}
        onClick={() => canWrite && togglePicker()}
      >
        {selectedLabel
          ? <><MemberAvatar member={selectedMember || { name: selectedLabel }} className="kb-chip-avatar" presence={false} />{selectedLabel}</>
          : <><Plus aria-hidden="true" />Assignee</>}
      </button> : <button
        type="button"
        className="kb-assignee-trigger"
        aria-label={selectedLabel ? `Assignee: ${selectedLabel}` : 'Choose assignee'}
        title={selectedLabel || 'Unassigned'}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={!canWrite}
        onClick={() => canWrite && togglePicker()}
      >
        {selectedLabel
          ? <MemberAvatar member={selectedMember || { name: selectedLabel }} className="kb-assignee-avatar" presence={false} />
          : <span className="kb-assignee-avatar kb-assignee-avatar-empty"><User aria-hidden="true" /></span>}
        <span className={`kb-assignee-trigger-label${selectedLabel ? '' : ' is-empty'}`}>{selectedLabel || 'Unassigned'}</span>
        {canWrite && <ChevronDown aria-hidden="true" />}
      </button>}
      {open && createPortal(<>
        <div className="kb-assignee-backdrop" data-layer-backdrop aria-hidden="true" onClick={() => setOpen(false)} />
        <div ref={menuRef} className="kb-assignee-menu" style={menuStyle} role="dialog" aria-modal="true" aria-label="Assign card">
          <div className="kb-assignee-mobile-head">
            <strong>Assign card</strong>
            <button type="button" className="kb-btn kb-btn-quiet" onClick={() => setOpen(false)}>Close</button>
          </div>
          <label className="kb-assignee-search">
            <MagnifyingGlassSearch aria-hidden="true" />
            <input
              ref={searchRef}
              value={query}
              aria-label={share ? 'Search board members' : 'Search or enter a name'}
              placeholder={share ? 'Search people…' : 'Search or enter a name…'}
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && privateName) {
                  event.preventDefault()
                  choose({ assignee: privateName, assigneeHost: '' })
                }
              }}
            />
          </label>
          <div className="kb-assignee-options" role="group" aria-label="Assignee options">
            {(!share || selfMember) && <button type="button" className="kb-assignee-option kb-assignee-me" onClick={chooseMe}>
              {selfMember ? <MemberAvatar member={selfMember} small presence={false} /> : <span className="kb-assignee-option-icon"><User aria-hidden="true" /></span>}
              <span className="kb-assignee-option-copy"><strong>Assign to me</strong><small>{selfMember ? memberLabel(selfMember) : 'Me'}</small></span>
              {selectedLabel === (selfMember ? memberLabel(selfMember) : 'Me') && <Check aria-hidden="true" />}
            </button>}
            <button type="button" className="kb-assignee-option" aria-pressed={!selectedLabel} onClick={() => choose({ assignee: '', assigneeHost: '' })}>
              <span className="kb-assignee-avatar kb-assignee-avatar-empty"><User aria-hidden="true" /></span>
              <span className="kb-assignee-option-copy"><strong>Unassigned</strong></span>
              {!selectedLabel && <Check aria-hidden="true" />}
            </button>
            {visibleMembers.map(member => {
              const label = memberLabel(member)
              const selected = selectedMember?.host === member.host
              return <button key={member.host} type="button" className="kb-assignee-option" aria-pressed={selected} onClick={() => chooseMember(member)}>
                <MemberAvatar member={member} small />
                <span className="kb-assignee-option-copy"><strong>{label}</strong>{member.name && member.name !== label && <small>{member.name}</small>}</span>
                {selected && <Check aria-hidden="true" />}
              </button>
            })}
            {privateName && privateName.toLocaleLowerCase() !== selectedLabel.toLocaleLowerCase() && <button type="button" className="kb-assignee-option" aria-pressed="false" onClick={() => choose({ assignee: privateName, assigneeHost: '' })}>
              <MemberAvatar member={{ name: privateName }} className="kb-assignee-avatar" presence={false} />
              <span className="kb-assignee-option-copy"><strong>Assign “{privateName}”</strong><small>Use this name</small></span>
            </button>}
            {share && visibleMembers.length === 0 && <div className="kb-assignee-empty">No matching people</div>}
          </div>
        </div>
      </>, document.body)}
    </div>
  )
}
