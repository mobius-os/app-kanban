// Turning sharing on, inviting people and removing them.
import { useEffect, useRef, useState } from 'react'
import { Alert, Button, Input, Modal, Section, SegmentedControl } from '@mobius/ui'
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
  const [linkNotice, setLinkNotice] = useState(null)
  const busy = busyAction !== null
  const hosted = !!share?.hosted
  const starting = !share || share.publishing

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
    setBusyAction('link'); setLinkNotice(null)
    try {
      const res = await createInvite(share.oid, role)
      setInviteLink(res.invite || '')
      if (!res.invite) throw new Error('The invite link could not be created.')
    } catch (e) {
      setLinkNotice({ kind: 'error', text: String(e?.message || e) })
    }
    setBusyAction(null)
  }

  const copyInviteLink = async () => {
    let copied = false
    try { copied = await window.mobius?.clipboard?.writeText(inviteLink) } catch { /* reported below, like a refused copy */ }
    setLinkNotice(copied
      ? { kind: 'ok', text: 'Invite link copied.' }
      : { kind: 'warn', text: 'Select the invite link to copy it.' })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={starting ? 'Share this board' : hosted ? 'Share board' : 'Shared board'}
      width={480}
      className="kb-share-sheet"
      footer={<Button variant="outline" onClick={onClose}>Done</Button>}
    >
      {starting && <>
        <p>Sharing keeps the board on your Möbius and lets people you invite edit it live from their own Möbius.</p>
        <Button disabled={busy} onClick={start}>
          {busyAction === 'sharing' ? 'Turning on sharing…' : share?.publishing ? 'Finish sharing' : 'Turn on sharing'}
        </Button>
      </>}
      {hosted && !starting && <>
        <Section title="Invite someone" description="Use their Möbius account handle to invite every currently linked deployment. A full address invites just that deployment.">
          <Input
            placeholder="@handle or handle@their-mobius-host"
            value={handle}
            onChange={e => { setHandle(e.target.value); setInviteNotice(null) }}
            onKeyDown={e => { if (e.key === 'Enter') invite() }}
            aria-label="Invite handle"
          />
          <div className="kb-invite-row">
            <SegmentedControl label="Invitation role" value={role} onChange={setRole} options={[
              { value: 'editor', label: 'Can edit', disabled: busy },
              { value: 'viewer', label: 'View only', disabled: busy },
            ]} />
            <Button disabled={busy || !handle.trim()} onClick={invite}>
              {busyAction === 'inviting' ? 'Sending invite…' : 'Send invite'}
            </Button>
          </div>
          {inviteNotice && <Notice notice={inviteNotice} />}
        </Section>
        <Section title="Share an invite">
          <div><Button variant="outline" size="sm" disabled={busy} onClick={makeInviteLink}>
            {busyAction === 'link' ? 'Creating invite link…' : 'Create invite link'}
          </Button></div>
          {inviteLink && <>
            <div className="kb-inline-field">
              <Input readOnly value={inviteLink} aria-label="Invite link" />
              <Button variant="outline" onClick={copyInviteLink}>Copy</Button>
            </div>
            <p className="m-section__description">Send this to any Möbius user — they paste it in Kanban to join.</p>
          </>}
          {linkNotice && <Notice notice={linkNotice} />}
        </Section>
        <Section title="People">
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
                  <Button variant="ghost" color="danger" size="sm" title={m.collaborator_id ? 'Remove access from all invited deployments' : 'Remove access'} onClick={async () => {
                    try { await revokeCollaborator(share.oid, m); onMembersChange(ms => (ms || []).filter(member => member.member_id !== m.member_id)) } catch (e) { setNotice({ kind: 'error', text: String(e?.message || e) }) }
                  }}>{m.hosts?.length > 1 ? (m.pending ? 'Cancel all' : 'Remove from all') : (m.pending ? 'Cancel invite' : 'Remove')}</Button>
                )}
              </div>
            ))}
            {members && members.length === 0 && <div className="kb-empty kb-empty-left">No one has joined this board yet.</div>}
          </div>
        </Section>
      </>}
      {share && !hosted && <p>This board lives on {share.host}. You joined as {share.role === 'viewer' ? 'a viewer' : 'an editor'}.</p>}
      {notice && <Notice notice={notice} />}
    </Modal>
  )
}

const NOTICE_TONES = { ok: 'success', warn: 'warning', error: 'danger' }

// The dialog scrolls, so a message can land below its visible part.
function Notice({ notice }) {
  const ref = useRef(null)
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest' }) }, [notice])
  return <Alert ref={ref} className="kb-share-notice" tone={NOTICE_TONES[notice.kind]}>{notice.text}</Alert>
}
