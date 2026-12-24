// Sheets open as centred dialogs on a desktop.
export const desktopDialogCss = `  /* Desktop: sharing opens as a centred dialog, not a phone sheet. */
  @media (min-width: 641px) {
    .kb-sheet:not(.kb-card-sheet):not(.kb-switcher-panel) {
      top: 50%;
      bottom: auto;
      transform: translate(-50%, -50%);
      border: 1px solid var(--border);
      border-radius: 20px;
      max-height: min(84dvh, 720px);
      padding-bottom: 20px;
      box-shadow: 0 24px 60px -20px rgba(0, 0, 0, 0.55);
    }
    .kb-sheet:not(.kb-card-sheet):not(.kb-switcher-panel) > .kb-sheet-grab { display: none; }
  }
  @media (max-width: 640px) {
    .kb-delete-card { width: 100%; }
  }

`
