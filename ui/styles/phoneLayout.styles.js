// The one-list phone layout, reduced motion, filled buttons and late card sheet overrides.
export const phoneLayoutCss = `  @media (max-width: 479px) {
    .kb-col-head { padding-right: 8px; }
  }

  .kb-list-nav, .kb-list-bar { display: none; }
  .kb-clear-filters { flex: 0 0 auto; white-space: nowrap; }
  .kb-home-header { width: min(100%, 1100px); margin-inline: auto; }
  .kb-home-header + .kb-divider { max-width: 1068px; }
  .kb-count { font-variant-numeric: tabular-nums; }
  /* Phones: one header row, then the list tabs, then one list filling the
     screen. The tab of the list in view is that list's header and carries its
     add and menu buttons, so a list has no header or Add card bar of its own. */
  @media (max-width: 640px) {
    .kb-board-header { min-height: 48px; padding: 2px 6px 2px 10px; gap: 4px; flex-wrap: wrap; row-gap: 0; }
    .kb-board-header .kb-homebtn,
    .kb-board-header .kb-view-switch,
    .kb-board-header .kb-filter-toggle,
    .kb-board-header .kb-presence ~ .kb-share-btn { display: none; }
    .kb-switcher-row.kb-switcher-all { display: flex; }
    .kb-board-header .kb-show-chip { display: inline-flex; }
    /* Sync messages take a slim line under the header, only while there is one. */
    .kb-board-header .kb-status-live:not(:empty) { order: 20; flex: 1 0 100%; display: flex; flex-wrap: wrap; gap: 6px; padding: 0 4px 6px; }
    .kb-board-header ~ .kb-divider, .kb-filterbar { display: none; }
    .kb-list-nav { display: flex; gap: 2px; flex: 0 0 auto; overflow-x: auto; }
    .kb-list-jump {
      display: inline-flex; align-items: center; gap: 7px; flex: 0 0 auto;
      min-height: 44px; padding: 0 10px; border: 0; border-bottom: 2px solid transparent;
      border-radius: 0; background: transparent; color: var(--muted);
      font: 600 13.5px/1.3 var(--font); cursor: pointer;
    }
    .kb-list-jump[aria-current="true"] { color: var(--text); border-bottom-color: var(--text); }
    .kb-list-jump[aria-current="true"] .kb-list-jump-count { color: var(--text); }
    .kb-list-jump-name { max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .kb-list-jump-count { color: var(--muted); font-variant-numeric: tabular-nums; }
    .kb-list-bar { display: flex; align-items: center; padding-right: 2px; border-bottom: 1px solid var(--border); }
    /* The fade at the edge says more tabs scroll into view. */
    .kb-list-bar .kb-list-nav {
      flex: 1 1 0; min-width: 0; padding-left: 6px;
      -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 24px), transparent);
      mask-image: linear-gradient(90deg, #000 calc(100% - 24px), transparent);
    }
    /* The list menu's negative margin lines it up in a desktop list header; beside the tabs it would push the row off the screen. */
    .kb-list-bar-menu { flex: none; }
    .kb-list-bar-menu .kb-col-menu { margin: 0; }
    .kb-list-bar-add, .kb-list-bar-menu .kb-menu-trigger { width: 40px; height: 44px; }
    .kb-col:not(.is-renaming) > .kb-col-head { display: none; }
    .kb-col-head { flex-wrap: wrap; }
    .kb-col-name { flex-basis: calc(100% - 180px); }
    .kb-addcard, .kb-board-edge { display: none; }
    /* With no Add card bar, an empty list offers the same action in place. */
    .kb-empty-add { display: inline-flex; }
    /* Choice sheets rise from the bottom, where a thumb reaches, like the menus. */
    .kb-sheet.kb-switcher-panel, .kb-sheet.kb-show-sheet { top: auto; bottom: max(8px, env(safe-area-inset-bottom)); }
    /* Each list spans the screen; the tabs jump between them. */
    .kb-board { gap: 16px; padding: 8px 16px 12px; scroll-padding-inline: 16px; }
    .kb-col { flex: 0 0 auto; width: calc(100vw - 32px); max-width: none; background: transparent; border-radius: 0; }
    .kb-col.kb-col-folded { background: color-mix(in srgb, var(--surface-2) 32%, var(--bg)); border-radius: 14px; }
    .kb-col > .kb-cards { padding: 0 0 8px; gap: 6px; }
    .kb-card { gap: 6px; padding: 10px 12px 9px; }
    .kb-card-title { font-size: 15px; }
    .kb-card-notes { margin-top: -2px; }
    .kb-card-picture { height: 96px; }
    /* A person who is the card's only detail sits beside the title. */
    .kb-card.is-person-only .kb-card-meta { position: absolute; top: 9px; right: 10px; min-height: 0; }
    .kb-card.is-person-only .kb-card-title { padding-right: 30px; }
    .kb-clear-filters { align-self: flex-start; }
  }

  @media (min-width: 1024px) {
    .kb-header { padding-left: 20px; padding-right: 20px; }
    .kb-divider { width: calc(100% - 40px); }
    .kb-board { padding-left: 20px; padding-right: 20px; }
    .kb-filterbar { padding-left: 20px; padding-right: 20px; }
  }

  @media (prefers-reduced-motion: reduce) {
    .kb-mini-spinner { animation: none; }
    .kb-saved, .kb-show-more > svg, .kb-card-tab::after, .kb-section-progress > span { transition: none; }
    .kb-board-enter .kb-col { animation: none; }
    .kb-loading-spinner { animation: none; }
    .kb-board-skeleton-icon,
    .kb-board-skeleton-header-title,
    .kb-board-skeleton-nav-pill,
    .kb-board-skeleton-line,
    .kb-board-skeleton-count,
    .kb-board-skeleton-actions,
    .kb-board-skeleton-dot,
    .kb-board-skeleton-card,
    .kb-board-skeleton-add { animation: none; }
    .kb-card, .kb-tile, .kb-col-actions, .kb-root button { transition: none; }
  }

  /* Board refresh: quieter lanes, clearer cards, safer destructive actions. */

  /* Cards lift on hover only where motion is welcome. */
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    .kb-card:hover { transform: translateY(-1px); border-color: color-mix(in srgb, var(--text) 18%, transparent); box-shadow: 0 8px 20px -8px rgba(0, 0, 0, 0.45); }
  }


  /* Filled buttons use the platform fill roles, which keep their labels at AA contrast. */
  /* Primary is Möbius's neutral filled button: --btn-fill with a bold --text label and a faint edge. */
  .kb-btn-primary, .kb-card-toolbar-done { background: var(--btn-fill, var(--surface-2)); color: var(--text); font-weight: 700; box-shadow: inset 0 0 0 1px var(--btn-edge, color-mix(in srgb, var(--text) 12%, transparent)); }
  /* Darken the legacy danger fill enough for white labels in dark mode too. */
  .kb-btn-danger { background: var(--danger-fill, color-mix(in srgb, var(--danger) 75%, #000)); color: var(--accent-fg); }

  /* Card sheet. */
  .kb-notes-display.kb-notes-empty { min-height: 44px; display: flex; align-items: center; color: var(--muted); }
  .kb-delete-card {
    width: auto;
    min-height: 44px;
    padding-inline: 14px;
    border: 1px solid color-mix(in srgb, var(--kb-danger) 35%, transparent);
    background: transparent;
    color: var(--kb-danger);
  }
  .kb-card-footer { display: flex; }
  .kb-card-delete-confirm { margin: 0; }
  .kb-status-live { display: contents; }

`
