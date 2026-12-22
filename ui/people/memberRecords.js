// The board host’s member list, in the shape the app shows.
import { groupCollaborators } from '../../sync.js'

export function memberRecords(metadata) {
  const members = metadata?.members
    ?? metadata?.metadata?.members
    ?? metadata?.member_names
    ?? metadata?.metadata?.member_names
  if (members === undefined || members === null) return null
  const entries = Array.isArray(members)
    ? members.map((member, index) => [String(index), member, true])
    : members && typeof members === 'object'
      ? Object.entries(members).map(([host, member]) => [host, member, false])
      : []
  return groupCollaborators(entries.map(([key, member, fromArray]) => {
    if (typeof member === 'string') {
      return { host: fromArray ? '' : key, handle: '', name: member.trim(), role: '', pending: false }
    }
    const value = member && typeof member === 'object' ? member : {}
    return {
      member_id: value.member_id || key,
      host: String(value.host || value.host_key || value.member_host || (fromArray ? '' : key) || '').trim(),
      handle: String(value.handle || '').trim(),
      name: String(value.name || value.displayName || value.display_name || '').trim(),
      role: String(value.role || '').trim(),
      collaborator_id: value.collaborator_id || null,
      host_owner: value.host_owner === true,
      pending: value.pending === true,
      active: value.active === true,
    }
  }))
}
