// Small-screen sizing of sheets, the card sheet, the assignee picker and the header.
export const smallScreenCss = `  @media (max-width: 640px) {
    .kb-swatches { flex-wrap: nowrap; gap: 4px; overflow-x: auto; padding-block: 2px; }
    .kb-input, .kb-col-name { font-size: 16px; }
    .kb-sheet {
      top: max(8px, env(safe-area-inset-top));
      bottom: auto;
      width: calc(100% - 16px);
      max-height: calc(100dvh - max(16px, env(safe-area-inset-top)));
      border: 1px solid var(--m-dialog-line, var(--border));
      border-radius: var(--m-radius-sheet, 16px);
      padding-bottom: max(16px, env(safe-area-inset-bottom));
      overscroll-behavior: contain;
      scroll-padding-bottom: 96px;
    }
  .kb-card-sheet { gap: 12px; }
    .kb-card-sheet > * { flex: 0 0 auto; min-height: 0; }
    .kb-card-sheet .kb-assignee-picker { margin-top: 6px; }
    .kb-card-sheet .kb-swatches { padding-bottom: 2px; }
    .kb-assignee-backdrop { background: var(--m-backdrop, rgba(0, 0, 0, .4)); }
    .kb-assignee-menu {
      position: fixed;
      inset: auto 0 0;
      width: auto;
      max-height: min(72dvh, 520px);
      z-index: 90;
      border-width: 1px 0 0;
      border-radius: var(--m-radius-sheet, 16px) var(--m-radius-sheet, 16px) 0 0;
      padding: 10px 10px max(10px, env(safe-area-inset-bottom));
    }
    .kb-assignee-mobile-head { min-height: 44px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 2px 2px 8px; }
    .kb-assignee-mobile-head > strong { font-size: var(--m-text-read, 15px); font-weight: var(--m-weight-semibold, 600); }
    .kb-assignee-option { min-height: 48px; }
    .kb-board-header .kb-header-spacer { display: none; }
    .kb-board-header .kb-switcher-wrap { flex: 1 1 0; }
    .kb-presence { padding-inline: 3px; }
    .kb-presence-label { display: none; }
    .kb-switcher-button { width: 100%; max-width: 100%; }
    .kb-filterbar { align-items: stretch; flex-direction: column; gap: 4px; }
    .kb-filter-input { flex-basis: auto; }
    .kb-filter-labels { width: 100%; gap: 6px; padding-block: 4px; }
  }

`
