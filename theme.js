// The app's one stylesheet, assembled from the feature that owns each block.
// The order is the cascade: later blocks deliberately override earlier ones, so
// add a rule to the block that owns it rather than reordering this list.
import { foundationCss } from './ui/styles/foundation.styles.js'
import { headerCss } from './ui/header/header.styles.js'
import { listsCss } from './ui/lists/lists.styles.js'
import { controlsCss } from './ui/styles/controls.styles.js'
import { boardStatesCss } from './ui/board/boardStates.styles.js'
import { sheetCss } from './ui/styles/sheet.styles.js'
import { cardContentCss } from './ui/card/cardContent.styles.js'
import { refreshCss } from './ui/styles/refresh.styles.js'
import { cardToolbarCss } from './ui/card/cardToolbar.styles.js'
import { peopleCss } from './ui/share/people.styles.js'
import { checklistCss } from './ui/card/checklist.styles.js'
import { chipsCss } from './ui/styles/chips.styles.js'
import { assigneeCss } from './ui/card/assignee.styles.js'
import { noticesCss } from './ui/styles/notices.styles.js'
import { homeCss } from './ui/home.styles.js'
import { interactionCss } from './ui/styles/interaction.styles.js'
import { smallScreenCss } from './ui/styles/smallScreen.styles.js'
import { checkTextAndLightboxCss } from './ui/card/checkTextAndLightbox.styles.js'
import { phoneLayoutCss } from './ui/styles/phoneLayout.styles.js'
import { desktopDialogCss } from './ui/share/desktopDialog.styles.js'
import { filtersCss } from './ui/filters/filters.styles.js'
import { activityAndUndoCss } from './ui/card/activityAndUndo.styles.js'
import { cardSectionsCss } from './ui/card/cardSections.styles.js'
import { cardTabsCss } from './ui/card/cardTabs.styles.js'
import { listMenuAndDragCss } from './ui/lists/listMenuAndDrag.styles.js'
import { makeCardCss } from './ui/makeCard.styles.js'

export const CSS = [
  foundationCss,
  headerCss,
  listsCss,
  controlsCss,
  boardStatesCss,
  sheetCss,
  cardContentCss,
  refreshCss,
  cardToolbarCss,
  peopleCss,
  checklistCss,
  chipsCss,
  assigneeCss,
  noticesCss,
  homeCss,
  interactionCss,
  smallScreenCss,
  checkTextAndLightboxCss,
  phoneLayoutCss,
  desktopDialogCss,
  filtersCss,
  activityAndUndoCss,
  cardSectionsCss,
  cardTabsCss,
  listMenuAndDragCss,
  makeCardCss,
].join('')
