// The open card’s toolbar and its delete row.
export const cardToolbarCss = `  .kb-card-toolbar { position: relative; min-height: 44px; display: flex; align-items: center; gap: 8px; }
  .kb-card-sheet .kb-card-toolbar .kb-assignee-picker { flex: 0 0 auto; margin: 0; }
  .kb-card-toolbar .kb-assignee-trigger,
  .kb-label-trigger {
    width: auto;
    max-width: 100%;
    min-height: 40px;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 4px 11px 4px 6px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--bg);
    color: var(--text);
    font: 600 13px/1.2 var(--font);
    cursor: pointer;
  }
  .kb-card-toolbar .kb-assignee-trigger .kb-assignee-avatar { width: 100%; height: 100%; flex-basis: 100%; border: 0; font-size: 14px; }
  .kb-card-toolbar .kb-assignee-trigger { overflow: hidden; }
  .kb-card-toolbar .kb-assignee-trigger:disabled, .kb-label-trigger:disabled { cursor: default; }
  .kb-card-new-label { color: var(--muted); font-size: 14px; font-weight: 600; white-space: nowrap; }
  /* Every card names the list it sits in; one still being created also says "New card". */
  .kb-card-footer { border-top: 1px solid var(--border); padding-top: 16px; }
  .kb-delete-card {
    width: 100%;
    min-height: 48px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
`
