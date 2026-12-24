// Copying the card for pasting into a chat.
import { useEffect, useState } from 'react'
import { Check, Copy } from '@openai/apps-sdk-ui/components/Icon'
import { copyCardToClipboard } from '../../domain.js'

const COPY_FEEDBACK_MS = 1600
const COPY_FEEDBACK_TEXT = { copied: 'Copied', failed: "Couldn't copy" }

// Copying changes nothing, so viewers get the button too. `ready` stays false
// while a shared card's full description is loading; copying then would hand
// over the shortened preview.
export function CopyCardButton({ title, notes, ready }) {
  const [result, setResult] = useState('')
  useEffect(() => {
    if (!result) return undefined
    const timer = setTimeout(() => setResult(''), COPY_FEEDBACK_MS)
    return () => clearTimeout(timer)
  }, [result])
  const copy = async () => {
    const copied = await copyCardToClipboard(window.mobius?.clipboard, title, notes)
    setResult(copied ? 'copied' : 'failed')
  }
  const tone = result ? ` is-${result}` : ''
  return <span className="kb-copy-card">
    <button
      type="button"
      className={`kb-copy-card-btn${tone}`}
      aria-label="Copy title and description"
      title={ready ? 'Copy title and description, formatted for pasting into a chat' : 'Loading the full description…'}
      disabled={!ready}
      onClick={copy}
    >
      {result === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
    </button>
    <span className={`kb-copy-card-note${tone}`} role="status" aria-live="polite">{COPY_FEEDBACK_TEXT[result] || ''}</span>
  </span>
}
