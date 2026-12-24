// The all-boards screen.
export const homeCss = `  /* Boards home */
  .kb-home {
    flex: 1;
    overflow-y: auto;
    max-width: 1100px;
    width: 100%;
    margin: 0 auto;
    padding: 14px 16px 24px;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
    gap: 12px;
    align-content: start;
    align-items: start;
    grid-auto-rows: minmax(112px, auto);
  }
  .kb-board-tile { position: relative; width: 100%; min-height: 112px; height: 100%; }
  .kb-tile {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 12px;
    width: 100%;
    min-height: 112px;
    height: 100%;
    cursor: pointer;
    text-align: left;
    font-family: var(--font);
    color: var(--text);
    transition: border-color 120ms ease-out, background 120ms ease-out, transform 120ms ease-out;
  }
  .kb-tile:focus-visible { outline: 2px solid var(--accent); }
  .kb-tile-title { min-width: 0; font-size: 15px; line-height: 1.3; font-weight: 650; overflow-wrap: anywhere; padding-right: 36px; }
  .kb-tile-meta { min-width: 0; font-size: 12px; line-height: 1.35; color: var(--muted); margin-top: auto; }
  .kb-tile-preview { height: 18px; display: flex; align-items: flex-end; gap: 4px; }
  .kb-tile-bar { width: 5px; min-height: 3px; max-height: 18px; border-radius: 999px; background: var(--muted); opacity: 0.82; }
  .kb-tile-bar[data-status='red'] { background: var(--kb-label-red); }
  .kb-tile-bar[data-status='amber'] { background: var(--kb-label-amber); }
  .kb-tile-bar[data-status='green'] { background: var(--kb-label-green); }
  .kb-tile-bar[data-status='blue'] { background: var(--kb-label-blue); }
  .kb-tile-bar[data-status='purple'] { background: var(--kb-label-purple); }
  .kb-tile-bar[data-status='pink'] { background: var(--kb-label-pink); }
  .kb-tile-del { position: absolute; z-index: 1; top: 4px; right: 4px; width: 44px; height: 44px; border-radius: 9px; }
  .kb-tile-del > svg { width: 16px; height: 16px; }
  .kb-tile-confirm { cursor: default; justify-content: center; }
  .kb-confirm-copy { min-width: 0; font-size: 13.5px; line-height: 1.35; font-weight: 600; overflow-wrap: anywhere; }
  .kb-newtile {
    border-style: dashed;
    border-width: 1.5px;
    background: transparent;
    color: var(--muted);
    align-items: center;
    justify-content: center;
    flex-direction: row;
    gap: 8px;
    font-size: 14px;
    font-weight: 500;
  }
  .kb-invite-tile { cursor: default; border-color: var(--focus-edge, color-mix(in srgb, var(--text) 40%, var(--border))); }
  .kb-invite-tile .kb-tile-title { padding-right: 0; }
  .kb-invite-tile .kb-composer-row { margin-top: auto; }
  .kb-join-tile .kb-tile-title { padding-right: 0; }
  .kb-join-open { cursor: default; gap: 6px; }
  .kb-home-empty {
    grid-column: 1 / -1;
    text-align: center;
    color: var(--muted);
    font-size: 14px;
    padding: 40px 16px 8px;
  }

`
