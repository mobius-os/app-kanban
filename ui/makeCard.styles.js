// The "Make a card" form a chat draws in its own frame (ui/MakeCard.jsx).
export const makeCardCss = `  /* "Make a card" in a chat (ui/MakeCard.jsx): no card or page padding of its
     own, it sits on the chat's background. Its controls are the kit's. */
  .kb-mc, .kb-mc-form { display: flex; flex-direction: column; gap: 8px; }
  .kb-mc { padding: 3px 2px 4px; color: var(--text); font: 14px/1.4 var(--font); }
  .kb-mc-row { display: flex; flex-wrap: wrap; gap: 8px; }
  .kb-mc-field { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .kb-mc-row .kb-mc-field { flex: 1 1 130px; }
  .kb-mc-label { color: var(--muted); font-size: 12px; font-weight: 600; }
  .kb-mc-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
  .kb-mc-note, .kb-mc-status { margin: 0; color: var(--muted); font-size: 12.5px; }
  .kb-mc-status { color: var(--text); font-size: 14px; }
  .kb-mc-status:empty { margin-bottom: -8px; }
  .kb-mc-status strong { font-weight: 650; }
  .kb-mc-error { color: var(--kb-danger); }
  .kb-mc-hint { flex: 1 1 140px; min-width: 0; }
  .kb-mc-spinner { margin-right: 8px; vertical-align: -2px; }
  .kb-mc-link { padding: 0; border: 0; background: none; color: var(--accent); font: inherit; text-decoration: underline; cursor: pointer; }
`
