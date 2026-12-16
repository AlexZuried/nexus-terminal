import { ColorTheme, ThemeConfig, SavedWorkspaceLayout } from '../types';

interface SemanticTokenSet {
  elevatedBg: string;
  subtleBg: string;
  borderSubtle: string;
  accentSoft: string;
  textSecondary: string;
  textMuted: string;
}

const SEMANTIC_TOKENS: Record<ColorTheme, SemanticTokenSet> = {
  BINANCE_DARK: {
    elevatedBg: '#11151b',
    subtleBg: '#1d232c',
    borderSubtle: '#1c222b',
    accentSoft: 'rgba(252, 213, 53, 0.12)',
    textSecondary: '#c2cad6',
    textMuted: '#949eae',
  },
  OLED_BLACK: {
    elevatedBg: '#08090b',
    subtleBg: '#16191f',
    borderSubtle: '#161920',
    accentSoft: 'rgba(34, 211, 238, 0.12)',
    textSecondary: '#d1d5db',
    textMuted: '#9ca3af',
  },
  MIDNIGHT_NAVY: {
    elevatedBg: '#0f1626',
    subtleBg: '#1a253b',
    borderSubtle: '#1b263b',
    accentSoft: 'rgba(56, 189, 248, 0.12)',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
  },
  BLOOMBERG_AMBER: {
    elevatedBg: '#121212',
    subtleBg: '#202020',
    borderSubtle: '#1f1f1f',
    accentSoft: 'rgba(245, 158, 11, 0.14)',
    textSecondary: '#d6cfc2',
    textMuted: '#a39e93',
  },
};

export const THEME_CONFIGS: Record<ColorTheme, ThemeConfig> = {
  BINANCE_DARK: {
    id: 'BINANCE_DARK',
    name: 'Exchange Slate',
    subtitle: 'High-contrast graphite canvas with amber intent',
    badge: 'DEFAULT',
    primaryBg: '#0b0e11',
    cardBg: '#161b22',
    accent: '#fcd535',
    accentClass: 'text-[#fcd535]',
    border: '#272e3a',
    text: '#f0f3f7',
    previewGradient: 'from-[#0b0e11] via-[#161b22] to-[#fcd535]/20',
  },
  OLED_BLACK: {
    id: 'OLED_BLACK',
    name: 'OLED Obsidian',
    subtitle: 'True-black matte canvas with cyan accents',
    badge: 'HIGH CONTRAST',
    primaryBg: '#000000',
    cardBg: '#0e1014',
    accent: '#22d3ee',
    accentClass: 'text-[#22d3ee]',
    border: '#22262e',
    text: '#ffffff',
    previewGradient: 'from-[#000000] via-[#0e1014] to-[#22d3ee]/20',
  },
  MIDNIGHT_NAVY: {
    id: 'MIDNIGHT_NAVY',
    name: 'Midnight Navy',
    subtitle: 'Deep oceanic slate with crisp sky highlights',
    badge: 'LOW GLARE',
    primaryBg: '#090e1a',
    cardBg: '#131c2e',
    accent: '#38bdf8',
    accentClass: 'text-[#38bdf8]',
    border: '#26334d',
    text: '#f1f5f9',
    previewGradient: 'from-[#090e1a] via-[#131c2e] to-[#38bdf8]/20',
  },
  BLOOMBERG_AMBER: {
    id: 'BLOOMBERG_AMBER',
    name: 'Terminal Amber',
    subtitle: 'Warm charcoal desk with classic amber contrast',
    badge: 'DESK',
    primaryBg: '#0c0c0c',
    cardBg: '#171717',
    accent: '#f59e0b',
    accentClass: 'text-[#f59e0b]',
    border: '#2c2c2c',
    text: '#faf6eb',
    previewGradient: 'from-[#0c0c0c] via-[#171717] to-[#f59e0b]/20',
  },
};

const THEME_STORAGE_KEY = 'nexus_color_theme';
const LAYOUTS_STORAGE_KEY = 'nexus_saved_layouts';
const ACTIVE_LAYOUT_KEY = 'nexus_active_layout_id';

class ThemeService {
  private currentTheme: ColorTheme = 'BINANCE_DARK';
  private listeners: Set<(theme: ColorTheme) => void> = new Set();

  constructor() {
    this.init();
  }

