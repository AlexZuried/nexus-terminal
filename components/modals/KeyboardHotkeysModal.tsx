import React from 'react';

interface KeyboardHotkeysModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const HOTKEY_GROUPS = [
  {
    title: 'Execution & Trading',
    items: [
      { key: 'B', action: 'Set Buy order side' },
      { key: 'S', action: 'Set Sell order side' },
      { key: 'Shift + F', action: 'Panic Flatten all positions & cancel resting orders' },
      { key: '1 - 5', action: 'Quick Cash Size Presets ($100, $500, $1K, $5K, $10K)' },
      { key: 'Enter', action: 'Submit staged limit/market order ticket' },
    ],
  },
  {
    title: 'Order Flow & Chart Tools',
    items: [
      { key: 'V', action: 'Toggle Dynamic Volume Profile (VPVR)' },
      { key: 'O', action: 'Toggle On-Chart Order lines & pills' },
      { key: 'P', action: 'Toggle Visual Risk/Reward Bracket' },
      { key: 'H', action: 'Toggle Liquidity Depth Heatmap' },
      { key: 'Shift + O', action: 'Open Footprint Cluster Delta Inspector' },
    ],
  },
  {
    title: 'Workspace & Ergonomics',
    items: [
      { key: 'Cmd / Ctrl + K', action: 'Open Command Palette & Asset Search' },
      { key: '[', action: 'Collapse / expand Left Desk Rail' },
      { key: 'Z', action: 'Toggle Zen / Fullscreen Mode' },
      { key: 'D', action: 'Toggle Interface Density (Compact vs. Standard)' },
      { key: 'M', action: 'Toggle Audio Synthesizer mute/unmute' },
      { key: '?', action: 'Open this Keyboard Hotkeys HUD' },
      { key: 'Esc', action: 'Dismiss modal / Clear active price crosshair' },
    ],
  },
];

export const KeyboardHotkeysModal: React.FC<KeyboardHotkeysModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-surface-card border border-line rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-line-subtle bg-surface-elevated flex items-center justify-between">
          <div>
            <h2 className="font-display text-ink-primary font-bold text-base tracking-tight">
              Trading Desk Hotkeys & Execution Shortcuts
            </h2>
            <p className="text-ink-muted text-xs mt-0.5">
              Low-latency keyboard controls across charts, tickets, and workspace navigation
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="w-9 h-9 rounded-lg bg-surface-card border border-line hover:border-ink-muted text-ink-muted hover:text-ink-primary flex items-center justify-center transition-colors"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        {/* Hotkey List */}
        <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto custom-scrollbar">
          {HOTKEY_GROUPS.map((group, gIdx) => (
            <div key={gIdx} className="space-y-2">
              <div className="text-[11px] font-mono font-semibold text-accent uppercase tracking-wider">
                {group.title}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {group.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-surface-elevated border border-line-subtle text-xs"
                  >
                    <span className="text-ink-secondary">{item.action}</span>
                    <kbd className="bg-surface-card border border-line px-2 py-0.5 rounded text-ink-primary font-mono text-[11px] font-semibold">
                      {item.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-line-subtle bg-surface-elevated flex items-center justify-between text-xs font-mono text-ink-muted">
          <span>
            Press <kbd className="text-ink-primary font-semibold bg-surface-card border border-line px-1.5 py-0.5 rounded">Esc</kbd> or click outside to dismiss
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 min-h-[34px] bg-surface-card border border-line hover:border-ink-muted text-ink-primary rounded-lg font-sans font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
