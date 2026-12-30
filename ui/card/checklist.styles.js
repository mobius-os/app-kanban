// Checklist rows.
export const checklistCss = `  .kb-checklist { display: flex; flex-direction: column; gap: 6px; }
  .kb-check-item { display: flex; align-items: center; gap: 6px; min-height: 44px; padding-left: 8px; border-radius: 9px; }
  .kb-check-toggle {
    min-width: 0;
    min-height: 44px;
    flex: 1;
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
    font-size: 13.5px;
    overflow-wrap: anywhere;
  }
  .kb-check-toggle input[type="checkbox"] { width: 18px; height: 18px; flex: 0 0 auto; accent-color: var(--accent-fill, var(--accent)); }
  .kb-check-toggle input[type="checkbox"]:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .kb-check-toggle input[type="checkbox"]:disabled { cursor: default; }
  .kb-check-done { color: var(--muted); text-decoration: line-through; }
  .kb-check-add { display: flex; align-items: center; gap: 8px; }
  .kb-check-add .kb-input { min-height: 36px; padding-block: 7px; }
`
