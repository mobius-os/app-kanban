// All boards, joining with an invite and answering invitations.
import { useEffect, useRef, useState } from 'react'
import { Plus, Trash } from '@openai/apps-sdk-ui/components/Icon'
import { Alert, AppHeader, Button, Card, ConfirmDialog, ContentContainer, EmptyState, Grid, IconButton, Input } from '@mobius/ui'
import { invitationKey } from '../domain.js'

function JoinInviteTile({ onJoin }) {
  const [open, setOpen] = useState(false)
  const [invite, setInvite] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const triggerRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => { if (open) inputRef.current?.focus() }, [open])

  const close = () => {
    setOpen(false)
    setError('')
    requestAnimationFrame(() => triggerRef.current?.focus())
  }
  const submit = async () => {
    const value = invite.trim()
    if (!value || busy) return
    setBusy(true); setError('')
    try { await onJoin(value) } catch (e) { setError(String(e?.message || e)) }
    finally { setBusy(false) }
  }

  if (!open) return (
    <Card ref={triggerRef} className="kb-tile" onClick={() => setOpen(true)}>
      <span className="kb-tile-title">Join with an invite</span>
      <span className="kb-tile-meta">Paste a Kanban invite from another Möbius user</span>
    </Card>
  )

  return (
    <Card className="kb-tile">
      <div className="kb-tile-title">Join with an invite</div>
      <div className="kb-inline-field">
        <Input
          ref={inputRef}
          value={invite}
          placeholder="Paste invite…"
          aria-label="Kanban invite"
          onChange={event => setInvite(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); submit() }
            if (event.key === 'Escape') { event.preventDefault(); close() }
          }}
        />
        <Button disabled={busy || !invite.trim()} onClick={submit}>Join</Button>
      </div>
      <Button variant="ghost" className="kb-join-cancel" disabled={busy} onClick={close}>Cancel</Button>
      {error && <div className="kb-notice kb-error" role="alert">{error}</div>}
    </Card>
  )
}

export default function Home({ boards, shareMap = {}, invitations = [], online, onOpen, onCreate, onDelete, onAccept, onDecline, onJoin }) {
  const [confirmId, setConfirmId] = useState(null)
  const [invError, setInvError] = useState(null)
  const [busyInv, setBusyInv] = useState(null)
  const confirming = boards.find(board => board.id === confirmId)

  return (
    <>
      <AppHeader title="Boards" subtitle={boards.length === 1 ? '1 board' : `${boards.length} boards`} />
      <div className="kb-home"><ContentContainer>
        {!online && <Alert className="kb-home-offline" tone="warning" title="Offline — local boards still work" />}
        {boards.length === 0 && <EmptyState title="Create your first board to start organizing." />}
        <Grid min={260}>
          {boards.map(b => {
            const preview = Array.isArray(b.columnPreview) ? b.columnPreview.slice(0, 5) : []
            const maxCards = Math.max(1, ...preview.map(column => column.count))
            return <div key={b.id} className="kb-board-tile">
              <Card className="kb-tile" onClick={() => onOpen(b.id)}>
                <div className="kb-tile-title">{b.title}</div>
                <div className="kb-tile-preview" aria-hidden="true">
                  {preview.map((column, index) => (
                    <span
                      key={index}
                      className="kb-tile-bar"
                      data-status={column.color || 'neutral'}
                      style={{ height: `${Math.max(3, Math.round((column.count / maxCards) * 18))}px` }}
                    />
                  ))}
                </div>
                <div className="kb-tile-meta">
                  {b.unavailable ? 'Preview unavailable — open to retry' : `${b.cardCount === 1 ? '1 card' : `${b.cardCount} cards`} · ${b.columnCount === 1 ? '1 list' : `${b.columnCount} lists`}`}
                  {shareMap[b.id] ? ' · shared' : ''}
                </div>
              </Card>
              <IconButton className="kb-tile-del" size="sm" label={`Delete board ${b.title}`} icon={<Trash />} onClick={() => setConfirmId(b.id)} />
            </div>
          })}
          <Card className="kb-tile kb-newtile" onClick={onCreate}>
            <Plus /><span>New board</span>
          </Card>
          <JoinInviteTile onJoin={onJoin} />
          {invitations.map(inv => {
            const key = invitationKey(inv)
            return (
              <Card key={key} className="kb-tile kb-invite-tile">
                <div className="kb-tile-title">{inv.label || 'A shared board'}</div>
                {invError?.key === key
                  ? <div className="kb-notice kb-error">{invError.message}</div>
                  : <div className="kb-tile-meta">
                      {inv.verified === false ? `Invitation claiming ${inv.host} — verified when accepted` : `${inv.from_name || inv.host} invited you`} · {inv.role === 'viewer' ? 'view only' : 'can edit'}
                    </div>}
                <div className="kb-composer-row">
                  <Button
                    size="sm"
                    disabled={busyInv !== null}
                    onClick={async () => {
                      setBusyInv(key); setInvError(null)
                      try { await onAccept(inv) } catch (e) { setInvError({ key, message: String(e?.message || e) }) }
                      finally { setBusyInv(null) }
                    }}
                  >Accept</Button>
                  <Button
                    variant="ghost" size="sm"
                    disabled={busyInv !== null}
                    onClick={async () => {
                      setBusyInv(key); setInvError(null)
                      try { await onDecline(inv) } catch (e) { setInvError({ key, message: String(e?.message || e) }) }
                      finally { setBusyInv(null) }
                    }}
                  >Decline</Button>
                </div>
              </Card>
            )
          })}
        </Grid>
      </ContentContainer></div>
      <ConfirmDialog
        open={Boolean(confirming)}
        title={`Delete “${confirming?.title}”?`}
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => setConfirmId(null)}
        onConfirm={() => { setConfirmId(null); onDelete(confirming.id) }}
      />
    </>
  )
}
