// The GitHub state of the pull requests linked to the open card.
import { useEffect, useState } from 'react'
import { cardPullUrls } from '../../operations.js'
import { parsePullRequestUrl, pullRequestStatus } from '../../prMatching.js'

export function usePullStatuses({ linkedCard, online, token }) {
  const [pullStatuses, setPullStatuses] = useState({})
  const [pullStatusRefresh, setPullStatusRefresh] = useState(0)
  const linkedPullsKey = linkedCard ? cardPullUrls(linkedCard).filter(parsePullRequestUrl).join('\n') : ''

  useEffect(() => {
    if (!online || !linkedPullsKey) return undefined
    let active = true
    Promise.all(linkedPullsKey.split('\n').map(async url => {
      const { owner, repo, number } = parsePullRequestUrl(url)
      try {
        const response = await fetch(`/api/github/api/repos/${owner}/${repo}/pulls/${number}`, { headers: { Authorization: `Bearer ${token}` } })
        return [url, pullRequestStatus(response.status, response.ok ? await response.json() : null)]
      } catch {
        return [url, pullRequestStatus(0)]
      }
    })).then(results => { if (active) setPullStatuses(Object.fromEntries(results)) })
    return () => { active = false }
  }, [linkedPullsKey, online, token, pullStatusRefresh])

  return { pullStatuses, setPullStatusRefresh }
}
