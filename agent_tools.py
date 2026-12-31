"""Kanban's agent tools: list the boards and add one card, nothing else.

Möbius calls ``POST /tools/<name>`` here when an agent uses a tool, and answers
404 itself to any HTTP or peer request for ``tools/``. Kanban's service is
public, so ``tool_call`` checks again that a request is such a call. The board
rules stay in JavaScript, shared with the screen and the agent helper:
scripts/agentTools.mjs runs with this service's own app token.
"""
import asyncio
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import time
import uuid

SCRIPT = Path(__file__).resolve().parent / 'scripts' / 'agentTools.mjs'
TOOLS = {'/tools/list_boards': 'list_boards', '/tools/add_card': 'add_card'}
MAX_FILES = 8  # Keep in step with MAX_CARD_ATTACHMENTS in domain.js.
MAX_FILE_BYTES = 5 * 1024 * 1024  # As MAX_ATTACHMENT_BYTES there: a larger file is not attached.
CHAT_ID = re.compile(r'[A-Za-z0-9_-]{1,128}')
REQUEST_ID = re.compile(r'[A-Za-z0-9._:-]{1,100}')
# Below Möbius's own limit for a tool call (600 s). Listing asks the host of
# every shared board, and each request can take 20 s.
TIMEOUT_S = 300
# What one chat can add in an hour. A chat with only these tools may be reading
# strangers' words, which must not fill the owner's boards or disk.
HOUR_S = 3600
MAX_CHAT_CARDS = 30
MAX_CHAT_FILE_BYTES = 100 * 1024 * 1024


class Refused(Exception):
    def __init__(self, status, detail):
        super().__init__(detail)
        self.status, self.detail = status, detail


def is_tool_path(path):
    return str(path).strip('/').split('/')[0] == 'tools'


def tool_call(request):
    """The (tool, arguments, call) of a genuine platform tool call.

    Only Möbius builds this envelope: its path starts with a slash, which an
    HTTP request's never does, it is not public, and ``call`` names the chat and
    run that made it.
    """
    tool = TOOLS.get(request.get('path'))
    actor, body = request.get('actor'), request.get('body')
    if (
        tool is None or request.get('method') != 'POST' or request.get('public') is not False
        or not isinstance(actor, dict) or actor.get('scope') in (None, 'public')
        or not isinstance(body, dict) or not isinstance(body.get('arguments'), dict)
        or not isinstance(body.get('call'), dict)
    ):
        raise Refused(404, 'No such Kanban tool.')
    call = body['call']
    if not isinstance(call.get('run_id'), str) or not CHAT_ID.fullmatch(str(call.get('chat_id') or '')):
        raise Refused(404, 'No such Kanban tool.')
    # Möbius reports a retired helper's identity as read-only.
    if tool != 'list_boards' and actor.get('access') != 'write':
        raise Refused(403, 'This agent can only read, so no card was added.')
    return tool, body['arguments'], call


def card_id(call, board, request_id):
    """The same id for the same request from the same chat for the same board, so
    a retry never adds a second card and one id is never two cards. Without a
    ``requestId`` it is the provider's own id for this tool call."""
    if request_id is not None:
        source = ['request', call['chat_id'], board, request_id]
    elif isinstance(call.get('call_id'), str) and call['call_id']:
        source = ['call', call['chat_id'], board, str(call.get('provider')), call['call_id']]
    else:
        return f'agent-{uuid.uuid4().hex}'
    return f'agent-{digest(source)}'


def digest(parts):
    return hashlib.sha256(json.dumps(parts).encode()).hexdigest()[:32]


def file_names(value):
    if value is None:
        return []
    if not isinstance(value, list) or not all(isinstance(name, str) and 0 < len(name) <= 255 for name in value):
        raise Refused(400, 'files must be a list of file names.')
    if len(value) > MAX_FILES:
        raise Refused(400, f'A card can hold up to {MAX_FILES} files.')
    if len(set(value)) != len(value):
        raise Refused(400, 'files names the same file twice.')
    return value


def open_uploads(data_dir, chat_id):
    """The calling chat's own uploads folder. Following no link on the way keeps
    this the operating system's check rather than a comparison of paths."""
    flags = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW
    folder = os.open(data_dir, os.O_RDONLY | os.O_DIRECTORY)
    for part in ('chats', chat_id, 'uploads'):
        try:
            child = os.open(part, flags, dir_fd=folder)
        finally:
            os.close(folder)
        folder = child
    return folder


def open_upload(folder, name):
    """A regular file directly in ``folder``, or None. Hidden names include '..'."""
    if name.startswith('.') or re.search(r'[/\\\x00-\x1f\x7f]', name):
        return None
    try:
        # O_NONBLOCK: opening a named pipe must not wait for its writer.
        file = os.open(name, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW, dir_fd=folder)
    except (OSError, ValueError):
        return None
    if not stat.S_ISREG(os.fstat(file).st_mode):
        os.close(file)
        return None
    return file


