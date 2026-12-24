// Pictures, editable title and description, pull request lines and the card sheet’s size.
export const cardContentCss = `  .kb-image-loading {
    background: linear-gradient(90deg, var(--surface-2) 0%, color-mix(in srgb, var(--muted) 14%, var(--surface-2)) 50%, var(--surface-2) 100%);
    background-size: 200% 100%;
    animation: kb-image-shimmer 1.4s ease-in-out infinite;
  }
  @keyframes kb-image-shimmer { from { background-position: 100% 0; } to { background-position: -100% 0; } }
  @media (prefers-reduced-motion: reduce) { .kb-image-loading { animation: none; } }
  .kb-image-missing { position: relative; }
  .kb-image-missing::after {
    content: 'Unavailable';
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--muted);
    font-size: 11px;
  }
  .kb-attachment-error { margin: 0; color: var(--danger); font-size: 12px; line-height: 1.45; }
  .kb-visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  .kb-field-spaced { margin-top: 8px; }
  .kb-detail-field { position: relative; min-width: 0; flex: 0 0 auto; }
  .kb-editable-field { cursor: text; border-radius: 10px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .kb-editable-field:hover { background: color-mix(in srgb, var(--surface-2) 68%, transparent); }
  .kb-editable-field:focus { outline: 2px solid var(--accent); outline-offset: 2px; }
  .kb-editable-field[data-empty="true"]::before { content: attr(data-placeholder); color: var(--muted); pointer-events: none; }
  .kb-title-display {
    display: block;
    width: 100%;
    min-height: 44px;
    padding: 8px 2px;
    border: 0;
    background: transparent;
    text-align: left;
    font-family: var(--font);
    color: var(--text);
    font-size: 20px;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
  }
  .kb-notes-display {
    flex: 0 0 auto;
    max-height: none;
    min-height: 68px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--surface-2);
    color: var(--text);
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .kb-notes-display a { position: relative; z-index: 2; pointer-events: auto; color: var(--accent); text-decoration: underline; text-underline-offset: 2px; }
  .kb-notes-empty { color: var(--muted); }
  .kb-pr-line { min-height: 44px; display: flex; align-items: center; gap: 10px; }
  .kb-section-line { min-height: 40px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .kb-pr-icon { width: 16px; height: 16px; flex: 0 0 auto; color: var(--muted); }
  .kb-pr-link { flex: 1 1 auto; min-width: 0; min-height: 44px; display: flex; flex-direction: column; justify-content: center; gap: 1px; color: var(--text); text-decoration: none; }
  .kb-pr-name { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; font-weight: 560; }
  .kb-pr-ref { color: var(--muted); font-size: 12px; }
  .kb-pr-link:hover .kb-pr-name { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }
  /* Small icon buttons inside a card section (pull request refresh, add, and
     edit) share one size and one right edge. On touch screens the hit area
     still reaches 44px around the 32px button. */
  .kb-section-head-actions { display: flex; align-items: center; gap: 2px; margin: -6px 0 -6px auto; }
  .kb-iconbtn.kb-section-icon { position: relative; width: 32px; height: 32px; min-height: 32px; flex: 0 0 32px; padding: 0; border-radius: 8px; }
  .kb-iconbtn.kb-section-icon > svg { width: 16px; height: 16px; }
  @media (pointer: coarse) { .kb-iconbtn.kb-section-icon::after { content: ""; position: absolute; inset: -6px; } }
  /* With a mouse, the pencil appears on the line you point at; touch screens always show it. */
  @media (hover: hover) {
    .kb-pr-edit { opacity: 0; transition: opacity 0.15s ease; }
    .kb-pr-line:hover .kb-pr-edit, .kb-pr-edit:focus-visible { opacity: 1; }
  }
  /* The link field and its buttons are one height with one corner radius. */
  .kb-pr-editor { display: flex; align-items: center; gap: 8px; }
  .kb-pr-editor .kb-input { min-width: 0; flex: 1 1 auto; height: 40px; min-height: 40px; padding-block: 0; border-radius: 10px; font-size: 15px; }
  .kb-pr-editor .kb-btn { height: 40px; min-height: 40px; padding: 0 14px; border-radius: 10px; }
  @media (max-width: 640px) {
    .kb-pr-editor .kb-input, .kb-pr-editor .kb-btn { height: 44px; min-height: 44px; }
    .kb-pr-editor .kb-input { font-size: 16px; }
  }
  .kb-pr-status { flex: 0 0 auto; padding: 3px 7px; border-radius: 999px; font-size: 11px; font-weight: 650; }
  .kb-pr-status-open { background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); }
  .kb-pr-status-draft { background: var(--surface-2); color: var(--muted); }
  .kb-pr-status-unknown { border: 1px dashed var(--border); color: var(--muted); }
  .kb-pr-status-merged { background: color-mix(in srgb, var(--green) 18%, transparent); color: var(--kb-success); }
  .kb-pr-status-closed { background: color-mix(in srgb, var(--danger) 14%, transparent); color: var(--danger); }
  .kb-pr-hint { margin: 0; color: var(--muted); font-size: 12px; line-height: 1.4; }
  .kb-card-sheet {
    top: clamp(56px, 9dvh, 104px);
    bottom: auto;
    max-height: calc(100dvh - clamp(72px, 11dvh, 120px));
    border-bottom: 1px solid var(--border);
    border-radius: 20px;
    scroll-behavior: smooth;
    overscroll-behavior: contain;
  }
`
