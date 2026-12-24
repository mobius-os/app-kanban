// Turning sharing on, inviting people and removing them.
import { useState } from 'react'
import { useModalFocus } from '../modalFocus.js'
import { createInvite, inviteByHandle, inviteDeliveryNotice, revokeCollaborator, shareBoard } from '../../sync.js'
import { memberRecords } from '../people/memberRecords.js'
import { MemberAvatar, memberLabel } from '../people/MemberAvatar.jsx'

export function ShareSheet({ boardId, share, members, onMembersChange, onRefreshMembers, onShared, onClose, beforeShare }) {
  const [handle, setHandle] = useState('')
  const [role, setRole] = useState('editor')
  const [inviteLink, setInviteLink] = useState('')
  const [busyAction, setBusyAction] = useState(null)
  const [notice, setNotice] = useState(null) // {kind: 'ok'|'warn'|'error', text}
  const [inviteNotice, setInviteNotice] = useState(null)
  const busy = busyAction !== null
  const hosted = !!share?.hosted
  const sheetRef = useModalFocus(true, onClose)

  const start = async () => {
    setBusyAction('sharing'); setNotice(null)
    try {
      await beforeShare?.()
      const entry = await shareBoard(boardId)
      onShared({ ...entry, hosted: true })
    } catch (e) {
      if (e.publication) onShared(e.publication)
      setNotice({ kind: 'error', text: String(e?.message || e) })
    }
    setBusyAction(null)
  }

  const invite = async () => {
    const who = handle.trim()
    if (!who || busy) return
    setBusyAction('inviting'); setInviteNotice(null)
    try {
      const res = await inviteByHandle(share.oid, who, role)
      if (res.members) onMembersChange(memberRecords(res))
      else onMembersChange(ms => [
        ...(ms || []).filter(member => member.host !== res.host),
        { host: res.host, handle: '', name: who, role: res.role, pending: true },
      ])
      const deliveryNotice = inviteDeliveryNotice(res)
      if (deliveryNotice.kind === 'ok') setHandle('')
      setInviteNotice(deliveryNotice)
      await onRefreshMembers?.().catch(() => {})
    } catch (e) {
      setInviteNotice({ kind: 'error', text: String(e?.message || e) })
    }
    setBusyAction(null)
  }

  const makeInviteLink = async () => {
    if (busy) return
    setBusyAction('link'); setNotice(null)
    try {
      const res = await createInvite(share.oid, role)
      setInviteLink(res.invite || '')
      if (!res.invite) throw new Error('The invite link could not be created.')
    } catch (e) {
      setNotice({ kind: 'error', text: String(e?.message || e) })
    }
    setBusyAction(null)
  }

  const copyInviteLink = async () => {
    try {
      const copied = await window.mobius?.clipboard?.writeText(inviteLink)
      if (!copied) { setNotice({kind:'warn',text:'Select the invite link below to copy it.'}); return }
      setNotice({ kind: 'ok', text: 'Invite link copied.' })
    } catch { /* the read-only field remains selectable for manual copy */ }
  }

  return (
    <>
      <div className="kb-scrim" onClick={onClose} />
      <div ref={sheetRef} tabIndex={-1} className="kb-sheet" role="dialog" aria-modal="true" aria-label="Share board">
        <div className="kb-sheet-grab" />
        {(!share || share.publishing) && (
          <>
            <h3>Share this board</h3>
            <div className="kb-empty kb-empty-left">
              Sharing keeps the board on your Möbius and lets people you invite
              edit it live from their own Möbius.
            </div>
            <button className="kb-btn kb-btn-primary" disabled={busy} onClick={start}>
              {busyAction === 'sharing' ? 'Turning on sharing…' : share?.publishing ? 'Finish sharing' : 'Turn on sharing'}
            </button>
          </>
        )}
        {share && hosted && !share.publishing && (
          <>
            <div>
              <h3>Invite someone</h3>
              <div className="kb-sub kb-field-spaced">Use their Möbius account handle to invite every currently linked deployment. A full address invites just that deployment.</div>
              <input
                className="kb-input kb-field-spaced"
                placeholder="@handle or handle@their-mobius-host"
                value={handle}
                onChange={e => { setHandle(e.target.value); setInviteNotice(null) }}
                onKeyDown={e => { if (e.key === 'Enter') invite() }}
                aria-label="Invite handle"
              />
              <div className="kb-chips kb-field-spaced" role="radiogroup" aria-label="Invitation role">
                <button role="radio" aria-checked={role === 'editor'} disabled={busy} className={`kb-chip${role === 'editor' ? ' kb-on' : ''}`} onClick={() => setRole('editor')}>Can edit</button>
                <button role="radio" aria-checked={role === 'viewer'} disabled={busy} className={`kb-chip${role === 'viewer' ? ' kb-on' : ''}`} onClick={() => setRole('viewer')}>View only</button>
              </div>
              <button className="kb-btn kb-btn-primary kb-field-spaced" disabled={busy || !handle.trim()} onClick={invite}>
                {busyAction === 'inviting' ? 'Sending invite…' : 'Send invite'}
              </button>
              {inviteNotice && <div className={`kb-notice kb-invite-notice kb-${inviteNotice.kind}`} role={inviteNotice.kind === 'error' ? 'alert' : 'status'} aria-live="polite">
                {inviteNotice.text}
              </div>}
            </div>
            <div>
              <h3>Share an invite</h3>
              <button className="kb-btn kb-btn-quiet kb-field-spaced" disabled={busy} onClick={makeInviteLink}>
                {busyAction === 'link' ? 'Creating invite link…' : 'Create invite link'}
              </button>
              {inviteLink && <>
                <div className="kb-inline-field kb-field-spaced">
                  <input className="kb-input" readOnly value={inviteLink} aria-label="Invite link" />
                  <button className="kb-btn kb-btn-quiet" onClick={copyInviteLink}>Copy</button>
                </div>
                <div className="kb-sub kb-field-spaced">Send this to any Möbius user — they paste it in Kanban to join.</div>
              </>}
            </div>
            <div>
              <h3>People</h3>
              <div className="kb-people-list">
                {members === null && <div className="kb-empty">Loading people…</div>}
                {members && members.map((m, index) => (
                  <div key={`${m.host || memberLabel(m)}-${index}`} className="kb-person-row">
                    <MemberAvatar member={m} />
                    <span className="kb-person-copy">
                      <span className="kb-person-name">{memberLabel(m)}</span>
                      <span className="kb-person-meta">
                        {m.host_owner ? 'You' : m.pending ? 'Invite pending' : m.active ? 'Active now' : 'Not active'}
                        <span aria-hidden="true"> · </span>{m.role === 'viewer' ? 'Can view' : 'Can edit'}
                        {m.hosts?.length > 1 && <> · {m.hosts.length} deployments</>}
                      </span>
                    </span>
                    {!m.host_owner && (
                      <button className="kb-btn kb-btn-quiet kb-danger" title={m.collaborator_id ? 'Remove access from all invited deployments' : 'Remove access'} onClick={async () => {
                        try { await revokeCollaborator(share.oid, m); onMembersChange(ms => (ms || []).filter(member => member.member_id !== m.member_id)) } catch (e) { setNotice({ kind: 'error', text: String(e?.message || e) }) }
                      }}>{m.hosts?.length > 1 ? (m.pending ? 'Cancel all' : 'Remove from all') : (m.pending ? 'Cancel invite' : 'Remove')}</button>
                    )}
                  </div>
                ))}
                {members && members.length === 0 && <div className="kb-empty kb-empty-left">No one has joined this board yet.</div>}
              </div>
            </div>
          </>
        )}
        {share && !hosted && (
          <div>
            <h3>Shared board</h3>
            <div className="kb-empty kb-empty-left">
              This board lives on {share.host}. You joined as {share.role === 'viewer' ? 'a viewer' : 'an editor'}.
            </div>
          </div>
        )}
        {notice && (
          <div className={`kb-notice kb-${notice.kind}`}>
            {notice.text}
          </div>
        )}
        <button className="kb-btn kb-btn-primary" onClick={onClose}>Done</button>
      </div>
    </>
  )
}
