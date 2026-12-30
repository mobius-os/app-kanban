// One board: wires each feature's state together and lays out its parts.
// Each feature's state and markup live in its own folder beside this file.
import { memo, useEffect, useRef, useState } from 'react'
import { useCardDetailsStore } from './card/useCardDetailsStore.js'
import { useBoardMembers } from './people/useBoardMembers.js'
import { useBoardDocument } from './sync/useBoardDocument.js'
import { useBoardPeople } from './people/useBoardPeople.js'
import { useCardSession } from './card/useCardSession.js'
import { useBoardViewPrefs } from './board/useBoardViewPrefs.js'
import { useCardFilters } from './filters/useCardFilters.js'
import { useBoardScroll } from './lists/useBoardScroll.js'
import { useAssignments } from './card/useAssignments.js'
import { useCardActions } from './card/useCardActions.js'
import { useListActions } from './lists/useListActions.js'
import { cardMatchesView } from '../assignment.js'
import { boardAccess, cardMatchesFilters } from '../domain.js'
import { useCardDrag } from './lists/useCardDrag.js'
import { useColumnDrag } from './lists/useColumnDrag.js'
import { useCapacityWarning } from './board/useCapacityWarning.js'
import { BoardSkeleton } from './board/BoardSkeleton.jsx'
import { readPendingBoardOps } from '../pendingOps.js'
import { ListMenu } from './lists/ListMenu.jsx'
import { Card } from './lists/CardTile.jsx'
import { collaboratorForHost } from '../sync.js'
import { BoardHeader } from './header/BoardHeader.jsx'
import { BoardSwitcher } from './header/BoardSwitcher.jsx'
import { ShowSheet } from './filters/ShowSheet.jsx'
import { BoardNotices } from './board/BoardNotices.jsx'
import { ListBar } from './lists/ListBar.jsx'
import { FilterControls } from './filters/FilterControls.jsx'
import { BoardLanes } from './lists/BoardLanes.jsx'
import { OpenCard } from './card/OpenCard.jsx'
import { UndoToast } from './card/UndoToast.jsx'
import { Lightbox } from './card/Lightbox.jsx'
import { ShareSheet } from './share/ShareSheet.jsx'

