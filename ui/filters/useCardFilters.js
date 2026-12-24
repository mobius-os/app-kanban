// Narrowing the cards on screen by text and label, and the phone's Show sheet.
import { useState } from 'react'
import { useModalFocus } from '../modalFocus.js'

export function useCardFilters() {
  const [filtersOpen, setFiltersOpen] = useState(false)
  // On a phone the view switch and the filters share one sheet behind the Show chip.
  const [showOpen, setShowOpen] = useState(false)
  const showSheetRef = useModalFocus(showOpen, () => setShowOpen(false))
  const [filterText, setFilterText] = useState('')
  const [filterLabels, setFilterLabels] = useState([])
  const hasFilters = !!filterText.trim() || filterLabels.length > 0

  return { filtersOpen, setFiltersOpen, showOpen, setShowOpen, showSheetRef, filterText, setFilterText, filterLabels, setFilterLabels, hasFilters }
}
