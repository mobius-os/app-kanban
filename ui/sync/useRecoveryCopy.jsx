// Edits that were saved here but not yet accepted: counting and downloading them.
import { useEffect, useState } from 'react'
import { Button } from '@mobius/ui'
import { acknowledgeRecoveredBoardOps, exportUnsyncedBoardOps, hasRecoverableBoardOps, readRecoveredBoardOps } from '../../pendingOps.js'

export function useRecoveryCopy({ boardId, queuedCount, setSyncNote }) {
  const [recoveredCount, setRecoveredCount] = useState(0)

  useEffect(() => {
    let active = true
    setRecoveredCount(0)
    readRecoveredBoardOps(boardId).then(entries => {
      if (active) setRecoveredCount(entries.length)
    }).catch(() => { if (active) setSyncNote('Saved edits could not be checked — your data is unchanged.') })
    return () => { active = false }
  }, [boardId, queuedCount])

  const downloadUnsyncedEdits = async () => {
    let recovery
    try {
      recovery = await exportUnsyncedBoardOps(boardId)
      const link = document.createElement('a')
      link.href = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(recovery, null, 2))}`
      link.download = 'kanban-unsynced-edits.json'
      link.click()
    } catch {
      setSyncNote('Your saved edits could not be downloaded. They have not been removed.')
      return
    }
    if (recoveredCount > 0) {
      try {
        await acknowledgeRecoveredBoardOps(boardId, recovery.recovered.map(entry => entry.id))
        setRecoveredCount((await readRecoveredBoardOps(boardId)).length)
      } catch {
        setSyncNote('The recovery copy downloaded, but the reminder could not be dismissed.')
      }
    }
  }
  // A failed refresh is not unsynced work. Only saved pending/rejected edits
  // justify the recovery affordance.
  const recoveryButton = hasRecoverableBoardOps(queuedCount, recoveredCount) && <Button
    variant="outline" size="sm" onClick={downloadUnsyncedEdits}
    title="Download pending and rejected edits as a recovery file. Saved copies are kept here."
  >Download recovery copy</Button>

  return { recoveredCount, setRecoveredCount, recoveryButton }
}
