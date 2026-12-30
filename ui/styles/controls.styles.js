// In-place confirmations and empty text.
export const controlsCss = `  .kb-composer-row { display: flex; gap: 8px; }
  .kb-col-confirm {
    margin: 4px 10px 10px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    background: var(--surface);
    border: 1px solid color-mix(in srgb, var(--danger) 40%, var(--border));
    border-radius: var(--m-radius-card, 12px);
  }
  /* Focusing a button brings the whole question into view. */
  .kb-card-delete-confirm .m-btn { scroll-margin-bottom: 28px; }
  .kb-col-confirm-copy { font-size: 13px; line-height: 1.45; color: var(--text); }
  .kb-col-confirm-copy strong { font-weight: 650; }
  .kb-col-confirm-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
  .kb-addcol {
    flex: 0 0 auto;
    width: 220px;
    border: 1.5px dashed var(--border);
    border-radius: 16px;
    background: transparent;
    color: var(--muted);
    font-family: var(--font);
    font-size: 14px;
    font-weight: 500;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 18px 12px;
    cursor: pointer;
  }
  .kb-addcol:focus-visible { outline: 2px solid var(--accent); }
  .kb-empty {
    font-size: 12.5px;
    color: var(--muted);
    text-align: center;
    padding: 10px 8px 4px;
  }
  .kb-empty-left { padding: 0; text-align: left; }
`
