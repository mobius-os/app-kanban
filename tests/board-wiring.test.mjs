import test from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './ui-source.mjs'

// The other source checks read the file that owns a feature. These prove the
// board still uses it: an unused view or sync hook would pass all of them.
test('the board draws every feature view', () => {
  const board = readSource('ui/Board.jsx')
  const views = ['BoardHeader', 'BoardSwitcher', 'ShowSheet', 'BoardNotices', 'ListBar', 'FilterControls',
    'BoardLanes', 'ListMenu', 'Card', 'OpenCard', 'UndoToast', 'Lightbox', 'ShareSheet']
  for (const view of views) assert.match(board, new RegExp(`<${view}\\s`), view)
})

test('the open card draws every section', () => {
  const card = readSource('ui/card/OpenCard.jsx')
  const sections = ['CardTitleEditor', 'CardTabs', 'StatusPill', 'AssigneePicker', 'LabelChip', 'DueChip',
    'DescriptionSection', 'AttachmentsSection', 'ChecklistSection', 'PullRequestSection', 'CardComments', 'CardFooter']
  for (const section of sections) assert.match(card, new RegExp(`<${section}\\s`), section)
})

test('the board document writes edits and polls the shared board', () => {
  const document = readSource('ui/sync/useBoardDocument.js')
  assert.match(document, /useBoardWrites\(\{/)
  assert.match(document, /useSharedBoardPoll\(\{/)
  assert.match(readSource('ui/Board.jsx'), /noteActivity: details\.noteActivity/)
  // The capacity check stops at once when access is lost, so the ref goes first.
  assert.match(document, /availabilityRef\.current = next\s+setAvailability\(next\)/)
  assert.match(readSource('ui/Board.jsx'), /useCapacityWarning\(\{[^}]*availability, availabilityRef \}/)
})
