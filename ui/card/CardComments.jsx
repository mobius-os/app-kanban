// The open card’s Comments tab.
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Chat } from '@openai/apps-sdk-ui/components/Icon'
import { Button, Textarea } from '@mobius/ui'
import { MAX_COMMENT_CHARS, mentionNames, mentionParts, mentionQuery, newCommentId } from '../../comments.js'
import { LinkifiedText } from '../text/LinkifiedText.jsx'
import { DelayedSpinner } from './CardSection.jsx'
import { formatActivityClock, formatActivityTime, groupByDay } from '../../activity.js'
import { EmptyTab } from './EmptyTab.jsx'
import { MemberAvatar } from '../people/MemberAvatar.jsx'

// Mention-aware comment text: a member's label (and any other @word) reads as
// a highlighted mention; everything else keeps its links.
// Mentions are purple; a mention of you (`selfLabel`) is also tinted, like the badge.
function CommentText({ text, labels, selfLabel }) {
  return mentionParts(text, labels).map((part, index) => part.mention
    ? <span key={index} className={`kb-mention${mentionNames(part.mention, selfLabel) ? ' is-you' : ''}`}>{part.mention}</span>
    : <LinkifiedText key={index} text={part.text} />)
}

// The Comments tab: the conversation fills the card above a composer pinned
// to its bottom, grouped by day, and scrolls without a visible scrollbar with
// the newest comment in view whenever the tab opens (`active`).
// Enter posts, Shift+Enter makes a new line; typing @ lists the board's
// members (`mentionables`) and Enter/Tab or a click inserts the picked name.
export function CardComments({ card, comments, status, canWrite, posting, postError, actorName, avatarFor, isOwn, onPost, mentionables = [], selfLabel = '', active, emptyHint, notice }) {
  const [draft, setDraft] = useState('')
  // The @ the composer is completing: {start, query}, null when none.
  const [mention, setMention] = useState(null)
  const [mentionIndex, setMentionIndex] = useState(0)
  // The @ that Escape dismissed: React re-reads the caret on key-up, which
  // would reopen the picker at once, so only a real text edit (or posting)
  // clears it — never a caret move alone.
  const [dismissedMention, setDismissedMention] = useState(null)
  const windowRef = useRef(null)
  const inputRef = useRef(null)
  useEffect(() => { setDraft(''); setMention(null); setDismissedMention(null) }, [card.id])
  useLayoutEffect(() => {
    const scroller = windowRef.current
    if (active && scroller) scroller.scrollTop = scroller.scrollHeight
  }, [active, comments.length])
  const resize = () => {
    const input = inputRef.current
    if (!input) return
    input.style.height = 'auto'
    input.style.height = `${Math.min(input.scrollHeight, 160)}px`
  }
  // One id per composed comment: a retry of the same text after an uncertain
  // failure resends that id, so a host that already saved it answers it again
  // rather than storing a second copy. An edited draft is a new comment.
  const submissionRef = useRef(null)
  const post = async () => {
    const text = draft.trim()
    if (!text || posting) return
    if (submissionRef.current?.text !== text) submissionRef.current = { id: newCommentId(), text }
    const saved = await onPost(text, submissionRef.current.id)
    if (saved === false) return
    submissionRef.current = null
    setDraft('')
    setMention(null)
    setDismissedMention(null)
    requestAnimationFrame(() => { resize(); inputRef.current?.focus() })
  }
  // Members whose handle or any word of whose name starts with the @ being
  // typed (a deployment address would match unrelated people); an empty match
  // (such as the space after an inserted mention) closes the picker.
  const query = mention ? mention.query.toLowerCase() : null
  const candidates = query === null ? [] : mentionables.filter(member =>
    [member.label, ...String(member.name || '').replace(/^@/u, '').split(/\s+/u)]
      .some(value => value && value.toLowerCase().startsWith(query))).slice(0, 6)
  const mentionKey = mention ? `${mention.start}:${mention.query}` : null
  const picker = candidates.length > 0 && mentionKey !== dismissedMention
  useEffect(() => { setMentionIndex(0) }, [mention?.start, mention?.query])
  const menuRef = useRef(null)
  // The scrollbar is hidden app-wide, so the arrowed-to member must be
  // brought into view — a row outside the window would otherwise look absent.
  useEffect(() => {
    menuRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [mentionIndex, picker])
  const trackMention = target => setMention(mentionQuery(target.value, target.selectionStart))
  const chooseMention = member => {
    const input = inputRef.current
    if (!input || !mention) return
    const caret = input.selectionStart
    const next = `${draft.slice(0, mention.start)}@${member.label} ${draft.slice(caret)}`
    const position = mention.start + member.label.length + 2
    setDraft(next)
    setMention(null)
    requestAnimationFrame(() => { resize(); input.focus(); input.setSelectionRange(position, position) })
  }
  const composerKeys = event => {
    if (event.isComposing || event.nativeEvent.isComposing) return
    if (picker) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        setMentionIndex(index => (index + (event.key === 'ArrowDown' ? 1 : candidates.length - 1)) % candidates.length)
        return
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        chooseMention(candidates[mentionIndex] || candidates[0])
        return
      }
      if (event.key === 'Escape') {
        // Close the picker, not the card under it.
        event.preventDefault()
        event.stopPropagation()
        setDismissedMention(mentionKey)
        return
      }
    }
    if (event.key !== 'Enter' || event.shiftKey) return
    event.preventDefault()
    post()
  }
  return <section className="kb-card-comments" aria-label="Comments">
    {status === 'loading' && <DelayedSpinner label="Loading comments" />}
    {status === 'unsupported' && <p className="kb-activity-note">Comments appear once this board’s host updates Kanban.</p>}
    {status === 'error' && <p className="kb-activity-note">Comments couldn’t be loaded right now.</p>}
    {comments.length > 0 && <div className="kb-comments-window" ref={windowRef} tabIndex={0} aria-label="Comments, oldest first">
      {groupByDay(comments, comment => comment.at).map(({ day, items }, index) => <Fragment key={`${day}-${index}`}>
        {day && <h4 className="kb-day-break">{day}</h4>}
        {items.map(comment => <CommentRow key={comment.id} comment={comment} own={isOwn(comment)} author={actorName(comment)}
          avatar={avatarFor(comment)} labels={mentionables.map(member => member.label)} selfLabel={selfLabel} />)}
      </Fragment>)}
    </div>}
    {comments.length === 0 && status === 'ok' && <EmptyTab icon={Chat} title="No comments yet">
      {emptyHint || (canWrite ? 'Ask a question or bring someone in with an @mention.' : 'Nobody has commented on this card yet.')}
    </EmptyTab>}
    {notice}
    {canWrite && status !== 'unsupported' && <div className="kb-comment-composer">
      {/* The card's modal hears Escape first (capture phase); while the
          picker is open the field claims it so Escape closes only the picker. */}
      <div className="kb-comment-field" data-modal-inline-editor={picker ? '' : undefined}>
        {picker && <div className="kb-mention-menu" role="listbox" aria-label="Mention someone" ref={menuRef}>
          {candidates.map((member, index) => <button
            key={member.key}
            type="button"
            role="option"
            aria-selected={index === mentionIndex}
            className={`kb-mention-option${index === mentionIndex ? ' is-active' : ''}`}
            onMouseDown={event => event.preventDefault()}
            onClick={() => chooseMention(member)}
          >
            <MemberAvatar member={member} small presence={false} />
            <span className="kb-mention-copy">
              <strong>@{member.label}</strong>
              {member.name && member.name.replace(/^@/u, '').toLowerCase() !== member.label.toLowerCase() && <small>{member.name}</small>}
            </span>
          </button>)}
        </div>}
        <Textarea
          ref={inputRef}
          className="kb-comment-input"
          rows={1}
          value={draft}
          maxLength={MAX_COMMENT_CHARS}
          placeholder="Write a comment…"
          aria-label="Write a comment"
          disabled={posting}
          onChange={event => { setDraft(event.target.value); setDismissedMention(null); trackMention(event.target); resize() }}
          onSelect={event => trackMention(event.target)}
          onKeyDown={composerKeys}
        />
      </div>
      <Button className="kb-comment-send" disabled={posting || !draft.trim()} onClick={post}>
        {posting ? 'Posting…' : 'Comment'}
      </Button>
    </div>}
    {postError && <p className="kb-attachment-error" role="alert">{postError}</p>}
  </section>
}

// Like a chat: your own comments sit on the right without an avatar (the
// name stays for screen readers), everyone else's on the left with theirs.
function CommentRow({ comment, own, author, avatar, labels, selfLabel }) {
  // Someone else's comment that names you is outlined, so it stands out in a long thread.
  const forYou = !own && mentionParts(comment.text, labels).some(part => part.mention && mentionNames(part.mention, selfLabel))
  return <div className={`kb-comment${own ? ' is-own' : ''}`}>
    {!own && avatar}
    <div className="kb-comment-body">
      <div className="kb-comment-head">
        <strong className={own ? 'kb-visually-hidden' : undefined}>{author}</strong>
        <time dateTime={comment.at} title={formatActivityTime(comment.at)}>{formatActivityClock(comment.at)}</time>
      </div>
      <div className={`kb-comment-bubble${forYou ? ' is-for-you' : ''}`}><CommentText text={comment.text} labels={labels} selfLabel={selfLabel} /></div>
    </div>
  </div>
}
