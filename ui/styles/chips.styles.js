// Choice chips and swatches.
export const chipsCss = `  .kb-swatches { display: flex; flex-wrap: wrap; gap: 10px; }
  .kb-chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .kb-chip {
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--text);
    font-family: var(--font);
    font-size: 13px;
    border-radius: 999px;
    padding: 8px 14px;
    cursor: pointer;
    min-height: 44px;
  }
  .kb-chip.kb-on { border-color: var(--focus-edge, color-mix(in srgb, var(--text) 40%, var(--border))); background: var(--sel-fill, var(--surface-2)); color: var(--text); font-weight: 600; }
  .kb-chip:disabled { opacity: 0.55; cursor: default; }
  .kb-chip:focus-visible { outline: 2px solid var(--accent); }
`