def open_files(names, chat_id, card):
    """Each named upload as an open descriptor, or the reason it has none."""
    files = []
    if not names:
        return files
    try:
        folder = open_uploads(Path(os.environ['APP_STORAGE_DIR']).parents[1], chat_id)
    except OSError:
        folder = None
    try:
        for name in names:
            fd = open_upload(folder, name) if folder is not None else None
            files.append({'name': name, 'id': f'file-{digest([card, name])}', 'fd': fd} if fd is not None
                         else {'name': name, 'reason': 'This chat has no uploaded file with this name.'})
    finally:
        if folder is not None:
            os.close(folder)
    return files


def count_card(chat_id, card, sizes):
    """Count a card and its files (``sizes`` by file id) towards its chat's limit
    for the hour, or refuse it. The same card or file again is a retry: it counts
    once, for an hour from the last call. A call refused later still counts:
    giving its place back could let a call at the same moment go uncounted. Kept
    in a file because every call runs in a process of its own."""
    path = Path(os.environ['APP_STORAGE_DIR']) / 'server' / 'agent-cards.json'
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'a+', encoding='utf-8') as file:
        fcntl.flock(file, fcntl.LOCK_EX)
        now = time.time()  # read with the lock held, or a call just before this one looks like the future
        file.seek(0)
        try:
            rows = [row for row in json.load(file) if 0 <= now - row['at'] < HOUR_S]
        except (ValueError, TypeError, KeyError):
            rows = []  # new, or cut short by a crash
        mine = [row for row in rows if row['chat'] == chat_id]
        row = next((row for row in mine if row['card'] == card), None)
        if row is None:
            row = {'chat': chat_id, 'card': card, 'files': {}}
            rows.append(row)
            mine.append(row)
        row['at'] = now  # this call may be the one that stores something
        for file_id, size in sizes.items():
            row['files'][file_id] = max(row['files'].get(file_id, 0), size)
        if len(mine) > MAX_CHAT_CARDS:
            raise Refused(429, f'One chat can add {MAX_CHAT_CARDS} cards an hour, and this one has asked for that many. '
                               'No card was added. Try again later.')
        if sum(sum(row['files'].values()) for row in mine) > MAX_CHAT_FILE_BYTES:
            raise Refused(429, 'One chat can attach 100 MB of files an hour, and these would go over it. '
                               'No card was added. Add it without files, or try again later.')
        file.seek(0)
        file.truncate()
        json.dump(rows, file)


async def run_script(call, descriptors):
    """The script's ``{status, body}``, or None when it did not answer."""
    env = {key: os.environ[key] for key in ('PATH', 'HOME', 'LANG', 'LC_ALL', 'TZ', 'API_BASE_URL', 'APP_ID', 'APP_TOKEN')
           if key in os.environ}
    try:
        process = await asyncio.create_subprocess_exec(
            'node', str(SCRIPT), stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL, env=env, pass_fds=descriptors)
    except OSError:
        return None
    try:
        output, _ = await asyncio.wait_for(process.communicate(json.dumps(call).encode()), TIMEOUT_S)
        return json.loads(output)
    except (asyncio.TimeoutError, ValueError):
        return None
    finally:
        if process.returncode is None:
            process.kill()
            await process.wait()


async def run_tool(request):
    tool, arguments, call = tool_call(request)
    if tool == 'list_boards':
        result = await run_script({'tool': tool, 'arguments': arguments}, [])
        if result is None:
            raise Refused(503, 'Kanban could not read the boards right now. Try again later.')
        return result
    arguments = dict(arguments)
    names = file_names(arguments.pop('files', None))
    request_id = arguments.pop('requestId', None)
    if request_id is not None and not (isinstance(request_id, str) and REQUEST_ID.fullmatch(request_id)):
        raise Refused(400, 'requestId can be 1 to 100 letters, digits, dots, colons, dashes or underscores.')
    card = card_id(call, arguments.get('boardId'), request_id)
    files = open_files(names, call['chat_id'], card)
    descriptors = [file['fd'] for file in files if 'fd' in file]
    try:
        sizes = {file['id']: os.fstat(file['fd']).st_size for file in files if 'fd' in file}
        count_card(call['chat_id'], card, {key: size for key, size in sizes.items() if size <= MAX_FILE_BYTES})
        result = await run_script({'tool': tool, 'arguments': arguments, 'cardId': card, 'files': files}, descriptors)
    finally:
        for descriptor in descriptors:
            os.close(descriptor)
    if result is None:
        # The write may have landed before the answer was lost.
        raise Refused(503, 'Kanban could not confirm that the card was added. ' + (
            'Call add_card again with the same requestId: a card that was already added is not added twice.'
            if request_id is not None else 'Check the board before adding it again.'))
    return result


async def handle(request):
    try:
        result = await run_tool(request)
    except Refused as error:
        result = {'status': error.status, 'body': {'detail': error.detail}}
    return {**result, 'headers': {'cache-control': 'no-store'}}
