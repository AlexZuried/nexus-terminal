import React from 'react';
import { ColorTheme, ThemeConfig } from '@/types';
import { themeService, THEME_CONFIGS } from '@/services/system/themeService';
import { soundService } from '@/services/system/soundService';

interface ThemeMatrixModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: ColorTheme;
  onSelectTheme: (theme: ColorTheme) => void;
}

export const ThemeMatrixModal: React.FC<ThemeMatrixModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  onSelectTheme,
}) => {
  if (!isOpen) return null;

  const themes = Object.values(THEME_CONFIGS);

  const handleApplyTheme = (themeId: ColorTheme) => {
    soundService.playClick();
    themeService.setTheme(themeId);
    onSelectTheme(themeId);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-surface-card border border-line rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Theme palette"
      >
        <div className="px-5 py-4 border-b border-line-subtle flex items-center justify-between bg-surface-elevated">
          <div>
            <h2 className="font-display text-lg font-bold text-ink-primary tracking-tight">
              Theme Palette
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              High-contrast surface themes persisted across all workspaces.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close theme selector"
            className="w-9 h-9 rounded-lg bg-surface-card border border-line hover:border-ink-muted text-ink-muted hover:text-ink-primary flex items-center justify-center transition-colors"
          >
            <i className="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto custom-scrollbar">
          {themes.map((t: ThemeConfig) => {
            const isSelected = currentTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleApplyTheme(t.id)}
                className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'border-accent bg-surface-elevated'
                    : 'border-line bg-surface-primary hover:border-ink-muted'
                }`}
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div>
                    <div className="font-display font-semibold text-ink-primary text-sm">
                      {t.name}
                    </div>
                    <span className="text-xs text-ink-muted block mt-1 leading-snug">
                      {t.subtitle}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-ink-muted shrink-0">
                    {isSelected ? 'Active' : t.badge}
                  </span>
                </div>

                <div className="flex items-center justify-between w-full pt-3 border-t border-line-subtle">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-5 h-5 rounded border border-white/15"
                      style={{ backgroundColor: t.primaryBg }}
                      title="Primary Canvas"
                    />
                    <span
                      className="w-5 h-5 rounded border border-white/15"
                      style={{ backgroundColor: t.cardBg }}
                      title="Card Surface"
                    />
                    <span
                      className="w-5 h-5 rounded border border-white/15"
                      style={{ backgroundColor: t.border }}
                      title="Hairline Border"
                    />
                    <span
                      className="w-5 h-5 rounded border border-white/20"
                      style={{ backgroundColor: t.accent }}
                      title="Primary Accent"
                    />
                  </div>
                  <span className={`text-xs font-medium ${isSelected ? 'text-accent' : 'text-ink-muted'}`}>
                    {isSelected ? 'Selected' : 'Apply'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-5 py-3.5 bg-surface-elevated border-t border-line-subtle flex items-center justify-between text-xs text-ink-muted">
          <span>Applies immediately across charts, tables, and order books.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-accent text-black font-semibold hover:brightness-105 transition-all"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
