// The empty state of the Comments and Activity tabs.
// What a Comments or Activity tab shows before there is anything in it.
export function EmptyTab({ icon: Icon, title, children }) {
  return <div className="kb-tab-empty">
    <span className="kb-tab-empty-icon" aria-hidden="true"><Icon /></span>
    <strong>{title}</strong>
    <span>{children}</span>
  </div>
}
