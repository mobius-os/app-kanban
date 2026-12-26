// What a Comments or Activity tab shows before there is anything in it.
import { EmptyState } from '@mobius/ui'

export function EmptyTab({ icon: Icon, title, children }) {
  return <EmptyState className="kb-tab-empty" icon={<Icon />} title={title}>{children}</EmptyState>
}
