// The board's header: all boards, the board switcher, sync status, the card
// views, who is here, filtering and sharing.
import { Filter, Grid, Share } from '@openai/apps-sdk-ui/components/Icon'
import { BoardViewSwitch, ShowCardsChip } from '../filters/BoardViewSwitch.jsx'
import { BoardPresence } from './BoardPresence.jsx'

export function BoardHeader({ switcher, status, views, filters, share, displayMembers, onAllBoards, setShareOpen }) {
  const { queuedCount, accessStatus, availability, syncNote } = status
  const { boardView, viewCounts, chooseBoardView } = views
  const { filtersOpen, setFiltersOpen, showOpen, setShowOpen, hasFilters } = filters
  return (
    <div className="kb-header kb-board-header">
      <button className="kb-iconbtn kb-homebtn" aria-label="All boards" onClick={onAllBoards}>
        <Grid />
      </button>
      {switcher}
      <div className="kb-header-spacer" />
      <span className="kb-status-live" role="status" aria-live="polite">
        {(queuedCount > 0 || accessStatus) && <span className="kb-offline">
          {queuedCount > 0 ? `${queuedCount} change${queuedCount === 1 ? '' : 's'} pending` : accessStatus}
        </span>}
        {availability.kind === 'reconnecting' && <span className="kb-offline">{availability.message}</span>}
        {syncNote && <span className="kb-offline">{syncNote}</span>}
      </span>
      <BoardViewSwitch view={boardView} counts={viewCounts} onChange={chooseBoardView} />
      <ShowCardsChip view={boardView} counts={viewCounts} filtered={hasFilters} open={showOpen} onOpen={() => setShowOpen(true)} />
      {share && <BoardPresence members={displayMembers} onOpen={() => setShareOpen(true)} />}
      <button
        className={`kb-iconbtn kb-filter-toggle${hasFilters ? ' kb-filter-active' : ''}`}
        aria-label="Filter cards"
        aria-expanded={filtersOpen}
        onClick={() => setFiltersOpen(open => !open)}
      >
        <Filter />
      </button>
      {/* When avatars show, they already open sharing; phones then drop this duplicate. */}
      <button className="kb-iconbtn kb-share-btn" aria-label="Share board" onClick={() => setShareOpen(true)}>
        <Share />
      </button>
    </div>
  )
}
