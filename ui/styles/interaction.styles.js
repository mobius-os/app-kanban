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
    .kb-addcard:hover { background-color: var(--hover-wash, var(--surface-2)); color: var(--text); }
    .kb-switcher-row:hover { background: var(--hover-wash, var(--surface-2)); }
    .kb-filter-label-btn:not(.kb-on):hover { color: var(--text); }
    .kb-assignee-trigger:not(:disabled):hover,
    .kb-assignee-option:hover,
    .kb-check-item:hover { background: var(--hover-wash, var(--surface-2)); }
    .kb-addcol:hover { color: var(--text); border-color: var(--muted); background: color-mix(in srgb, var(--surface-2) 52%, transparent); }
    .kb-newtile:hover { color: var(--text); }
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
  .kb-swatch:not(:disabled):active { transform: scale(0.97); }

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
      background: var(--m-menu-fill, var(--surface));
      border: 1px solid var(--m-menu-line, var(--border-light));
      border-radius: var(--m-radius-menu, 12px);
      padding: 12px;
      box-shadow: var(--m-menu-shadow, 0 14px 38px rgba(0, 0, 0, .38));
    }
  }

`
