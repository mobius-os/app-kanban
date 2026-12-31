// Saves a file's bytes where the board screen keeps attachments (app storage
// for a private board, the host's asset store for a shared one), then joins it
// to the card. The browser's counterpart is saveCardAttachment (attachments.js),
// which also makes images smaller and drops their metadata; here every file is
// kept exactly as it is.
import { attachmentPath, MAX_CARD_ATTACHMENTS, normalizeAttachmentMime } from '../attachments.js'
import { putSharedAsset } from '../sync.js'

export const MAX_FILE_NAME_CHARS = 180

// The file's own bytes decide its type, so a misnamed upload still previews
// (or doesn't) honestly; the extension is only a fallback for text formats.
function sniffMime(bytes, name) {
  const starts = (...sig) => sig.every((b, i) => bytes[i] === b)
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'image/png'
  if (starts(0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (starts(0x47, 0x49, 0x46, 0x38)) return 'image/gif'
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp'
  if (starts(0x25, 0x50, 0x44, 0x46)) return 'application/pdf'
  const ext = String(name).toLowerCase().split('.').pop()
  return storable(bytes, normalizeAttachmentMime({ type: {
    txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', json: 'application/json', zip: 'application/zip',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  }[ext] || '' }))
}
// App storage takes only UTF-8 as text and only valid JSON as JSON (a CSV from
// Excel is often neither). Anything else is kept as plain bytes, unchanged.
function storable(bytes, mime) {
  if (!mime.startsWith('text/') && mime !== 'application/json') return mime
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
    if (mime === 'application/json') JSON.parse(text)
    return mime
  } catch {
    return normalizeAttachmentMime({})
  }
}
function imageSize(bytes, mime) {
  try {
    if (mime === 'image/png') return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
    if (mime === 'image/gif') return { width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) }
    if (mime === 'image/webp') {
      const kind = bytes.subarray(12, 16).toString('latin1')
      if (kind === 'VP8X') return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) }
      if (kind === 'VP8 ') return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff }
      if (kind === 'VP8L') {
        const bits = bytes.readUInt32LE(21)
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
      }
    }
    if (mime === 'image/jpeg') {
      for (let i = 2; i + 9 < bytes.length;) {
        if (bytes[i] !== 0xff) return {}
        const marker = bytes[i + 1]
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return { width: bytes.readUInt16BE(i + 7), height: bytes.readUInt16BE(i + 5) }
        }
        i += 2 + bytes.readUInt16BE(i + 2)
      }
    }
  } catch {}
  return {}
}

// A refused join deletes the upload (repository.mutate). Saving the same `id`
// again answers the attachment already on the card.
export async function attachBytes({ repository, storage, request }, { boardId, cardId, id, name, bytes }) {
  const mime = sniffMime(bytes, name)
  const card = (await repository.read(boardId)).doc.cards[cardId]
  if (!card) throw new Error('Card was not found on this board.')
  const existing = (card.attachments || []).find(file => file?.id === id)
  if (existing) return { status: 'already-saved', attachment: existing, card }
  if ((card.attachments || []).length >= MAX_CARD_ATTACHMENTS) throw new Error(`A card can hold up to ${MAX_CARD_ATTACHMENTS} attachments.`)
  const entry = await repository.authority(boardId)
  if (entry && entry.role !== 'editor') throw new Error('This shared board is read-only.')
  const path = attachmentPath(boardId, id, mime)
  if (entry) await putSharedAsset(entry, id, mime, bytes.toString('base64'), request)
  else await storage.writeBytes(path, mime, bytes)
  const attachment = { id, name, mime, size: bytes.length, ...imageSize(bytes, mime), ...(entry ? {} : { path }) }
  const saved = await repository.mutate(boardId, { type: 'attach-file', cardId, attachment })
  if (!saved.doc.cards[cardId]?.attachments?.some(file => file?.id === id)) throw new Error('The attachment was not saved on the card.')
  return { status: 'saved', authority: saved.authority, version: saved.version, attachment, card: saved.doc.cards[cardId] }
}
