// Status, warning and offline messages.
export const noticesCss = `  /* Messages between the header and the lists. */
  .kb-notices { flex: 0 0 auto; display: grid; gap: 8px; padding: 8px 20px 0; }
  @media (max-width: 640px) { .kb-notices { padding-inline: 16px; } }
  .kb-notice { font-size: 12.5px; line-height: 1.4; overflow-wrap: anywhere; }
  .kb-error { color: var(--kb-danger); }
  .kb-offline {
    font-size: var(--m-text-secondary, 12px);
    color: var(--muted);
    background: var(--surface-2);
    border-radius: var(--m-radius-pill, 999px);
    padding: 4px 10px;
    flex: 0 0 auto;
  }

`
