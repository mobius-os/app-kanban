import test from 'node:test'
import assert from 'node:assert/strict'
import { CSS } from '../theme.js'
import { allUiSource, readSource } from './ui-source.mjs'
const listBar = readSource('ui/lists/ListBar.jsx')
const lane = readSource('ui/lists/ListLane.jsx')
const showSheet = readSource('ui/filters/ShowSheet.jsx')
test('long lists scroll instead of compressing card content', () => {
  assert.match(CSS, /\.kb-board \{[^}]*min-height: 0/s)
  assert.match(CSS, /\.kb-card \{[^}]*flex-shrink: 0/s)
  assert.match(CSS, /\.kb-cards \{[^}]*overflow-y: auto/s)
})
test('horizontal board movement stays free instead of snapping to lists', () => {
  assert.doesNotMatch(CSS, /scroll-snap-(?:type|align)/)
})
test('a folded list shows one number that fits its strip, and its label still gives the total', () => {
  const folded = lane.slice(lane.indexOf('if (listIsFolded('), lane.indexOf('const cardNodes'))
  const open = lane.slice(lane.indexOf('const cardNodes'))
  assert.match(folded, /<span className="kb-count">\{cards\.length\}<\/span>/)
  assert.match(folded, /aria-label=\{`Open list \$\{col\.name\}, \$\{narrowed \? `\$\{cards\.length\} of ` : ''\}\$\{allCards\.length\} card/)
  assert.match(open, /<span className="kb-count">\{narrowed \? `\$\{cards\.length\}\/\$\{allCards\.length\}` : allCards\.length\}<\/span>/, 'an open list has room for both numbers')
})
test('mobile list navigation changes the viewport, not the board data', () => {
  const nav = listBar.slice(listBar.indexOf('<nav className="kb-list-nav"'), listBar.indexOf('</nav>') + 6)
  assert.match(nav, /scrollIntoView/)
  assert.doesNotMatch(nav, /reorderColumn|moveCard|renameColumn/)
})
test('on a phone the tab of the list in view is its header, and the list menu sits beside the tabs, not in them', () => {
  const nav = listBar.slice(listBar.indexOf('<nav className="kb-list-nav"'), listBar.indexOf('</nav>') + 6)
  assert.match(nav, /aria-current=\{column\.id === activeColumn\?\.id \? 'true' : undefined\}/)
  assert.doesNotMatch(nav, /listMenu\(/, 'tapping a tab only navigates; list actions stay in the menu beside the tabs')
  const afterNav = listBar.slice(listBar.indexOf('</nav>'), listBar.indexOf('</nav>') + 500)
  assert.match(afterNav, /<button className="kb-iconbtn kb-list-bar-add" aria-label=\{`Add card to \$\{activeColumn\.name\}`\} onClick=\{\(\) => addCard\(activeColumn\.id\)\}>/, 'adding a card sits beside the tabs and adds to the list in view')
  assert.match(afterNav, /\{access\.canWrite && activeColumn && <div className="kb-list-bar-menu">\{listMenu\(activeColumn, activeColumnIndex\)\}<\/div>\}/)
  assert.match(CSS, /\.kb-col:not\(\.is-renaming\) > \.kb-col-head \{ display: none; \}/, 'the repeated list header is hidden except while renaming')
  assert.match(readSource('ui/lists/ListMenu.jsx'), /onClick=\{\(\) => startRenameList\(col\.id\)\}>Rename list</)
  assert.equal(allUiSource().match(/<MenuButton key=\{col\.id\} label=\{`List options for/g).length, 1, 'one list menu definition')
})

const phoneRules = CSS.slice(CSS.indexOf('/* Phones: one header row'), CSS.indexOf('@media (min-width: 1024px)'))

