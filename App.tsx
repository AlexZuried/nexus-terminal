import React, { useState, useEffect } from 'react';
import { CommandPaletteModal } from '@/components/modals/CommandPaletteModal';
import { LoginPage } from '@/components/common/LoginPage';
import { RegisterPage } from '@/components/common/RegisterPage';
import { PreTradeRiskModal } from '@/components/modals/PreTradeRiskModal';
import { ThemeMatrixModal } from '@/components/modals/ThemeMatrixModal';
import { WorkspaceLayoutModal } from '@/components/modals/WorkspaceLayoutModal';
import { PopOutManagerModal } from '@/components/modals/PopOutManagerModal';
import { UserProfileModal } from '@/components/modals/UserProfileModal';
import { HotkeyCheatSheetModal } from '@/components/modals/HotkeyCheatSheetModal';
import { ViewState, UserProfile, ColorTheme, SavedWorkspaceLayout } from '@/types';
import { viewsRegistry } from './config/views';
import { themeService, THEME_CONFIGS } from '@/services/system/themeService';
import { InstitutionalTerminalBar } from '@/components/navigation/InstitutionalTerminalBar';
import { WorkspaceDeskRail } from '@/components/navigation/WorkspaceDeskRail';
import { OptionsVolatilityHub } from '@/components/trading/OptionsVolatilityHub';
import { RatesYieldHub } from '@/components/quant/RatesYieldHub';
import { ExecutionCommandHub } from '@/components/quant/ExecutionCommandHub';
import { OtcLiquidityHub } from '@/components/quant/OtcLiquidityHub';
import { RiskClearingHub } from '@/components/quant/RiskClearingHub';
import { QuantStrategyFoundryHub, QuantFoundryTab } from '@/components/quant/QuantStrategyFoundryHub';
import { FrontierComputeHub, FrontierComputeTab } from '@/components/quant/FrontierComputeHub';
import { institutionalWorkspaceService, InstitutionalDeskId } from '@/services/system/institutionalWorkspaceService';
import { getLastLivePrice } from '@/services/market/binanceService';

const PRO_SUITE_VIEWS: ViewState[] = [
  ViewState.MULTI_CHART,
  ViewState.ALGO_BOTS,
  ViewState.LIQUIDITY_AGGREGATOR,
  ViewState.PORTFOLIO_RISK,
  ViewState.TRADE_ANALYTICS,
  ViewState.STAT_ARB,
  ViewState.SOR_ALGO,
  ViewState.VOL_SURFACE,
  ViewState.PRIME_BROKER,
  ViewState.MARKET_MAKING,
  ViewState.BASIS_ARBITRAGE,
  ViewState.CORRELATION_PCA,
  ViewState.DARK_POOL,
  ViewState.MEV_ARBITRAGE,
  ViewState.STRUCTURED_PRODUCTS,
  ViewState.CLMM_STUDIO,
  ViewState.FIXED_INCOME_IRS,
  ViewState.CDS_XVA_STUDIO,
  ViewState.RWA_REPO_STUDIO,
  ViewState.CLEARING_HOUSE,
  ViewState.ATOMIC_SETTLEMENT,
  ViewState.MPC_CUSTODY,
  ViewState.REAL_TIME_COLLATERAL,
  ViewState.FIX_ORC_ENGINE,
  ViewState.FPGA_ACCELERATION,
  ViewState.BLOOMBERG_EMSX,
  ViewState.BLOOMBERG_PORT,
  ViewState.BLOOMBERG_ALLQ,
  ViewState.BLOOMBERG_MARS,
  ViewState.BLOOMBERG_IB,
  ViewState.MCP_STUDIO,
  ViewState.RL_EXECUTION,
  ViewState.GEN_BACKTEST,
  ViewState.PQC_CLEARING,
  ViewState.QUANTUM_ANNEALING,
  ViewState.NEUROMORPHIC_SNN,
  ViewState.SOVEREIGN_CBDC,
  ViewState.ALADDIN_LIQUIDITY,
  ViewState.MACRO_DATASTREAM,
];

