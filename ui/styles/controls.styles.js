// Inputs, buttons, in-place confirmations and empty text.
export const controlsCss = `  .kb-input {
    width: 100%;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--bg);
    color: var(--text);
    font-family: var(--font);
    font-size: 14px;
    padding: 10px 12px;
    resize: none;
    min-height: 44px;
  }
  .kb-input::placeholder { color: color-mix(in srgb, var(--text) 70%, var(--bg)); opacity: 1; }
  .kb-input:focus { outline: none; }
  .kb-input:focus-visible { outline: none; border-color: var(--focus-edge, color-mix(in srgb, var(--text) 40%, var(--border))); box-shadow: 0 0 0 1px var(--focus-edge, color-mix(in srgb, var(--text) 40%, var(--border))); }
  .kb-composer-row { display: flex; gap: 8px; }
  .kb-col-confirm {
    margin: 4px 10px 10px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    background: color-mix(in srgb, var(--danger) 9%, var(--surface));
    border: 1px solid color-mix(in srgb, var(--danger) 34%, var(--border));
    border-radius: 12px;
  }
  .kb-col-confirm-copy { font-size: 13px; line-height: 1.45; color: var(--text); }
  .kb-col-confirm-copy strong { font-weight: 650; }
  .kb-col-confirm-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
  .kb-col-confirm-actions .kb-btn-quiet { border-color: var(--border); color: var(--text); }
  /* One button style, Möbius's question-block Submit (owner's choice, 2026-12-24): 36px tall at its natural width, the neutral
     fill with a faint edge; a bare .kb-btn is the outlined secondary. A coarse pointer gets a 44px tap (below). */
  .kb-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: fit-content;
    min-height: var(--card-action-height, 36px);
    padding: 0 var(--card-action-pad, 16px);
    border: 1px solid var(--border);
    border-radius: var(--card-action-radius, 9px);
    background: transparent;
    color: var(--text);
    font: 600 var(--card-action-font, 14px)/1.2 var(--font);
    white-space: nowrap;
    cursor: pointer;
  }
  @media (any-pointer: coarse) { .kb-btn::after { content: ""; position: absolute; inset: -5px 0; } }
  .kb-btn:disabled { opacity: 0.45; cursor: default; }
  .kb-btn-primary { background: var(--btn-fill, var(--surface-2)); border-color: var(--btn-edge, color-mix(in srgb, var(--text) 12%, transparent)); color: var(--text); }
  .kb-btn-quiet { background: transparent; border-color: transparent; color: var(--muted); }
  .kb-btn-danger { background: var(--danger-fill, var(--danger)); border-color: transparent; color: var(--accent-fg); }
  .kb-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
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