test('sync messages stay visible on a phone, on their own line under the header', () => {
  assert.doesNotMatch(CSS, /\.kb-offline \{ display: none; \}/, 'a phone must show reconnecting and pending changes')
  assert.match(phoneRules, /\.kb-board-header \.kb-status-live:not\(:empty\) \{ order: 20; flex: 1 0 100%;/)
})

test('a phone header is one row: the board menu reaches all boards and one Show chip replaces the view switch and filter button', () => {
  assert.match(phoneRules, /\.kb-board-header \.kb-homebtn,\s*\.kb-board-header \.kb-view-switch,\s*\.kb-board-header \.kb-filter-toggle,\s*\.kb-board-header \.kb-presence ~ \.kb-share-btn \{ display: none; \}/,
    'the share button hides only while avatars are showing, so sharing is always reachable')
  assert.match(phoneRules, /\.kb-switcher-row\.kb-switcher-all \{ display: flex; \}/)
  assert.match(readSource('ui/header/BoardSwitcher.jsx'), /className="kb-switcher-row kb-switcher-all" onClick=\{\(\) => \{ onOpenChange\(false\); onAllBoards\(\) \}\}/)
  assert.match(readSource('ui/header/BoardHeader.jsx'), /<BoardPresence members=\{displayMembers\} onOpen=\{\(\) => setShareOpen\(true\)\} \/>\}[^]*?kb-iconbtn kb-filter-toggle[^]*?className="kb-iconbtn kb-share-btn"/, 'avatars come before the share button they replace')
  const sheet = showSheet.slice(showSheet.indexOf('className="kb-show-sheet"'))
  assert.match(sheet, /<BoardViewSwitch view=\{boardView\} counts=\{viewCounts\} onChange=\{chooseBoardView\} \/>\s*<FilterControls filters=\{filters\}/)
  assert.equal(allUiSource().match(/<FilterControls /g).length, 2, 'the desktop filter bar and the phone sheet share one set of filter controls')
  assert.match(CSS, /\.kb-show-sheet \.kb-filter-labels \{ flex-wrap: wrap;/, 'label filters wrap in the sheet instead of running off the screen')
})

test('every board with lists gets the phone list bar, so a single list still has its name, add button and menu', () => {
  assert.match(readSource('ui/Board.jsx'), /\{board\.columns\.length > 0 && <ListBar /)
  assert.match(listBar, /<div className="kb-list-bar">/)
  assert.match(phoneRules, /\.kb-addcard, \.kb-board-edge \{ display: none; \}/)
  assert.match(phoneRules, /\.kb-list-bar \.kb-list-nav \{[^}]*mask-image: linear-gradient/, 'a fade shows that more tabs scroll into view')
  assert.match(phoneRules, /\.kb-list-bar-menu \.kb-col-menu \{ margin: 0; \}/, 'the tab row never runs wider than the screen, or jumping to a list shifts the whole app sideways')
})

test('on a phone a person who is the card’s only detail sits beside the title', () => {
  const card = readSource('ui/lists/CardTile.jsx')
  assert.match(card, /const personOnly = Boolean\(assignee\) && !\(mentions \|\| labelled \|\| dueStatus \|\| progress\.total \|\| pullCount \|\| attachments\.length\)/)
  assert.match(phoneRules, /\.kb-card\.is-person-only \.kb-card-meta \{ position: absolute;/)
  assert.match(phoneRules, /\.kb-col \{ flex: 0 0 auto; width: calc\(100vw - 32px\); max-width: none;/, 'one list fills the screen, without the next one peeking in')
})

test('the purple ring around your avatar fits inside the clipped details row, and the photo fills the avatar', () => {
  const meta = CSS.match(/\.kb-card-meta \{([^}]*)\}/)[1]
  const room = Number(meta.match(/padding: (\d+(?:\.\d+)?)px/)?.[1] ?? 0)
  const ring = CSS.match(/\.kb-card\.is-mine \.kb-avatar \{ box-shadow: ([^;]+);/)[1]
  const reach = Math.max(...[...ring.matchAll(/0 0 0 (\d+(?:\.\d+)?)px/g)].map(match => Number(match[1])))
  assert.ok(reach <= room, `the ring reaches ${reach}px past the avatar but the row only leaves ${room}px`)
  assert.match(meta, /overflow: hidden/, 'long chips stay clipped inside the card')
  assert.match(meta, new RegExp(`margin: -${room}px`), 'the padding is cancelled, so cards keep their size')
  assert.match(CSS, /\.kb-avatar \{[^}]*border: 0;/s, 'the card avatar drops the larger avatars’ border')
})
test('quiet arrows appear at the board edges only while lists lie beyond them, and move the board by one list', () => {
  const scroll = readSource('ui/lists/useBoardScroll.js')
  const lanes = readSource('ui/lists/BoardLanes.jsx')
  assert.match(scroll, /const after = scroller\.scrollLeft \+ scroller\.clientWidth < scroller\.scrollWidth - 4/)
  assert.match(scroll, /new ResizeObserver\(onScroll\)/, 'folding a list or resizing the window updates the arrows')
  assert.match(lanes, /\{boardEdges\.after && <button type="button" className="kb-board-edge is-after" aria-label="Show more lists"[^>]*onClick=\{\(\) => scrollLists\(1\)\}>/)
  assert.match(lanes, /\{boardEdges\.before && <button type="button" className="kb-board-edge is-before" aria-label="Show earlier lists"[^>]*onClick=\{\(\) => scrollLists\(-1\)\}>/)
  assert.match(scroll, /scroller\.scrollBy\(\{ left: direction \* step, behavior: instant \? 'auto' : 'smooth' \}\)/, 'reduced motion jumps instead of gliding')
})

test('lists grow into spare width on wide screens, up to 400px each', () => {
  assert.match(CSS, /\.kb-col \{ flex: 1 0 336px; width: 336px; max-width: 400px;/)
})

test('on a phone an empty list offers Add a card in place, and choice sheets rise from the bottom', () => {
  assert.match(lane, /\{!allCards\.length && !showGap && access\.canWrite && <button className="kb-empty-add" onClick=\{\(\) => addCard\(col\.id\)\}>/, 'only a truly empty list, so a new card never vanishes behind a filter')
  assert.match(CSS, /\.kb-empty-add \{ display: none;/, 'desktop keeps its Add card bar instead')
  assert.match(phoneRules, /\.kb-empty-add \{ display: inline-flex; \}/)
  assert.match(phoneRules, /\.kb-sheet\.kb-switcher-panel \{ top: auto; bottom: 0; width: 100%;/)
})

test('a card opened from a chat or notification is never covered by Share or the Show sheet', () => {
  const board = readSource('ui/Board.jsx')
  assert.match(board, /\{!openCardId && <ShowSheet /, 'an open dialog would keep keyboard focus from the card')
  assert.match(board, /\{shareOpen && !openCardId && \(\s*<ShareSheet/)
  assert.match(readSource('ui/card/OpenCard.jsx'), /if \(openCardGone\) closeCard\(\)/, 'a card deleted elsewhere no longer counts as open, or Share and Show would never open again')
})

test('sheets close with Close, never with the name of the Done list', () => {
  assert.match(showSheet, /<Modal open=\{showOpen\} onClose=\{\(\) => setShowOpen\(false\)\} title="Show"/, 'the kit dialog brings its own Close button')
  assert.doesNotMatch(showSheet, />Done</)
  const picker = readSource('ui/card/AssigneePicker.jsx')
  const assignee = picker.slice(picker.indexOf('<div className="kb-assignee-mobile-head">'), picker.indexOf('<div className="kb-assignee-mobile-head">') + 300)
  assert.match(assignee, />Close<\/Button>/)
  assert.doesNotMatch(assignee, />Done</)
})
