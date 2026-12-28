"""Mention notifications between Kanban deployments.

A comment can name board members (`mentions`: their member keys). The board
host keeps one outbox record per mentioned member and wakes that member's
deployment. The member then pulls its mentions over its own authenticated
membership and acknowledges them, so a forged wake can only cause a harmless
pull. A member that cannot be reached (offline, or on an older Kanban without
the wake route) is retried with backoff (RETRY_DELAYS) until MENTION_TTL, and
is also handed its mentions the next time its own Kanban syncs the board.

The member keeps an inbox of the mentions it received: unread ones drive the
board's @ badges, and each new one notifies its owner.

The inbox entry owns that notification. It is saved as `push: 'pending'`
before any send and becomes `sent` only when the platform accepted it, so a
refused or failed send (a delegated caller's token, a rate limit, an outage)
is retried with the same backoff by the next sync, wake or scheduled retry
that may notify. This is at-least-once: when a send's outcome is unknown (a
timeout, a crash before `sent` is saved) the owner can be notified again;
the push carries one tag per card, so the platform replaces the earlier one.
Every send of one entry's push carries the same idempotency key, derived
from the entry, so a platform that supports it answers a repeat with the
first send while that notification is still in the owner's history.
The platform saves the notification before it delivers Web Push and only then
answers, so a send whose reply is lost after the request went out
(PushOutcomeUnknown) was usually recorded. Those are counted on the entry
(`push_unknown`), and at UNKNOWN_LIMIT the push settles as `unconfirmed`
instead of repeating into the owner's history for a week; a refusal or a
failure before sending keeps the full backoff. A pending push also settles
without sending once its mention is read (`read`) or after MENTION_TTL
(`expired`). An entry without `push` predates this field
and is settled: whether it was ever pushed is unknown, and it is never
notified again. The inbox holds at most INBOX_LIMIT entries: when it
overflows, the oldest entry is discarded together with any push it still owes.

The outbox removes a record only for the exact member key it names: on that
member's acknowledgement, removal or departure, or at expiry. A member's host
is a locator it claimed, never an identity, so what a deployment answers to a
wake can stop the wakes for records it did not take (`park`) but can never
delete them; their member still collects them on its own sync.

Functions here touch only the store; the Service owns transactions, network
calls and notifications.
"""
import hashlib
import json
import re
import uuid

OUTBOX = 'mention-out'  # board host: <oid>/<mention id>
INBOX = 'mention-in'    # member: <host>/<oid>/<mention id>
MAX_MENTIONS = 20
SNIPPET_CHARS = 160
TITLE_CHARS = 120
MENTION_TTL = 7 * 86400
# Five minutes, then backing off to hourly, so an unreachable deployment is
# retried promptly at first without being hammered for a whole week.
RETRY_DELAYS = (300, 600, 1200, 2400, 3600)
# Sends whose outcome was unknown after which a pending push settles: the
# first is retried once, in case it really was lost.
UNKNOWN_LIMIT = 2
INBOX_LIMIT = 500
READ_TTL = 30 * 86400
TAG_UNSAFE = re.compile(r'[^A-Za-z0-9_.:-]')


class PushOutcomeUnknown(Exception):
    """The send went out but its reply was lost (a read timeout, a dropped
    connection), so the platform may well have accepted it."""


def mention_targets(row, raw, author_host):
    """The member keys a new comment may notify, in order and without repeats.

    Only admitted members count, never the author: a member removed or still
    pending since the writer picked them is silently left out.
    """
    if raw is None:
        return []
    if not isinstance(raw, list) or len(raw) > MAX_MENTIONS:
        return []
    keys = []
    for key in raw:
        member = row['members'].get(key) if isinstance(key, str) else None
        if not member or member.get('pending') or member.get('host') == author_host or key in keys:
            continue
        keys.append(key)
    return keys


def card_name(card: dict) -> str:
    """The card's title, or its first file's name for a card that has none."""
    title = str(card.get('title') or '').strip()
    if title:
        return title
    files = card.get('attachments') or []
    first = files[0] if files and isinstance(files[0], dict) else {}
    return str(first.get('name') or '').strip()


