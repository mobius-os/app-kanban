// The scrim and the sheet every dialog is built on.
export const sheetCss = `  .kb-scrim {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.6);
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
    background: var(--surface);
    border: 1px solid var(--border);
    border-bottom: none;
    border-radius: 20px 20px 0 0;
    z-index: 61;
    padding: 12px 16px calc(16px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .kb-sheet-grab { width: 40px; height: 4px; border-radius: 2px; background: var(--border); margin: 0 auto; }
  .kb-sheet-row { display: flex; align-items: center; gap: 10px; }
  .kb-sheet-row-between { justify-content: space-between; }
  .kb-inline-field { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .kb-inline-field .kb-input { flex: 1 1 auto; min-width: 0; }
  .kb-inline-field .kb-btn { flex: 0 0 auto; }
  .kb-sheet-done { align-self: flex-end; }
  .kb-sheet h3 { margin: 0; font-size: 13px; font-weight: 600; color: var(--muted); }
`
