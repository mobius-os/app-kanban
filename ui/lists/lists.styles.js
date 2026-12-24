// The divider, board, filter bar, lists, card tiles and adding a card.
export const listsCss = `  .kb-divider {
    width: calc(100% - 32px);
    margin: 0 auto;
    border-bottom: 1px solid var(--border);
  }
  .kb-board {
    flex: 1;
    display: flex;
    gap: 20px;
    min-height: 0;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 20px 16px 18px;
    scroll-padding-inline: 16px;
    width: 100%;
    align-items: flex-start;
  }
  .kb-filterbar {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 8px 16px 0;
    flex-wrap: wrap;
  }
  .kb-filter-input { flex: 1 1 220px; min-width: 120px; }
  .kb-filter-label-btn { display: inline-flex; align-items: center; gap: 7px; flex: 0 0 auto; min-height: 36px; padding: 0 14px 0 12px; border: 1px solid var(--border); border-radius: 999px; background: transparent; color: var(--muted); font: 600 14px var(--font); cursor: pointer; position: relative; }
  @media (any-pointer: coarse) { .kb-filter-label-btn::after { content: ""; position: absolute; inset: -5px 0; } }
  .kb-filter-label-btn .kb-filter-dot { width: 10px; height: 10px; }
  .kb-filter-label-btn.kb-on { background: var(--text); border-color: var(--text); color: var(--bg); }
  .kb-field-label { font-size: 12px; font-weight: 600; color: var(--muted); }
  .kb-join-cancel { align-self: flex-start; }
  .kb-load-error { width: min(100% - 32px, 680px); margin: 20px auto; padding: 16px; border: 1px solid var(--border); border-radius: 12px; }
  .kb-load-error h2 { font-size: 18px; margin: 0 0 8px; }
  .kb-load-error p { color: var(--muted); font-size: 14px; line-height: 1.5; }

  .kb-filter-labels { display: flex; align-items: center; gap: 8px; margin: -5px -4px; padding: 5px 4px; overflow-x: auto; flex: 0 1 auto; }
  .kb-filter-label-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .kb-filter-dot { width: 16px; height: 16px; border-radius: 999px; display: block; }
  .kb-filter-dot.kb-none { background: var(--surface-2); border: 1px solid var(--border); position: relative; }
  .kb-col {
    flex: 0 0 auto;
    width: 320px;
    max-height: 100%;
    display: flex;
    flex-direction: column;
    background: color-mix(in srgb, var(--surface) 55%, var(--bg));
    border: 1px solid transparent;
    border-radius: 16px;
  }
  .kb-col.kb-drop { border-color: var(--accent); }
  .kb-col-head {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 10px 6px 14px;
  }
  .kb-col-status { width: 7px; height: 7px; margin-right: 4px; border-radius: 999px; flex: 0 0 auto; }
  .kb-col-name {
    font-size: 14px;
    font-weight: 600;
    border: none;
    background: transparent;
    color: var(--text);
    font-family: var(--font);
    padding: 4px 6px;
    margin: -4px -6px;
    border-radius: 8px;
    flex: 1;
    min-width: 0;
    min-height: 44px;
  }
  .kb-col-name:focus { outline: none; }
  .kb-col-name:focus-visible { outline: 2px solid var(--accent); outline-offset: 0; }
  .kb-count {
    font-size: 12px;
    font-weight: 600;
    color: var(--muted);
    background: var(--surface-2);
    border-radius: 999px;
    padding: 2px 8px;
    min-width: 24px;
    text-align: center;
  }
  .kb-iconbtn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    padding: 4px; /* a 44px tap; the drawn box (hover fill) is the 36px content box */
    border: none;
    border-radius: 10px;
    background: transparent;
    background-clip: content-box;
    color: var(--muted);
    cursor: pointer;
    flex: 0 0 auto;
  }
  .kb-iconbtn > svg { width: 18px; height: 18px; }
  .kb-iconbtn:focus-visible { outline: 2px solid var(--accent); }
  .kb-iconbtn:disabled { opacity: 0.3; cursor: default; background: transparent; }
  .kb-backbtn { margin-left: -8px; }
  .kb-homebtn { margin-left: -8px; }
  .kb-filter-active { color: var(--text); background: var(--sel-fill, var(--surface-2)); }
  .kb-cards {
    flex: 1 1 auto;
    overflow-y: auto;
    padding: 2px 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 8px;
  }
  /* Board cards: the full title, two lines of description, one attachment,
     then the details row. Each part is left out when the card has none. */
  .kb-card {
    position: relative;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    background: var(--surface);
    border: 1px solid color-mix(in srgb, var(--text) 9%, transparent);
    border-radius: 12px;
    padding: 11px 14px 10px;
    cursor: grab;
    touch-action: pan-x pan-y;
    user-select: none;
    -webkit-user-select: none;
    box-shadow: none; /* no resting shadow: the hairline edge defines the card; hover still lifts it */
    transition: box-shadow 120ms ease-out, transform 120ms ease-out;
    min-height: 44px;
  }
  .kb-card:active { cursor: grabbing; }
  .kb-card-open { position: absolute; inset: 0; z-index: 1; width: 100%; border: 0; border-radius: inherit; background: transparent; cursor: pointer; }
  /* Your cards carry a purple edge and a purple ring around your avatar. */
  .kb-card.is-mine::before { content: ""; position: absolute; left: -1px; top: 10px; bottom: 10px; width: 3px; border-radius: 0 3px 3px 0; background: var(--accent); }
  .kb-card.is-mine .kb-avatar { box-shadow: 0 0 0 2px var(--surface), 0 0 0 3.5px var(--accent); }
  /* A card someone else changed since you last looked. */
  .kb-card-new { display: inline-block; width: 7px; height: 7px; margin-right: 6px; border-radius: 50%; background: var(--accent); vertical-align: 1.5px; }
  .kb-card-open:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .kb-card.kb-readonly { cursor: pointer; }
  .kb-card-title { font-size: 14.5px; font-weight: 620; line-height: 1.35; letter-spacing: -0.012em; overflow-wrap: anywhere; pointer-events: none; }
  .kb-card-title.is-placeholder { color: var(--muted); font-weight: 500; }
  .kb-card-notes { margin-top: -4px; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; color: var(--muted); font-size: 12.5px; line-height: 1.45; overflow-wrap: anywhere; pointer-events: none; }
  /* Screenshots are the usual picture, so the crop keeps their top. */
  .kb-card-picture { display: block; width: 100%; height: 120px; object-fit: cover; object-position: top center; border: 1px solid color-mix(in srgb, var(--text) 8%, transparent); border-radius: 8px; background: var(--surface-2); pointer-events: none; }
  .kb-card-file { min-width: 0; display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; background: var(--surface-2); color: var(--muted); font-size: 12.5px; pointer-events: none; }
  .kb-card-file-badge { flex: 0 0 auto; padding: 2px 5px; border-radius: 4px; background: color-mix(in srgb, var(--text) 10%, transparent); color: var(--text); font-size: 10px; font-weight: 750; letter-spacing: 0.02em; }
  .kb-card-file-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .kb-card-title a { position: relative; z-index: 2; pointer-events: auto; color: inherit; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
  /* The clip keeps long chips inside the card; its 4px padding, cancelled by the
     negative margin, leaves room for the "your card" avatar ring without moving anything. */
  .kb-card-meta { min-width: 0; min-height: 30px; margin: -4px; padding: 4px; display: flex; align-items: center; gap: 9px; overflow: hidden; }
  .kb-card-count { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 3px; color: var(--muted); font-size: 11.5px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .kb-card-count > svg { width: 13px; height: 13px; }
  .kb-card-count.is-complete { color: var(--kb-success); }
  /* Unread mentions of you: purple, like everything that means "you". */
  .kb-card-mention { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 3px; padding: 1px 7px 1px 5px; border-radius: 999px; background: var(--kb-accent-fill); color: var(--accent-fg); font-size: 11.5px; font-weight: 700; line-height: 18px; font-variant-numeric: tabular-nums; }
  .kb-card-mention > svg { width: 12px; height: 12px; }
  /* A label is a tinted chip with a dot and, when the board names it, its name. */
  .kb-card-label { min-width: 0; flex: 0 1 auto; display: inline-flex; align-items: center; gap: 5px; padding: 1px 7px 1px 6px; overflow: hidden; border-radius: 6px; background: color-mix(in srgb, var(--kb-lc) 15%, transparent); color: var(--kb-lc); font-size: 11.5px; font-weight: 600; line-height: 18px; white-space: nowrap; text-overflow: ellipsis; }
  .kb-card-label::before { content: ""; width: 6px; height: 6px; flex: 0 0 6px; border-radius: 50%; background: currentColor; }
  .kb-card-label:empty { width: 20px; height: 20px; flex: 0 0 20px; padding: 0; justify-content: center; border-radius: 50%; }
  .kb-card-meta-spacer { flex: 1 1 auto; min-width: 0; }
  .kb-avatar {
    width: 22px;
    height: 22px;
    flex: 0 0 22px;
    border: 0;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 9px;
    line-height: 1;
    font-weight: 750;
    letter-spacing: 0.01em;
  }
  .kb-due { font-size: 11px; font-weight: 600; border-radius: 999px; padding: 3px 7px; }
  .kb-due-overdue { color: var(--kb-danger); background: color-mix(in srgb, var(--danger) 13%, transparent); }
  .kb-due-today { color: var(--kb-warning); background: color-mix(in srgb, var(--kb-warning-base) 14%, transparent); }
  /* Muted text on --surface-2 sits just under 4.5:1 in the light palette; a step toward --text clears it in both. */
  .kb-due-upcoming { color: color-mix(in srgb, var(--muted) 80%, var(--text)); background: var(--surface-2); }
  .kb-card.kb-lifted { opacity: 0.35; }
  .kb-ghost {
    position: fixed;
    z-index: 50;
    pointer-events: none;
    transform: rotate(2.5deg);
    box-shadow: 0 12px 32px rgba(0,0,0,0.25);
    opacity: 0.95;
  }
  .kb-gap {
    border: 1.5px dashed var(--accent);
    border-radius: 12px;
    background: color-mix(in srgb, var(--accent) 8%, transparent);
  }
  .kb-addcard {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 6px 10px 10px;
    border: none;
    background: transparent;
    color: var(--muted);
    font-family: var(--font);
    font-size: 13px;
    font-weight: 500;
    padding: 10px 8px;
    border-radius: 12px;
    cursor: pointer;
    text-align: left;
    min-height: 44px;
  }
  /* A secondary action with a stable home at the base of every column. */
  .kb-addcard {
    width: calc(100% - 20px);
    margin: 8px 10px 12px;
    padding: 10px 11px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: transparent;
    color: var(--muted);
    font-weight: 600;
  }
  @media (hover: hover) { .kb-addcard:hover { border-color: color-mix(in srgb, var(--text) 24%, var(--border)); background: var(--hover-wash, color-mix(in srgb, var(--text) 6%, transparent)); color: var(--text); } }
  .kb-addcard > svg, .kb-addcol > svg, .kb-btn > svg, .kb-newtile > svg { width: 18px; height: 18px; flex: 0 0 auto; }
  .kb-addcard:focus-visible { outline: 2px solid var(--accent); }
  /* Quiet arrows at the board's edges when more lists lie beyond them. */
  .kb-board-edge {
    position: fixed; top: 50%; z-index: 4;
    width: 36px; height: 36px; margin-top: -18px;
    display: grid; place-items: center;
    border: 1px solid var(--border); border-radius: 50%;
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
    color: var(--muted); box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
    cursor: pointer; opacity: 0.85; transition: opacity 0.15s ease, color 0.15s ease;
  }
  .kb-board-edge:hover { opacity: 1; color: var(--text); }
  .kb-board-edge:focus-visible { opacity: 1; outline: 2px solid var(--accent); outline-offset: 2px; }
  .kb-board-edge > svg { width: 18px; height: 18px; }
  .kb-board-edge.is-before { left: 12px; }
  .kb-board-edge.is-after { right: 12px; }
  .kb-empty-add { display: none; align-self: center; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px; border: 1px dashed var(--border); border-radius: 10px; background: transparent; color: var(--muted); font: 600 13.5px var(--font); cursor: pointer; }
  .kb-empty-add > svg { width: 16px; height: 16px; }
`
