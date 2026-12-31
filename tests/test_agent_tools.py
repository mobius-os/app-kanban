"""The agent tools, called the way Möbius calls them: the service entry as its
own process, against a stand-in for the platform's storage and service routes.

Shared boards use the real collaboration service on both sides. Everything is
under temporary folders; no live platform or board is contacted.
"""
import asyncio
from concurrent.futures import ThreadPoolExecutor
import fcntl
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from unittest import mock
from urllib.parse import parse_qs, unquote, urlsplit

import httpx

from collaboration.service import Service

ROOT = Path(__file__).resolve().parents[1]
APP_ID = 7
TOKEN = 'app-token-fixture'
OWNER = {'scope': 'owner'}
CHAT = 'chat-one'
PNG = (b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR' + (3).to_bytes(4, 'big') + (2).to_bytes(4, 'big')).ljust(33, b'\0')


def board(title='Work'):
  return {'v': 1, 'title': title, 'columns': [
    {'id': 'todo', 'name': 'To do', 'cardIds': []}, {'id': 'done', 'name': 'Done', 'cardIds': []},
  ], 'cards': {}}


class Platform:
  """App storage with versions, and this deployment's own Kanban service."""

  def __init__(self, data):
    self.data, self.files, self.versions = data, {}, {}
    self.lock = threading.Lock()
    self.broken = False
    self.writes = 0
    platform = self

    class Handler(BaseHTTPRequestHandler):
      def log_message(self, *_args):
        pass

      def answer(self, status, value=None, headers=()):
        body = b'' if value is None else json.dumps(value).encode()
        self.send_response(status)
        for name, text in headers:
          self.send_header(name, text)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

      def route(self):
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        if self.headers.get('Authorization') != f'Bearer {TOKEN}':
          return self.answer(401, {'detail': 'Wrong token.'})
        if platform.broken:
          return self.answer(500, {'detail': f'secret detail {TOKEN}'})
        url = urlsplit(self.path)
        path = unquote(url.path)
        if path.startswith(f'/api/apps/{APP_ID}/service/'):
          answer = platform.serve('a.example', {
            'method': self.command, 'path': path.split('/service/', 1)[1], 'query': parse_qs(url.query),
            'body': json.loads(body) if body else None, 'actor': {'scope': 'app', 'app_id': APP_ID},
          })
          return self.answer(answer['status'], answer['body'])
        if path.startswith(f'/api/storage/apps-list/{APP_ID}/'):
          prefix = path.split(f'/{APP_ID}/', 1)[1]
          names = sorted(name for name in platform.files if name.startswith(prefix))
          return self.answer(200, {'entries': [{'name': name[len(prefix):], 'path': name} for name in names], 'next_cursor': None})
        if path.startswith(f'/api/storage/apps/{APP_ID}/'):
          return platform.store(self, path.split(f'/{APP_ID}/', 1)[1], body)
        return self.answer(404, {'detail': 'Not found.'})

      do_GET = do_PUT = do_POST = do_DELETE = route

    self.server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=self.server.serve_forever, daemon=True).start()
    self.url = f'http://127.0.0.1:{self.server.server_port}'

  def store(self, handler, path, body):
    with self.lock:
      version = f'"{self.versions.get(path, 0)}"'
      if handler.command == 'GET':
        if path not in self.files:
          return handler.answer(404, {'detail': 'File not found.'})
        return handler.answer(200, self.files[path], [('ETag', version)])
      self.writes += 1
      if handler.command == 'DELETE':
        return handler.answer(204 if self.files.pop(path, None) is not None else 404)
      expected = handler.headers.get('If-Match')
      if (handler.headers.get('If-None-Match') and path in self.files) or (expected and expected != version):
        return handler.answer(412, {'detail': 'Changed.'})
      # As app storage does: text must be UTF-8 and JSON must be valid.
      try:
        if handler.headers.get('Content-Type', '').startswith('text/'):
          body.decode()
        self.files[path] = json.loads(body) if path.endswith('.json') else body
      except ValueError:
        return handler.answer(400, {'detail': 'Not valid.'})
      self.versions[path] = self.versions.get(path, 0) + 1
      return handler.answer(204)

  def serve(self, host, request):
    async def transport(method, url, **kwargs):
      parts = urlsplit(url)
      service = self.service(parts.hostname, transport)
      try:
        answer = await service.handle({'method': method, 'path': parts.path.split('/kanban/', 1)[1],
                                       'body': kwargs.get('json'), 'actor': {'scope': 'public'}})
      finally:
        service.close()
      return httpx.Response(answer['status'], json=answer['body'])

    async def run():
      service = self.service(host, transport)
      try:
        return await service.handle(request)
      finally:
        service.close()
    return asyncio.run(run())

  def service(self, host, transport):
    return Service(self.data / 'hosts' / host, host=host, app_id=APP_ID, request=transport, owner_name=host)

  def owner(self, host, method, path, body=None):
    answer = self.serve(host, {'method': method, 'path': path, 'body': body, 'actor': OWNER})
    assert answer['status'] == 200, answer
    return answer['body']

  def share_from_peer(self, role):
    """A board hosted by someone else that this deployment joined with ``role``."""
    oid = self.owner('b.example', 'POST', 'boards', {'doc': board(f'Shared {role}')})['id']
    invite = self.owner('b.example', 'POST', f'boards/{oid}/invites', {'role': role})['invite']
    self.owner('a.example', 'POST', 'boards/join', {'invite': invite})
    return oid

  def peer_board(self, oid):
    return self.owner('b.example', 'GET', f'boards/b.example/{oid}/state')['doc']


