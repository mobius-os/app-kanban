// The open card’s checklist.
import { useState } from 'react'
import { Plus, Trash } from '@openai/apps-sdk-ui/components/Icon'
import { Button, Input } from '@mobius/ui'
import { checklistProgress } from '../../domain.js'
import { CardSection, ShowMore } from './CardSection.jsx'
import { LinkifiedText } from '../text/LinkifiedText.jsx'

export const CHECKLIST_PREVIEW_ITEMS = 3

export function ChecklistSection({ checklist, canWrite, onAdd, onToggle, onDelete, onEdit }) {
  const [newItemText, setNewItemText] = useState('')
  const [adding, setAdding] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  if (!checklist.length && !canWrite) return null
  const progress = checklistProgress(checklist)
  const visible = expanded ? checklist : checklist.slice(0, CHECKLIST_PREVIEW_ITEMS)
  const hidden = checklist.length - CHECKLIST_PREVIEW_ITEMS

  const addItem = () => {
    const text = newItemText.trim()
    if (!text || !canWrite) return
    onAdd(text)
    setNewItemText('')
    if (checklist.length >= CHECKLIST_PREVIEW_ITEMS) setExpanded(true)
  }
  const saveItem = item => {
    const text = editingItem.text.trim()
    if (text && text !== item.text) onEdit(item.id, text)
    setEditingItem(null)
  }
  const handleEditKey = event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setEditingItem(null)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.blur()
    }
  }

  const meta = progress.total > 0 && <>
    <span className="kb-section-count">{progress.done}/{progress.total}</span>
    <span className={`kb-section-progress${progress.done === progress.total ? ' is-done' : ''}`} role="progressbar"
      aria-label={`${progress.done} of ${progress.total} checklist items complete`}
      aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}>
      <span style={{ width: `${progress.percent}%` }} />
    </span>
  </>

  return <CardSection title="Checklist" meta={meta}>
    {visible.length > 0 && <div className="kb-checklist">
      {visible.map(item => (
        <div className={`kb-check-item${editingItem?.id === item.id ? ' is-editing' : ''}`} key={item.id}>
          <div className="kb-check-toggle">
            <input type="checkbox" checked={item.done} aria-label={item.text} disabled={!canWrite} onChange={() => onToggle(item.id)} />
            {editingItem?.id === item.id ? (
              <Input
                className="kb-input kb-check-edit"
                data-modal-inline-editor
                value={editingItem.text}
                aria-label={`Edit checklist item ${item.text}`}
                autoFocus
                onChange={event => setEditingItem({ id: item.id, text: event.target.value })}
                onBlur={() => saveItem(item)}
                onKeyDown={handleEditKey}
              />
            ) : canWrite ? (
              // Not a <button>: the item's links must stay clickable inside it.
              <span role="button" tabIndex={0} className={`kb-check-text ${item.done ? 'kb-check-done' : ''}`}
                onClick={() => setEditingItem({ id: item.id, text: item.text })}
                onKeyDown={event => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.preventDefault()
                  setEditingItem({ id: item.id, text: item.text })
                }}>
                <LinkifiedText text={item.text} compactLinks />
              </span>
            ) : (
              <span className={`kb-check-text ${item.done ? 'kb-check-done' : ''}`}><LinkifiedText text={item.text} compactLinks /></span>
            )}
          </div>
          {/* On touch screens the bin shows only while the item is being
              edited. Pressing it must not blur the editor first, or the
              edit would close and hide the bin before the tap lands. */}
          {canWrite && <button className="kb-iconbtn kb-check-delete" aria-label={`Delete checklist item ${item.text}`}
            onMouseDown={event => event.preventDefault()}
            onClick={() => { setEditingItem(null); onDelete(item.id) }}><Trash /></button>}
        </div>
      ))}
    </div>}
    {canWrite && adding && <div className="kb-check-add">
      <Input
        className="kb-input"
        value={newItemText}
        autoFocus
        placeholder="Add an item…"
        aria-label="New checklist item"
        onChange={event => setNewItemText(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter') { event.preventDefault(); addItem() }
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setAdding(false); setNewItemText('') }
        }}
      />
      <Button disabled={!newItemText.trim()} onClick={addItem}>Add</Button>
    </div>}
    <div className="kb-section-actions">
      {hidden > 0 && <ShowMore expanded={expanded} onToggle={() => setExpanded(value => !value)} more={`Show ${hidden} more`} less="Show fewer" />}
      {canWrite && !adding && <button type="button" className="kb-quiet-action" onClick={() => setAdding(true)}><Plus aria-hidden="true" />Add an item</button>}
    </div>
  </CardSection>
}
