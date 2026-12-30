// The people list in the share sheet.
export const peopleCss = `  .kb-share-sheet .m-dialog__body { display: flex; flex-direction: column; align-items: stretch; }
  .kb-share-sheet .m-dialog__body > .m-btn { align-self: flex-start; }
  .kb-share-notice { margin-top: var(--m-space-3, 12px); }
  .m-section > .kb-share-notice { margin-top: 0; }
  .kb-invite-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
  .kb-people-list { display: flex; flex-direction: column; }
  .kb-person-row + .kb-person-row { border-top: 1px solid var(--border-light); }
  .kb-person-row { min-height: 56px; padding-block: 8px; display: flex; align-items: center; gap: 10px; }
  .kb-person-copy { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 3px; }
  .kb-person-name { min-width: 0; font-size: var(--m-text-body, 14px); font-weight: var(--m-weight-medium, 500); overflow-wrap: anywhere; }
  .kb-person-meta { color: var(--muted); font-size: var(--m-text-secondary, 12px); line-height: var(--m-leading-secondary, 16px); overflow-wrap: anywhere; }
  .kb-person-row > .m-btn { flex: 0 0 auto; }
`
