// The view switch, the Show chip and sheet, and the changed-cards note.
export const filtersCss = `  /* All / Mine / Unassigned: a personal lens on the board, never board data. */
  /* Bubbles (owner's choice, 2026-12-24): they filter the board, so they are not tabs. The chosen one is filled with the text colour. */
  .kb-view-switch {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .kb-view-option {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 36px;
    padding: 0 10px 0 14px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: transparent;
    color: var(--muted);
    font: 600 14px var(--font);
    cursor: pointer;
    transition: color 0.15s, background 0.15s, border-color 0.15s;
  }
  @media (any-pointer: coarse) { .kb-view-option::after { content: ""; position: absolute; inset: -5px 0; } }
  @media (hover: hover) { .kb-view-option:hover { color: var(--text); } }
  .kb-view-option:focus-visible { outline-offset: 2px; }
  .kb-view-option[aria-pressed="true"] { border-color: var(--text); background: var(--text); color: var(--bg); }
  .kb-view-count {
    min-width: 20px;
    padding: 0 6px;
    border-radius: 99px;
    background: color-mix(in srgb, var(--muted) 16%, transparent);
    font-size: 11.5px;
    line-height: 18px;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  /* Purple means you: your cards, and cards changed since you last looked. */
  .kb-view-option.is-you .kb-view-count {
    background: color-mix(in srgb, var(--accent) 16%, transparent);
    color: var(--text);
  }
  .kb-view-option[aria-pressed="true"] .kb-view-count { background: color-mix(in srgb, var(--bg) 14%, transparent); color: inherit; }
  /* Phones show this chip instead of the view switch and filter button; it
     opens both in one sheet. */
  .kb-show-chip { display: none; position: relative; align-items: center; gap: 6px; flex: 0 0 auto; height: 34px; padding: 0 9px 0 12px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); color: var(--text); font: 620 13.5px var(--font); cursor: pointer; }
  .kb-show-chip::after { content: ""; position: absolute; inset: -5px 0; }
  .kb-show-chip > svg { width: 14px; height: 14px; color: var(--muted); }
  .kb-show-count { color: var(--muted); font-variant-numeric: tabular-nums; }
  .kb-show-chip.is-you .kb-show-count { color: var(--text); }
  .kb-show-chip.is-filtered { border-color: color-mix(in srgb, var(--text) 38%, var(--border)); }
  .kb-show-dot { position: absolute; top: -2px; right: -1px; width: 9px; height: 9px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 2px var(--bg); }
  /* Between a phone and a wide window the four views do not fit beside the
     board name and used to slide over it. The header measures its own width,
     not the window's (it may sit in a narrow pane), and when short of room
     shows the single control a phone uses: same four views, one button.
     920px of header is a 960px window less the header's side padding. */
  .kb-board-header { container: kb-header / inline-size; }
  @container kb-header (max-width: 920px) {
    .kb-view-switch { display: none; }
    .kb-show-chip { display: inline-flex; }
    .kb-presence-label { display: none; }
  }
  /* The top padding leaves room for the first option's focus ring. */
  .kb-show-sheet .m-dialog__body { display: flex; flex-direction: column; gap: 12px; padding-top: 4px; }
  .kb-show-sheet .kb-view-switch { display: flex; flex-direction: column; align-items: stretch; gap: 2px; padding: 0; background: transparent; }
  .kb-show-sheet .kb-view-option { justify-content: space-between; min-height: 46px; padding: 0 12px; font-size: 15px; font-weight: 560; }
  .kb-show-sheet .kb-view-option { border-color: transparent; border-radius: 8px; }
  .kb-show-sheet .kb-view-option::after { display: none; }
  .kb-show-sheet .kb-view-option[aria-pressed="true"] { background: var(--sel-fill, var(--surface-2)); color: var(--text); }
  .kb-show-sheet .kb-view-option[aria-pressed="true"]:not(.is-you) .kb-view-count { background: color-mix(in srgb, var(--muted) 24%, transparent); }
  .kb-show-sheet .kb-view-option[aria-pressed="true"].is-you .kb-view-count { background: color-mix(in srgb, var(--accent) 16%, transparent); }
  .kb-show-sheet .kb-filter-input { flex: 0 0 auto; }
  .kb-show-sheet .kb-filter-labels { flex-wrap: wrap; gap: 10px 8px; overflow: visible; }
  .kb-view-note { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 16px; padding: 10px 20px 0; color: var(--muted); font-size: 13px; line-height: 1.4; }
  @media (max-width: 640px) { .kb-view-note { padding-inline: 16px; } }

`