const App: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authView, setAuthView] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [currentView, setCurrentView] = useState<ViewState>(ViewState.WATCH);
  const [selectedSymbol, setSelectedSymbol] = useState<string>('BTCUSDT');
  const [oneTerminalInitialTab, setOneTerminalInitialTab] = useState<'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB'>('DESK');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isHotkeysModalOpen, setIsHotkeysModalOpen] = useState(false);
  const [isRiskModalOpen, setIsRiskModalOpen] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isLayoutModalOpen, setIsLayoutModalOpen] = useState(false);
  const [isPopOutModalOpen, setIsPopOutModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isRailCollapsed, setIsRailCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nexus_rail_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [isMobileRailOpen, setIsMobileRailOpen] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<ColorTheme>(() => themeService.getTheme());

  const handleToggleRail = () => {
    setIsRailCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('nexus_rail_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    themeService.init();
    const unsubTheme = themeService.subscribe((t) => setCurrentTheme(t));
    const unsubWs = institutionalWorkspaceService.subscribe(() => {
      const globSym = institutionalWorkspaceService.getActiveSymbol();
      if (globSym && globSym !== selectedSymbol) {
        setSelectedSymbol(globSym);
      }
      const actView = institutionalWorkspaceService.getActiveView();
      if (actView && actView !== currentView) {
        setCurrentView(actView);
      }
      const cTab = institutionalWorkspaceService.getCockpitTab();
      if (cTab && cTab !== oneTerminalInitialTab) {
        setOneTerminalInitialTab(cTab);
      }
    });
    return () => {
      unsubTheme();
      unsubWs();
    };
  }, [selectedSymbol, currentView, oneTerminalInitialTab]);

  // Global Bloomberg Hotkeys & Ergonomics Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      );

      // '?' opens the Bloomberg Terminal Hotkeys HUD
      if (e.key === '?' && !isInput) {
        e.preventDefault();
        setIsHotkeysModalOpen(prev => !prev);
        return;
      }

      // '[' toggles the left workspace desk rail
      if (e.key === '[' && !isInput && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        handleToggleRail();
        return;
      }

      // '/' opens Command Palette when the rail is collapsed
      if (e.key === '/' && !isInput && isRailCollapsed) {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
        return;
      }

      // Cmd/Ctrl + K opens the Command Palette
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
        return;
      }

      // Bloomberg Cockpit Function Keys (F1 - F5)
      if (!isInput && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (e.key === 'F1') {
          e.preventDefault();
          handleOpenOneTerminal('DESK');
          return;
        }
        if (e.key === 'F2') {
          e.preventDefault();
          handleOpenOneTerminal('EMSX');
          return;
        }
        if (e.key === 'F3') {
          e.preventDefault();
          handleOpenOneTerminal('PORT');
          return;
        }
        if (e.key === 'F4') {
          e.preventDefault();
          handleOpenOneTerminal('ALLQ');
          return;
        }
        if (e.key === 'F5') {
          e.preventDefault();
          handleOpenOneTerminal('MARS');
          return;
        }
        if (e.key === 'F6') {
          e.preventDefault();
          handleSwitchView(ViewState.MCP_STUDIO);
          return;
        }
        if (e.key === 'F7') {
          e.preventDefault();
          handleSwitchView(ViewState.RL_EXECUTION);
          return;
        }
        if (e.key === 'F8') {
          e.preventDefault();
          handleSwitchView(ViewState.GEN_BACKTEST);
          return;
        }
        if (e.key === 'F9') {
          e.preventDefault();
          handleSwitchView(ViewState.PQC_CLEARING);
          return;
        }
        if (e.key === 'F10') {
          e.preventDefault();
          handleSwitchView(ViewState.QUANTUM_ANNEALING);
          return;
        }
        if (e.key === 'F11') {
          e.preventDefault();
          handleSwitchView(ViewState.NEUROMORPHIC_SNN);
          return;
        }
        if (e.key === 'F12') {
          e.preventDefault();
          handleSwitchView(ViewState.SOVEREIGN_CBDC);
          return;
        }
      }

      // Alt + number/letter shortcuts for market modes
      if (!isInput && e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === '1') {
          e.preventDefault();
          handleSwitchView(ViewState.SPOT, 'CORE_MARKETS');
          return;
        }
        if (e.key === '2') {
          e.preventDefault();
          handleSwitchView(ViewState.FUTURES, 'CORE_MARKETS');
          return;
        }
        if (e.key === '3') {
          e.preventDefault();
          handleSwitchView(ViewState.OPTIONS, 'DERIVATIVES');
          return;
        }
        if (e.key === '0' || e.key.toLowerCase() === 'w') {
          e.preventDefault();
          handleSwitchView(ViewState.WATCH, 'CORE_MARKETS');
          return;
        }
        if (e.key.toLowerCase() === 't') {
          e.preventDefault();
          handleOpenOneTerminal('DESK');
          return;
        }
        if (e.key.toLowerCase() === 'i') {
          e.preventDefault();
          handleOpenOneTerminal('IB');
          return;
        }
        if (e.key.toLowerCase() === 'm') {
          e.preventDefault();
          handleSwitchView(ViewState.MCP_STUDIO);
          return;
        }
        if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          handleSwitchView(ViewState.RL_EXECUTION);
          return;
        }
        if (e.key.toLowerCase() === 'b') {
          e.preventDefault();
          handleSwitchView(ViewState.GEN_BACKTEST);
          return;
        }
        if (e.key.toLowerCase() === 'q') {
          e.preventDefault();
          handleSwitchView(ViewState.PQC_CLEARING);
          return;
        }
        if (e.key.toLowerCase() === 'u') {
          e.preventDefault();
          handleSwitchView(ViewState.QUANTUM_ANNEALING);
          return;
        }
        if (e.key.toLowerCase() === 'n') {
          e.preventDefault();
          handleSwitchView(ViewState.NEUROMORPHIC_SNN);
          return;
        }
        if (e.key.toLowerCase() === 'c') {
          e.preventDefault();
          handleSwitchView(ViewState.SOVEREIGN_CBDC);
          return;
        }
      }

      // Escape closes open overlays
      if (e.key === 'Escape') {
        if (isHotkeysModalOpen) setIsHotkeysModalOpen(false);
        if (isCommandPaletteOpen) setIsCommandPaletteOpen(false);
        if (isRiskModalOpen) setIsRiskModalOpen(false);
        if (isThemeModalOpen) setIsThemeModalOpen(false);
        if (isLayoutModalOpen) setIsLayoutModalOpen(false);
        if (isPopOutModalOpen) setIsPopOutModalOpen(false);
        if (isProfileModalOpen) setIsProfileModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isHotkeysModalOpen,
    isCommandPaletteOpen,
    isRiskModalOpen,
    isThemeModalOpen,
    isLayoutModalOpen,
    isPopOutModalOpen,
    isProfileModalOpen,
    isRailCollapsed,
  ]);

  const handleApplyLayout = (layout: SavedWorkspaceLayout) => {
    if (layout.symbol) {
      setSelectedSymbol(layout.symbol);
      institutionalWorkspaceService.setActiveSymbol(layout.symbol, false);
    }
    if (layout.theme) themeService.setTheme(layout.theme);
    institutionalWorkspaceService.setActiveView(ViewState.SPOT, 'CORE_MARKETS');
    setCurrentView(ViewState.SPOT);
    setIsLayoutModalOpen(false);
  };

  const handleSelectSymbol = (symbol: string) => {
    setSelectedSymbol(symbol);
    institutionalWorkspaceService.setActiveSymbol(symbol, false);
    institutionalWorkspaceService.setActiveView(ViewState.SPOT, 'CORE_MARKETS');
    setCurrentView(ViewState.SPOT);
  };

  const handleSelectFuturesSymbol = (symbol: string) => {
    setSelectedSymbol(symbol);
    institutionalWorkspaceService.setActiveSymbol(symbol, false);
    institutionalWorkspaceService.setActiveView(ViewState.FUTURES, 'CORE_MARKETS');
    setCurrentView(ViewState.FUTURES);
  };

  const handleBackToWatch = () => {
    institutionalWorkspaceService.setActiveView(ViewState.WATCH, 'CORE_MARKETS');
    setCurrentView(ViewState.WATCH);
  };

  const handleOpenOneTerminal = (tab: 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB' = 'DESK') => {
    setOneTerminalInitialTab(tab);
    institutionalWorkspaceService.setCockpitTab(tab);
    setCurrentView(ViewState.ONE_TERMINAL);
  };

  const handleSwitchView = (view: ViewState, deskHint?: InstitutionalDeskId) => {
    if (view === ViewState.BLOOMBERG_EMSX) {
      handleOpenOneTerminal('EMSX');
    } else if (view === ViewState.BLOOMBERG_PORT) {
      handleOpenOneTerminal('PORT');
    } else if (view === ViewState.BLOOMBERG_ALLQ) {
      handleOpenOneTerminal('ALLQ');
    } else if (view === ViewState.BLOOMBERG_MARS) {
      handleOpenOneTerminal('MARS');
    } else if (view === ViewState.BLOOMBERG_IB) {
      handleOpenOneTerminal('IB');
    } else {
      institutionalWorkspaceService.setActiveView(view, deskHint);
      setCurrentView(view);
    }
  };

  const handleLoginSuccess = (profile?: UserProfile) => {
    if (profile) {
      setUser(profile);
    } else {
      setUser({ name: 'Nexus Trader', email: 'guest@nexus.com' });
    }
    setIsLoggedIn(true);
  };

  const renderContent = () => {
    const activeView = viewsRegistry.find(v => v.id === currentView) || viewsRegistry[0];
    const Component = activeView.component;

    const navigateWithSymbol = (v: ViewState, sym?: string) => {
      if (sym) {
        setSelectedSymbol(sym);
        institutionalWorkspaceService.setActiveSymbol(sym, false);
      }
      handleSwitchView(v);
    };

    if (activeView.id === ViewState.WATCH) {
        return (
          <Component 
            onSelectSymbol={handleSelectSymbol} 
            onSelectFuturesSymbol={handleSelectFuturesSymbol}
            onNavigateToView={navigateWithSymbol}
          />
        );
    }
    if (activeView.id === ViewState.SPOT) {
        return (
          <Component 
            symbol={selectedSymbol || 'BTCUSDT'} 
            onBack={handleBackToWatch} 
            onSymbolChange={handleSelectSymbol}
            onSwitchMarketMode={(mode: 'SPOT' | 'FUTURES') =>
              handleSwitchView(mode === 'SPOT' ? ViewState.SPOT : ViewState.FUTURES, 'CORE_MARKETS')
            }
            onNavigateToView={navigateWithSymbol}
          />
        );
    }
    if (activeView.id === ViewState.FUTURES) {
        return (
          <Component 
            symbol={selectedSymbol || 'BTCUSDT'} 
            onBack={handleBackToWatch} 
            onSymbolChange={handleSelectFuturesSymbol}
            onSwitchMarketMode={(mode: 'SPOT' | 'FUTURES') =>
              handleSwitchView(mode === 'SPOT' ? ViewState.SPOT : ViewState.FUTURES, 'CORE_MARKETS')
            }
            onNavigateToView={navigateWithSymbol}
          />
        );
    }
    if (
      activeView.id === ViewState.OPTIONS ||
      activeView.id === ViewState.VOL_SURFACE ||
      activeView.id === ViewState.DERIVATIVES_INTEL
    ) {
        const initialTab =
          activeView.id === ViewState.VOL_SURFACE
            ? 'VOL_SURFACE'
            : activeView.id === ViewState.DERIVATIVES_INTEL
            ? 'DERIVATIVES_INTEL'
            : 'CHAIN';
        return (
          <OptionsVolatilityHub
            initialTab={initialTab}
            selectedSymbol={selectedSymbol || 'BTCUSDT'}
            onSelectSymbol={handleSelectSymbol}
            onBackToTrade={handleBackToWatch}
            onOpenOneTerminal={() => handleOpenOneTerminal('DESK')}
            onOpenRatesYieldHub={() => handleSwitchView(ViewState.FIXED_INCOME_IRS, 'DERIVATIVES')}
          />
        );
    }
    if (
      activeView.id === ViewState.FIXED_INCOME_IRS ||
      activeView.id === ViewState.BASIS_ARBITRAGE ||
      activeView.id === ViewState.STRUCTURED_PRODUCTS
    ) {
        const initialTab =
          activeView.id === ViewState.BASIS_ARBITRAGE
            ? 'BASIS_CARRY'
            : activeView.id === ViewState.STRUCTURED_PRODUCTS
            ? 'STRUCTURED'
            : 'IRS';
        return (
          <RatesYieldHub
            initialTab={initialTab}
            onBackToTrade={handleBackToWatch}
            onNavigateSpot={handleSelectSymbol}
            onOpenOneTerminal={() => handleOpenOneTerminal('DESK')}
            onOpenOptionsHub={() => handleSwitchView(ViewState.OPTIONS, 'DERIVATIVES')}
          />
        );
    }
    if (
      activeView.id === ViewState.SOR_ALGO ||
      activeView.id === ViewState.AIEX_ENGINE ||
      activeView.id === ViewState.PORTFOLIO_TRADING ||
      activeView.id === ViewState.FIX_ORC_ENGINE ||
      activeView.id === ViewState.FPGA_ACCELERATION
    ) {
        const initialTab =
          activeView.id === ViewState.AIEX_ENGINE
            ? 'AIEX'
            : activeView.id === ViewState.PORTFOLIO_TRADING
            ? 'PTBB'
            : activeView.id === ViewState.FIX_ORC_ENGINE
            ? 'FIX'
            : activeView.id === ViewState.FPGA_ACCELERATION
            ? 'FPGA'
            : 'SOR';
        return (
          <ExecutionCommandHub
            initialTab={initialTab}
            onBackToTrade={handleBackToWatch}
            onNavigateSpot={handleSelectSymbol}
            onNavigateToView={(v: ViewState) => handleSwitchView(v)}
            onOpenOneTerminal={(t) => handleOpenOneTerminal(t || 'EMSX')}
          />
        );
    }
    if (
      activeView.id === ViewState.DARK_POOL ||
      activeView.id === ViewState.LIQUIDITY_AGGREGATOR ||
      activeView.id === ViewState.PRIME_BROKER
    ) {
        const initialTab =
          activeView.id === ViewState.LIQUIDITY_AGGREGATOR
            ? 'LIQUIDITY_RFQ'
            : activeView.id === ViewState.PRIME_BROKER
            ? 'PRIME_BROKER'
            : 'DARK_POOL';
        return (
          <OtcLiquidityHub
            initialTab={initialTab}
            onBackToTrade={handleBackToWatch}
            onNavigateSpot={handleSelectSymbol}
            onNavigateFutures={handleSelectFuturesSymbol}
            onOpenOneTerminal={(t) => handleOpenOneTerminal(t || 'ALLQ')}
          />
        );
    }
    if (
      activeView.id === ViewState.PORTFOLIO_RISK ||
      activeView.id === ViewState.REAL_TIME_COLLATERAL ||
      activeView.id === ViewState.CDS_XVA_STUDIO ||
      activeView.id === ViewState.CLEARING_HOUSE ||
      activeView.id === ViewState.RWA_REPO_STUDIO ||
      activeView.id === ViewState.MPC_CUSTODY ||
      activeView.id === ViewState.ATOMIC_SETTLEMENT ||
      activeView.id === ViewState.SOVEREIGN_CBDC ||
      activeView.id === ViewState.ALADDIN_LIQUIDITY
    ) {
        const initialTab =
          activeView.id === ViewState.PORTFOLIO_RISK
            ? 'PORTFOLIO_RISK'
            : activeView.id === ViewState.ALADDIN_LIQUIDITY
            ? 'ALADDIN_LIQUIDITY'
            : activeView.id === ViewState.CDS_XVA_STUDIO
            ? 'CDS_XVA'
            : activeView.id === ViewState.CLEARING_HOUSE
            ? 'CLEARING'
            : activeView.id === ViewState.RWA_REPO_STUDIO
            ? 'RWA_REPO'
            : activeView.id === ViewState.MPC_CUSTODY
            ? 'MPC_CUSTODY'
            : activeView.id === ViewState.ATOMIC_SETTLEMENT
            ? 'ATOMIC_SETTLE'
            : activeView.id === ViewState.SOVEREIGN_CBDC
            ? 'CBDC'
            : 'COLLATERAL';
        return (
          <RiskClearingHub
            initialTab={initialTab}
            onBackToTrade={handleBackToWatch}
            onNavigateSpot={handleSelectSymbol}
            onNavigateFutures={handleSelectFuturesSymbol}
            onNavigateToView={(v: ViewState) => handleSwitchView(v)}
            onOpenOneTerminal={(t) => handleOpenOneTerminal(t || 'MARS')}
          />
        );
    }
    if (activeView.id === ViewState.ONE_TERMINAL) {
        return (
          <Component 
            initialSymbol={selectedSymbol || 'BTCUSDT'} 
            initialCockpitTab={oneTerminalInitialTab}
            onBackToMarkets={handleBackToWatch}
            onNavigateToView={(v: ViewState) => handleSwitchView(v)}
          />
        );
    }
    if (
      activeView.id === ViewState.STAT_ARB ||
      activeView.id === ViewState.MARKET_MAKING ||
      activeView.id === ViewState.MEV_ARBITRAGE ||
      activeView.id === ViewState.CORRELATION_PCA ||
      activeView.id === ViewState.CLMM_STUDIO ||
      activeView.id === ViewState.ALGO_BOTS ||
      activeView.id === ViewState.TRADE_ANALYTICS ||
      activeView.id === ViewState.MACRO_DATASTREAM
    ) {
        return (
          <QuantStrategyFoundryHub
            initialTab={activeView.id as unknown as QuantFoundryTab}
            onBackToTrade={handleBackToWatch}
            onNavigateSpot={handleSelectSymbol}
            onNavigateFutures={handleSelectFuturesSymbol}
            onOpenOneTerminal={(t) => handleOpenOneTerminal(t || 'DESK')}
            onNavigateToView={(v: ViewState) => handleSwitchView(v)}
          />
        );
    }
    if (
      activeView.id === ViewState.MCP_STUDIO ||
      activeView.id === ViewState.RL_EXECUTION ||
      activeView.id === ViewState.GEN_BACKTEST ||
      activeView.id === ViewState.PQC_CLEARING ||
      activeView.id === ViewState.QUANTUM_ANNEALING ||
      activeView.id === ViewState.NEUROMORPHIC_SNN
    ) {
        return (
          <FrontierComputeHub
            initialTab={activeView.id as unknown as FrontierComputeTab}
            onBackToTrade={handleBackToWatch}
            onNavigateSpot={handleSelectSymbol}
            onOpenOneTerminal={(t) => handleOpenOneTerminal(t || 'DESK')}
            onNavigateToView={(v: ViewState) => handleSwitchView(v)}
          />
        );
    }
    if (activeView.id === ViewState.WHALE_RADAR) {
        return (
          <Component 
            currentPrice={getLastLivePrice(selectedSymbol || 'BTCUSDT') || 60600}
            selectedSymbol={selectedSymbol || 'BTCUSDT'} 
            onSelectSymbol={handleSelectSymbol} 
            onBackToTrade={handleBackToWatch} 
            onOpenOneTerminal={() => handleOpenOneTerminal('DESK')}
          />
        );
    }
    if (activeView.id === ViewState.P2P) {
        return (
          <Component
            onBackToTrade={handleBackToWatch}
            onNavigateSpot={handleSelectSymbol}
            onNavigateFutures={handleSelectFuturesSymbol}
            onOpenOneTerminal={() => handleOpenOneTerminal('DESK')}
          />
        );
    }
    if (activeView.id === ViewState.WALLET) {
        return (
          <Component 
            onBackToTrade={handleBackToWatch} 
            onNavigateSpot={handleSelectSymbol}
            onNavigateFutures={handleSelectFuturesSymbol}
            onOpenOneTerminal={() => handleOpenOneTerminal('DESK')}
          />
        );
    }
    if (
      activeView.id === ViewState.BLOOMBERG_EMSX ||
      activeView.id === ViewState.BLOOMBERG_PORT ||
      activeView.id === ViewState.BLOOMBERG_ALLQ ||
      activeView.id === ViewState.BLOOMBERG_MARS ||
      activeView.id === ViewState.BLOOMBERG_IB
    ) {
        const OneTerminalComp = viewsRegistry.find(v => v.id === ViewState.ONE_TERMINAL)?.component || Component;
        const targetTab = activeView.id === ViewState.BLOOMBERG_EMSX
          ? 'EMSX'
          : activeView.id === ViewState.BLOOMBERG_PORT
          ? 'PORT'
          : activeView.id === ViewState.BLOOMBERG_ALLQ
          ? 'ALLQ'
          : activeView.id === ViewState.BLOOMBERG_MARS
          ? 'MARS'
          : 'IB';
        return (
          <OneTerminalComp 
            initialSymbol={selectedSymbol || 'BTCUSDT'} 
            initialCockpitTab={targetTab}
            onBackToMarkets={handleBackToWatch} 
            onNavigateToView={(v: ViewState) => handleSwitchView(v)}
          />
        );
    }
    if (activeView.id === ViewState.CUSTOM_STUDIO) {
        return (
          <Component
            selectedSymbol={selectedSymbol || 'BTCUSDT'}
            onBackToTrade={handleBackToWatch}
            onNavigateSpot={handleSelectSymbol}
            onNavigateFutures={handleSelectFuturesSymbol}
            onOpenOneTerminal={(t?: 'DESK' | 'EMSX' | 'PORT' | 'ALLQ' | 'MARS' | 'IB') =>
              handleOpenOneTerminal(t || 'DESK')
            }
          />
        );
    }
    if (activeView.id === ViewState.PROFILE) {
        return (
          <Component 
            user={user}
            onBackToTrade={handleBackToWatch} 
            onNavigateSpot={handleSelectSymbol}
            onNavigateFutures={handleSelectFuturesSymbol}
            onOpenOneTerminal={() => handleOpenOneTerminal('DESK')}
            onLogout={() => { setIsLoggedIn(false); setUser(null); }}
          />
        );
    }
    return <Component />;
  };

  if (!isLoggedIn) {
      if (authView === 'REGISTER') {
          return (
            <RegisterPage 
                onRegister={handleLoginSuccess} 
                onGuest={() => handleLoginSuccess()} 
                onSwitchToLogin={() => setAuthView('LOGIN')} 
            />
          );
      }
      return (
        <LoginPage 
            onLogin={handleLoginSuccess} 
            onGuest={() => handleLoginSuccess()} 
            onSwitchToRegister={() => setAuthView('REGISTER')} 
        />
      );
  }

  return (
    <div className="h-[100dvh] max-h-[100dvh] bg-surface-primary text-ink-primary font-sans flex flex-col overflow-hidden select-none">
      {/* Unified 3-Zone Top Navigation Bar */}
      <InstitutionalTerminalBar
        currentView={currentView}
        selectedSymbol={selectedSymbol}
        isRailCollapsed={isRailCollapsed}
        onToggleRail={handleToggleRail}
        onToggleMobileRail={() => setIsMobileRailOpen((prev) => !prev)}
        onSwitchView={handleSwitchView}
        onSelectSymbol={handleSelectSymbol}
        onOpenOneTerminal={handleOpenOneTerminal}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onOpenHotkeys={() => setIsHotkeysModalOpen(true)}
        onOpenRiskModal={() => setIsRiskModalOpen(true)}
        onOpenThemeModal={() => setIsThemeModalOpen(true)}
        onOpenLayoutModal={() => setIsLayoutModalOpen(true)}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
        onLogout={() => {
          setIsLoggedIn(false);
          setUser(null);
        }}
        userEmail={user?.email}
      />

      {/* Workspace Body: Collapsible Left Desk Rail + Main Content Viewport */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <WorkspaceDeskRail
          currentView={currentView}
          isCollapsed={isRailCollapsed}
          isMobileOpen={isMobileRailOpen}
          onToggleCollapse={handleToggleRail}
          onCloseMobile={() => setIsMobileRailOpen(false)}
          onSwitchView={handleSwitchView}
          onOpenOneTerminal={handleOpenOneTerminal}
          onOpenHotkeys={() => setIsHotkeysModalOpen(true)}
        />

        <main className="flex-1 min-w-0 min-h-0 overflow-auto bg-surface-primary">
          {renderContent()}
        </main>
      </div>

      {/* Mobile Bottom Dock Navigation Bar (<= 15% mobile height cap, 44px+ touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden h-12 pb-[env(safe-area-inset-bottom)] shrink-0 bg-surface-elevated border-t border-line-subtle flex items-center justify-around z-40 px-1"
      >
        <button
          type="button"
          onClick={() => handleOpenOneTerminal('DESK')}
          className={`flex-1 flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium transition-[color,transform] duration-150 ${
            currentView === ViewState.ONE_TERMINAL ? 'text-accent font-semibold' : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          <i className="fa-solid fa-terminal text-sm" aria-hidden="true"></i>
          <span>Cockpit</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchView(ViewState.WATCH, 'CORE_MARKETS')}
          className={`flex-1 flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium transition-[color,transform] duration-150 ${
            currentView === ViewState.WATCH ? 'text-accent font-semibold' : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          <i className="fa-solid fa-chart-line text-sm" aria-hidden="true"></i>
          <span>Markets</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchView(ViewState.SPOT, 'CORE_MARKETS')}
          className={`flex-1 flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium transition-[color,transform] duration-150 ${
            currentView === ViewState.SPOT ? 'text-accent font-semibold' : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          <i className="fa-solid fa-arrow-trend-up text-sm" aria-hidden="true"></i>
          <span>Spot</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchView(ViewState.FUTURES, 'CORE_MARKETS')}
          className={`flex-1 flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium transition-[color,transform] duration-150 ${
            currentView === ViewState.FUTURES ? 'text-accent font-semibold' : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          <i className="fa-solid fa-bolt text-sm" aria-hidden="true"></i>
          <span>Futures</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchView(ViewState.OPTIONS, 'DERIVATIVES')}
          className={`flex-1 flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium transition-[color,transform] duration-150 ${
            currentView === ViewState.OPTIONS ? 'text-accent font-semibold' : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          <i className="fa-solid fa-layer-group text-sm" aria-hidden="true"></i>
          <span>Options</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchView(ViewState.WALLET, 'CORE_MARKETS')}
          className={`flex-1 flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium transition-[color,transform] duration-150 ${
            currentView === ViewState.WALLET ? 'text-accent font-semibold' : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          <i className="fa-solid fa-wallet text-sm" aria-hidden="true"></i>
          <span>Wallet</span>
        </button>
      </nav>


      {/* Global Modals */}
      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectSymbol={handleSelectSymbol}
        onSelectFuturesSymbol={handleSelectFuturesSymbol}
        onSwitchView={handleSwitchView}
        onOpenRiskModal={() => setIsRiskModalOpen(true)}
        onOpenHotkeysModal={() => setIsHotkeysModalOpen(true)}
        onOpenThemeModal={() => setIsThemeModalOpen(true)}
        onOpenLayoutModal={() => setIsLayoutModalOpen(true)}
        onOpenPopOutModal={() => setIsPopOutModalOpen(true)}
      />

      <PreTradeRiskModal
        isOpen={isRiskModalOpen}
        onClose={() => setIsRiskModalOpen(false)}
        userId={user?.email || 'guest@nexus.com'}
      />

      {/* Bloomberg Terminal Hotkeys & Execution HUD Overlay */}
      <HotkeyCheatSheetModal
        isOpen={isHotkeysModalOpen}
        onClose={() => setIsHotkeysModalOpen(false)}
        onNavigateCockpit={(tab) => handleOpenOneTerminal(tab)}
      />

      {/* Phase 4: Theme Matrix Modal */}
      <ThemeMatrixModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        currentTheme={currentTheme}
        onSelectTheme={(t) => setCurrentTheme(t)}
      />

      {/* Phase 4: Saved Workspace Layouts Modal */}
      <WorkspaceLayoutModal
        isOpen={isLayoutModalOpen}
        onClose={() => setIsLayoutModalOpen(false)}
        currentTheme={currentTheme}
        symbol={selectedSymbol}
        onApplyLayout={handleApplyLayout}
      />

      {/* Phase 4: Multi-Monitor Pop-Out Panes Modal */}
      <PopOutManagerModal
        isOpen={isPopOutModalOpen}
        onClose={() => setIsPopOutModalOpen(false)}
        symbol={selectedSymbol}
      />

      {/* Institutional User Profile & Security Modal */}
      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        user={user}
        onOpenSettings={() => {
          setIsProfileModalOpen(false);
          handleSwitchView(ViewState.PROFILE, 'CORE_MARKETS');
        }}
        onLogout={() => {
          setIsProfileModalOpen(false);
          setIsLoggedIn(false);
          setUser(null);
        }}
      />
    </div>
  );
};

export default App;