  public init(): void {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as ColorTheme | null;
      if (saved && THEME_CONFIGS[saved]) {
        this.currentTheme = saved;
      } else {
        this.currentTheme = 'BINANCE_DARK';
      }
      this.applyThemeToDOM(this.currentTheme);
    } catch {
      this.currentTheme = 'BINANCE_DARK';
      this.applyThemeToDOM('BINANCE_DARK');
    }
  }

  public getTheme(): ColorTheme {
    return this.currentTheme;
  }

  public getThemeConfig(theme?: ColorTheme): ThemeConfig {
    return THEME_CONFIGS[theme || this.currentTheme];
  }

  public setTheme(theme: ColorTheme): void {
    if (!THEME_CONFIGS[theme]) return;
    this.currentTheme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // local storage unavailable
    }
    this.applyThemeToDOM(theme);
    this.listeners.forEach((listener) => listener(theme));
  }

  public subscribe(listener: (theme: ColorTheme) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private applyThemeToDOM(theme: ColorTheme): void {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', theme);
    const config = THEME_CONFIGS[theme];
    const extra = SEMANTIC_TOKENS[theme];
    const rootStyle = document.documentElement.style;

    rootStyle.setProperty('--bg-primary', config.primaryBg);
    rootStyle.setProperty('--bg-elevated', extra.elevatedBg);
    rootStyle.setProperty('--bg-card', config.cardBg);
    rootStyle.setProperty('--bg-subtle', extra.subtleBg);
    rootStyle.setProperty('--border-color', config.border);
    rootStyle.setProperty('--border-subtle', extra.borderSubtle);
    rootStyle.setProperty('--accent-color', config.accent);
    rootStyle.setProperty('--accent-soft', extra.accentSoft);
    rootStyle.setProperty('--text-primary', config.text);
    rootStyle.setProperty('--text-secondary', extra.textSecondary);
    rootStyle.setProperty('--text-muted', extra.textMuted);
  }

  // --- Saved Custom Workspace Layouts Engine ---

  public getSavedLayouts(): SavedWorkspaceLayout[] {
    if (typeof window === 'undefined') return [];
    try {
      const data = localStorage.getItem(LAYOUTS_STORAGE_KEY);
      if (!data) return this.getDefaultLayouts();
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : this.getDefaultLayouts();
    } catch {
      return this.getDefaultLayouts();
    }
  }

  public saveLayout(
    layoutData: Omit<SavedWorkspaceLayout, 'id' | 'createdAt' | 'updatedAt'>
  ): SavedWorkspaceLayout {
    const layouts = this.getSavedLayouts();
    const newLayout: SavedWorkspaceLayout = {
      ...layoutData,
      id: `layout_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    layouts.unshift(newLayout);
    try {
      localStorage.setItem(LAYOUTS_STORAGE_KEY, JSON.stringify(layouts));
      this.setActiveLayoutId(newLayout.id);
    } catch (e) {
      console.error('Failed to save layout', e);
    }
    return newLayout;
  }

  public updateLayout(id: string, updates: Partial<SavedWorkspaceLayout>): void {
    const layouts = this.getSavedLayouts();
    const index = layouts.findIndex((l) => l.id === id);
    if (index !== -1) {
      layouts[index] = { ...layouts[index], ...updates, updatedAt: Date.now() };
      try {
        localStorage.setItem(LAYOUTS_STORAGE_KEY, JSON.stringify(layouts));
      } catch (e) {
        console.error('Failed to update layout', e);
      }
    }
  }

  public deleteLayout(id: string): void {
    const layouts = this.getSavedLayouts().filter((l) => l.id !== id);
    try {
      localStorage.setItem(LAYOUTS_STORAGE_KEY, JSON.stringify(layouts));
    } catch (e) {
      console.error('Failed to delete layout', e);
    }
  }

  public getActiveLayoutId(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      return localStorage.getItem(ACTIVE_LAYOUT_KEY);
    } catch {
      return null;
    }
  }

  public setActiveLayoutId(id: string): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(ACTIVE_LAYOUT_KEY, id);
    } catch {
      // storage error
    }
  }

  private getDefaultLayouts(): SavedWorkspaceLayout[] {
    return [
      {
        id: 'default_scalper',
        name: 'High-Frequency DOM Scalper',
        preset: 'SCALPER',
        density: 'COMPACT',
        theme: 'BINANCE_DARK',
        symbol: 'BTCUSDT',
        indicators: { vol: true, ma: false, ema: true, bb: false, rsi: false, macd: false },
        features: {
          volumeProfile: true,
          ordersOnChart: true,
          brackets: true,
          rightPanelMode: 'DOM_LADDER',
        },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: 'default_orderflow',
        name: 'Institutional Order Flow Desk',
        preset: 'ORDER_FLOW',
        density: 'STANDARD',
        theme: 'OLED_BLACK',
        symbol: 'BTCUSDT',
        indicators: { vol: true, ma: false, ema: false, bb: false, rsi: true, macd: false },
        features: {
          volumeProfile: true,
          ordersOnChart: true,
          brackets: true,
          rightPanelMode: 'HEATMAP',
        },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: 'default_analyst',
        name: 'Macro Technical Analyst',
        preset: 'ANALYST',
        density: 'STANDARD',
        theme: 'MIDNIGHT_NAVY',
        symbol: 'ETHUSDT',
        indicators: { vol: true, ma: true, ema: true, bb: true, rsi: true, macd: true },
        features: {
          volumeProfile: true,
          ordersOnChart: false,
          brackets: false,
          rightPanelMode: 'BOOK',
        },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ];
  }
}

export const themeService = new ThemeService();
