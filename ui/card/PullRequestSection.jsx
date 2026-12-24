// The open card’s pull requests: one line each, named by their GitHub title.
import { useEffect, useState } from 'react'
import { Pencil, Plus, PullRequestClosed, PullRequestDraft, PullRequestMerged, PullRequestOpen, Reload, Trash } from '@openai/apps-sdk-ui/components/Icon'
import { parsePullRequestUrl } from '../../prMatching.js'
import { cardPullUrls } from '../../operations.js'
import { CardSection, ShowMore } from './CardSection.jsx'

export const PULL_REQUEST_PREVIEW_ITEMS = 2

function pullRequestTitle(url) {
  const pull = parsePullRequestUrl(url)
  return pull ? `${pull.owner}/${pull.repo} #${pull.number}` : url
}

function pullRequestReference(url) {
  const pull = parsePullRequestUrl(url)
  if (pull) return `${pull.repo} #${pull.number}`
  try { return new URL(url).hostname } catch { return 'Link' }
}

const PULL_REQUEST_ICONS = { open: PullRequestOpen, draft: PullRequestDraft, merged: PullRequestMerged, closed: PullRequestClosed }

// Statuses are keyed by URL. Offline, nothing new is fetched: a card keeps its
// last known status, and a link never checked (or not a GitHub PR) shows none.
// Until a title arrives, a line is named by its repository and number.
export function PullRequestSection({ card, canWrite, online, statuses, onUpdate, onRefresh }) {
  const urls = cardPullUrls(card)
  const statusFor = url => (parsePullRequestUrl(url) ? statuses[url] || (online ? { label: 'Checking…', tone: 'unknown' } : null) : null)
  const hints = [...new Set(urls.map(url => statusFor(url)?.hint).filter(Boolean))]
  const [editor, setEditor] = useState(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)
  useEffect(() => { setEditor(null); setDraft(''); setError(''); setExpanded(false) }, [card.id])
  if (!urls.length && !canWrite) return null
  const save = () => {
    if (!parsePullRequestUrl(draft)) { setError('Use a GitHub pull request link, like https://github.com/owner/repo/pull/123'); return }
    onUpdate(editor === 'add' ? null : editor, draft.trim())
    if (editor === 'add' && urls.length >= PULL_REQUEST_PREVIEW_ITEMS) setExpanded(true)
    setEditor(null); setDraft(''); setError('')
  }
  const cancel = () => { setEditor(null); setDraft(''); setError('') }
  const form = submitLabel => <form className="kb-pr-editor" onSubmit={event => { event.preventDefault(); save() }}>
    <input className="kb-input" type="url" autoFocus value={draft} aria-label="Pull request link"
      placeholder="https://github.com/owner/repo/pull/123"
      onChange={event => { setDraft(event.target.value); setError('') }}
      onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancel() } }} />
    <button type="submit" className="kb-btn kb-btn-primary">{submitLabel}</button>
    <button type="button" className="kb-btn kb-btn-quiet" onClick={cancel}>Cancel</button>
  </form>
  const canRefresh = online && urls.some(parsePullRequestUrl)
  const adding = editor === 'add'
  const visible = expanded ? urls : urls.slice(0, PULL_REQUEST_PREVIEW_ITEMS)
  const hidden = urls.length - PULL_REQUEST_PREVIEW_ITEMS
  const title = urls.length > 1 ? 'Pull requests' : 'Pull request'
  // Refresh and add sit on the heading's right edge, the same size as each
  // line's pencil, so every button in the section shares one column.
  const headingActions = (canRefresh || canWrite) && <span className="kb-section-head-actions">
    {canRefresh && <button type="button" className="kb-iconbtn kb-section-icon" aria-label="Refresh pull request statuses" title="Refresh statuses" onClick={onRefresh}><Reload /></button>}
    {canWrite && <button type="button" className="kb-iconbtn kb-section-icon" aria-label="Add pull request" title="Add pull request" aria-expanded={adding}
      onClick={() => { if (adding) cancel(); else { setEditor('add'); setDraft(''); setError('') } }}><Plus /></button>}
  </span>
  return <CardSection title={title} className="kb-pr-section" meta={<>
    {urls.length > 1 && <span className="kb-section-count">{urls.length}</span>}
    {headingActions}
  </>}>
    {adding && form('Add')}
    {visible.map(url => {
      const status = statusFor(url)
      if (editor === url) return <div key={url}>
        {form('Save')}
        <button type="button" className="kb-quiet-action kb-menu-danger" onClick={() => { onUpdate(url, ''); cancel() }}><Trash aria-hidden="true" />Remove this pull request</button>
      </div>
      const Icon = PULL_REQUEST_ICONS[status?.tone] || PullRequestOpen
      return <div className="kb-pr-line" key={url}>
        <Icon className="kb-pr-icon" aria-hidden="true" />
        <a className="kb-pr-link" href={url} target="_blank" rel="noreferrer" title={`Open ${pullRequestTitle(url)} on GitHub`}>
          <span className="kb-pr-name">{status?.title || pullRequestTitle(url)}</span>
          {status?.title && <span className="kb-pr-ref">{pullRequestReference(url)}</span>}
        </a>
        {status && <span className={`kb-pr-status kb-pr-status-${status.tone}`}>{status.label}</span>}
        {canWrite && <button type="button" className="kb-iconbtn kb-section-icon kb-pr-edit" aria-label={`Change or remove ${pullRequestTitle(url)}`} title="Change or remove" onClick={() => { setEditor(url); setDraft(url) }}><Pencil /></button>}
      </div>
    })}
    {hidden > 0 && <div className="kb-section-actions">
      <ShowMore expanded={expanded} onToggle={() => setExpanded(value => !value)} more={`Show ${hidden} more`} less="Show fewer" />
    </div>}
    {hints.map(hint => <p className="kb-pr-hint" key={hint}>{hint}</p>)}
    {error && <p className="kb-attachment-error" role="alert">{error}</p>}
  </CardSection>
}
