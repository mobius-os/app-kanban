import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { CSS } from '../../theme.js'

const [, , browser, ...browserArgs] = process.argv
assert.ok(browser, 'Usage: node tests/visual/theme-compat.check.mjs <chromium-binary> [chromium flags]')

// A local, network-disabled stylesheet fixture. Relevant host defaults from
// mobius 23d545465^ (frontend/src/theme.js and backend/app/theme.py). Neither
// palette defines --warning or the role colors.
const common = { accent: '#8b6cf7', 'accent-fg': '#ffffff', font: 'sans-serif' }
const light = {
  ...common, bg: '#f0eeeb', surface: '#ffffff', 'surface-2': '#e8e6e2',
  border: '#d4d1cc', text: '#1c1b1a', danger: '#ef4444', green: '#059669',
}
const dark = {
  ...common, bg: '#0d0d0d', surface: '#171717', 'surface-2': '#212121',
  border: '#2a2a2a', text: '#ececec', danger: '#f87171', green: '#10b981',
}
const roles = {
  'accent-fill': '#4b4ba0', 'danger-fill': '#ac2335', 'danger-text': '#921332',
  'green-text': '#176039', warning: '#9e6218', 'warning-text': '#70450e',
}
const palettes = {
  light,
  dark,
  customAccent: { ...light, accent: '#efce7c', 'accent-fg': '#000000' },
  withRoles: { ...light, ...roles },
}

const html = `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<style>${CSS}
  * { transition: none !important; }
</style>
<div class="kb-root">
  <article class="kb-card">
    <span class="kb-card-mention">1</span>
    <span class="kb-card-count is-complete">2/2</span>
    <span class="kb-due kb-due-overdue kb-due-tone-overdue">Overdue</span>
    <span class="kb-due kb-due-today kb-due-tone-soon" data-sample="kb-due-today">Today</span>
    <span class="kb-due kb-due-upcoming kb-due-tone-soon" data-sample="kb-due-upcoming">Soon</span>
    <span class="kb-pr-status kb-pr-status-merged">Merged</span>
  </article>
  <div class="kb-capacity-warning">Capacity warning</div>
  <div class="kb-warn">Warning</div>
  <button class="kb-btn kb-btn-primary">Save</button>
  <button class="kb-btn kb-btn-danger">Delete</button>
  <div class="kb-sheet kb-card-sheet">
    <button class="kb-btn kb-card-toolbar-done">Done</button>
    <button class="kb-detail-chip kb-due-chip is-soon">Soon</button>
    <div class="kb-notes-conflict">Notes conflict</div>
    <div class="kb-activity-item is-observed"><span class="kb-activity-dot"></span></div>
  </div>
</div>
<div class="kb-popover-menu is-sheet"><button class="kb-menu-danger">Remove</button></div>
<pre id="result"></pre>
<script>
  const pixel = Object.assign(document.createElement('canvas'), { width: 1, height: 1 })
    .getContext('2d', { willReadFrequently: true })
  function renderedColor(foreground, background) {
    pixel.clearRect(0, 0, 1, 1)
    if (background) {
      pixel.fillStyle = background
      pixel.fillRect(0, 0, 1, 1)
    }
    pixel.fillStyle = foreground
    pixel.fillRect(0, 0, 1, 1)
    return Array.from(pixel.getImageData(0, 0, 1, 1).data)
  }
  const results = {}
  for (const [mode, palette] of Object.entries(${JSON.stringify(palettes)})) {
    document.documentElement.style.cssText = Object.entries(palette)
      .map(([name, value]) => '--' + name + ':' + value).join(';')
    results[mode] = Object.fromEntries([...document.querySelectorAll('span, button, .kb-capacity-warning, .kb-notes-conflict, .kb-warn')]
      .map(el => {
        const { color, backgroundColor, borderTopColor, borderTopWidth, borderTopStyle } = getComputedStyle(el)
        let backdrop = palette.bg
        for (let ancestor = el.parentElement; ancestor; ancestor = ancestor.parentElement) {
          const fill = getComputedStyle(ancestor).backgroundColor
          if (renderedColor(fill)[3] === 255) {
            backdrop = fill
            break
          }
        }
        return [el.dataset.sample || el.classList[el.classList.length - 1], {
          text: renderedColor(color), fill: renderedColor(backgroundColor),
          composite: renderedColor(backgroundColor, backdrop),
          border: renderedColor(borderTopColor), borderWidth: borderTopWidth, borderStyle: borderTopStyle,
        }]
      }))
  }
  document.querySelector('#result').textContent = JSON.stringify(results)
</script>`

