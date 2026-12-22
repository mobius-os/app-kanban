// The open card’s one save button and saved flash.
// One control for every save on the open card, left of the close button.
// While an editor holds unsaved text (`state` 'dirty') it is a Save button —
// clicking it moves focus off the editor, and that blur commits, exactly like
// Enter or clicking anywhere else. While a commit is in flight ('saving') it
// says so, and each landed save (`tick`) flashes ✓ Saved and fades away.
import { useEffect, useState } from 'react'
import { Check } from '@openai/apps-sdk-ui/components/Icon'

export function SaveControl({ state, tick }) {
  const [flash, setFlash] = useState(false)
  useEffect(() => {
    if (!tick) return undefined
    setFlash(true)
    const timer = setTimeout(() => setFlash(false), 1800)
    return () => clearTimeout(timer)
  }, [tick])
  if (state === 'dirty') {
    // The press itself blurs the focused editor, which commits; activating by
    // keyboard blurs it here so the button works without a pointer.
    return <button type="button" className="kb-btn kb-btn-primary kb-save-btn"
      onClick={() => document.activeElement?.closest?.('[data-modal-inline-editor]')?.blur()}>
      Save
    </button>
  }
  if (state === 'saving') {
    return <span className="kb-saved is-visible kb-saving" role="status" aria-live="polite">Saving…</span>
  }
  return <span className={`kb-saved${flash ? ' is-visible' : ''}`} role="status" aria-live="polite">
    {flash && <><Check aria-hidden="true" /> Saved</>}
  </span>
}
