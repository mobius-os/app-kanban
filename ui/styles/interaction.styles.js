// Entry motion, hover and press feedback, and the desktop board switcher.
export const interactionCss = `  @keyframes kb-column-enter {
    from { opacity: 0; transform: translateY(6px); }
  }
  .kb-board-enter .kb-col {
    animation: kb-column-enter 160ms ease-out both;
    animation-delay: calc(var(--kb-col-index, 0) * 25ms);
  }

  @media (hover: hover) and (pointer: fine) {
    .kb-switcher-button:hover,
    .kb-iconbtn:hover,
    .kb-addcard:hover,
    .kb-btn-quiet:hover { background: var(--surface-2); color: var(--text); }
    .kb-switcher-row:hover { background: var(--surface-2); }
    .kb-filter-label-btn:not(.kb-on):hover { color: var(--text); }
    .kb-assignee-trigger:not(:disabled):hover,
    .kb-assignee-option:hover,
    .kb-check-item:hover { background: var(--surface-2); }
    .kb-btn-primary:hover, .kb-card-toolbar-done:hover { background: var(--btn-fill-hover, color-mix(in srgb, var(--surface-2) 88%, var(--text))); }
    .kb-btn-danger:hover { filter: brightness(0.94); }
    .kb-chip:not(:disabled):hover { border-color: color-mix(in srgb, var(--text) 24%, var(--border)); background: var(--surface-2); }
    .kb-addcol:hover { color: var(--text); border-color: var(--muted); background: color-mix(in srgb, var(--surface-2) 52%, transparent); }
    .kb-danger:hover { background: color-mix(in srgb, var(--danger) 12%, transparent); color: var(--kb-danger); }
    .kb-tile:not(.kb-tile-confirm):hover { border-color: color-mix(in srgb, var(--text) 24%, var(--border)); }
    .kb-newtile:hover { color: var(--text); background: color-mix(in srgb, var(--surface-2) 52%, transparent); }
    .kb-card:not(.kb-ghost):not(.kb-lifted):hover {
      transform: translateY(-1px);
      box-shadow: 0 4px 11px rgba(0,0,0,0.13);
    }
  }

  .kb-switcher-button:not(:disabled):active,
  .kb-switcher-row:not(:disabled):active,
  .kb-presence:not(:disabled):active,
  .kb-iconbtn:not(:disabled):active,
  .kb-filter-label-btn:not(:disabled):active,
  .kb-addcard:not(:disabled):active,
  .kb-addcol:not(:disabled):active,
  .kb-btn:not(:disabled):active,
  .kb-chip:not(:disabled):active,
  .kb-swatch:not(:disabled):active { transform: scale(0.97); }
  .kb-tile:not(.kb-tile-confirm):active { transform: scale(0.99); background: var(--surface-2); }

  @media (min-width: 641px) {
    .kb-switcher-scrim { background: transparent; }
    .kb-switcher-panel {
      position: absolute;
      left: 0;
      top: calc(100% + 6px);
      bottom: auto;
      transform: none;
      width: min(360px, calc(100vw - 32px));
      max-height: min(70vh, 520px);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 12px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.18);
    }
    .kb-switcher-panel .kb-sheet-grab { display: none; }
  }

`
