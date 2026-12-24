// This person's view of a board, kept on their Möbius: which cards are shown,
// which lists are folded, and what they have already seen.
import { useEffect, useMemo, useRef, useState } from 'react'
import { loadUi, saveBoardView, saveListFolds, saveSeenCards } from '../../storage.js'
import { normalizeBoardView } from '../../assignment.js'
import { boardFingerprints, cardFingerprint, changedCardIds } from '../../domain.js'

export function useBoardViewPrefs({ boardId, board, boardRef, openCardId, markSeenRef }) {
  const [boardView, setBoardView] = useState('all')
  // What this person last saw on each card (fingerprints), or null until the
  // first visit sets the baseline. `seenReady` turns true once it has loaded.
  const [seenCards, setSeenCards] = useState(null)
  const [seenReady, setSeenReady] = useState(false)
  const seenRef = useRef(null)
  const seenSaveRef = useRef(null)
  // Personal fold choices on this board. Done starts folded until opened.
  const [listFolds, setListFolds] = useState(() => ({ folded: new Set(), opened: new Set() }))

  useEffect(() => {
    let active = true
    setBoardView('all')
    setListFolds({ folded: new Set(), opened: new Set() })
    seenRef.current = null
    setSeenCards(null)
    setSeenReady(false)
    loadUi().then(ui => {
      if (!active) return
      setBoardView(normalizeBoardView(ui?.boardViews?.[boardId]))
      const ids = value => new Set(Array.isArray(value) ? value.filter(id => typeof id === 'string') : [])
      setListFolds({ folded: ids(ui?.collapsedLists?.[boardId]), opened: ids(ui?.openedLists?.[boardId]) })
      const seen = ui?.seenCards?.[boardId]
      seenRef.current = seen && typeof seen === 'object' && !Array.isArray(seen) ? seen : null
      setSeenCards(seenRef.current)
      setSeenReady(true)
    }).catch(() => {})
    return () => {
      active = false
      // Leaving the board saves what was seen right away instead of waiting.
      if (seenSaveRef.current) {
        clearTimeout(seenSaveRef.current.timer)
        seenSaveRef.current.save()
        seenSaveRef.current = null
      }
    }
  }, [boardId])

  // Seen fingerprints are saved shortly after they change, so opening several
  // cards in a row is one write. Cards no longer on the board are dropped.
  const rememberSeen = next => {
    seenRef.current = next
    setSeenCards(next)
    if (seenSaveRef.current) clearTimeout(seenSaveRef.current.timer)
    const forBoard = boardId
    const save = () => saveSeenCards(forBoard, next).catch(error => {
      window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'seen-cards' })
    })
    seenSaveRef.current = { save, timer: setTimeout(() => { seenSaveRef.current = null; save() }, 800) }
  }

  // The cards you open or change yourself count as seen.
  markSeenRef.current = (cardIds, source = boardRef.current) => {
    const current = seenRef.current
    if (!current || !source || !cardIds.length) return
    const prints = boardFingerprints(source)
    if (!cardIds.some(id => prints[id] && current[id] !== prints[id])) return
    const next = {}
    for (const [id, print] of Object.entries(prints)) {
      const seen = cardIds.includes(id) ? print : current[id]
      if (seen !== undefined) next[id] = seen
    }
    rememberSeen(next)
  }

  // The first visit to a board is the baseline: nothing counts as changed yet.
  useEffect(() => {
    if (seenReady && board && !seenRef.current) rememberSeen(boardFingerprints(board))
  }, [seenReady, board])

  const changedIds = useMemo(() => changedCardIds(board, seenCards), [board, seenCards])
  // An open card stays seen, including changes made while it is open.
  const openCardPrint = openCardId && board?.cards?.[openCardId]
    ? cardFingerprint(board.cards[openCardId], board.columns.find(column => column.cardIds.includes(openCardId))?.id)
    : ''
  useEffect(() => {
    if (openCardPrint) markSeenRef.current([openCardId])
  }, [openCardId, openCardPrint, seenReady])

  const setListFolded = (columnId, fold) => {
    setListFolds(current => {
      const folded = new Set(current.folded)
      const opened = new Set(current.opened)
      if (fold) { folded.add(columnId); opened.delete(columnId) } else { folded.delete(columnId); opened.add(columnId) }
      saveListFolds(boardId, { folded: [...folded], opened: [...opened] }).catch(error => {
        window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'collapsed-lists' })
      })
      return { folded, opened }
    })
  }

  const chooseBoardView = view => {
    setBoardView(view)
    saveBoardView(boardId, view).catch(error => {
      window.mobius?.signal?.('error', { message: String(error?.message || error), source: 'board-view' })
    })
  }

  return { boardView, chooseBoardView, listFolds, setListFolded, changedIds }
}
