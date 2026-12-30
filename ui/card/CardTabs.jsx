// Home | Comments | Activity across the top of an open card. The kit's tab
// list moves with the arrow keys; each tab names a panel OpenCard renders
// (kb-card-panel-<id>).
import { Tab, Tabs } from '@mobius/ui'

const CARD_TABS = [['home', 'Home'], ['comments', 'Comments'], ['activity', 'Activity']]

export function CardTabs({ tab, counts, onChange }) {
  return <Tabs className="kb-card-tabs" idPrefix="kb-card" label="Card sections" value={tab} onChange={onChange}>
    {CARD_TABS.map(([id, label]) => <Tab key={id} value={id}>
      {label}
      {counts[id] > 0 && <span className="kb-view-count">{counts[id]}</span>}
    </Tab>)}
  </Tabs>
}
