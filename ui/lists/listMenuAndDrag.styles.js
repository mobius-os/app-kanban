// List menu, folded lists, list drag and the capacity warning.
export const listMenuAndDragCss = `  /* ---- Board: same-size cards, list menu, folded lists, list drag ---- */
  .kb-due.kb-due-tone-soon { color: var(--kb-warning); background: color-mix(in srgb, var(--kb-warning-base) 14%, transparent); }
  .kb-col-head { cursor: grab; user-select: none; }
  .kb-col-head .kb-col-name { cursor: text; }
  .kb-col-menu { margin-left: auto; margin-right: -6px; }
  .kb-menu-trigger { width: 36px; height: 36px; color: var(--muted); }
  .kb-menu-trigger > svg { width: 17px; height: 17px; }
  .kb-menu-button { position: relative; }
  .kb-popover-menu.kb-menu-end:not(.is-sheet) { left: auto; right: 0; min-width: 190px; }
  .kb-popover-menu > button:disabled { opacity: 0.4; cursor: default; background: transparent; }
  .kb-popover-menu > .kb-menu-back { min-height: 40px; gap: 4px; color: var(--muted); font-weight: 600; }
  .kb-popover-menu > .kb-menu-back > svg { margin-left: 0; color: inherit; }
  .kb-col { transition: box-shadow 0.15s ease; }
  .kb-col-dragging { position: relative; z-index: 6; cursor: grabbing; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45), 0 0 0 2px var(--accent); transition: none; }
  .kb-col-drop-before { box-shadow: -8px 0 0 -5px var(--accent); }
  .kb-col-drop-after { box-shadow: 8px 0 0 -5px var(--accent); }
  .kb-col.kb-col-folded { width: 52px; flex: 0 0 52px; align-self: flex-start; padding: 0; }
  .kb-col-unfold { width: 100%; min-height: 160px; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 14px 0; border: 0; border-radius: inherit; background: transparent; color: var(--text); font: 650 14px/1 var(--font); cursor: pointer; }
  .kb-col-unfold:hover { background: color-mix(in srgb, var(--surface-2) 60%, transparent); }
  .kb-col-unfold:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .kb-col-unfold .kb-col-status { margin: 0; }
  .kb-col-folded-name { writing-mode: vertical-rl; white-space: nowrap; letter-spacing: -0.01em; }
  @media (max-width: 640px) {
    .kb-menu-trigger { width: 44px; height: 44px; }
  }

  .kb-capacity-warning { margin: 8px 20px 0; padding: 10px 14px; border: 1px solid color-mix(in srgb, var(--kb-warning) 45%, var(--border)); border-radius: 12px; background: color-mix(in srgb, var(--kb-warning) 10%, transparent); color: var(--text); font-size: 13px; line-height: 1.45; }
  .kb-capacity-warning strong { font-weight: 650; }
  @media (max-width: 640px) { .kb-capacity-warning { margin-inline: 16px; } }
`