def queue(store, now, row, card_id, card, comment, keys):
    """Record one outbox entry per mentioned member, due immediately."""
    for key in keys:
        mention_id = uuid.uuid4().hex
        store.put(OUTBOX, f"{row['id']}/{mention_id}", {
            'id': mention_id, 'oid': row['id'], 'member': key, 'member_host': row['members'][key]['host'],
            'card_id': card_id, 'card_title': card_name(card)[:TITLE_CHARS],
            'comment_id': comment['id'], 'author': comment['by']['name'],
            'snippet': comment['text'][:SNIPPET_CHARS], 'at': comment['at'],
            'attempts': 0, 'next_at': now, 'expires_at': now + MENTION_TTL,
        })


def _scan(store, kind, prefix):
    return [value for _, value in store.scan(kind, prefix)]  # scan yields (key, value)


def public(record):
    return {k: record[k] for k in ('id', 'card_id', 'card_title', 'comment_id', 'author', 'snippet', 'at')}


def _live(store, oid, now):
    """Outbox records of one board (or every board), dropping expired ones."""
    records = _scan(store, OUTBOX, f'{oid}/') if oid else store.list(OUTBOX)
    live = []
    for record in records:
        if record['expires_at'] <= now:
            store.delete(OUTBOX, f"{record['oid']}/{record['id']}")
        else:
            live.append(record)
    return live


def pending_count(store, oid, member_key, now):
    return sum(1 for r in _scan(store, OUTBOX, f'{oid}/') if r['member'] == member_key and r['expires_at'] > now)


def take(store, oid, member_key, ack, now):
    """A member's pull: forget what it acknowledged, return what is still waiting."""
    acked = set(ack) if isinstance(ack, list) else set()
    waiting = []
    for record in _live(store, oid, now):
        if record['member'] != member_key:
            continue
        if record['id'] in acked:
            store.delete(OUTBOX, f"{oid}/{record['id']}")
        else:
            waiting.append(public(record))
    return waiting


def claim_due(store, now, oid=None):
    """Due records grouped by (member host, board), rescheduled before any delivery.

    Claiming first means a crash or a concurrent run can never deliver the
    same wake in a tight loop; a successful delivery removes the records
    through the member's acknowledgement instead.
    """
    groups = {}
    for record in _live(store, oid, now):
        if record['next_at'] > now:
            continue
        record['attempts'] += 1
        record['next_at'] = now + RETRY_DELAYS[min(record['attempts'] - 1, len(RETRY_DELAYS) - 1)]
        store.put(OUTBOX, f"{record['oid']}/{record['id']}", record)
        groups.setdefault((record['member_host'], record['oid']), []).append(record)
    return groups


def drop(store, oid, member_key):
    """Forget every waiting mention for one member key that left or was removed."""
    for record in _scan(store, OUTBOX, f'{oid}/'):
        if record['member'] == member_key:
            store.delete(OUTBOX, f"{oid}/{record['id']}")


def park(store, oid, mention_ids):
    """Stop waking for records a wake cannot deliver, keeping them until expiry.

    The woken deployment holds a different member key than these records name
    (it rejoined, or another member claimed its address), or it holds none.
    Their member still collects them on its own sync.
    """
    for mention_id in mention_ids:
        record = store.get(OUTBOX, f'{oid}/{mention_id}')
        if record:
            record['next_at'] = record['expires_at']
            store.put(OUTBOX, f'{oid}/{mention_id}', record)


def inbox_accept(store, host, oid, items, now):
    """Keep newly received mentions, each owing its owner one push."""
    for item in items if isinstance(items, list) else []:
        if not isinstance(item, dict) or not isinstance(item.get('id'), str) or not isinstance(item.get('card_id'), str):
            continue
        key = f"{host}/{oid}/{item['id']}"
        if store.get(INBOX, key):
            continue
        entry = {**public({k: item.get(k, '') for k in ('id', 'card_id', 'card_title', 'comment_id', 'author', 'snippet', 'at')}),
                 'host': host, 'oid': oid, 'read': False, 'received_at': now,
                 'push': 'pending', 'push_attempts': 0, 'push_next_at': now, 'push_unknown': 0}
        store.put(INBOX, key, entry)
    _prune(store, now)


