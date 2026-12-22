// Board header, presence and avatars, titles and the board switcher.
export const headerCss = `  .kb-header {
    flex: 0 0 auto;
    min-height: 64px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px 8px;
    width: 100%;
  }
  .kb-board-header { white-space: nowrap; }
  .kb-header-spacer { flex: 1 1 auto; min-width: 0; }
  .kb-presence {
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    border: none;
    border-radius: 12px;
    padding: 5px 8px;
    background: transparent;
    color: var(--muted);
    font: 600 12px/1 var(--font);
    cursor: pointer;
  }
  .kb-presence-stack { display: inline-flex; align-items: center; padding-left: 6px; }
  .kb-member-avatar {
    position: relative;
    width: 36px;
    height: 36px;
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 2px solid var(--surface);
    border-radius: 999px;
    font-size: 11px;
    font-weight: 750;
    letter-spacing: -0.02em;
  }
  .kb-avatar-photo { width: 100%; height: 100%; object-fit: cover; border-radius: inherit; display: block; }
  .kb-member-avatar-small { width: 30px; height: 30px; margin-left: -6px; font-size: 10px; }
  .kb-presence-dot {
    position: absolute;
    right: -2px;
    bottom: -2px;
    width: 10px;
    height: 10px;
    border: 2px solid var(--surface);
    border-radius: 999px;
    background: var(--green);
  }
  .kb-presence-more {
    width: 30px;
    height: 30px;
    margin-left: -6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 2px solid var(--surface);
    border-radius: 999px;
    background: var(--surface-2);
    color: var(--muted);
    font-size: 10px;
    font-weight: 700;
  }
  .kb-title-wrap { display: flex; flex-direction: column; min-width: 0; flex: 1; }
  .kb-title {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.01em;
    border: none;
    background: transparent;
    color: var(--text);
    font-family: var(--font);
    padding: 2px 4px;
    margin: -2px -4px;
    border-radius: 8px;
    width: 100%;
    min-width: 0;
    min-height: 44px;
  }
  .kb-title:focus { outline: none; }
  .kb-title:focus-visible { outline: 2px solid var(--accent); outline-offset: 0; }
  .kb-title[readonly], .kb-col-name[readonly], .kb-input[readonly] { cursor: default; }
  .kb-title-static { margin: 0; font-size: 17px; line-height: 1.25; font-weight: 700; letter-spacing: -0.01em; }
  .kb-sub { font-size: 12px; line-height: 1.25; color: var(--muted); }
  .kb-home-heading { min-width: 0; flex: 1; display: flex; align-items: baseline; gap: 8px; }
  /* The name gives way before anything is drawn over it: its button shrinks
     with this box and shortens with an ellipsis, down to a readable minimum. */
  .kb-switcher-wrap { position: relative; min-width: 96px; flex: 0 1 auto; }
  .kb-switcher-button {
    min-width: 0;
    min-height: 44px;
    max-width: min(100%, 52vw, 440px);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: none;
    border-radius: 10px;
    padding: 7px 9px;
    background: transparent;
    color: var(--text);
    font-family: var(--font);
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.01em;
    cursor: pointer;
  }
  .kb-switcher-button > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .kb-switcher-button > svg { width: 15px; height: 15px; flex: 0 0 auto; color: var(--muted); }
  .kb-switcher-button:focus-visible { outline: 2px solid var(--accent); outline-offset: 0; }
  .kb-switcher-panel { gap: 10px; }
  .kb-switcher-title { font-size: 16px; font-weight: 650; background: var(--bg); }
  .kb-switcher-rows { display: flex; flex-direction: column; gap: 2px; }
  .kb-switcher-row {
    width: 100%;
    min-height: 52px;
    display: flex;
    align-items: center;
    gap: 10px;
    border: none;
    border-radius: 10px;
    padding: 7px 10px;
    background: transparent;
    color: var(--text);
    font-family: var(--font);
    text-align: left;
    cursor: pointer;
  }
  .kb-switcher-row.kb-current { background: var(--surface-2); }
  .kb-switcher-row.kb-switcher-all { display: none; color: var(--muted); }
  .kb-switcher-row:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .kb-switcher-row > svg { width: 18px; height: 18px; flex: 0 0 auto; color: var(--accent); }
  .kb-switcher-row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .kb-switcher-row-title { font-size: 13.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .kb-switcher-row-meta { display: flex; align-items: center; gap: 7px; font-size: 11.5px; color: var(--muted); }
  .kb-shared-tag { padding: 1px 6px; border-radius: 999px; background: var(--bg); color: var(--muted); }
  .kb-switcher-new { margin-top: 2px; color: var(--muted); }
  .kb-switcher-new > svg { color: currentColor; }
`
