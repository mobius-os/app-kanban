// The scrim and the sheet every dialog is built on.
export const sheetCss = `  .kb-scrim {
    position: fixed;
    inset: 0;
    background: var(--m-backdrop, rgba(0, 0, 0, .4));
    z-index: 60;
  }
  .kb-sheet {
    position: fixed;
    left: 50%;
    bottom: 0;
    transform: translateX(-50%);
    width: min(100%, 560px);
    max-height: 84%;
    overflow-y: auto;
    background: var(--m-dialog-fill, var(--surface));
    border: 1px solid var(--m-dialog-line, var(--border));
    border-bottom: none;
    border-radius: var(--m-radius-sheet, 16px) var(--m-radius-sheet, 16px) 0 0;
    z-index: 61;
    padding: 12px 16px calc(16px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .kb-sheet-row { display: flex; align-items: center; gap: 10px; }
  .kb-sheet-row-between { justify-content: space-between; }
  .kb-inline-field { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .kb-inline-field > .m-input { flex: 1 1 auto; min-width: 0; }
  .kb-inline-field > .m-btn { flex: 0 0 auto; }
  .kb-sheet-row > h3 { margin: 0; font-size: var(--m-text-read, 15px); line-height: var(--m-leading-read, 24px); font-weight: var(--m-weight-semibold, 600); }
`