def _prune(store, now):
    entries = store.list(INBOX)
    for entry in entries:
        if entry['read'] and now - entry['received_at'] > READ_TTL:
            store.delete(INBOX, f"{entry['host']}/{entry['oid']}/{entry['id']}")
    entries = sorted(store.list(INBOX), key=lambda e: e['received_at'])
    for entry in entries[:max(0, len(entries) - INBOX_LIMIT)]:
        store.delete(INBOX, f"{entry['host']}/{entry['oid']}/{entry['id']}")


def unread_counts(store, host, oid):
    counts = {}
    for entry in _scan(store, INBOX, f'{host}/{oid}/'):
        if not entry['read']:
            counts[entry['card_id']] = counts.get(entry['card_id'], 0) + 1
    return counts


def mark_read(store, host, oid, card_id):
    for entry in _scan(store, INBOX, f'{host}/{oid}/'):
        if entry['card_id'] == card_id and not entry['read']:
            entry['read'] = True
            if entry.get('push') == 'pending':
                entry['push'] = 'read'
            store.put(INBOX, f"{host}/{oid}/{entry['id']}", entry)


def _owing(store, now, host, oid):
    """Inbox entries, oldest first, whose pending push is due to be sent or settled."""
    entries = _scan(store, INBOX, f'{host}/{oid}/') if oid else store.list(INBOX)
    # Anything but `pending` is sent, settled, or a legacy entry: never notified again.
    return sorted((e for e in entries if e.get('push') == 'pending' and (
        e['read'] or e['push_next_at'] <= now or now - e['received_at'] >= MENTION_TTL)),
        key=lambda e: e['received_at'])


def push_due(store, now, host=None, oid=None):
    """Whether claim_push has work, read without the write lock so that a
    board poll with nothing owed stays a pure read."""
    return bool(_owing(store, now, host, oid))


def claim_push(store, now, host=None, oid=None):
    """The next inbox entry whose push is due, rescheduled before it is sent.

    One board's entries, or every board's. Claiming first (as claim_due does)
    means a crash or a concurrent run cannot resend in a tight loop. Returns
    None when nothing is due.
    """
    for entry in _owing(store, now, host, oid):
        key = f"{entry['host']}/{entry['oid']}/{entry['id']}"
        if entry['read'] or now - entry['received_at'] >= MENTION_TTL:
            entry['push'] = 'read' if entry['read'] else 'expired'
            store.put(INBOX, key, entry)
            continue
        entry['push_attempts'] += 1
        entry['push_next_at'] = now + RETRY_DELAYS[min(entry['push_attempts'] - 1, len(RETRY_DELAYS) - 1)]
        store.put(INBOX, key, entry)
        return entry
    return None


def push_sent(store, entry):
    """The platform accepted this entry's push."""
    key = f"{entry['host']}/{entry['oid']}/{entry['id']}"
    current = store.get(INBOX, key)
    if current and current.get('push') == 'pending':
        current['push'] = 'sent'
        store.put(INBOX, key, current)


def push_unknown(store, entry):
    """This entry's send went out but its outcome is unknown. Counted, so a
    platform that keeps recording the push but answering too late does not
    get it again on every retry: at UNKNOWN_LIMIT the push settles."""
    key = f"{entry['host']}/{entry['oid']}/{entry['id']}"
    current = store.get(INBOX, key)
    if current and current.get('push') == 'pending':
        current['push_unknown'] = current.get('push_unknown', 0) + 1
        if current['push_unknown'] >= UNKNOWN_LIMIT:
            current['push'] = 'unconfirmed'
        store.put(INBOX, key, current)


def notification(entry, app_id):
    """The owner's push for one received mention. Its tap opens the card's Comments tab."""
    title = entry.get('card_title') or 'a card'
    return {
        'title': f"{entry.get('author') or 'Someone'} mentioned you",
        'body': f"{title}: {entry.get('snippet', '')}"[:240],
        'tag': TAG_UNSAFE.sub('-', f"kanban-mention:{entry['oid']}:{entry['card_id']}")[:128],
        'target': f"/shell/?app={app_id}&intent=mention:{entry['oid']}:{entry['card_id']}",
        # The entry owes exactly one push, so its identity names every retry.
        # JSON keeps the parts unambiguous and the bytes ASCII.
        'idempotency_key': 'kanban-mention-' + hashlib.sha256(
            json.dumps([entry['host'], entry['oid'], entry['id']]).encode()).hexdigest()[:32],
    }
