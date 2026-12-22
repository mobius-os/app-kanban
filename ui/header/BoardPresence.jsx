// Who else is on the board right now.
import { MemberAvatar, memberLabel } from '../people/MemberAvatar.jsx'

export function BoardPresence({ members, onOpen }) {
  const active = (members || []).filter(member => member.active && !member.pending)
  if (!active.length) return null
  const visible = active.slice(0, 3)
  const remainder = active.length - visible.length
  const summary = active.length === 1 ? `${memberLabel(active[0])} is active` : `${active.length} people are active`
  return <button className="kb-presence" type="button" onClick={onOpen} aria-label={`${summary}. Open sharing.`}>
    <span className="kb-presence-stack" aria-hidden="true">
      {visible.map(member => <MemberAvatar key={member.host || memberLabel(member)} member={member} small />)}
      {remainder > 0 && <span className="kb-presence-more">+{remainder}</span>}
    </span>
    <span className="kb-presence-label">{active.length === 1 ? '1 active' : `${active.length} active`}</span>
  </button>
}
