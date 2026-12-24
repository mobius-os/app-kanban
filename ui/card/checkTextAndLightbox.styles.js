// Checklist item text and the picture viewer.
export const checkTextAndLightboxCss = `  .kb-check-text { min-width: 0; padding: 4px 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; overflow-wrap: anywhere; cursor: text; }
  .kb-check-text:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px; }
  .kb-check-text a { color: var(--accent); font-weight: 550; text-decoration: none; }
  .kb-check-text a:hover { text-decoration: underline; text-underline-offset: 2px; }
  .kb-check-edit { min-width: 0; min-height: 40px; flex: 1; }
  .kb-lightbox-scrim { z-index: 70; background: rgba(0,0,0,.72); }
  .kb-lightbox { position: fixed; inset: 6vh 6vw; z-index: 71; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; }
  .kb-lightbox-image { max-width: 100%; max-height: 82vh; object-fit: contain; border-radius: 10px; box-shadow: 0 12px 40px rgba(0,0,0,.35); }
  .kb-lightbox-close { align-self: flex-end; }
  .kb-lightbox-caption { color: white; font-size: 12px; }

`