class AgentToolTests(unittest.TestCase):
  def setUp(self):
    temp = tempfile.TemporaryDirectory()
    self.addCleanup(temp.cleanup)
    self.data = Path(temp.name).resolve()
    self.uploads = self.data / 'chats' / CHAT / 'uploads'
    self.uploads.mkdir(parents=True)
    self.platform = Platform(self.data)
    self.addCleanup(self.platform.server.server_close)
    self.addCleanup(self.platform.server.shutdown)
    self.platform.files['boards/work.json'] = board()

  def send(self, request):
    # What a public service gets (app_services.service_environment): no DATA_DIR.
    env = {
      'PATH': os.environ['PATH'], 'APP_ID': str(APP_ID), 'APP_SLUG': 'kanban', 'APP_TOKEN': TOKEN,
      'APP_STORAGE_DIR': str(self.data / 'apps' / str(APP_ID)), 'API_BASE_URL': self.platform.url,
      'INSTANCE_DOMAIN': 'a.example', 'INSTANCE_ORIGIN': 'https://a.example',
    }
    done = subprocess.run([sys.executable, str(ROOT / 'service.py')], input=json.dumps(request).encode(),
                          env=env, capture_output=True, timeout=60)
    self.assertEqual(done.returncode, 0, done.stderr)
    self.assertNotIn(TOKEN.encode(), done.stdout + done.stderr)
    return json.loads(done.stdout)

  def envelope(self, tool, arguments, *, chat=CHAT, call_id='call-1', **changes):
    return {'schema': 1, 'method': 'POST', 'path': f'/tools/{tool}', 'query': {}, 'headers': {}, 'public': False,
            'actor': {'scope': 'app', 'app_id': 3, 'app_slug': 'other', 'delegated': False, 'access': 'write'},
            'body': {'arguments': arguments, 'call': {
              'chat_id': chat, 'run_id': 'run-1', 'provider': 'claude', 'call_id': call_id}}, **changes}

  def call(self, tool, arguments, *, status=200, **options):
    answer = self.send(self.envelope(tool, arguments, **options))
    self.assertEqual(answer['status'], status, answer)
    return answer['body']

  def add(self, *, status=200, chat=CHAT, call_id='call-1', **arguments):
    return self.call('add_card', {'boardId': 'work', 'columnId': 'todo', 'title': 'Fix the login page', **arguments},
                     status=status, chat=chat, call_id=call_id)

  def cards(self):
    return self.platform.files['boards/work.json']['cards']

  def test_a_card_with_a_file_lands_on_a_private_board_as_an_agent_edit(self):
    (self.uploads / 'screen.png').write_bytes(PNG)
    added = self.add(notes='Seen on\nmobile.', files=['screen.png'], requestId='ticket-1')
    card_id = added['card']['id']
    self.assertRegex(card_id, r'^agent-[0-9a-f]{32}$')
    self.assertEqual(added, {
      'status': 'saved', 'card': {'id': card_id, 'title': 'Fix the login page'},
      'board': {'id': 'work', 'title': 'Work', 'shared': False}, 'column': {'id': 'todo', 'name': 'To do'},
      'path': f'/shell/?app=7&intent=card:work:{card_id}', 'attachedFiles': ['screen.png'], 'failedFiles': [],
    })
    card = self.cards()[card_id]
    self.assertEqual((card['title'], card['notes']), ('Fix the login page', 'Seen on\nmobile.'))
    self.assertEqual(self.platform.files['boards/work.json']['columns'][0]['cardIds'], [card_id])
    [file] = card['attachments']
    self.assertEqual((file['name'], file['mime'], file['width'], file['height']), ('screen.png', 'image/png', 3, 2))
    self.assertEqual(self.platform.files[file['path']], PNG)
    entries = self.platform.files[f'activity/work/{card_id}.json']['entries']
    self.assertEqual({entry['type'] for entry in entries}, {'created', 'attachment-added'})
    self.assertEqual({entry.get('via') for entry in entries}, {'agent'})

  def test_boards_are_listed_with_their_lists_and_never_their_cards(self):
    self.add(title='Private words')
    editor, viewer = self.platform.share_from_peer('editor'), self.platform.share_from_peer('viewer')
    self.platform.files['boards/broken.json'] = 'not a board'
    boards = {row['id']: row for row in self.call('list_boards', {})['boards']}
    columns = [{'id': 'todo', 'name': 'To do'}, {'id': 'done', 'name': 'Done'}]
    self.assertEqual(boards, {
      'work': {'id': 'work', 'title': 'Work', 'status': 'ok', 'shared': False, 'canAddCards': True, 'columns': columns},
      editor: {'id': editor, 'title': 'Shared editor', 'status': 'ok', 'shared': True, 'canAddCards': True, 'columns': columns},
      viewer: {'id': viewer, 'title': 'Shared viewer', 'status': 'ok', 'shared': True, 'canAddCards': False, 'columns': columns},
      'broken': {'id': 'broken', 'status': 'unavailable'},
    })
    self.assertEqual(self.call('list_boards', {'boardId': 'work'}, status=400), {'detail': 'list_boards takes no input.'})

  def test_a_shared_board_takes_the_card_on_its_host_and_a_view_only_one_refuses(self):
    (self.uploads / 'plan.txt').write_text('A plan')
    editor, viewer = self.platform.share_from_peer('editor'), self.platform.share_from_peer('viewer')
    added = self.add(boardId=editor, files=['plan.txt'], requestId='r')
    self.assertEqual((added['status'], added['board']), ('saved', {'id': editor, 'title': 'Shared editor', 'shared': True}))
    self.assertEqual(added['attachedFiles'], ['plan.txt'])
    card = self.platform.peer_board(editor)['cards'][added['card']['id']]
    self.assertEqual([file['name'] for file in card['attachments']], ['plan.txt'])
    details = self.platform.owner('b.example', 'GET', f"boards/b.example/{editor}/cards/{card['id']}")
    self.assertEqual({entry.get('via') for entry in details['activity']}, {'agent'})

    refused = self.add(boardId=viewer, status=403)
    self.assertIn('read-only', refused['detail'])
    self.assertEqual(self.platform.peer_board(viewer)['cards'], {})

  def test_wrong_input_is_refused_before_anything_is_written(self):
    for arguments, words in (
      ({'boardId': '../ui'}, 'boardId'), ({'boardId': 'constructor'}, 'boardId'), ({'columnId': 7}, 'columnId'),
      ({'title': ' \n '}, 'title'), ({'title': 'x' * 501}, '500'), ({'title': None}, 'title'),
      ({'notes': 'x' * 16001}, '16000'), ({'notes': ['x']}, 'notes'), ({'label': 'red'}, 'takes only'),
      ({'id': 'chosen'}, 'takes only'), ({'files': 'a.txt'}, 'files'), ({'files': [1]}, 'files'),
      ({'files': ['a.txt', 'a.txt']}, 'twice'), ({'files': [f'{n}.txt' for n in range(9)]}, '8 files'),
      ({'requestId': 'has space'}, 'requestId'), ({'requestId': ''}, 'requestId'),
    ):
      with self.subTest(arguments=arguments):
        self.assertIn(words, self.add(status=400, **arguments)['detail'])
    self.assertIn('no board', self.add(boardId='missing', status=404)['detail'])
    self.assertIn('no list', self.add(columnId='missing', status=404)['detail'])
    self.assertEqual(self.platform.writes, 0)
    read_only = self.envelope('add_card', {'boardId': 'work', 'columnId': 'todo', 'title': 'x'})
    read_only['actor']['access'] = 'read'
    self.assertEqual(self.send(read_only)['status'], 403)
    self.assertEqual(self.cards(), {})

  def test_only_plain_files_from_the_calling_chat_are_attached_and_the_card_is_kept(self):
    foreign = self.data / 'chats' / 'chat-two' / 'uploads'
    foreign.mkdir(parents=True)
    (foreign / 'theirs.txt').write_text('Another chat')
    (self.uploads / 'ok.txt').write_text('Mine')
    (self.uploads / '.hidden').write_text('Hidden')
    (self.uploads / 'link.txt').symlink_to(foreign / 'theirs.txt')
    (self.uploads / 'folder').mkdir()
    (self.uploads / 'large.bin').write_bytes(b'x' * (5 * 1024 * 1024 + 1))
    os.mkfifo(self.uploads / 'pipe')
    refused = ['theirs.txt', '../../chat-two/uploads/theirs.txt', str(foreign / 'theirs.txt'), '.hidden', 'link.txt', 'folder', 'pipe']
    added = self.add(files=[*refused, 'ok.txt'])
    self.assertEqual(added['attachedFiles'], ['ok.txt'])
    self.assertEqual({row['name']: row['reason'] for row in added['failedFiles']},
                     dict.fromkeys(refused, 'This chat has no uploaded file with this name.'))
    [card] = self.cards().values()
    self.assertEqual([file['name'] for file in card['attachments']], ['ok.txt'])
    self.assertNotIn(b'Another chat', [value for value in self.platform.files.values() if isinstance(value, bytes)])

    large = self.add(files=['large.bin'], call_id='call-2')
    self.assertEqual(large['failedFiles'], [{'name': 'large.bin', 'reason': 'This file is larger than 5 MB.'}])
    self.assertIn(large['card']['id'], self.cards())

    # A chat whose uploads folder is itself a link reaches nothing.
    (self.data / 'chats' / 'chat-three').mkdir()
    (self.data / 'chats' / 'chat-three' / 'uploads').symlink_to(foreign)
    linked = self.add(files=['theirs.txt'], chat='chat-three')
    self.assertEqual((linked['status'], linked['attachedFiles']), ('saved', []))

  def test_a_retry_never_adds_a_second_card(self):
    (self.uploads / 'a.txt').write_text('A')
    first = self.add(files=['a.txt', 'late.txt'], requestId='ticket-1')
    self.assertEqual([row['name'] for row in first['failedFiles']], ['late.txt'])
    (self.uploads / 'late.txt').write_text('Late')
    again = self.add(files=['a.txt', 'late.txt'], requestId='ticket-1', call_id='call-2')
    self.assertEqual((again['status'], again['card']), ('already-saved', first['card']))
    self.assertEqual(again['attachedFiles'], ['a.txt', 'late.txt'])
    [card] = self.cards().values()
    self.assertEqual([file['name'] for file in card['attachments']], ['a.txt', 'late.txt'])

    # Without a requestId the provider's call id does the same for one call.
    self.assertEqual(self.add()['card'], self.add()['card'])
    self.assertEqual(len(self.cards()), 2)
    # The same requestId in another chat is another card.
    self.add(requestId='ticket-1', chat='chat-two')
    self.assertEqual(len(self.cards()), 3)

  def test_one_chat_adds_only_so_much_in_an_hour(self):
    log = self.data / 'apps' / str(APP_ID) / 'server' / 'agent-cards.json'

    def seed(rows):
      log.write_text(json.dumps([{'chat': CHAT, 'card': f'c{n}', 'at': time.time() - age, 'files': {'f': size}}
                                 for n, (age, size) in enumerate(rows)]))

    first = self.add(requestId='first')
    [counted] = json.loads(log.read_text())
    self.assertEqual((counted['chat'], counted['card'], counted['files']), (CHAT, first['card']['id'], {}))
    seed([(60, 0)] * 29)
    self.add(requestId='last')
    self.assertIn('30 cards an hour', self.add(requestId='more', status=429)['detail'])
    self.assertEqual(self.add(requestId='last')['status'], 'already-saved')
    self.add(requestId='more', chat='chat-two')
    self.assertEqual(len(self.cards()), 3)
    seed([(3601, 0)] * 30)
    self.add(requestId='an-hour-later')

    (self.uploads / 'a.txt').write_text('A')
    seed([(60, 100 * 1024 * 1024)])
    self.assertIn('100 MB', self.add(requestId='files', files=['a.txt'], status=429)['detail'])
    self.add(requestId='files')
    log.write_text('[{"chat"')  # cut short
    self.add(requestId='after')
    self.assertEqual(len(self.cards()), 6)

  def test_nothing_reused_gets_past_the_limit(self):
    log = self.data / 'apps' / str(APP_ID) / 'server' / 'agent-cards.json'
    self.platform.files['boards/home.json'] = board('Home')
    for name in ('a.txt', 'b.txt'):
      (self.uploads / name).write_text('four')
    # The same requestId, or the same provider call, on another board is another card.
    work = self.add(requestId='ticket-1', files=['a.txt'])
    home = self.add(requestId='ticket-1', files=['a.txt'], boardId='home')
    self.assertEqual((home['status'], home['attachedFiles']), ('saved', ['a.txt']))
    self.assertNotEqual(work['card']['id'], home['card']['id'])
    self.assertNotEqual(self.add()['card']['id'], self.add(boardId='home')['card']['id'])
    self.assertEqual(len(json.loads(log.read_text())), 4)
    # Another file on the same card adds to it, and the same one does not.
    for files in (['b.txt'], ['b.txt'], ['a.txt', 'b.txt']):
      self.add(requestId='ticket-1', files=files)
    row = next(row for row in json.loads(log.read_text()) if row['card'] == work['card']['id'])
    self.assertEqual(sorted(row['files'].values()), [4, 4])

  def test_a_card_and_its_files_count_for_an_hour_from_the_last_call(self):
    log = self.data / 'apps' / str(APP_ID) / 'server' / 'agent-cards.json'
    (self.uploads / 'a.txt').write_text('four')

    def minutes_pass(minutes):
      log.write_text(json.dumps([{**row, 'at': row['at'] - minutes * 60} for row in json.loads(log.read_text())]))

    def files_counted(request_id):
      self.add(requestId=request_id)
      return sum(len(row['files']) for row in json.loads(log.read_text()))

    # A file added late, and one first sent in a call that was refused.
    self.add(requestId='late')
    self.add(requestId='refused', files=['a.txt'], columnId='nowhere', status=404)
    minutes_pass(59)
    self.add(requestId='late', files=['a.txt'])
    self.assertEqual(self.add(requestId='refused', files=['a.txt'])['status'], 'saved')
    minutes_pass(59)
    self.assertEqual(files_counted('other'), 2)
    minutes_pass(2)
    self.assertEqual(files_counted('last'), 0)

  def test_text_that_storage_would_refuse_is_kept_as_plain_bytes(self):
    (self.uploads / 'excel.csv').write_bytes('Größe;1'.encode('latin-1'))
    (self.uploads / 'half.json').write_text('{"a":')
    (self.uploads / 'good.json').write_text('{"a": 1}')
    (self.uploads / 'good.csv').write_text('Größe;1')
    added = self.add(files=['excel.csv', 'half.json', 'good.json', 'good.csv'])
    self.assertEqual(added['failedFiles'], [])
    [card] = self.cards().values()
    self.assertEqual({file['name']: file['mime'] for file in card['attachments']}, {
      'excel.csv': 'application/octet-stream', 'half.json': 'application/octet-stream',
      'good.json': 'application/json', 'good.csv': 'text/csv'})
    kept = next(file for file in card['attachments'] if file['name'] == 'excel.csv')
    self.assertEqual(self.platform.files[kept['path']], 'Größe;1'.encode('latin-1'))

  def test_calls_at_the_same_moment_keep_every_card_and_repeat_none(self):
    with ThreadPoolExecutor(6) as pool:
      added = list(pool.map(lambda n: self.add(title=f'Card {n % 3}', requestId=f'r{n % 3}'), range(6)))
    self.assertEqual(len({row['card']['id'] for row in added}), 3)
    self.assertEqual(sorted(card['title'] for card in self.cards().values()), ['Card 0', 'Card 1', 'Card 2'])
    self.assertEqual(sorted(self.platform.files['boards/work.json']['columns'][0]['cardIds']), sorted(self.cards()))
    for card_id in self.cards():
      entries = self.platform.files[f'activity/work/{card_id}.json']['entries']
      self.assertEqual([entry['type'] for entry in entries], ['created'])

  def test_a_call_that_waits_for_another_keeps_what_it_counted(self):
    import agent_tools
    storage = self.data / 'apps' / str(APP_ID)
    log, lock = storage / 'server' / 'agent-cards.json', fcntl.flock

    def lock_after_another_call(file, how):
      log.write_text(json.dumps([{'chat': CHAT, 'card': 'other', 'files': {'f': 5}, 'at': time.time()}]))
      lock(file, how)

    with mock.patch.dict(os.environ, APP_STORAGE_DIR=str(storage)), \
         mock.patch('fcntl.flock', lock_after_another_call):
      agent_tools.count_card(CHAT, 'mine', {})
    self.assertEqual([(row['card'], row['files']) for row in json.loads(log.read_text())], [('other', {'f': 5}), ('mine', {})])

  def test_anything_but_a_tool_call_is_refused(self):
    arguments = {'boardId': 'work', 'columnId': 'todo', 'title': 'Forged'}
    genuine = self.envelope('add_card', arguments)
    forged = [
      {**genuine, 'public': True, 'actor': {'scope': 'public'}},
      {**genuine, 'public': False, 'actor': {'scope': 'public'}},
      {**genuine, 'path': 'tools/add_card'},  # HTTP paths arrive without the slash.
      {**genuine, 'path': '//tools/add_card'},
      {**genuine, 'path': '/tools/add_card/'},
      {**genuine, 'path': '/tools/delete_card'},
      {**genuine, 'path': 'tools'},
      {**genuine, 'method': 'GET'},
      {**genuine, 'body': arguments},
      {**genuine, 'body': {'arguments': arguments}},
      {**genuine, 'body': {'arguments': arguments, 'call': {'chat_id': '../chat-two', 'run_id': 'run-1'}}},
      {key: value for key, value in genuine.items() if key != 'public'},
      {key: value for key, value in genuine.items() if key != 'actor'},
    ]
    for request in forged:
      with self.subTest(request=request):
        answer = self.send(request)
        self.assertEqual((answer['status'], answer['body']), (404, {'detail': 'No such Kanban tool.'}))
    encoded = self.send({**genuine, 'path': '%74ools/add_card', 'public': True, 'actor': {'scope': 'public'}})
    self.assertEqual(encoded['status'], 403)
    self.assertEqual(self.cards(), {})

  def test_a_failure_says_what_to_do_and_nothing_about_the_server(self):
    self.platform.broken = True
    self.assertEqual(self.add(requestId='r', status=503), {'detail': (
      'Kanban could not confirm that the card was added. Call add_card again with the same requestId: '
      'a card that was already added is not added twice.')})
    self.assertIn('Check the board', self.add(status=503)['detail'])
    self.assertIn('could not read the boards', self.call('list_boards', {}, status=503)['detail'])

  def test_limits_and_names_agree_with_the_manifest_and_the_board(self):
    import agent_tools
    manifest = json.loads((ROOT / 'mobius.json').read_text())
    tools = {tool['name']: tool['input_schema'] for tool in manifest['tools']}
    self.assertEqual({f'/tools/{name}': name for name in tools}, agent_tools.TOOLS)
    limit = int(re.search(r'MAX_CARD_ATTACHMENTS = (\d+)', (ROOT / 'domain.js').read_text())[1])
    self.assertEqual((agent_tools.MAX_FILES, tools['add_card']['properties']['files']['maxItems']), (limit, limit))


if __name__ == '__main__':
  unittest.main()
