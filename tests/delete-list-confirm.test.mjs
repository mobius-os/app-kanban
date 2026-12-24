import test from 'node:test'
import assert from 'node:assert/strict'
import { CSS } from '../theme.js'
import { allUiSource, readSource } from './ui-source.mjs'

const menu = readSource('ui/lists/ListMenu.jsx')
const lane = readSource('ui/lists/ListLane.jsx')
const home = readSource('ui/card/OpenCard.jsx')

test('deleting a list always opens a confirmation, never deletes on the first click', () => {
  // The trash control opens the confirm for every list, including empty ones.
  assert.match(
    menu,
    /aria-label=\{`Delete list \$\{col\.name\}`\}[\s\S]*?onClick=\{\(\) => setConfirmDeleteCol\(col\.id\)\}/,
  )
  // Guard against the old shortcut that deleted an empty list immediately.
  assert.doesNotMatch(allUiSource(), /allCards\.length \? setConfirmDeleteCol\(col\.id\) : deleteColumn\(col\.id\)/)
})

test('the list-delete confirmation focuses Cancel, not the destructive action', () => {
  const start = lane.indexOf('kb-col-confirm-actions')
  const actions = lane.slice(start, lane.indexOf('</div>', start))
  assert.ok(start !== -1, 'confirmation action row should exist')
  // Cancel precedes Delete in DOM order so the modal-focus trap lands on the safe action.
  assert.ok(
    actions.indexOf('>Cancel<') < actions.indexOf('>Delete<'),
    'Cancel should precede Delete in DOM order',
  )
})

test('the list-delete confirmation uses its dedicated card styling', () => {
  assert.match(CSS, /\.kb-col-confirm \{[^}]*border-radius/s)
})

test('deleting a card always asks first, and Cancel comes before Delete', () => {
  assert.match(home, /onDelete=\{canDeleteOpenCard \? \(\) => setConfirmDeleteCard\(true\) : null\}/)
  assert.doesNotMatch(allUiSource(), /kb-delete-card" onClick=\{\(\) => deleteCard\(/)
  const start = home.indexOf('kb-card-delete-confirm')
  const end = home.indexOf('<CardFooter', start)
  assert.ok(start !== -1 && end > start, 'the confirmation sits beside the delete control')
  const block = home.slice(start, end)
  assert.ok(block.indexOf('>Cancel<') !== -1 && block.indexOf('>Cancel<') < block.indexOf('>Delete<'))
})
