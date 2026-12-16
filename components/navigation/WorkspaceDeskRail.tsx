import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  INSTITUTIONAL_DESKS,
  InstitutionalDeskId,
  institutionalWorkspaceService,
} from '@/services/system/institutionalWorkspaceService';
import { customFeatureService } from '@/services/system/customFeatureService';
import { soundService } from '@/services/system/soundService';
import { CustomFeatureDefinition, ViewState } from '@/types';

interface WorkspaceDeskRailProps {
  currentView: ViewState;
  isCollapsed: boolean;
  isMobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSwitchView: (view: ViewState, deskHint?: InstitutionalDeskId) => void;
  onOpenOneTerminal: (tab?: 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB') => void;
  onOpenHotkeys: () => void;
}

export const WorkspaceDeskRail: React.FC<WorkspaceDeskRailProps> = ({
  currentView,
  isCollapsed,
  isMobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onSwitchView,
  onOpenOneTerminal,
  onOpenHotkeys,
}) => {
  const [commandInput, setCommandInput] = useState('');
  const [commandFeedback, setCommandFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [pinnedViews, setPinnedViews] = useState<ViewState[]>(() =>
    institutionalWorkspaceService.getPinnedViews()
  );
  const [recentViews, setRecentViews] = useState<ViewState[]>(() =>
    institutionalWorkspaceService.getRecentViews()
  );
  const [isPinnedOpen, setIsPinnedOpen] = useState(true);
  const [isRecentOpen, setIsRecentOpen] = useState(false);
  const [isCustomOpen, setIsCustomOpen] = useState(true);
  const [customFeatures, setCustomFeatures] = useState<CustomFeatureDefinition[]>(() =>
    customFeatureService.getFeatures()
  );
  const [activeCustomId, setActiveCustomId] = useState<string>(() =>
    customFeatureService.getActiveFeatureId()
  );
  const [expandedDesks, setExpandedDesks] = useState<Record<string, boolean>>(() => ({
    CORE_MARKETS: true,
    EXECUTION: true,
    OTC_DEALERS: false,
    DERIVATIVES: false,
    RISK_CLEARING: false,
    QUANT_LAB: false,
  }));

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = institutionalWorkspaceService.subscribe(() => {
      setPinnedViews([...institutionalWorkspaceService.getPinnedViews()]);
      setRecentViews([...institutionalWorkspaceService.getRecentViews()]);
    });
    const unsubCustom = customFeatureService.subscribe(() => {
      setCustomFeatures([...customFeatureService.getFeatures()]);
      setActiveCustomId(customFeatureService.getActiveFeatureId());
    });
    return () => {
      unsub();
      unsubCustom();
    };
  }, []);

  // Auto-expand whichever desk owns the currently active view
  useEffect(() => {
    const owner = INSTITUTIONAL_DESKS.find((d) => d.tools.some((t) => t.id === currentView));
    if (owner) {
      setExpandedDesks((prev) => (prev[owner.id] ? prev : { ...prev, [owner.id]: true }));
    }
  }, [currentView]);

