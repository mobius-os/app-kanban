// Card tabs, comments, mentions, the save control and the card footer.
export const cardTabsCss = `  /* ---- Card tabs: Home | Comments | Activity (CardTabs + Board's panels) ----
     Every card, new or saved, is one sheet with the same frame: the toolbar and
     tabs stay put and only the open panel scrolls, so neither saving a new
     card nor switching tabs resizes it. */
  /* overflow: clip, not hidden — a hidden box is still a programmatic scroll
     container, so the browser's reveal-the-focused-input scroll (phone keyboard
     opening on the comment composer) shoves the toolbar and tabs out of view
     and strands the sheet mid-scroll. A clipped box cannot scroll; the panels
     below own all scrolling. */
  .kb-card-sheet {
    --kb-card-pad: 22px;
    --kb-card-room: calc(100dvh - clamp(72px, 11dvh, 120px));
    height: auto;
    min-height: min(440px, var(--kb-card-room));
    max-height: min(var(--kb-card-room), 820px);
    overflow: clip;
    padding-bottom: 0;
  }
  .kb-card-sheet > .kb-card-toolbar, .kb-card-sheet > .kb-card-tabs { flex: 0 0 auto; }
  .kb-card-tabs { display: flex; gap: 6px; margin: 4px calc(-1 * var(--kb-card-pad)) 0; padding: 0 var(--kb-card-pad); border-bottom: 1px solid var(--border); }
  .kb-card-tab { position: relative; min-height: 44px; display: inline-flex; align-items: center; gap: 7px; padding: 0 10px; border: 0; background: transparent; color: var(--muted); font: 620 14px/1 var(--font); white-space: nowrap; cursor: pointer; }
  .kb-card-tab:first-child { margin-left: -10px; }
  .kb-card-tab:hover, .kb-card-tab[aria-selected="true"] { color: var(--text); }
  .kb-card-tab:focus-visible { outline-offset: -4px; border-radius: 10px; }
  .kb-card-tab::after { content: ""; position: absolute; left: 10px; right: 10px; bottom: -1px; height: 2px; border-radius: 2px 2px 0 0; background: transparent; transition: background 0.12s ease; }
  .kb-card-tab[aria-selected="true"]::after { background: var(--accent); }
  .kb-card-tab .kb-view-count { font-weight: 650; }
  .kb-card-tab[aria-selected="true"] .kb-view-count { background: color-mix(in srgb, var(--accent) 20%, transparent); color: var(--accent); }
  /* The three panels share one box, as tall as the Home tab: Home stays in
     layout while another tab shows (hidden from sight, not removed), and the
     other two are size-contained, so they fill that box and scroll inside it
     instead of stretching it. A short card therefore ends where its content
     ends, and a long one reaches the sheet's limit and scrolls. */
  .kb-card-sheet > .kb-card-panels { flex: 0 1 auto; min-height: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); margin: 0 calc(-1 * var(--kb-card-pad)); }
  .kb-card-panel { grid-area: 1 / 1; min-height: 0; padding: 16px var(--kb-card-pad) 18px; overflow-y: auto; overscroll-behavior: contain; }
  .kb-card-panel[hidden] { display: block; visibility: hidden; }
  .kb-card-panel:not(.kb-card-panel-home) { contain: size; }
  .kb-card-panel-comments, .kb-card-panel-comments[hidden] { display: flex; flex-direction: column; padding-top: 0; overflow: visible; }
  @media (max-width: 640px) {
    /* A phone's sheet fills the screen, so its panels do too. */
    .kb-card-sheet { --kb-card-pad: 16px; height: calc(100dvh - max(16px, env(safe-area-inset-top))); min-height: 0; max-height: none; }
    .kb-card-sheet > .kb-card-panels { flex: 1 1 auto; }
  }
  .kb-card-comments, .kb-card-activity { min-height: 100%; display: flex; flex-direction: column; }
  .kb-card-comments { flex: 1 1 auto; min-height: 0; }
  .kb-day-break { margin: 4px 0 -2px; display: flex; align-items: center; gap: 10px; color: var(--muted); font-size: 12px; font-weight: 650; }
  .kb-day-break::before, .kb-day-break::after { content: ""; flex: 1 1 auto; height: 1px; background: var(--border); }
  .kb-day-group + .kb-day-group { margin-top: 12px; }
  .kb-day-group > .kb-day-break { margin: 0 0 4px; }
  .kb-tab-empty { flex: 1 1 auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 40px 20px; color: var(--muted); text-align: center; }
  .kb-tab-empty-icon { width: 52px; height: 52px; margin-bottom: 6px; display: grid; place-items: center; border-radius: 16px; background: var(--surface-2); }
  .kb-tab-empty-icon > svg { width: 24px; height: 24px; }
  .kb-tab-empty strong { color: var(--text); font-size: 15px; font-weight: 650; }
  .kb-tab-empty > span:last-child { max-width: 280px; font-size: 13.5px; line-height: 1.45; }
  /* Comments fill the tab above the pinned composer and scroll with no
     visible scrollbar, like everything here. The first comment's auto margin
     keeps a short conversation next to the composer, as in a chat. The top
     fade dissolves a half-scrolled comment instead of slicing its avatar, so
     it is a full avatar tall; the matching padding keeps the rows at the scroll
     ends clear of the fades. */
  .kb-comments-window { flex: 1 1 auto; min-height: 0; padding: 26px 0 22px; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; overscroll-behavior: contain; -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 26px, #000 calc(100% - 22px), transparent 100%); mask-image: linear-gradient(to bottom, transparent 0, #000 26px, #000 calc(100% - 22px), transparent 100%); }
  .kb-comments-window > :first-child { margin-top: auto; }
  .kb-comment { display: flex; align-items: flex-start; gap: 10px; padding-right: 40px; }
  .kb-comment.is-own { justify-content: flex-end; padding: 0 0 0 40px; }
  /* Small avatars overlap in the presence stack (margin-left: -6px); in a
     comment row that pulls them outside the scroll window, which clips them. */
  .kb-comment > .kb-member-avatar-small { margin: 2px 0 0; }
  .kb-comment-body { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; }
  .kb-comment.is-own .kb-comment-body { align-items: flex-end; }
  .kb-comment-head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 3px; }
  .kb-comment-head strong { font-size: 13.5px; font-weight: 650; }
  .kb-comment-head time { color: var(--muted); font-size: 12px; }
  .kb-comment-bubble { max-width: 100%; padding: 8px 12px; border-radius: 4px 14px 14px 14px; background: var(--surface-2); font-size: 14px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
  .kb-comment.is-own .kb-comment-bubble { border-radius: 14px 4px 14px 14px; background: color-mix(in srgb, var(--accent) 13%, var(--surface-2)); }
  .kb-comment-composer { flex: 0 0 auto; display: flex; align-items: flex-end; gap: 8px; margin: 0 calc(-1 * var(--kb-card-pad)); padding: 12px var(--kb-card-pad) 0; border-top: 1px solid var(--border); }
  .kb-comment-field { position: relative; flex: 1 1 auto; min-width: 0; display: flex; }
  .kb-comment-input { flex: 1 1 auto; min-width: 0; min-height: 40px; max-height: 160px; padding: 9px 12px; resize: none; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text); font: inherit; font-size: 14px; line-height: 1.45; }
  .kb-comment-send { min-height: 40px; }
  .kb-mention { color: var(--accent); font-weight: 620; }
  .kb-mention.is-you { padding: 0 4px; border-radius: 5px; background: color-mix(in srgb, var(--accent) 22%, transparent); }
  .kb-comment-bubble.is-for-you { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--accent) 60%, transparent); }
  /* Tall enough for the six members the picker shows at most (6 × 44px rows
     plus padding), so the last name is never cut off behind the hidden
     scrollbar; arrowing still scrolls the selection into view if it must. */
  .kb-mention-menu { position: absolute; bottom: calc(100% + 6px); left: 0; z-index: 30; min-width: 230px; max-width: 100%; max-height: 280px; overflow-y: auto; overscroll-behavior: contain; padding: 4px; display: flex; flex-direction: column; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); box-shadow: 0 12px 32px color-mix(in srgb, var(--text) 14%, transparent); }
  .kb-mention-option { min-height: 44px; padding: 4px 10px; display: flex; align-items: center; gap: 9px; border: 0; border-radius: 8px; background: transparent; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
  .kb-mention-option.is-active, .kb-mention-option:hover { background: var(--surface-2); }
  .kb-mention-option > .kb-member-avatar-small { margin-left: 0; }
  .kb-mention-copy { min-width: 0; display: flex; flex-direction: column; }
  .kb-mention-copy strong { overflow: hidden; font-size: 13.5px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
  .kb-mention-copy small { color: var(--muted); font-size: 12px; }
  /* The toolbar's save control: the button appears only with unsaved text. */
  .kb-save-btn { min-height: 34px; padding-inline: 14px; }
  .kb-saved.kb-saving { opacity: 1; }
  .kb-activity-item.is-change .kb-activity-dot { background: var(--accent); }
  .kb-activity-item.is-assignment .kb-activity-dot { background: var(--kb-success); }
  .kb-activity-copy strong { font-weight: 650; }
  .kb-activity-note { margin: 6px 0 0; color: var(--muted); font-size: 12.5px; line-height: 1.45; }
  .kb-card-sheet .kb-card-footer { display: flex; align-items: center; gap: 12px; padding-top: 12px; border-top: 1px solid var(--border); }
  .kb-card-created { margin-left: auto; color: var(--muted); font-size: 12px; white-space: nowrap; }
  /* Done closes a card you are creating. It takes the place of the created date. */
  .kb-card-sheet .kb-card-done { margin-left: auto; min-height: 40px; padding: 0 18px; }
  .kb-card-sheet .kb-delete-card { width: auto; min-height: 40px; margin-left: -10px; padding: 0 10px; justify-content: flex-start; border: 0; background: transparent; color: var(--kb-danger); }
  .kb-card-sheet .kb-delete-card:hover { background: color-mix(in srgb, var(--kb-danger) 10%, transparent); }
  @media (max-width: 640px) {
    .kb-card-sheet { width: calc(100% - 16px); padding: 10px 16px max(16px, env(safe-area-inset-bottom)); }
    .kb-detail-chip { height: 40px; min-height: 40px; }
    .kb-copy-card-btn { width: 40px; height: 40px; flex-basis: 40px; }
    .kb-attachment-tiles { gap: 6px; }
    /* The heading, the hint and the button do not fit on one phone line: the hint drops under them. */
    .kb-section-line { flex-wrap: wrap; }
    .kb-attach-hint { order: 1; flex-basis: 100%; margin: -2px 0 8px; }
  }

`
