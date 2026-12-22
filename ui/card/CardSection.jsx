// The frame every section of the open card’s Home tab shares.
// Appears only when loading takes long enough to notice, so a fast load
// never flickers a spinner.
import { useEffect, useState } from 'react'
import { ChevronDown } from '@openai/apps-sdk-ui/components/Icon'

export function DelayedSpinner({ label = 'Loading' }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 150)
    return () => clearTimeout(timer)
  }, [])
  return visible ? <span className="kb-mini-spinner" role="status" aria-label={label} /> : null
}

export function ShowMore({ expanded, onToggle, more, less = 'Show less' }) {
  return <button type="button" className={`kb-show-more${expanded ? ' is-expanded' : ''}`} aria-expanded={expanded} onClick={onToggle}>
    {expanded ? less : more}<ChevronDown aria-hidden="true" />
  </button>
}

export function CardSection({ title, meta, loading, className = '', children }) {
  return <section className={`kb-section${className ? ` ${className}` : ''}`} aria-label={title}>
    <div className="kb-section-head">
      <h3>{title}</h3>
      {meta}
      {loading && <DelayedSpinner label={`Loading ${title.toLocaleLowerCase()}`} />}
    </div>
    {children}
  </section>
}
