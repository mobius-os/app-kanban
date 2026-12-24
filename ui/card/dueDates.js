// How a due date reads on a card tile and on the open card.
import { dueDateStatus, formatDueDate } from '../../domain.js'

export function localIsoDate(offsetDays = 0) {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

// Due within this many days (but not overdue) reads as "soon" on cards.
export const DUE_SOON_DAYS = 2

export function dueTone(due, today = localIsoDate()) {
  const status = dueDateStatus(due, today)
  if (status === 'overdue') return 'overdue'
  if (status === 'today') return 'soon'
  if (status === 'upcoming' && due <= localIsoDateFrom(today, DUE_SOON_DAYS)) return 'soon'
  return status ? 'later' : ''
}

function localIsoDateFrom(iso, days) {
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + days))
  return date.toISOString().slice(0, 10)
}

export function dueChipText(due) {
  const face = formatDueDate(due)
  if (!face) return ''
  if (face === 'Today') return 'Due today'
  if (/ over$/u.test(face)) return face.replace(/ over$/u, ' overdue')
  return `Due ${face}`
}
