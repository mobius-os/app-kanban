// How a person is named and pictured.
import { useEffect, useState } from 'react'
import { assigneeAvatar } from '../../domain.js'

export function memberLabel(member) {
  const handle = String(member?.handle || '').trim().replace(/^@/u, '')
  if (handle) return `@${handle}`
  return String(member?.name || member?.host || '').trim()
}

export function MemberAvatar({ member, small = false, className = '', presence = true }) {
  const label = memberLabel(member) || 'Board member'
  const avatar = assigneeAvatar(label)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setFailed(false)
  }, [member.avatar])

  const showPhoto = member.avatar && !failed
  return <span
    className={`kb-member-avatar${small ? ' kb-member-avatar-small' : ''} ${className}`}
    style={{
      background: showPhoto ? 'transparent' : avatar.background,
      color: avatar.color,
    }}
    title={label}
    role="img"
    aria-label={label}
  >
    {showPhoto ? (
      <img
        className="kb-avatar-photo"
        src={member.avatar}
        alt=""
        onError={() => setFailed(true)}
      />
    ) : avatar.initials}
    {presence && member.active && <span className="kb-presence-dot" aria-label="Active now" />}
  </span>
}