  // '/' focuses the rail command bar when rail is open on desktop
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === '/' && !isInput && !isCollapsed) {
        e.preventDefault();
        inputRef.current?.focus();
        soundService.playClick();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCollapsed]);

  const handleRunCommand = (override?: string) => {
    const raw = (override ?? commandInput).trim();
    if (!raw) return;

    const result = institutionalWorkspaceService.executeBloombergCommand(raw);
    setCommandFeedback({ ok: result.success, msg: result.message });
    if (result.success) {
      setCommandInput('');
      if (result.targetCockpitTab) {
        onOpenOneTerminal(result.targetCockpitTab);
      } else if (result.targetView) {
        onSwitchView(result.targetView);
      } else if (raw.toUpperCase().includes('HELP') || raw.includes('?')) {
        onOpenHotkeys();
      }
      onCloseMobile();
    }

    setTimeout(() => setCommandFeedback(null), 3500);
  };

  const filteredDesks = useMemo(() => {
    const q = commandInput.trim().toLowerCase().replace('<go>', '').trim();
    if (!q) return INSTITUTIONAL_DESKS;
    return INSTITUTIONAL_DESKS.map((desk) => ({
      ...desk,
      tools: desk.tools.filter(
        (t) =>
          t.label.toLowerCase().includes(q) ||
          t.cmd.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
      ),
    })).filter((d) => d.tools.length > 0);
  }, [commandInput]);

  const pinnedItems = useMemo(
    () =>
      pinnedViews
        .map((v) => institutionalWorkspaceService.getToolMeta(v))
        .filter((m): m is NonNullable<typeof m> => Boolean(m)),
    [pinnedViews]
  );

  const recentItems = useMemo(
    () =>
      recentViews
        .filter((v) => v !== currentView)
        .map((v) => institutionalWorkspaceService.getToolMeta(v))
        .filter((m): m is NonNullable<typeof m> => Boolean(m))
        .slice(0, 5),
    [recentViews, currentView]
  );

  const toggleDesk = (id: InstitutionalDeskId) => {
    soundService.playClick();
    setExpandedDesks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderRailContent = (compact: boolean) => (
    <aside
      aria-label="Workspace Desk Navigator"
      className={`h-full flex flex-col bg-surface-elevated border-r border-line-subtle select-none transition-[width,transform,opacity] duration-150 ${
        compact ? 'w-[56px]' : 'w-[260px]'
      }`}
    >
      {/* Top: Command & Tool Filter */}
      {!compact ? (
        <div className="p-3 border-b border-line-subtle shrink-0 space-y-2">
          <div className="relative flex items-center bg-surface-primary border border-line rounded-lg px-2.5 min-h-[38px] focus-within:border-accent transition-colors">
            <i className="fa-solid fa-magnifying-glass text-ink-muted text-[11px] mr-2 shrink-0" aria-hidden="true"></i>
            <input
              ref={inputRef}
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleRunCommand();
                }
              }}
              placeholder="Filter or run <GO>..."
              aria-label="Filter workspace modules or run terminal command"
              className="w-full bg-transparent text-xs text-ink-primary placeholder-ink-muted focus:outline-none font-sans"
            />
            {commandInput ? (
              <button
                type="button"
                onClick={() => handleRunCommand()}
                className="ml-1.5 text-[11px] font-mono font-semibold text-accent hover:underline shrink-0"
                title="Execute command (<GO>)"
              >
                GO
              </button>
            ) : (
              <span className="text-[11px] font-mono text-ink-muted shrink-0">/</span>
            )}
          </div>

          {commandFeedback && (
            <div
              className={`text-[11px] px-2 py-1 rounded border leading-snug ${
                commandFeedback.ok
                  ? 'bg-surface-card border-line text-ink-secondary'
                  : 'bg-rose-950/40 border-rose-800/50 text-rose-300'
              }`}
            >
              {commandFeedback.msg}
            </div>
          )}
        </div>
      ) : (
        <div className="p-2 border-b border-line-subtle flex justify-center shrink-0">
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onToggleCollapse();
            }}
            className="w-10 h-10 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-surface-card flex items-center justify-center transition-colors"
            title="Expand desk navigation ([)"
            aria-label="Expand desk navigation"
          >
            <i className="fa-solid fa-magnifying-glass text-xs"></i>
          </button>
        </div>
      )}

      {/* Middle: Pinned, Recent & 6 Institutional Desks */}
      <nav className="flex-1 overflow-y-auto custom-scrollbar py-2 px-2 space-y-1">
        {compact ? (
          <div className="flex flex-col items-center gap-1.5">
            {INSTITUTIONAL_DESKS.map((desk) => {
              const isDeskActive = desk.tools.some((t) => t.id === currentView);
              return (
                <button
                  key={desk.id}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    institutionalWorkspaceService.setActiveDesk(desk.id);
                    onSwitchView(desk.defaultView, desk.id);
                  }}
                  title={`${desk.name} (${desk.tools.length} modules)`}
                  aria-label={desk.name}
                  className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
                    isDeskActive
                      ? 'bg-accent-soft text-accent border border-accent/30'
                      : 'text-ink-muted hover:text-ink-primary hover:bg-surface-card'
                  }`}
                >
                  <i className={`fa-solid ${desk.icon} text-sm`}></i>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                soundService.playClick();
                onSwitchView(ViewState.CUSTOM_STUDIO, 'CORE_MARKETS');
              }}
              title="Custom Feature Studio (CUSTOM <GO>)"
              aria-label="Custom Feature Studio"
              className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
                currentView === ViewState.CUSTOM_STUDIO
                  ? 'bg-accent-soft text-accent border border-accent/30'
                  : 'text-ink-muted hover:text-ink-primary hover:bg-surface-card'
              }`}
            >
              <i className="fa-solid fa-cubes text-sm"></i>
            </button>
          </div>
        ) : (
          <>
            {/* Pinned Favorites Quick-Jump Strip */}
            {!commandInput.trim() && pinnedItems.length > 0 && (
              <div className="pb-1.5 mb-1 border-b border-line-subtle">
                <button
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setIsPinnedOpen((p) => !p);
                  }}
                  aria-expanded={isPinnedOpen}
                  className="w-full flex items-center justify-between px-2.5 min-h-[34px] rounded-lg text-[11px] font-medium text-ink-muted hover:text-ink-primary transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-star text-[10px] text-accent" aria-hidden="true"></i>
                    <span>Pinned</span>
                  </span>
                  <span className="flex items-center gap-2 font-mono tabular-nums">
                    <span>{pinnedItems.length}</span>
                    <i
                      className={`fa-solid fa-chevron-right text-[9px] transition-transform duration-150 ${
                        isPinnedOpen ? 'rotate-90' : ''
                      }`}
                      aria-hidden="true"
                    ></i>
                  </span>
                </button>

                {isPinnedOpen && (
                  <div className="mt-0.5 space-y-0.5">
                    {pinnedItems.map(({ desk, tool }) => {
                      const isActive = currentView === tool.id;
                      return (
                        <div
                          key={`pin-${tool.id}`}
                          className={`group flex items-center rounded-md transition-colors ${
                            isActive
                              ? 'bg-surface-card border border-line'
                              : 'hover:bg-surface-card/60'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              soundService.playClick();
                              onSwitchView(tool.id, desk.id);
                              onCloseMobile();
                            }}
                            className={`flex-1 min-w-0 flex items-center justify-between pl-2.5 pr-1 min-h-[38px] md:min-h-[32px] text-left ${
                              isActive ? 'text-accent font-semibold' : 'text-ink-secondary hover:text-ink-primary'
                            }`}
                          >
                            <span className="text-xs truncate pr-1.5">{tool.label}</span>
                            <span className="text-[11px] font-mono tabular-nums text-ink-muted shrink-0">
                              {tool.cmd}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundService.playClick();
                              institutionalWorkspaceService.togglePin(tool.id);
                            }}
                            title={`Unpin ${tool.label}`}
                            aria-label={`Unpin ${tool.label}`}
                            className="w-7 h-7 mr-0.5 rounded flex items-center justify-center text-accent/70 hover:text-ink-primary transition-colors shrink-0 opacity-0 group-hover:opacity-100 focus:opacity-100"
                          >
                            <i className="fa-solid fa-xmark text-[10px]" aria-hidden="true"></i>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Recent Modules Quick-Jump Strip */}
            {!commandInput.trim() && recentItems.length > 0 && (
              <div className="pb-1.5 mb-1 border-b border-line-subtle">
                <button
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    setIsRecentOpen((p) => !p);
                  }}
                  aria-expanded={isRecentOpen}
                  className="w-full flex items-center justify-between px-2.5 min-h-[32px] rounded-lg text-[11px] font-medium text-ink-muted hover:text-ink-primary transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-regular fa-clock text-[10px]" aria-hidden="true"></i>
                    <span>Recent</span>
                  </span>
                  <span className="flex items-center gap-2 font-mono tabular-nums">
                    <span>{recentItems.length}</span>
                    <i
                      className={`fa-solid fa-chevron-right text-[9px] transition-transform duration-150 ${
                        isRecentOpen ? 'rotate-90' : ''
                      }`}
                      aria-hidden="true"
                    ></i>
                  </span>
                </button>

                {isRecentOpen && (
                  <div className="mt-0.5 space-y-0.5">
                    {recentItems.map(({ desk, tool }) => (
                      <button
                        key={`rec-${tool.id}`}
                        type="button"
                        onClick={() => {
                          soundService.playClick();
                          onSwitchView(tool.id, desk.id);
                          onCloseMobile();
                        }}
                        className="w-full flex items-center justify-between px-2.5 min-h-[34px] md:min-h-[30px] rounded-md text-left text-ink-muted hover:text-ink-primary hover:bg-surface-card/50 transition-colors"
                      >
                        <span className="text-xs truncate pr-2">{tool.label}</span>
                        <span className="text-[11px] font-mono tabular-nums text-ink-muted shrink-0">
                          {tool.cmd}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* My Custom Features Strip */}
            {(() => {
              const q = commandInput.trim().toLowerCase().replace('<go>', '').trim();
              const visibleCustom = customFeatures.filter((f) => {
                if (q) {
                  return (
                    f.name.toLowerCase().includes(q) ||
                    f.cmd.toLowerCase().includes(q) ||
                    f.subtitle.toLowerCase().includes(q)
                  );
                }
                return f.pinnedToRail;
              });

              return (
                <div className="pb-1.5 mb-1 border-b border-line-subtle">
                  <div className="flex items-center justify-between px-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        setIsCustomOpen((p) => !p);
                      }}
                      aria-expanded={isCustomOpen}
                      className="flex-1 flex items-center justify-between px-1 min-h-[34px] rounded-lg text-[11px] font-medium text-ink-muted hover:text-ink-primary transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <i className="fa-solid fa-cubes text-[10px] text-accent" aria-hidden="true"></i>
                        <span>My Custom Features</span>
                      </span>
                      <span className="flex items-center gap-2 font-mono tabular-nums">
                        <span>{visibleCustom.length}</span>
                        <i
                          className={`fa-solid fa-chevron-right text-[9px] transition-transform duration-150 ${
                            isCustomOpen || q ? 'rotate-90' : ''
                          }`}
                          aria-hidden="true"
                        ></i>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const created = customFeatureService.createFeature({
                          anchorSymbol: institutionalWorkspaceService.getActiveSymbol(),
                        });
                        customFeatureService.setActiveFeatureId(created.id);
                        onSwitchView(ViewState.CUSTOM_STUDIO, 'CORE_MARKETS');
                        onCloseMobile();
                      }}
                      title="Create new custom feature"
                      aria-label="Create new custom feature"
                      className="w-7 h-7 ml-1 rounded flex items-center justify-center text-accent hover:bg-surface-card transition-colors shrink-0"
                    >
                      <i className="fa-solid fa-plus text-[11px]"></i>
                    </button>
                  </div>

                  {(isCustomOpen || q) && (
                    <div className="mt-0.5 space-y-0.5">
                      {visibleCustom.map((cf) => {
                        const isActive =
                          currentView === ViewState.CUSTOM_STUDIO && activeCustomId === cf.id;
                        return (
                          <button
                            key={cf.id}
                            type="button"
                            onClick={() => {
                              soundService.playClick();
                              customFeatureService.setActiveFeatureId(cf.id);
                              onSwitchView(ViewState.CUSTOM_STUDIO, 'CORE_MARKETS');
                              onCloseMobile();
                            }}
                            title={`${cf.subtitle} (${cf.cmd} <GO>)`}
                            className={`w-full flex items-center justify-between px-2.5 min-h-[38px] md:min-h-[32px] rounded-md text-left transition-colors ${
                              isActive
                                ? 'bg-surface-card border border-line text-accent font-semibold'
                                : 'text-ink-secondary hover:text-ink-primary hover:bg-surface-card/60'
                            }`}
                          >
                            <span className="text-xs truncate pr-1.5">{cf.name}</span>
                            <span className="text-[11px] font-mono tabular-nums text-ink-muted shrink-0">
                              {cf.cmd}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          const created = customFeatureService.createFeature({
                            anchorSymbol: institutionalWorkspaceService.getActiveSymbol(),
                          });
                          customFeatureService.setActiveFeatureId(created.id);
                          onSwitchView(ViewState.CUSTOM_STUDIO, 'CORE_MARKETS');
                          onCloseMobile();
                        }}
                        className="w-full flex items-center gap-1.5 px-2.5 min-h-[32px] rounded-md text-left text-[11px] font-medium text-accent hover:bg-surface-card/60 transition-colors"
                      >
                        <i className="fa-solid fa-plus text-[10px]"></i>
                        <span>New Custom Feature</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            {filteredDesks.map((desk) => {
              const isSearching = commandInput.trim().length > 0;
              const isOpen = isSearching || !!expandedDesks[desk.id];
              const hasActiveTool = desk.tools.some((t) => t.id === currentView);

              return (
                <div key={desk.id} className="pb-1">
                  <button
                    type="button"
                    onClick={() => toggleDesk(desk.id)}
                    aria-expanded={isOpen}
                    className={`w-full flex items-center justify-between px-2.5 min-h-[44px] md:min-h-[38px] rounded-lg text-left transition-[color,background-color] duration-150 ${
                      hasActiveTool
                        ? 'text-ink-primary font-semibold'
                        : 'text-ink-secondary hover:text-ink-primary hover:bg-surface-card/60 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <i
                        className={`fa-solid ${desk.icon} text-xs w-4 text-center shrink-0 ${
                          hasActiveTool ? 'text-accent' : 'text-ink-muted'
                        }`}
                        aria-hidden="true"
                      ></i>
                      <span className="text-[13px] truncate">{desk.name}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0 ml-2 text-[11px] font-mono tabular-nums text-ink-muted">
                      <span>{desk.tools.length}</span>
                      <i
                        className={`fa-solid fa-chevron-right text-[9px] transition-transform duration-150 ${
                          isOpen ? 'rotate-90' : ''
                        }`}
                        aria-hidden="true"
                      ></i>
                    </span>
                  </button>

                  {isOpen && (
                    <div className="mt-0.5 ml-3 pl-2.5 border-l border-line-subtle space-y-0.5">
                      {desk.tools.map((tool) => {
                        const isActive = currentView === tool.id;
                        const pinned = pinnedViews.includes(tool.id);
                        return (
                          <div
                            key={tool.id}
                            className={`group flex items-center rounded-md transition-[color,background-color,border-color] duration-150 ${
                              isActive
                                ? 'bg-surface-card border border-line'
                                : 'hover:bg-surface-card/50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                soundService.playClick();
                                onSwitchView(tool.id, desk.id);
                                onCloseMobile();
                              }}
                              title={`${tool.description} (${tool.cmd} <GO>)`}
                              className={`flex-1 min-w-0 flex items-center justify-between pl-2 pr-1 min-h-[44px] md:min-h-[34px] text-left ${
                                isActive
                                  ? 'text-accent font-semibold'
                                  : 'text-ink-muted hover:text-ink-primary'
                              }`}
                            >
                              <span className="text-xs truncate pr-1.5">{tool.label}</span>
                              <span className="text-[11px] font-mono tabular-nums text-ink-muted shrink-0">
                                {tool.cmd}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundService.playClick();
                                institutionalWorkspaceService.togglePin(tool.id);
                              }}
                              title={pinned ? `Unpin ${tool.label}` : `Pin ${tool.label} to favorites`}
                              aria-label={pinned ? `Unpin ${tool.label}` : `Pin ${tool.label}`}
                              className={`w-7 h-7 mr-0.5 rounded flex items-center justify-center shrink-0 transition-colors ${
                                pinned
                                  ? 'text-accent opacity-100'
                                  : 'text-ink-muted hover:text-accent opacity-0 group-hover:opacity-100 focus:opacity-100'
                              }`}
                            >
                              <i
                                className={`${pinned ? 'fa-solid' : 'fa-regular'} fa-star text-[10px]`}
                                aria-hidden="true"
                              ></i>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {filteredDesks.length === 0 && (
              <div className="px-3 py-6 text-center space-y-2">
                <p className="text-xs text-ink-muted">No matching desk modules.</p>
                <button
                  type="button"
                  onClick={() => handleRunCommand()}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Run "{commandInput.toUpperCase()}" as &lt;GO&gt;
                </button>
              </div>
            )}
          </>
        )}
      </nav>

      {/* Footer: Keyboard Reference & Collapse Toggle */}
      <div className="p-2 border-t border-line-subtle shrink-0 flex items-center justify-between gap-1">
        {!compact && (
          <button
            type="button"
            onClick={() => {
              soundService.playClick();
              onOpenHotkeys();
            }}
            className="flex items-center gap-2 px-2.5 min-h-[44px] md:min-h-[36px] rounded-lg text-xs text-ink-muted hover:text-ink-primary hover:bg-surface-card transition-[color,background-color] duration-150 whitespace-nowrap"
          >
            <i className="fa-regular fa-keyboard text-xs" aria-hidden="true"></i>
            <span>Shortcuts</span>
            <span className="text-[11px] font-mono text-ink-muted ml-1">?</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            soundService.playClick();
            onToggleCollapse();
          }}
          className={`${compact ? 'w-full' : ''} flex items-center justify-center px-2.5 min-h-[44px] md:min-h-[36px] rounded-lg text-xs text-ink-muted hover:text-ink-primary hover:bg-surface-card transition-[color,background-color] duration-150`}
          title={compact ? 'Expand workspace rail ([)' : 'Collapse workspace rail ([)'}
          aria-label={compact ? 'Expand workspace rail' : 'Collapse workspace rail'}
        >
          <i className={`fa-solid ${compact ? 'fa-angles-right' : 'fa-angles-left'} text-xs`}></i>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Rail */}
      <div className="hidden md:block shrink-0 h-full">{renderRailContent(isCollapsed)}</div>

      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full animate-drawerSlideIn">{renderRailContent(false)}</div>
        </div>
      )}
    </>
  );
};
