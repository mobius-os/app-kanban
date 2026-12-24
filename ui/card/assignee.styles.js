// The assignee trigger and picker.
export const assigneeCss = `  .kb-assignee-picker { position: relative; min-width: 0; margin-top: 8px; }
  .kb-assignee-trigger {
    width: 100%;
    min-height: 44px;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 7px 9px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--bg);
    color: var(--text);
    font: 550 13px/1.2 var(--font);
    text-align: left;
    cursor: pointer;
  }
  .kb-assignee-trigger:disabled { cursor: default; opacity: 1; }
  .kb-assignee-trigger > svg { width: 15px; height: 15px; flex: 0 0 auto; color: var(--muted); }
  .kb-assignee-trigger-label { min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .kb-assignee-trigger-label.is-empty { color: var(--muted); font-weight: 500; }
  .kb-assignee-avatar,
  .kb-assignee-option-icon {
    width: 28px;
    height: 28px;
    flex: 0 0 28px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    font-size: 9px;
    font-weight: 750;
    letter-spacing: -0.01em;
  }
  .kb-assignee-avatar-empty { background: var(--surface-2); color: var(--muted); }
  .kb-assignee-avatar-empty > svg,
  .kb-assignee-option-icon > svg { width: 15px; height: 15px; }
  .kb-assignee-backdrop { position: fixed; inset: 0; z-index: 79; border: 0; background: transparent; cursor: default; }
  .kb-assignee-menu {
    position: fixed;
    z-index: 80;
    width: min(320px, calc(100vw - 32px));
    max-height: min(420px, 58dvh);
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 8px;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: 13px;
    background: var(--surface);
    box-shadow: 0 14px 38px rgba(0,0,0,0.2);
  }
  .kb-assignee-mobile-head { display: none; }
  .kb-assignee-search {
    min-height: 40px;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 10px;
    border-radius: 9px;
    background: var(--surface-2);
    color: var(--muted);
  }
  .kb-assignee-search > svg { width: 17px; height: 17px; flex: 0 0 auto; }
  .kb-assignee-search > input {
    width: 100%;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--text);
    font: 500 13px/1.2 var(--font);
  }
  .kb-assignee-search > input::placeholder { color: var(--muted); opacity: 1; }
  .kb-assignee-search:focus-within { box-shadow: inset 0 0 0 2px var(--focus-edge, color-mix(in srgb, var(--text) 40%, var(--border))); }
  .kb-assignee-options { min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
  .kb-assignee-option {
    width: 100%;
    min-height: 44px;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 6px 8px;
    border: 0;
    border-radius: 9px;
    background: transparent;
    color: var(--text);
    font-family: var(--font);
    text-align: left;
    cursor: pointer;
  }
  .kb-assignee-option > .kb-member-avatar-small { width: 28px; height: 28px; margin-left: 0; border-width: 1px; }
  .kb-assignee-option > svg { width: 17px; height: 17px; flex: 0 0 auto; color: var(--text); }
  .kb-assignee-option-copy { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
  .kb-assignee-option-copy strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 600; }
  .kb-assignee-option-copy small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-size: 11px; }
  .kb-assignee-option-icon { background: var(--surface-2); color: var(--text); }
  .kb-assignee-option:focus-visible,
  .kb-assignee-mobile-head .kb-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .kb-assignee-me { margin-bottom: 4px; border-bottom: 1px solid var(--border); border-radius: 9px 9px 3px 3px; padding-bottom: 10px; }
  .kb-assignee-empty { padding: 18px 10px; color: var(--muted); font-size: 12.5px; text-align: center; }
`