const dir = mkdtempSync(join(tmpdir(), 'kanban-theme-'))
let results
try {
  const page = join(dir, 'fixture.html')
  writeFileSync(page, html)
  const dom = execFileSync(browser, [
    '--headless', '--disable-gpu', '--disable-background-networking',
    '--no-first-run', ...browserArgs, '--user-data-dir=' + join(dir, 'profile'),
    '--dump-dom', pathToFileURL(page).href,
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30_000 })
  const json = dom.match(/<pre id="result">(.+)<\/pre>/)?.[1]
  assert.ok(json, 'The isolated Chromium fixture did not produce computed styles')
  results = JSON.parse(json)
} finally {
  rmSync(dir, { recursive: true, force: true })
}

function luminance([r, g, b]) {
  const linear = [r, g, b].map(channel => {
    const s = channel / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722
}

function checkContrast(mode, name) {
  const { text, composite } = results[mode][name]
  const [low, high] = [luminance(text), luminance(composite)].sort((a, b) => a - b)
  const ratio = (high + 0.05) / (low + 0.05)
  assert.ok(ratio >= 4.5, `${mode} ${name}: ${ratio.toFixed(2)}:1 (requires 4.5:1)`)
}

for (const mode of ['light', 'dark']) {
  for (const name of ['kb-btn-primary', 'kb-card-toolbar-done', 'kb-btn-danger', 'kb-card-mention',
    'is-complete', 'kb-due-tone-overdue', 'kb-due-today', 'kb-due-upcoming', 'is-soon',
    'kb-pr-status-merged', 'kb-warn', 'kb-menu-danger']) checkContrast(mode, name)
  const state = results[mode]
  for (const name of ['kb-due-today', 'kb-due-upcoming', 'kb-capacity-warning', 'kb-notes-conflict']) {
    assert.ok(state[name].fill[3] > 0 && state[name].fill[3] < 255, `${mode} ${name} lost its warning tint`)
  }
  for (const name of ['kb-capacity-warning', 'kb-notes-conflict', 'kb-activity-dot', 'is-soon']) {
    assert.equal(state[name].borderStyle, 'solid', `${mode} ${name}`)
    assert.ok(parseFloat(state[name].borderWidth) > 0, `${mode} ${name} lost its warning border`)
  }
  assert.notDeepEqual(state['is-soon'].border, state['is-soon'].text, `${mode} due chip border collapsed to currentColor`)
  assert.deepEqual(state['kb-activity-dot'].border, state['kb-warn'].text)
}

const rgba = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).concat(255)
for (const name of ['kb-btn-primary', 'kb-card-toolbar-done', 'kb-card-mention']) {
  checkContrast('customAccent', name)
  assert.deepEqual(results.customAccent[name].text, rgba(palettes.customAccent['accent-fg']))
  assert.deepEqual(results.customAccent[name].fill, rgba('#baa161'), 'legacy fill follows the custom accent')
  assert.deepEqual(results.withRoles[name].fill, rgba(roles['accent-fill']))
}
assert.deepEqual(results.withRoles['kb-btn-danger'].fill, rgba(roles['danger-fill']))
assert.deepEqual(results.withRoles['kb-due-tone-overdue'].text, rgba(roles['danger-text']))
assert.deepEqual(results.withRoles['kb-menu-danger'].text, rgba(roles['danger-text']))
assert.deepEqual(results.withRoles['kb-pr-status-merged'].text, rgba(roles['green-text']))
assert.deepEqual(results.withRoles['kb-warn'].text, rgba(roles['warning-text']))
assert.deepEqual(results.withRoles['kb-activity-dot'].border, rgba(roles['warning-text']))
console.log('Kanban theme compatibility passed: legacy light/dark, custom accent, and current role precedence.')
