// Who is who on this board: you, the other members, their verified handles and
// pictures, and how each is named wherever the board shows a person.
import { useEffect, useState } from 'react'
import { loadMemberAvatar, resolveMemberHandles, selfCollaborator } from '../../sync.js'
import { cardAssigneeLabel } from '../../domain.js'
import { memberLabel } from './MemberAvatar.jsx'
import { assignmentRef, hasAssignment, isAssignedToMe } from '../../assignment.js'

export function useBoardPeople({ token, share, members }) {
  const [identity, setIdentity] = useState(null)
  const [verifiedHandles, setVerifiedHandles] = useState({})
  const [memberAvatars, setMemberAvatars] = useState({})

  useEffect(() => {
    let active = true
    fetch('/api/identity', { headers: { Authorization: `Bearer ${token}` } })
      .then(response => response.ok ? response.json() : null)
      .then(value => { if (active) setIdentity(value) })
      .catch(() => { if (active) setIdentity(null) })
    return () => { active = false }
  }, [token])

  const localDeploymentHost = (() => {
    const deployments = Array.isArray(identity?.deployments) ? identity.deployments : []
    const current = deployments.find(item => item?.current === true) || deployments[0]
    try { return current?.url ? new URL(current.url).hostname : window.location.hostname } catch { return window.location.hostname }
  })()
  const profile = identity?.profile || {}
  const profileHandle = String(profile.handle || '').trim().replace(/^@/u, '')
  const profileName = String(profile.display_name || '').trim()
  const profileHostsKey = JSON.stringify([...new Set((members || [])
    .filter(member => !member.handle && !String(member.name || '').startsWith('@'))
    .flatMap(member => member.hosts || [member.host])
    .filter(host => host && host !== localDeploymentHost))].sort())

  useEffect(() => {
    const controller = new AbortController()
    resolveMemberHandles(JSON.parse(profileHostsKey), token, fetch, controller.signal)
      .then(handles => { if (!controller.signal.aborted) setVerifiedHandles(handles) })
    return () => controller.abort()
  }, [profileHostsKey, token])

  const avatarHostsKey = JSON.stringify((members || [])
    .filter(member => !member.pending && member.host)
    .map(member => {
      const isLocalAccount = (member.hosts || [member.host]).includes(localDeploymentHost)
      const avatarHost = isLocalAccount ? localDeploymentHost : member.host
      return [member.host, avatarHost]
    })
    .sort(([a], [b]) => a.localeCompare(b)))
  useEffect(() => {
    const controller = new AbortController()
    const hosts = JSON.parse(avatarHostsKey)
    // Bound concurrent optional image reads; publish each as it arrives.
    let cursor = 0
    const worker = async () => {
      while (cursor < hosts.length && !controller.signal.aborted) {
        const [host, avatarHost] = hosts[cursor++]
        const avatar = await loadMemberAvatar(
          avatarHost, localDeploymentHost, token, fetch, controller.signal,
        )
        if (!controller.signal.aborted) {
          setMemberAvatars(previous => ({ ...previous, [host]: avatar }))
        }
      }
    }
    Promise.all(Array.from({ length: Math.min(4, hosts.length) }, worker))
    return () => controller.abort()
  }, [avatarHostsKey, localDeploymentHost, token, profile.avatar_url])

  const displayMembers = (members || []).map(record => {
    const member = { ...record, avatar: memberAvatars[record.host] || '' }
    if (localDeploymentHost && (member.hosts || [member.host]).includes(localDeploymentHost)) {
      return { ...member, handle: profileHandle || member.handle, name: profileHandle ? '' : (profileName || member.name) }
    }
    const handle = (member.hosts || [member.host]).map(host => verifiedHandles[host]).find(Boolean)
    return handle ? { ...member, handle, name: member.name === member.host ? '' : member.name } : member
  })

  const assigneeLabelForCard = card => {
    const raw = String(card?.assignee || '').trim()
    if (!raw) return raw
    const host = String(card?.assigneeHost || '').trim()
    const localMatch = (host && host === localDeploymentHost) || raw === localDeploymentHost
    if (localMatch && (profileHandle || profileName)) return profileHandle ? `@${profileHandle}` : profileName
    return cardAssigneeLabel(card, displayMembers)
  }

  // "Me" is an identity, not a name: every deployment linked to this account,
  // plus the member record this board knows us by.
  const selfMember = selfCollaborator(displayMembers, share)
  const myHosts = [...new Set([
    localDeploymentHost,
    ...(Array.isArray(identity?.deployments) ? identity.deployments : []).map(item => {
      try { return item?.url ? new URL(item.url).hostname : '' } catch { return '' }
    }),
    ...(selfMember ? (selfMember.hosts || [selfMember.host]) : []),
  ].filter(Boolean))]
  const me = { hosts: myHosts, names: [...(share ? [] : ['Me']), profileHandle].filter(Boolean) }
  const myLabel = profileHandle ? `@${profileHandle}` : selfMember ? memberLabel(selfMember) : (profileName || 'Me')
  const actorRef = share
    ? assignmentRef({ label: myLabel, host: selfMember?.host || localDeploymentHost })
    : assignmentRef({ label: 'Me' })
  const isMe = ref => hasAssignment(ref) && isAssignedToMe({ assignee: ref.label, assigneeHost: ref.host }, me)
  const nameForRef = ref => {
    if (isMe(ref)) return 'you'
    return assigneeLabelForCard({ assignee: ref.label || ref.host, assigneeHost: ref.host }) || ref.label || ref.host
  }

  // People the composer can @mention: this board's members, labelled the way
  // the board shows them. memberLabel keeps a handle's @, so the picker strips
  // it and an insertion never doubles it. A private board lists no one.
  const mentionables = (displayMembers || []).map(member => ({
    key: member.member_id || member.host || memberLabel(member),
    memberIds: member.member_ids?.length ? member.member_ids : member.member_id ? [member.member_id] : [],
    label: memberLabel(member).replace(/^@/u, ''),
    name: member.name,
    host: member.host,
    handle: member.handle,
    avatar: memberAvatars[member.host] || '',
  })).filter(member => member.label)

  return { displayMembers, memberAvatars, selfMember, me, myLabel, actorRef, nameForRef, assigneeLabelForCard, mentionables }
}
