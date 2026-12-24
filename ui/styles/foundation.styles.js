// Reset, colour tokens, the app root, the loading state and focus rings.
export const foundationCss = `
.kb-recovery { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 16px; color: var(--muted); font-size: 12px; }
.kb-recovery .kb-btn { min-height: 44px; }

  * { box-sizing: border-box; }
  /* Like the Möbius shell, Kanban keeps scrollbars out of the interface:
     wheel, trackpad, touch, and keyboard scrolling all still work. A styled
     scrollbar would also make Chromium on Android draw a permanent track. */
  * { scrollbar-width: none; }
  *::-webkit-scrollbar { display: none; }
  ::selection { background: color-mix(in srgb, var(--accent) 28%, transparent); color: var(--text); }
  /* Phone menus render in document.body, outside .kb-root, and need the same colours. */
  /* Label colours are user-picked categories, not theme chrome; they are defined
     on :root too so a label swatch rendered in any portal keeps its colour. */
  :root, .kb-root, .kb-popover-menu.is-sheet {
    /* Pre-role hosts need the text and fill mixes; they may not define warning at all. */
    --kb-accent-fill: var(--accent-fill, color-mix(in srgb, var(--accent) 78%, #000));
    --kb-danger: var(--danger-text, color-mix(in srgb, var(--danger) 55%, var(--text)));
    --kb-warning-base: var(--warning, #d8922f);
    --kb-warning: var(--warning-text, color-mix(in srgb, var(--kb-warning-base) 52%, var(--text)));
    --kb-success: var(--green-text, color-mix(in srgb, var(--green) 55%, var(--text)));
    --kb-label-red: color-mix(in srgb, #ef4444 55%, var(--text));
    --kb-label-amber: color-mix(in srgb, #f59e0b 52%, var(--text));
    --kb-label-green: color-mix(in srgb, #10b981 55%, var(--text));
    --kb-label-blue: color-mix(in srgb, #3b82f6 55%, var(--text));
    --kb-label-purple: color-mix(in srgb, #8b5cf6 55%, var(--text));
    --kb-label-pink: color-mix(in srgb, #ec4899 55%, var(--text));
  }
  .kb-root {
    min-height: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    color: var(--text);
    background: var(--bg);
    font-family: var(--font);
    overflow: hidden;
  }
  .kb-loading {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 24px;
    color: var(--muted);
    font-size: 13px;
    font-weight: 600;
  }
  .kb-loading-spinner {
    width: 22px;
    height: 22px;
    flex: 0 0 auto;
    border: 2px solid color-mix(in srgb, var(--accent) 22%, transparent);
    border-top-color: var(--accent);
    border-radius: 999px;
    animation: kb-loading-spin 700ms linear infinite;
  }
  @keyframes kb-loading-spin { to { transform: rotate(360deg); } }
  .kb-root :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .kb-root button, .kb-root input, .kb-root textarea { -webkit-tap-highlight-color: transparent; }
  .kb-root button { transition: background 120ms ease-out, border-color 120ms ease-out, color 120ms ease-out, transform 120ms ease-out, filter 120ms ease-out; }
`
