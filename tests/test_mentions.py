"""Mention notifications between deployments.

Hermetic, like test_card_details.py: temporary Kanban roots and an in-memory
peer transport. `self.down` makes a deployment unreachable, as when its
Möbius is restarting, asleep or offline. `self.refused` makes a deployment's
platform refuse or fail every notification, as it does for a delegated
caller's token, a rate-limited sender or an outage; no test sends a real one.
"""
from pathlib import Path
import tempfile
import unittest
from urllib.parse import urlsplit
import httpx

from collaboration import mentions
from collaboration.service import Service, PROTOCOL

OWNER = {'scope': 'owner'}
APP = {'scope': 'app', 'app_id': 7}
DOC = {'v': 1, 'title': 'Fixture', 'columns': [{'id': 'todo', 'name': 'To do', 'cardIds': ['c1']}],
       'cards': {'c1': {'id': 'c1', 'title': 'Book the venue', 'notes': ''}}}


class Mentions(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.clock = [1_000_000.0]
        self.services, self.down, self.pushes, self.refused = {}, set(), {}, set()
        # Platforms that record the push and then answer too late.
        self.slow = set()

        async def transport(method, url, **kwargs):
            parts = urlsplit(url)
            if parts.hostname in self.down:
                raise httpx.ConnectError('unreachable')
            result = await self.services[parts.hostname].handle({'method': method, 'path': parts.path.split('/kanban/', 1)[1],
                                                                 'body': kwargs.get('json'), 'actor': {'scope': 'public'}})
            return httpx.Response(result['status'], json=result['body'])
        for name in ('a.example', 'b.example', 'c.example'):
            self.pushes[name] = []

            async def notify(payload, name=name):
                if name in self.refused:
                    raise httpx.HTTPStatusError('refused', request=None, response=None)
                self.pushes[name].append(payload)
                if name in self.slow:
                    raise mentions.PushOutcomeUnknown('ReadTimeout')
            self.services[name] = Service(Path(self.temp.name) / name, host=name, app_id=7, request=transport,
                                          owner_name=name.split('.')[0].title(), now=lambda: self.clock[0], notify=notify)
        self.a, self.b, self.c = (self.services[n] for n in ('a.example', 'b.example', 'c.example'))
        self.oid = (await self.call(self.a, 'POST', 'boards', {'doc': DOC}))['id']
        self.base = f'boards/a.example/{self.oid}'
        invitation = await self.call(self.a, 'POST', f'boards/{self.oid}/invites', {'role': 'editor'})
        self.b_id = (await self.call(self.b, 'POST', 'boards/join', {'invite': invitation['invite']}))['membership']['member_id']

    async def asyncTearDown(self):
        for service in self.services.values(): service.close()
        self.temp.cleanup()

    async def call(self, service, method, path, body=None, status=200, actor=OWNER):
        result = await service.handle({'method': method, 'path': path, 'body': body, 'actor': actor, 'query': {}})
        self.assertEqual(result['status'], status, result)
        self.assertEqual(result['body']['protocol'], PROTOCOL)
        return result['body']

    async def comment(self, service, mentioned, comment_id='k1', text='@b can you sign the deposit?'):
        return await self.call(service, 'POST', f'{self.base}/cards/c1/comments',
                               {'id': comment_id, 'text': text, 'mentions': mentioned})

    def outbox(self):
        return self.a.store.list(mentions.OUTBOX)

    async def badges(self, service):
        return (await self.call(service, 'GET', f'{self.base}/state'))['my_mentions']

    async def test_a_mention_reaches_the_member_once_with_a_badge_until_read(self):
        saved = await self.comment(self.a, [self.b_id])
        self.assertEqual(saved['comment']['mentions'], [self.b_id])
        self.assertEqual(len(self.pushes['b.example']), 1)
        push = self.pushes['b.example'][0]
        self.assertEqual(push['title'], 'A mentioned you')
        self.assertEqual(push['body'], 'Book the venue: @b can you sign the deposit?')
        self.assertEqual(push['target'], f'/shell/?app=7&intent=mention:{self.oid}:c1')
        self.assertEqual(self.outbox(), [], 'the member acknowledged it')
        self.assertEqual(await self.badges(self.b), {'c1': 1})
        # A replayed save is the same comment: no second notification.
        await self.comment(self.a, [self.b_id])
        self.assertEqual(len(self.pushes['b.example']), 1)
        read = await self.call(self.b, 'POST', f'{self.base}/cards/c1/mentions/read', {}, actor=APP)
        self.assertEqual(read['my_mentions'], {})
        self.assertEqual(await self.badges(self.b), {})
        self.assertEqual(self.pushes['a.example'], [], 'the author is never notified')

    async def test_a_member_mentioning_the_host_owner_notifies_without_a_network_hop(self):
        await self.comment(self.b, ['a.example'], text='@a deposit form is attached')
        self.assertEqual([p['title'] for p in self.pushes['a.example']], ['B mentioned you'])
        self.assertEqual(await self.badges(self.a), {'c1': 1})
        self.assertEqual(self.pushes['b.example'], [])

    async def test_only_admitted_members_other_than_the_author_are_notified(self):
        saved = await self.comment(self.a, ['a.example', 'not-a-member', self.b_id, self.b_id, 7])
        self.assertEqual(saved['comment']['mentions'], [self.b_id])
        plain = await self.comment(self.a, None, comment_id='k2', text='No one named here')
        self.assertNotIn('mentions', plain['comment'])
        self.assertEqual(len(self.pushes['b.example']), 1)

    async def test_an_unreachable_member_is_retried_with_backoff_then_handed_over_on_sync(self):
        self.down.add('b.example')
        await self.comment(self.a, [self.b_id])
        [record] = self.outbox()
        self.assertEqual((record['attempts'], record['next_at']), (1, self.clock[0] + 300))
        self.clock[0] += 299
        self.assertEqual((await self.call(self.a, 'POST', 'boards/mentions/retry', {}, actor=APP))['results'], [])
        self.clock[0] += 1
        retried = await self.call(self.a, 'POST', 'boards/mentions/retry', {}, actor=APP)
        self.assertEqual(retried['results'], [{'host': 'b.example', 'id': self.oid, 'delivery': 'unreachable'}])
        self.assertEqual(self.outbox()[0]['next_at'], self.clock[0] + 600, 'backs off: 5, 10, 20, 40 minutes, then hourly')
        # The member comes back: its next sync of the board collects the mention.
        self.down.discard('b.example')
        self.assertEqual(await self.badges(self.b), {'c1': 1})
        self.assertEqual(len(self.pushes['b.example']), 1)
        self.assertEqual(self.outbox(), [])

    async def test_backoff_settles_hourly_and_gives_up_after_a_week(self):
        self.down.add('b.example')
        await self.comment(self.a, [self.b_id])
        delays = []
        for _ in range(6):
            record = self.outbox()[0]
            delays.append(record['next_at'] - self.clock[0])
            self.clock[0] = record['next_at']
            await self.call(self.a, 'POST', 'boards/mentions/retry', {}, actor=APP)
        self.assertEqual(delays, [300, 600, 1200, 2400, 3600, 3600])
        self.clock[0] += mentions.MENTION_TTL
        await self.call(self.a, 'POST', 'boards/mentions/retry', {}, actor=APP)
        self.assertEqual(self.outbox(), [])

    async def test_an_older_kanban_without_the_wake_route_keeps_its_mention_until_it_updates(self):
        real = self.b.handle

        async def older(request):
            if request.get('path') == 'mentions/wake':
                return {'status': 404, 'body': {'protocol': PROTOCOL, 'code': 'route-missing', 'detail': 'No such Kanban route.'}}
            return await real(request)
        self.b.handle = older
        await self.comment(self.a, [self.b_id])
        self.assertEqual(len(self.outbox()), 1)
        self.b.handle = real  # Kanban updated: the next sync hands it over.
        self.assertEqual(await self.badges(self.b), {'c1': 1})
        self.assertEqual(self.outbox(), [])

    async def test_a_forged_wake_only_makes_the_member_pull_from_the_real_host(self):
        woke = await self.call(self.b, 'POST', 'mentions/wake', {'protocol': PROTOCOL, 'host': 'a.example', 'id': self.oid},
                               actor={'scope': 'public'})
        self.assertEqual(woke['status'], 'delivered')
        self.assertEqual(self.pushes['b.example'], [], 'nothing was waiting, so nothing is shown')
        stranger = await self.call(self.c, 'POST', 'mentions/wake', {'protocol': PROTOCOL, 'host': 'a.example', 'id': self.oid},
                                   status=404, actor={'scope': 'public'})
        self.assertEqual(stranger['code'], 'not-joined')

    async def test_removing_a_member_or_leaving_forgets_their_mentions(self):
        self.down.add('b.example')
        await self.comment(self.a, [self.b_id])
        await self.call(self.a, 'DELETE', f'boards/{self.oid}/members/{self.b_id}')
        self.assertEqual(self.outbox(), [])

    async def test_a_person_on_two_deployments_still_hears_on_the_online_one(self):
        invitation = await self.call(self.a, 'POST', f'boards/{self.oid}/invites', {'role': 'editor'})
        c_id = (await self.call(self.c, 'POST', 'boards/join', {'invite': invitation['invite']}))['membership']['member_id']
        self.down.add('b.example')
        saved = await self.comment(self.a, [self.b_id, c_id])
        self.assertEqual(saved['comment']['mentions'], [self.b_id, c_id])
        self.assertEqual(len(self.pushes['c.example']), 1, 'the online deployment is notified at once')
        self.assertEqual(await self.badges(self.c), {'c1': 1})
        self.assertEqual([r['member_host'] for r in self.outbox()], ['b.example'], 'only the offline one waits for a retry')

    def test_a_card_without_a_title_is_named_by_its_first_file_in_the_notification(self):
        self.assertEqual(mentions.card_name({'title': '  Venue  ', 'attachments': [{'name': 'plan.png'}]}), 'Venue')
        self.assertEqual(mentions.card_name({'title': '', 'attachments': [{'name': 'plan.png'}, {'name': 'b.png'}]}), 'plan.png')
        self.assertEqual(mentions.card_name({'attachments': ['not-a-file']}), '')
        self.assertEqual(mentions.card_name({}), '', 'with neither, the notification falls back to "a card"')

    def inbox(self, service):
        return service.store.list(mentions.INBOX)

    async def retry(self, service):
        return await self.call(service, 'POST', 'boards/mentions/retry', {}, actor=APP)

    async def test_a_refused_push_keeps_its_badge_and_is_retried_until_the_platform_accepts_it(self):
        self.refused.add('b.example')
        await self.comment(self.a, [self.b_id])
        self.assertEqual(self.outbox(), [], 'the member holds the mention now, so the host stops waking')
        self.assertEqual(await self.badges(self.b), {'c1': 1}, 'the badge never depended on the push')
        [entry] = self.inbox(self.b)
        self.assertEqual((entry['push'], entry['push_attempts'], entry['push_next_at']), ('pending', 1, self.clock[0] + 300))
        # Not due yet: neither a sync nor the scheduled retry tries again early.
        self.refused.discard('b.example')
        await self.badges(self.b)
        self.assertEqual((await self.retry(self.b))['notified'], 0)
        self.assertEqual(self.pushes['b.example'], [])
        self.clock[0] += 300
        self.assertEqual((await self.retry(self.b))['notified'], 1)
        self.assertEqual([p['title'] for p in self.pushes['b.example']], ['A mentioned you'])
        self.assertEqual(self.inbox(self.b)[0]['push'], 'sent')
        # Accepted once: later syncs, retries and a replayed comment send nothing more.
        self.clock[0] += mentions.MENTION_TTL / 2
        await self.badges(self.b)
        await self.comment(self.a, [self.b_id])
        self.assertEqual((await self.retry(self.b))['notified'], 0)
        self.assertEqual(len(self.pushes['b.example']), 1)
        self.assertEqual(await self.badges(self.b), {'c1': 1})

    async def test_a_delegated_sync_collects_mentions_and_leaves_their_push_to_a_caller_that_may_notify(self):
        self.down.add('b.example')
        await self.comment(self.a, [self.b_id])
        self.down.discard('b.example')
        delegated = {'scope': 'owner', 'delegated': True}
        state = await self.call(self.b, 'GET', f'{self.base}/state', actor=delegated)
        self.assertEqual(state['my_mentions'], {'c1': 1})
        self.assertEqual(self.outbox(), [], 'collected and acknowledged')
        self.assertEqual(self.pushes['b.example'], [], 'its token cannot notify, so no send is attempted')
        [entry] = self.inbox(self.b)
        self.assertEqual((entry['push'], entry['push_attempts']), ('pending', 0), 'no attempt was spent')
        await self.call(self.b, 'GET', f'{self.base}/state', actor=delegated)
        self.assertEqual(self.pushes['b.example'], [])
        # The scheduled retry runs with the app's own token.
        self.assertEqual((await self.retry(self.b))['notified'], 1)
        self.assertEqual(len(self.pushes['b.example']), 1)

    async def test_an_owed_push_is_also_sent_by_the_owners_next_sync(self):
        self.refused.add('b.example')
        await self.comment(self.a, [self.b_id])
        self.refused.discard('b.example')
        self.clock[0] += 300
        await self.badges(self.b)
        self.assertEqual(len(self.pushes['b.example']), 1)
        await self.badges(self.b)
        self.assertEqual(len(self.pushes['b.example']), 1)

    async def test_an_owed_push_for_the_host_owner_is_retried_too(self):
        self.refused.add('a.example')
        await self.comment(self.b, ['a.example'], text='@a deposit form is attached')
        self.assertEqual(self.outbox(), [])
        self.assertEqual(await self.badges(self.a), {'c1': 1})
        self.refused.discard('a.example')
        self.clock[0] += 300
        self.assertEqual((await self.retry(self.a))['notified'], 1)
        self.assertEqual([p['title'] for p in self.pushes['a.example']], ['B mentioned you'])

    async def test_a_refusal_ends_the_run_without_spending_attempts_on_the_other_owed_pushes(self):
        self.down.add('b.example')
        await self.comment(self.a, [self.b_id])
        self.clock[0] += 1
        await self.comment(self.a, [self.b_id], comment_id='k2', text='@b second ask')
        self.down.discard('b.example')
        self.refused.add('b.example')
        self.assertEqual(await self.badges(self.b), {'c1': 2})
        self.assertEqual(sorted(e['push_attempts'] for e in self.inbox(self.b)), [0, 1])
        # The untried one is still due, so it goes first next time and both arrive.
        self.refused.discard('b.example')
        self.assertEqual((await self.retry(self.b))['notified'], 1)
        self.clock[0] += 300
        self.assertEqual((await self.retry(self.b))['notified'], 1)
        self.assertEqual(sorted(p['body'] for p in self.pushes['b.example']),
                         ['Book the venue: @b can you sign the deposit?', 'Book the venue: @b second ask'])

    async def test_an_owed_push_backs_off_and_settles_unsent_once_read_or_after_a_week(self):
        self.refused.add('b.example')
        await self.comment(self.a, [self.b_id])
        delays = []
        for _ in range(6):
            [entry] = self.inbox(self.b)
            delays.append(entry['push_next_at'] - self.clock[0])
            self.clock[0] = entry['push_next_at']
            await self.retry(self.b)
        self.assertEqual(delays, [300, 600, 1200, 2400, 3600, 3600])
        await self.comment(self.a, [self.b_id], comment_id='k2', text='@b second ask')
        # Reading the card settles what it shows; nothing is pushed for it later.
        await self.call(self.b, 'POST', f'{self.base}/cards/c1/mentions/read', {}, actor=APP)
        self.assertEqual({e['push'] for e in self.inbox(self.b)}, {'read'})
        self.refused.discard('b.example')
        self.clock[0] += 3600
        self.assertEqual((await self.retry(self.b))['notified'], 0)
        # An unread one stops being retried after a week.
        self.refused.add('b.example')
        await self.comment(self.a, [self.b_id], comment_id='k3', text='@b third ask')
        self.refused.discard('b.example')
        self.clock[0] += mentions.MENTION_TTL
        self.assertEqual((await self.retry(self.b))['notified'], 0)
        self.assertEqual(sorted(e['push'] for e in self.inbox(self.b)), ['expired', 'read', 'read'])
        self.assertEqual(self.pushes['b.example'], [])
        self.assertEqual(await self.badges(self.b), {'c1': 1}, 'still unread')

    async def test_an_inbox_entry_from_before_push_tracking_is_never_notified_again(self):
        await self.comment(self.a, [self.b_id])
        [entry] = self.inbox(self.b)
        legacy = {k: v for k, v in entry.items() if not k.startswith('push')}
        self.b.store.put(mentions.INBOX, f"a.example/{self.oid}/{entry['id']}", legacy)
        self.clock[0] += 3600
        await self.badges(self.b)
        self.assertEqual((await self.retry(self.b))['notified'], 0)
        self.assertEqual(len(self.pushes['b.example']), 1)
        self.assertEqual(self.inbox(self.b), [legacy], 'left exactly as it was')
        self.assertEqual(await self.badges(self.b), {'c1': 1})

    async def test_a_push_whose_outcome_was_never_recorded_is_sent_again_under_the_same_tag(self):
        # At-least-once: the platform accepted the push but this deployment
        # stopped before saving that. The retry repeats it; the shared tag
        # lets the platform replace the earlier one.
        await self.comment(self.a, [self.b_id])
        [entry] = self.inbox(self.b)
        self.b.store.put(mentions.INBOX, f"a.example/{self.oid}/{entry['id']}", {**entry, 'push': 'pending'})
        self.clock[0] += 300
        self.assertEqual((await self.retry(self.b))['notified'], 1)
        first, second = self.pushes['b.example']
        self.assertEqual(first, second)
        self.assertEqual(await self.badges(self.b), {'c1': 1}, 'one mention, one badge')

    async def test_a_push_recorded_but_answered_too_late_is_sent_again_once_then_settles(self):
        # The platform saves the notification, then delivers Web Push before it
        # answers; a slow subscription makes the reply time out after the push
        # is already in the owner's history.
        self.slow.add('b.example')
        await self.comment(self.a, [self.b_id])
        self.assertEqual(len(self.pushes['b.example']), 1, 'recorded by the platform')
        [entry] = self.inbox(self.b)
        self.assertEqual((entry['push'], entry['push_unknown']), ('pending', 1), 'retried once, in case it was lost')
        self.clock[0] = entry['push_next_at']
        self.assertEqual((await self.retry(self.b))['notified'], 0)
        first, second = self.pushes['b.example']
        self.assertEqual(second['idempotency_key'], first['idempotency_key'],
                         'the retry names the same send, so a platform that kept the first adds nothing')
        [entry] = self.inbox(self.b)
        self.assertEqual((entry['push'], entry['push_unknown']), ('unconfirmed', mentions.UNKNOWN_LIMIT))
        # Settled: a week of scheduled retries and syncs sends nothing more.
        for _ in range(7 * 24):
            self.clock[0] += 3600
            await self.retry(self.b)
        await self.badges(self.b)
        self.assertEqual(len(self.pushes['b.example']), 2)
        self.assertEqual(await self.badges(self.b), {'c1': 1}, 'still unread, so the badge stays')

    async def test_a_refused_push_keeps_backing_off_past_the_unknown_outcome_limit(self):
        # A refusal is a clear answer that nothing was recorded: it is never
        # counted as an unknown outcome, so it keeps its full backoff.
        self.refused.add('b.example')
        await self.comment(self.a, [self.b_id])
        for _ in range(mentions.UNKNOWN_LIMIT + 3):
            [entry] = self.inbox(self.b)
            self.assertEqual((entry['push'], entry['push_unknown']), ('pending', 0))
            self.clock[0] = entry['push_next_at']
            await self.retry(self.b)
        self.refused.discard('b.example')
        self.clock[0] = self.inbox(self.b)[0]['push_next_at']
        self.assertEqual((await self.retry(self.b))['notified'], 1)
        self.assertEqual(self.inbox(self.b)[0]['push'], 'sent')

    async def set_join_status(self, status):
        key = f'a.example/{self.oid}'
        self.b.store.put('joined', key, {**self.b.store.get('joined', key), 'status': status})

    async def test_a_member_whose_join_is_still_settling_keeps_its_mention(self):
        # The host admitted the member but the reply was lost: the member's
        # record still says `joining` until resume_join runs.
        await self.set_join_status('joining')
        await self.comment(self.a, [self.b_id])
        woke = await self.call(self.b, 'POST', 'mentions/wake', {'protocol': PROTOCOL, 'host': 'a.example', 'id': self.oid},
                               status=409, actor={'scope': 'public'})
        self.assertEqual(woke['code'], 'join-settling')
        [record] = self.outbox()
        self.assertEqual(record['next_at'], self.clock[0] + 300, 'retried like an unreachable member')
        await self.set_join_status('joined')
        self.clock[0] += 300
        retried = await self.retry(self.a)
        self.assertEqual(retried['results'], [{'host': 'b.example', 'id': self.oid, 'delivery': 'delivered'}])
        self.assertEqual(self.outbox(), [])
        self.assertEqual(len(self.pushes['b.example']), 1)
        self.assertEqual(await self.badges(self.b), {'c1': 1})

    async def test_a_deployment_denying_membership_stops_the_wakes_but_cannot_delete_a_members_mentions(self):
        # A host is a claimed address. What it answers must not delete records
        # of a member key it never proved it holds.
        await self.set_join_status('revoked')
        await self.comment(self.a, [self.b_id])
        [record] = self.outbox()
        self.assertEqual(record['next_at'], record['expires_at'], 'kept, never woken again')
        self.clock[0] += 3600
        self.assertEqual((await self.retry(self.a))['results'], [])
        # The member key itself still collects it on its own sync.
        await self.set_join_status('joined')
        self.assertEqual(await self.badges(self.b), {'c1': 1})
        self.assertEqual(self.outbox(), [])
        self.assertEqual(len(self.pushes['b.example']), 1)

    async def second_key_claiming_b(self):
        """Admit another member key that names b.example as its address."""
        invitation = await self.call(self.a, 'POST', f'boards/{self.oid}/invites', {'role': 'editor'})
        secret = invitation['invite'].split('#', 1)[1]
        other = {'member_id': 'e' * 32, 'credential': 'x' * 43}
        joined = await self.a.handle({'method': 'POST', 'path': f'peer/{self.oid}', 'actor': {'scope': 'public'}, 'body': {
            'protocol': PROTOCOL, 'op': 'join', **other, 'invite': secret, 'host': 'b.example', 'name': 'Other'}})
        self.assertEqual(joined['status'], 200, joined)
        return other

    async def test_removing_one_member_key_keeps_the_mentions_of_another_key_at_the_same_address(self):
        other = await self.second_key_claiming_b()
        self.down.add('b.example')
        await self.comment(self.a, [self.b_id, other['member_id']])
        self.assertEqual(len(self.outbox()), 2)
        await self.call(self.a, 'DELETE', f"boards/{self.oid}/members/{other['member_id']}")
        self.assertEqual([r['member'] for r in self.outbox()], [self.b_id])
        self.down.discard('b.example')
        self.assertEqual(await self.badges(self.b), {'c1': 1})

    async def test_a_member_that_leaves_takes_only_its_own_waiting_mentions(self):
        other = await self.second_key_claiming_b()
        self.down.add('b.example')
        await self.comment(self.a, [self.b_id, other['member_id']])
        left = await self.a.handle({'method': 'POST', 'path': f'peer/{self.oid}', 'actor': {'scope': 'public'},
                                    'body': {'protocol': PROTOCOL, 'op': 'leave', **other}})
        self.assertEqual(left['body']['status'], 'left')
        self.assertEqual([r['member'] for r in self.outbox()], [self.b_id], 'nothing is left to retry for the departed key')

    async def test_mentions_for_a_key_the_woken_deployment_does_not_hold_stop_being_retried(self):
        # b.example answers for the key it holds. The other key's record cannot
        # be delivered by waking b.example, so it waits for its own member.
        other = await self.second_key_claiming_b()
        await self.comment(self.a, [self.b_id, other['member_id']])
        self.assertEqual(len(self.pushes['b.example']), 1)
        [record] = self.outbox()
        self.assertEqual((record['member'], record['next_at']), (other['member_id'], record['expires_at']))
        self.clock[0] += 3600
        self.assertEqual((await self.retry(self.a))['results'], [])
        pulled = await self.a.handle({'method': 'POST', 'path': f'peer/{self.oid}', 'actor': {'scope': 'public'},
                                      'body': {'protocol': PROTOCOL, 'op': 'mentions', **other, 'ack': []}})
        self.assertEqual([m['snippet'] for m in pulled['body']['mentions']], ['@b can you sign the deposit?'])

    def test_the_notification_opens_the_cards_comments_tab_with_a_safe_tag(self):
        # A mention id comes from the board's host and may be any JSON string.
        entry = {'host': 'a.example', 'oid': 'f' * 32, 'id': 'm\ud800 1', 'card_id': 'card-1',
                 'author': 'Maya', 'card_title': 'Venue', 'snippet': 'hi'}
        push = mentions.notification(entry, 9)
        self.assertEqual(push['target'], f"/shell/?app=9&intent=mention:{'f' * 32}:card-1")
        self.assertRegex(push['tag'], r'^[A-Za-z0-9_.:-]{1,128}$')
        self.assertRegex(push['idempotency_key'], r'^[A-Za-z0-9_.:-]{1,128}$')

    async def test_each_mention_is_its_own_notification_send(self):
        await self.comment(self.a, [self.b_id])
        await self.comment(self.a, [self.b_id], comment_id='k2', text='@b second ask')
        first, second = self.pushes['b.example']
        self.assertEqual(first['tag'], second['tag'], 'one card, one tag')
        self.assertNotEqual(first['idempotency_key'], second['idempotency_key'])


if __name__ == '__main__':
    unittest.main()
