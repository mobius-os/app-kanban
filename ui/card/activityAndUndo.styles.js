// Activity rows and the assignment undo toast.
export const activityAndUndoCss = `  .kb-activity-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .kb-activity-item { display: flex; align-items: flex-start; gap: 10px; padding: 7px 0; font-size: 13.5px; }
  .kb-activity-item + .kb-activity-item { border-top: 1px solid color-mix(in srgb, var(--border) 60%, transparent); }
  .kb-activity-dot { flex: 0 0 8px; width: 8px; height: 8px; margin-top: 6px; border-radius: 50%; background: var(--muted); }
  .kb-activity-item.is-added .kb-activity-dot { background: var(--kb-success); }
  .kb-activity-item.is-removed .kb-activity-dot { background: var(--kb-danger); }
  .kb-activity-item.is-changed .kb-activity-dot { background: var(--accent); }
  .kb-activity-item.is-observed .kb-activity-dot { background: transparent; border: 2px solid var(--kb-warning); }
  .kb-activity-copy { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 1px; overflow-wrap: anywhere; }
  .kb-activity-copy small { color: var(--muted); font-size: 12px; }
  .kb-activity-restore { flex: 0 0 auto; min-height: 36px; padding-inline: 10px; white-space: nowrap; }

  .kb-undo-toast {
    position: fixed;
    left: 50%;
    bottom: max(20px, env(safe-area-inset-bottom));
    z-index: 95;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 14px;
    max-width: calc(100% - 32px);
    padding: 8px 8px 8px 16px;
    border-radius: 12px;
    background: color-mix(in srgb, var(--text) 92%, var(--bg));
    color: var(--bg);
    font-size: 13.5px;
    box-shadow: 0 12px 32px -12px rgba(0, 0, 0, 0.45);
  }
  .kb-undo-toast > span { min-width: 0; overflow-wrap: anywhere; }
  .kb-undo-action {
    flex: 0 0 auto;
    min-height: 36px;
    padding: 0 12px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: color-mix(in srgb, var(--accent) 70%, var(--bg));
    font: 650 13.5px var(--font);
    cursor: pointer;
  }
  .kb-undo-action:hover { background: color-mix(in srgb, var(--bg) 14%, transparent); }
  @keyframes kb-toast-in { from { opacity: 0; transform: translate(-50%, 8px); } }
  @media (prefers-reduced-motion: no-preference) { .kb-undo-toast { animation: kb-toast-in 160ms ease-out; } }

`
