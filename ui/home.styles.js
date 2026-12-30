// The all-boards screen.
export const homeCss = `  /* Boards home */
  .kb-home { flex: 1; min-height: 0; overflow-y: auto; }
  .kb-home-offline { margin-bottom: var(--m-space-3, 12px); }
  .kb-board-tile { position: relative; display: flex; min-height: 112px; }
  .kb-tile { width: 100%; min-height: 112px; padding: var(--m-space-3, 12px); }
  .kb-tile-title { min-width: 0; font-size: var(--m-text-read, 15px); line-height: 20px; font-weight: var(--m-weight-semibold, 600); overflow-wrap: anywhere; }
  .kb-board-tile .kb-tile-title { padding-right: 36px; }
  .kb-tile-meta { min-width: 0; font-size: var(--m-text-secondary, 12px); line-height: var(--m-leading-secondary, 16px); color: var(--muted); margin-top: auto; }
  .kb-tile-preview { height: 18px; display: flex; align-items: flex-end; gap: 4px; }
  .kb-tile-bar { width: 5px; min-height: 3px; max-height: 18px; border-radius: 999px; background: var(--muted); opacity: 0.82; }
  .kb-tile-bar[data-status='red'] { background: var(--kb-label-red); }
  .kb-tile-bar[data-status='amber'] { background: var(--kb-label-amber); }
  .kb-tile-bar[data-status='green'] { background: var(--kb-label-green); }
  .kb-tile-bar[data-status='blue'] { background: var(--kb-label-blue); }
  .kb-tile-bar[data-status='purple'] { background: var(--kb-label-purple); }
  .kb-tile-bar[data-status='pink'] { background: var(--kb-label-pink); }
  .m-btn.kb-tile-del { position: absolute; z-index: 1; top: 6px; right: 6px; }
  /* New board and invitations stand apart from the boards you already have. */
  .kb-newtile { flex-direction: row; align-items: center; justify-content: center; border-style: dashed; border-color: var(--border); background: transparent; color: var(--muted); font-size: var(--m-text-body, 14px); font-weight: var(--m-weight-medium, 500); }
  .kb-invite-tile { border-color: var(--focus-edge, color-mix(in srgb, var(--text) 40%, var(--border))); }
  .kb-tile > .kb-composer-row { margin-top: auto; }
`
