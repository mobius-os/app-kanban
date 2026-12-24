// The members of a shared board, as its host lists them.
import { useCallback, useEffect, useState } from 'react'
import { getMembers } from '../../sync.js'
import { memberRecords } from './memberRecords.js'

export function useBoardMembers({ share, shareOpen }) {
  const [members, setMembers] = useState(null)

  const refreshMembers = useCallback(async () => {
    if (!share?.hosted) return []
    const result = await getMembers(share.oid)
    const next = memberRecords(result) || []
    setMembers(next)
    return next
  }, [share?.hosted, share?.oid])

  useEffect(() => {
    setMembers(null)
    if (share?.hosted) {
      refreshMembers().catch(() => {})
    }
    return undefined
  }, [share?.hosted, share?.oid, refreshMembers])

  useEffect(() => {
    if (!shareOpen || !share?.hosted) return undefined
    refreshMembers().catch(() => {})
    return undefined
  }, [shareOpen, share?.hosted, share?.oid, refreshMembers])

  return { members, setMembers, refreshMembers }
}
