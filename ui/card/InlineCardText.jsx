// The open card’s in-place text editor, used by the title and the description.
import { useCallback, useLayoutEffect, useRef } from 'react'
import { linkifiedParts } from '../text/LinkifiedText.jsx'

// React owns the editor shell, not its text nodes. The browser owns selection,
// typing, plain-text paste, composition and undo without replacing the clicked
// surface. Incoming polls update idle editors, never the focused draft/caret.
export function InlineCardText({
  value,
  className,
  label,
  placeholder,
  autoFocus = false,
  links = false,
  onFocus,
  onCommit,
  onCancel,
  onDirtyChange,
}) {
  const editorRef = useRef(null)
  const dirtyRef = useRef(false)
  const savedText = value || ''

  const setDirty = dirty => {
    if (dirtyRef.current === dirty) return
    dirtyRef.current = dirty
    onDirtyChange?.(dirty)
  }

  const renderText = useCallback(text => {
    const editor = editorRef.current
    if (!editor) return
    const parts = links ? linkifiedParts(text) : [{ text }]
    const nodes = parts.map(part => {
      if (!part.href) return document.createTextNode(part.text)
      const anchor = document.createElement('a')
      anchor.textContent = part.text
      anchor.href = part.href
      anchor.target = '_blank'
      anchor.rel = 'noreferrer'
      return anchor
    })
    editor.replaceChildren(...nodes)
    editor.dataset.empty = text ? 'false' : 'true'
  }, [links])

  useLayoutEffect(() => {
    const isFocused = document.activeElement === editorRef.current
    if (!isFocused && !dirtyRef.current) renderText(savedText)
  }, [savedText, renderText])

  useLayoutEffect(() => {
    if (autoFocus) editorRef.current?.focus()
  }, [])

  const commitOnBlur = event => {
    const text = event.currentTarget.innerText.replace(/\r\n?/g, '\n')
    if (dirtyRef.current && text !== savedText) {
      const acceptedText = onCommit(text)
      // A refused text stays in the editor, still unsaved (dirty) on purpose.
      if (acceptedText === false) return
      renderText(acceptedText ?? text)
    } else {
      renderText(savedText)
    }
    setDirty(false)
  }

  const handleKeys = event => {
    if (event.isComposing || event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setDirty(false)
      renderText(savedText)
      onCancel?.()
      return
    }
    // Enter saves and leaves the field (the blur commits); Shift+Enter makes a
    // new line; Cmd/Ctrl+Enter saves too.
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      event.currentTarget.blur()
    }
  }

  const openLink = event => {
    const anchor = event.target.closest('a')
    if (!anchor) return
    event.preventDefault()
    event.stopPropagation()
    window.open(anchor.href, '_blank', 'noopener,noreferrer')
  }

  return (
    <div
      ref={editorRef}
      className={className}
      contentEditable="plaintext-only"
      role="textbox"
      tabIndex={0}
      aria-label={label}
      aria-multiline="true"
      data-placeholder={placeholder}
      data-modal-inline-editor
      spellCheck
      onInput={event => {
        setDirty(true)
        event.currentTarget.dataset.empty = event.currentTarget.innerText ? 'false' : 'true'
      }}
      onFocus={onFocus}
      onBlur={commitOnBlur}
      onKeyDown={handleKeys}
      onClick={openLink}
    />
  )
}
