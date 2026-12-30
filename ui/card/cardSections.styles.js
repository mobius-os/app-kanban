// The open card’s status pill, details chips, menus, sections and attachments.
export const cardSectionsCss = `  /* ---- Card sheet: status pill, details row, sections (ui/card/) ---- */
  .kb-card-sheet { gap: 0; padding: 14px 22px 18px; width: min(calc(100% - 24px), 600px); }
  .kb-card-sheet.is-dropping { outline: 2px dashed var(--accent); outline-offset: -6px; }
  .kb-card-toolbar { gap: 8px; margin-bottom: 2px; }
  .kb-card-toolbar-spacer { flex: 1 1 auto; }
  .kb-card-close { width: 44px; height: 44px; flex: 0 0 44px; color: var(--muted); }
  .kb-card-close > svg { width: 20px; height: 20px; }
  .kb-saved { min-width: 70px; display: inline-flex; align-items: center; justify-content: flex-end; gap: 4px; color: var(--muted); font-size: 12.5px; font-weight: 600; opacity: 0; transition: opacity 0.25s ease; }
  .kb-saved.is-visible { opacity: 1; }
  .kb-saved > svg { width: 14px; height: 14px; color: var(--kb-success); }
  .kb-status-pill-wrap, .kb-chip-wrap { position: relative; min-width: 0; }
  .kb-status-pill {
    position: relative;
    min-height: var(--m-control-md, 36px);
    max-width: 100%;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px;
    border: 1px solid var(--btn-edge, var(--border));
    border-radius: var(--m-radius-control, 8px);
    background: var(--btn-fill, var(--surface-2));
    color: var(--btn-ink, var(--text));
    font: 600 14px/1 var(--font);
    cursor: pointer;
  }
  .kb-status-pill:hover:not(:disabled), .kb-detail-chip:hover:not(:disabled) { border-color: color-mix(in srgb, var(--text) 26%, var(--border)); }
  .kb-status-pill:disabled, .kb-detail-chip:disabled { cursor: default; }
  .kb-status-pill > svg { width: 15px; height: 15px; color: var(--muted); }
  .kb-status-dot { width: 9px; height: 9px; flex: 0 0 9px; border-radius: 50%; }
  .kb-status-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .kb-popover-menu {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    z-index: 70;
    min-width: 220px;
    max-height: min(60dvh, 420px);
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    padding: 4px;
    border: 1px solid var(--m-menu-line, var(--border-light));
    border-radius: var(--m-radius-menu, 12px);
    background: var(--m-menu-fill, var(--surface));
    color: var(--text);
    box-shadow: var(--m-menu-shadow, 0 14px 38px rgba(0, 0, 0, .38));
  }
  .kb-popover-menu > button { min-height: 36px; flex: 0 0 auto; display: flex; align-items: center; gap: 10px; padding: 0 10px; border: 0; border-radius: var(--m-radius-menu-row, 8px); background: transparent; color: var(--text); font: 400 14px/1.2 var(--font); text-align: left; cursor: pointer; }
  @media (any-pointer: coarse) { .kb-popover-menu > button { min-height: 44px; } }
  .kb-popover-menu > button:hover, .kb-popover-menu > button:focus-visible { background: var(--hover-wash, var(--surface-2)); outline: none; }
  .kb-popover-menu > button > svg { width: 15px; height: 15px; margin-left: auto; color: var(--text); }
  .kb-popover-backdrop { position: fixed; inset: 0; z-index: 89; background: var(--m-backdrop, rgba(0, 0, 0, .4)); }
  .kb-popover-menu.is-sheet { position: fixed; inset: auto 0 0; z-index: 90; min-width: 0; max-height: min(70dvh, 480px); border-width: 1px 0 0; border-radius: var(--m-radius-sheet, 16px) var(--m-radius-sheet, 16px) 0 0; padding: 8px 8px max(8px, env(safe-area-inset-bottom)); font-family: var(--font); }
  .kb-menu-label { flex: 1 1 auto; min-width: 0; }
  .kb-menu-label.is-unnamed { color: var(--muted); }
  .kb-label-names { width: min(300px, calc(100vw - 32px)); }
  .kb-label-name-row { display: flex; align-items: center; gap: 10px; padding: 4px 10px; }
  .kb-label-name-row .kb-chip-swatch { width: 14px; height: 14px; flex: 0 0 14px; border-radius: 4px; }
  .kb-label-name-row .kb-input { min-width: 0; flex: 1 1 auto; min-height: 40px; }
  .kb-label-names-hint { margin: 4px 10px 8px; color: var(--muted); font-size: 12px; line-height: 1.4; }
  .kb-menu-meta { margin-left: auto; color: var(--muted); font-size: 12.5px; }
  .kb-menu-heading { padding: 6px 10px 4px; color: var(--muted); font-size: 13px; font-weight: 620; letter-spacing: -0.005em; }
  .kb-menu-separator { flex: 0 0 auto; height: 1px; margin: 4px 6px; background: var(--border-light, var(--border)); }
  .kb-popover-menu > .kb-menu-danger, .kb-quiet-action.kb-menu-danger { color: var(--kb-danger); }
  .kb-menu-date { min-height: 44px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 10px; color: var(--muted); font-size: 13px; }
  .kb-menu-date input { flex: 0 1 auto; width: auto; max-width: 180px; min-width: 0; height: 36px; padding: 0 8px; border: 1px solid var(--border); border-radius: var(--m-radius-control, 8px); background: var(--surface); color: var(--text); font: 15px var(--font); color-scheme: light dark; }
  /* The title's focus ring reaches 4px below its box; 10px keeps it off the chips. */
  .kb-detail-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 10px 0 16px; }
  .kb-detail-chips > .kb-chip-wrap, .kb-detail-chips .kb-assignee-picker { margin: 0; }
  .kb-detail-chip {
    position: relative;
    height: var(--m-control-sm, 32px);
    min-height: var(--m-control-sm, 32px);
    max-width: 100%;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 0 12px 0 10px;
    border: 1px solid var(--border);
    border-radius: var(--m-radius-control, 8px);
    background: transparent;
    color: var(--text);
    font: 500 13px/1 var(--font);
    white-space: nowrap;
    cursor: pointer;
  }
  /* A thumb gets 44px around the smaller drawn button. */
  @media (any-pointer: coarse) {
    .kb-status-pill::after { content: ""; position: absolute; inset: -5px 0; }
    .kb-detail-chip::after, .kb-copy-card-btn::after { content: ""; position: absolute; inset: -7px 0; }
    .kb-detail-chips { row-gap: 14px; }
  }
  .kb-detail-chip > svg { width: 14px; height: 14px; flex: 0 0 auto; }
  .kb-detail-chip.is-empty { border-style: dashed; background: transparent; color: var(--muted); font-weight: 550; }
  @media (hover: hover) { .kb-detail-chip.is-empty:hover:not(:disabled) { border-color: color-mix(in srgb, var(--text) 24%, var(--border)); color: var(--text); } }
  .kb-assignee-chip { padding-left: 4px; }
  .kb-chip-avatar { width: 22px; height: 22px; flex: 0 0 22px; font-size: 9px; }
  .kb-chip-swatch { width: 11px; height: 11px; flex: 0 0 11px; border-radius: 3px; }
  .kb-due-chip.is-overdue { color: var(--kb-danger); border-color: color-mix(in srgb, var(--kb-danger) 45%, var(--border)); }
  .kb-due-chip.is-soon { color: var(--kb-warning); border-color: color-mix(in srgb, var(--kb-warning) 45%, var(--border)); }
  .kb-copy-card { display: inline-flex; align-items: center; }
  .kb-copy-card-btn { position: relative; width: var(--m-control-sm, 32px); height: var(--m-control-sm, 32px); flex: 0 0 auto; display: inline-grid; place-items: center; padding: 0; border: 1px solid var(--border); border-radius: var(--m-radius-control, 8px); background: transparent; color: var(--muted); cursor: pointer; transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease; }
  .kb-copy-card-btn > svg { width: 15px; height: 15px; }
  .kb-copy-card-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .kb-copy-card-btn:disabled { opacity: 0.45; cursor: default; }
  .kb-copy-card-btn.is-copied { color: var(--kb-success); border-color: color-mix(in srgb, var(--kb-success) 45%, var(--border)); }
  .kb-copy-card-btn.is-failed { color: var(--kb-danger); border-color: color-mix(in srgb, var(--kb-danger) 45%, var(--border)); }
  .kb-copy-card-note { font: 600 12.5px/1 var(--font); white-space: nowrap; }
  .kb-copy-card-note:not(:empty) { margin-left: 8px; }
  .kb-copy-card-note.is-copied { color: var(--kb-success); }
  .kb-copy-card-note.is-failed { color: var(--kb-danger); }
  @keyframes kb-copy-pop { from { transform: scale(0.6); opacity: 0; } }
  @media (hover: hover) and (pointer: fine) {
    .kb-copy-card-btn:not(:disabled):not(.is-copied):not(.is-failed):hover { color: var(--text); border-color: color-mix(in srgb, var(--text) 26%, var(--border)); background: var(--surface-2); }
  }
  @media (prefers-reduced-motion: no-preference) { .kb-copy-card-btn.is-copied > svg { animation: kb-copy-pop 0.22s ease-out; } }
  .kb-section { min-width: 0; display: flex; flex-direction: column; gap: 8px; padding: 14px 0; border-top: 1px solid var(--border); }
  .kb-section-head { min-height: 20px; display: flex; align-items: center; gap: 8px; }
  .kb-section-head h3, .kb-section-line h3 { margin: 0; color: var(--muted); font-size: 14px; font-weight: 620; letter-spacing: -0.005em; }
  .kb-section-count { color: var(--muted); font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .kb-section-progress { flex: 0 1 120px; height: 5px; overflow: hidden; border-radius: 3px; background: var(--surface-2); }
  .kb-section-progress > span { display: block; height: 100%; border-radius: inherit; background: var(--accent); transition: width 0.25s ease; }
  .kb-section-progress.is-done > span { background: var(--kb-success); }
  .kb-section-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; }
  .kb-show-more, .kb-quiet-action { min-height: 36px; display: inline-flex; align-items: center; gap: 5px; padding: 0; border: 0; background: transparent; font: 600 13px/1 var(--font); cursor: pointer; }
  .kb-show-more { color: var(--text); }
  .kb-show-more > svg { width: 14px; height: 14px; transition: transform 0.2s ease; }
  .kb-show-more.is-expanded > svg { transform: rotate(180deg); }
  .kb-quiet-action { color: var(--muted); }
  .kb-quiet-action:hover:not(:disabled) { color: var(--text); }
  .kb-quiet-action:disabled { opacity: 0.5; cursor: default; }
  .kb-quiet-action > svg { width: 14px; height: 14px; }
  .kb-mini-spinner { width: 12px; height: 12px; flex: 0 0 12px; border: 2px solid color-mix(in srgb, var(--muted) 35%, transparent); border-top-color: var(--accent); border-radius: 50%; animation: kb-loading-spin 0.8s linear infinite; }
  .kb-description .kb-notes-display { min-height: 0; margin: 0 -10px; padding: 8px 10px; background: transparent; }
  .kb-description .kb-notes-display.kb-notes-empty, .kb-description .kb-notes-display[data-empty="true"] { color: var(--muted); }
  .kb-notes-display.is-clamped:not(:focus) { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 5; overflow: hidden; padding-block: 0; margin-block: 8px; }
  .kb-notes-conflict { padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--kb-warning) 45%, var(--border)); border-radius: var(--m-radius-card, 12px); background: var(--surface); }
  .kb-notes-conflict p { margin: 0 0 8px; font-size: 13px; line-height: 1.45; }
  .kb-notes-conflict-actions { display: flex; justify-content: flex-end; gap: 8px; }
  .kb-section .kb-checklist { gap: 2px; }
  .kb-check-delete { opacity: 0; transition: opacity 0.15s ease; }
  .kb-check-item:hover .kb-check-delete, .kb-check-delete:focus-visible { opacity: 1; }
  .kb-pr-section { gap: 2px; }
  .kb-attach-hint { margin-left: auto; color: var(--muted); font-size: 12.5px; white-space: nowrap; }
  .kb-attach-notice { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; margin-bottom: 8px; padding: 4px 6px 4px 12px; border-radius: 10px; background: var(--surface-2); color: var(--text); font-size: 13px; line-height: 1.35; }
  .kb-attach-notice > svg { flex: 0 0 auto; width: 15px; height: 15px; color: var(--muted); }
  .kb-attach-notice > span { min-width: 0; flex: 1 1 auto; overflow-wrap: anywhere; }
  .kb-attach-notice .kb-quiet-action { flex: 0 0 auto; min-height: 36px; padding: 0 10px; color: var(--text); text-decoration: underline; text-underline-offset: 3px; }
  .kb-attachment-tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .kb-attachment-tile { position: relative; min-width: 0; margin: 0; }
  .kb-attachment-open { width: 100%; display: flex; flex-direction: column; gap: 6px; padding: 6px; border: 1px solid var(--border-light, var(--border)); border-radius: var(--m-radius-control, 8px); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; }
  .kb-attachment-open:hover { border-color: color-mix(in srgb, var(--text) 26%, var(--border)); }
  .kb-attachment-thumb { width: 100%; height: 64px; display: block; border-radius: 7px; object-fit: cover; background: color-mix(in srgb, var(--surface) 60%, var(--surface-2)); }
  .kb-attachment-file { display: grid; place-items: center; color: var(--muted); font: 700 11px/1 var(--font); letter-spacing: 0.04em; }
  .kb-attachment-open figcaption { overflow: hidden; padding: 0 2px; color: var(--muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
  .kb-attachment-remove { position: absolute; top: 10px; right: 10px; width: 30px; height: 30px; min-height: 30px; background: color-mix(in srgb, var(--surface) 85%, transparent); opacity: 0; transition: opacity 0.15s ease; }
  .kb-attachment-tile:hover .kb-attachment-remove, .kb-attachment-remove:focus-visible { opacity: 1; }
  @media (hover: none) {
    .kb-attachment-remove { opacity: 1; }
    .kb-check-item:not(.is-editing) .kb-check-delete { display: none; }
    .kb-check-item.is-editing .kb-check-delete { opacity: 1; }
    /* A touch screen cannot drop a file, so the hint only offers paste. */
    .kb-attach-hint-drop { display: none; }
  }
`
