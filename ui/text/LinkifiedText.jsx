// Plain text whose links are clickable.
import { shortLinkText } from '../../domain.js'

export function linkifiedParts(text) {
  return String(text || '').split(/(https?:\/\/[^\s<]+)/gu).flatMap(part => {
    if (!/^https?:\/\//u.test(part)) return [{ text: part }]
    const match = part.match(/^(.*?)([.,!?;:]+)?$/u)
    const url = match?.[1] || part
    try {
      const parsed = new URL(url)
      if (!['http:', 'https:'].includes(parsed.protocol)) return [{ text: part }]
      return [{ text: url, href: parsed.href }, { text: match?.[2] || '' }]
    } catch {
      return [{ text: part }]
    }
  })
}

// `compactLinks` shortens what a link shows. Use it only where the text is
// displayed, never inside an editor whose text is saved back (the description
// editor reads its own text on blur, so a shortened link would be saved).
export function LinkifiedText({ text, compactLinks = false }) {
  return linkifiedParts(text).map((part, index) => {
    if (!part.href) return part.text
    return (
      <a
        key={index}
        href={part.href}
        target="_blank"
        rel="noreferrer"
        title={compactLinks ? part.href : undefined}
        onClick={event => event.stopPropagation()}
        onKeyDown={event => event.stopPropagation()}
      >
        {compactLinks ? shortLinkText(part.href) : part.text}
      </a>
    )
  })
}
