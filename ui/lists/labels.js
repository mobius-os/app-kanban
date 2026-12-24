// Label and list colours.
import { COLUMN_COLOR_KEYS } from '../../domain.js'

// A list's colour: none (grey) or one of the label colours.
export const LIST_COLOURS = [[null, 'No colour'], ...COLUMN_COLOR_KEYS.map(key => [key, key.charAt(0).toUpperCase() + key.slice(1)])]

export const LABELS = {
  none: 'transparent',
  red: 'var(--kb-label-red)',
  amber: 'var(--kb-label-amber)',
  green: 'var(--kb-label-green)',
  blue: 'var(--kb-label-blue)',
  purple: 'var(--kb-label-purple)',
  pink: 'var(--kb-label-pink)',
}

// A list's dot colour: its label colour, or grey.
export const columnColor = column => column?.color ? (LABELS[column.color] || 'var(--muted)') : 'var(--muted)'
