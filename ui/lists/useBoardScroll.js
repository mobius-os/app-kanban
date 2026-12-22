// Where the board is scrolled: the list in view, whether more lists lie past an
// edge, and the entry motion of lists when the board first appears.
import { useEffect, useRef, useState } from 'react'

export function useBoardScroll({ boardId, board }) {
  // Whether lists lie past either edge of the board, for the edge arrows.
  const [boardEdges, setBoardEdges] = useState({ before: false, after: false })
  // On a phone one list fills the screen: the tab for the list in view is
  // highlighted and carries that list's menu. A list's own header shows only
  // while it is being renamed.
  const [activeColumnId, setActiveColumnId] = useState(null)
  const listNavRef = useRef(null)
  const [animateColumns, setAnimateColumns] = useState(true)
  const boardScrollRef = useRef(null)

  const boardLoaded = Boolean(board)
  const columnCount = board?.columns?.length || 0
  useEffect(() => {
    const scroller = boardScrollRef.current
    if (!scroller) return undefined
    let frame = 0
    const update = () => {
      frame = 0
      const origin = scroller.getBoundingClientRect().left + parseFloat(getComputedStyle(scroller).paddingLeft || '0')
      let nearest = null
      let distance = Infinity
      for (const lane of scroller.children) {
        if (!lane.dataset?.colId) continue
        const gap = Math.abs(lane.getBoundingClientRect().left - origin)
        if (gap < distance) { distance = gap; nearest = lane.dataset.colId }
      }
      setActiveColumnId(nearest)
      const before = scroller.scrollLeft > 4
      const after = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 4
      setBoardEdges(current => (current.before === before && current.after === after ? current : { before, after }))
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    scroller.addEventListener('scroll', onScroll, { passive: true })
    // Folding a list or resizing the window changes what fits without scrolling.
    const resizes = typeof ResizeObserver === 'function' ? new ResizeObserver(onScroll) : null
    if (resizes) [scroller, ...scroller.children].forEach(element => resizes.observe(element))
    return () => { scroller.removeEventListener('scroll', onScroll); resizes?.disconnect(); cancelAnimationFrame(frame) }
  }, [boardId, boardLoaded, columnCount])

  // The edge arrows move the board by one list.
  const scrollLists = direction => {
    const scroller = boardScrollRef.current
    if (!scroller) return
    const lane = Array.from(scroller.children).find(element => element.dataset?.colId)
    const gap = parseFloat(getComputedStyle(scroller).columnGap) || 16
    const step = lane ? lane.getBoundingClientRect().width + gap : scroller.clientWidth * 0.8
    const instant = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    scroller.scrollBy({ left: direction * step, behavior: instant ? 'auto' : 'smooth' })
  }

  // Keep the highlighted tab visible as you swipe between lists.
  useEffect(() => {
    if (!activeColumnId) return
    listNavRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' })
  }, [activeColumnId])

  useEffect(() => {
    if (!board || !animateColumns) return undefined
    if (board.columns.length === 0) {
      setAnimateColumns(false)
      return undefined
    }
    const timer = setTimeout(() => setAnimateColumns(false), 185 + board.columns.length * 25)
    return () => clearTimeout(timer)
  }, [!!board, animateColumns])

  return { boardScrollRef, boardEdges, activeColumnId, setActiveColumnId, listNavRef, animateColumns, scrollLists }
}