// Memoized: App re-renders on its own state (invitations, online, share map)
// and a full board render is expensive.
export default memo(function Board({
  token,
  boardId,
  boards,
  shareMap,
  onAllBoards,
  onSwitchBoard,
  onCreateBoard,
  onBoardRenamed,
  online,
  share,
  onShared,
  cardRequest,
  onCardRequestHandled,
}) {
  // Shared by several features: the one status line, the card drag in progress
  // (it holds back re-renders from sync) and marking cards as seen.
  const [syncNote, setSyncNote] = useState('')
  const dragRef = useRef(null)
  const markSeenRef = useRef(() => {})
  const [shareOpen, setShareOpen] = useState(false)
  const [switcherOpen, setSwitcherOpen] = useState(false)

  const details = useCardDetailsStore({ boardId, setSyncNote })
  const { members, setMembers, refreshMembers } = useBoardMembers({ share, shareOpen })
  const sync = useBoardDocument({
    boardId, share, online, setSyncNote, setMembers,
    noteActivity: details.noteActivity, setSavedTick: details.setSavedTick, markSeenRef, dragRef,
  })
  const {
    board, boardRef, availability, availabilityRef, queuedCount, recoveredCount, recoveryButton, myMentions, setMyMentions,
    sharedLimits, mutate, writeChain, confirmedSharedRef, setLoadAttempt,
  } = sync
  const people = useBoardPeople({ token, share, members })
  const { displayMembers, me, actorRef, nameForRef, assigneeLabelForCard } = people
  const session = useCardSession({ boardId, board, share, cardRequest, onCardRequestHandled, myMentions, setMyMentions })
  const { openCardId, addCard } = session
  const { boardView, chooseBoardView, listFolds, setListFolded, changedIds } = useBoardViewPrefs({ boardId, board, boardRef, openCardId, markSeenRef })
  const filters = useCardFilters()
  const { filtersOpen, setShowOpen, filterText, filterLabels, hasFilters } = filters
  // A notification can open a card while the Show sheet or Share covers the board.
  // Neither is drawn over an open card: an open dialog would keep focus from it.
  useEffect(() => {
    if (!openCardId) return
    setShowOpen(false)
    setShareOpen(false)
  }, [openCardId, setShowOpen])
  const scroll = useBoardScroll({ boardId, board })
  const { boardScrollRef } = scroll
  const assignments = useAssignments({ boardId, share, board, boardRef, confirmedSharedRef, mutate, actorRef })
  const actions = useCardActions({ boardId, boardRef, mutate, session })
  const lists = useListActions({ mutate, boardRef, boardScrollRef })

  const cardVisible = card => cardMatchesView(card, boardView, me, changedIds)
    && cardMatchesFilters(card, filterText, filterLabels, assigneeLabelForCard(card))
  const access = boardAccess(share, online && availability.kind !== 'terminal')
  const { drag, startDrag, openCard } = useCardDrag({ boardRef, boardScrollRef, dragRef, cardVisible, moveCard: actions.moveCard, showCard: session.showCard })
  const { columnDrag, startColumnDrag } = useColumnDrag({ access, mutate, boardRef, boardScrollRef })
  const capacity = useCapacityWarning({ boardId, board, share, sharedLimits, availability, availabilityRef })

  if (!board) {
    return <BoardSkeleton boards={boards} boardId={boardId} availability={availability} onAllBoards={onAllBoards}
      recoveryButton={recoveryButton} setLoadAttempt={setLoadAttempt} />
  }

  const renameBoard = title => {
    const next = title.trim()
    if (!next || next === boardRef.current?.title) return
    if (mutate({ type: 'rename-board', title: next })) onBoardRenamed(boardId, next)
  }
  // Sharing sends the board as saved, so queued changes must have synced first.
  const beforeShare = async () => {
    await writeChain.current.catch(() => {})
    const pending = (await readPendingBoardOps(boardId)).length
    if (pending) throw new Error(`Reconnect before sharing so ${pending} pending change${pending === 1 ? '' : 's'} can sync.`)
  }

  const boardCards = board.columns.flatMap(column => column.cardIds.map(id => board.cards[id]).filter(Boolean))
  const viewCounts = {
    all: boardCards.length,
    mine: boardCards.filter(card => cardMatchesView(card, 'mine', me)).length,
    changed: boardCards.filter(card => changedIds.has(card.id)).length,
    unassigned: boardCards.filter(card => cardMatchesView(card, 'unassigned', me)).length,
  }
  const views = { boardView, viewCounts, chooseBoardView }
  const narrowed = hasFilters || boardView !== 'all'
  const accessStatus = availability.kind === 'terminal' ? '' : access.status

  const listMenu = (col, columnIndex) => <ListMenu key={col.id} col={col} columnIndex={columnIndex} board={board} lists={lists} setListFolded={setListFolded} />
  const renderCard = card => <Card
    key={card.id}
    boardId={boardId}
    share={share}
    card={card}
    labelNames={board.labelNames}
    mine={cardMatchesView(card, 'mine', me)}
    changed={changedIds.has(card.id)}
    mentions={myMentions[card.id] || 0}
    assigneeLabel={assigneeLabelForCard(card)}
    assigneeMember={collaboratorForHost(displayMembers, card.assigneeHost)}
    lifted={drag?.cardId === card.id && drag.moved}
    onOpen={openCard}
    onDragStart={startDrag}
    canWrite={access.canWrite}
  />

  return (
    <>
      <BoardHeader
        switcher={<BoardSwitcher
          board={board}
          boardId={boardId}
          boards={boards}
          shareMap={shareMap}
          canWrite={access.canWrite}
          open={switcherOpen}
          onOpenChange={setSwitcherOpen}
          onRename={renameBoard}
          onSelect={onSwitchBoard}
          onCreate={onCreateBoard}
          onAllBoards={onAllBoards}
        />}
        status={{ queuedCount, accessStatus, availability, syncNote }}
        views={views}
        filters={filters}
        share={share}
        displayMembers={displayMembers}
        onAllBoards={onAllBoards}
        setShareOpen={setShareOpen}
      />
      {!openCardId && <ShowSheet filters={filters} views={views} labelNames={board.labelNames} />}
      <BoardNotices boardView={boardView} changedIds={changedIds} onMarkAllSeen={() => markSeenRef.current([...changedIds])}
        availability={availability} capacity={capacity} recoveredCount={recoveredCount} recoveryButton={recoveryButton} />
      {board.columns.length > 0 && <ListBar board={board} access={access} scroll={scroll} listFolds={listFolds}
        setListFolded={setListFolded} addCard={addCard} listMenu={listMenu} />}
      {filtersOpen && <div className="kb-filterbar" aria-label="Card filters">
        <FilterControls filters={filters} labelNames={board.labelNames} />
      </div>}
      <BoardLanes
        board={board}
        access={access}
        view={{ cardVisible, narrowed, hasFilters, boardView, listFolds, setListFolded }}
        drags={{ drag, columnDrag, startColumnDrag }}
        lists={lists}
        scroll={scroll}
        listMenu={listMenu}
        renderCard={renderCard}
        addCard={addCard}
      />

      <OpenCard token={token} boardId={boardId} board={board} share={share} online={online} access={access}
        session={session} sync={sync} people={people} actions={actions} assignments={assignments} details={details}
        syncNote={syncNote} setSyncNote={setSyncNote} markSeenRef={markSeenRef} />

      <UndoToast assignmentUndo={assignments.assignmentUndo} nameForRef={nameForRef} undoAssignment={assignments.undoAssignment} />

      <Lightbox boardId={boardId} share={share} previewAttachment={session.previewAttachment}
        setPreviewAttachment={session.setPreviewAttachment} lightboxRef={session.lightboxRef} />

      {shareOpen && !openCardId && (
        <ShareSheet
          boardId={boardId}
          share={share}
          members={displayMembers}
          onMembersChange={setMembers}
          onRefreshMembers={refreshMembers}
          onShared={onShared}
          beforeShare={beforeShare}
          onClose={() => setShareOpen(false)}
        />
      )}
    </>
  )
})
