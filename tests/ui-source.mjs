// Source-text checks read the file that owns a behaviour. A check that something
// is absent reads every UI file instead, so moving code cannot slip past it.
import { readdirSync, readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)

export const readSource = path => readFileSync(new URL(path, root), 'utf8')

const uiFiles = directory => readdirSync(new URL(`${directory}/`, root), { withFileTypes: true })
  .flatMap(entry => (entry.isDirectory() ? uiFiles(`${directory}/${entry.name}`) : [`${directory}/${entry.name}`]))

export const allUiSource = () => uiFiles('ui')
  .filter(path => /\.jsx?$/.test(path) && !path.endsWith('.styles.js'))
  .sort()
  .map(readSource)
  .join('\n')
