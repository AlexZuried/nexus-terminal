# Nexus Terminal

An institutional-grade cryptocurrency & multi-asset trading terminal built with React, TypeScript, TradingView Lightweight Charts, Express, and CCXT. Nexus Terminal unifies core spot and perpetual futures execution, order-flow microstructure, derivatives volatility modeling, OTC dealer networks, clearing/risk analytics, frontier quant tooling, and user-extensible custom workspaces inside a cohesive `<GO>` command-driven operating system.

---

## Key Capabilities

### Core Trading & Microstructure (`CORE MARKETS`)
- **Spot & Perpetual Futures Desks (`SPOT <GO>`, `FUT <GO>`)**: Chart-first layout powered by `lightweight-charts` with multi-timeframe klines, SMA/EMA/Bollinger/RSI/MACD indicators, interactive Volume Profile (VPVR), visual Risk/Reward brackets, Depth of Market (DOM) ladder, Market Imbalance telemetry, collapsible Positions/Orders blotters, and `Spot | Perp` in-place switching.
- **Markets Radar & Multi-Chart Matrix (`WATCH <GO>`, `MULTI <GO>`)**: Real-time 24h market screener with quick jumps (`Spot`, `Perp`, `OMON`, `Multi`) and synchronized multi-pane charting.
- **On-Chain Whale Flow & P2P Desk (`WHALE <GO>`, `P2P <GO>`, `WALLET <GO>`, `PROFILE <GO>`)**: Large wallet cluster monitoring, Binance/Bybit P2P order book proxies, portfolio balances, and encrypted exchange API key management.

### Unified Institutional Hubs
- **ONE Terminal Cockpit (`DESK <GO>`, `F1`)**: Multi-quadrant institutional terminal with integrated Bloomberg-style tabs (`DESK`, `EMSX`, `PORT`, `ALLQ`, `MARS`, `IB`).
- **Execution & Algo Command (`SOR <GO>`, `AIEX <GO>`, `PTBB <GO>`, `FIX <GO>`, `FPGA <GO>`)**: TWAP/VWAP/POV/IS Smart Order Routing, pre-trade risk collars & Self-Trade Prevention, Portfolio Basket auctions, FIX 4.4/5.0 session monitor, and hardware acceleration telemetry.
- **OTC & Dark Liquidity Mesh (`DARK <GO>`, `RFQ <GO>`, `PB <GO>`, `IB <GO>`, `ALLQ <GO>`)**: Bilateral dark crossing, multi-venue depth consolidation, prime brokerage financing, and dealer axes/RFQ simulation.
- **Derivatives, Volatility & Yield Hubs (`OMON <GO>`, `VOL <GO>`, `DERIV <GO>`, `IRS <GO>`, `BASIS <GO>`, `DOV <GO>`)**: Black-Scholes 76 option chains, strategy payoff visualizer, 3D SVI volatility surface, funding/OI scanners, Nelson-Siegel staking yield curves, and basis carry desks.
- **Risk, Clearing & Custody Mesh (`PORT <GO>`, `MARS <GO>`, `ALADDIN <GO>`, `VAR <GO>`, `XVA <GO>`, `CLEAR <GO>`, `REPO <GO>`, `CUSTODY <GO>`, `SETTLE <GO>`, `CBDC <GO>`)**: ISDA SIMM, Aladdin 48h liquidity/ADV trajectories, CDS/XVA credit modeling, CCP compression, MPC threshold custody & PoR, atomic settlement, and sovereign wCBDC/PvP simulation.
- **Quant Foundry & Frontier Compute (`STAT <GO>`, `MM <GO>`, `MEV <GO>`, `PCA <GO>`, `CLMM <GO>`, `BOTS <GO>`, `TCA <GO>`, `WECO <GO>`, `MCP <GO>`, `RL <GO>`, `BACKTEST <GO>`, `PQC <GO>`, `QAPO <GO>`, `NEURO <GO>`)**: StatArb cointegration, Avellaneda-Stoikov market making, cross-DEX arbitrage, macroeconomic WECO/StarMine alpha, Model Context Protocol (MCP) agent server, RL execution, generative backtesting, post-quantum clearing, QUBO optimization, and neuromorphic SNN telemetry.

### Custom Feature Studio (`CUSTOM <GO>`)
- **Build Your Own Feature**: Create, customize, duplicate, pin to the Left Desk Rail, and share custom multi-widget desks (`1–3` columns) via JSON Export/Import—persisted in `localStorage`.
- **Composable Live Widgets**:
  - `LIVE_CHART` — Live pair candlesticks synced with Binance/proxy klines and interval toggles
  - `SPREAD_FORMULA` — Safe deterministic arithmetic expression evaluator (e.g., `ETHUSDT / BTCUSDT`, `SOLUSDT - 0.055 * ETHUSDT`) with threshold alerts and inline sparklines
  - `TICKER_BASKET` — Curated live pair watchlist with 1-click Spot and Perp jumps
  - `QUANT_KPI_FEED` — Live readouts from Macro Regime, Aladdin Liquidity, VPIN Toxicity, Basis Carry, and Options ATM IV
  - `EXECUTION_TICKET` — Smart Limit/Market ticket routed through `/api/v1/orders/smart`
  - `RUNBOOK_NOTES` — Interactive session checklist and trading notes
- **Starter Desks Included**: `MACROPAIR <GO>` (*ETH/BTC Macro & Basis Desk*) and `SOLARB <GO>` (*SOL/ETH Cross-Market Scalper*).

---

## Tech Stack

- **Frontend**: React 19, TypeScript (~5.8), Vite 6, Tailwind CSS, `lightweight-charts` (v4.1.1), Font Awesome
- **Backend**: Node.js, Express 5 (`server.ts`), `ccxt`, `axios`, Vite dev middleware
- **Agent Protocol**: Standalone stdio & HTTP Model Context Protocol server (`mcp-server.ts`, `services/mcpService.ts`)
- **Storage**: Browser `localStorage` for user preferences, themes, pinned/recent modules, and custom features; JSON flat-file persistence (`data-nexus-db.json`) with AES-256-CBC encrypted API credentials on the backend

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm (or Bun)

### Installation & Running Locally

```bash
# Install dependencies
npm install

# Start the full-stack Express + Vite development server on port 3000
npm run dev
```

Open `http://localhost:3000` in your browser.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Runs `server.ts` via `tsx` on port `3000` (Express API + Vite SPA middleware) |
| `npm run build` | Builds the production frontend bundle into `dist/` via Vite |
| `npm run preview` | Previews the built Vite bundle |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npx tsx mcp-server.ts` | Launches the standalone stdio MCP server for external AI/agent clients |

### Environment Variables

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Optional | `development` | Set to `production` to serve static files from `dist/` instead of Vite middleware |
| `API_ENCRYPTION_KEY` | Recommended in prod | Built-in dev salt | Secret used by `services/backendService.ts` (`scryptSync` + AES-256-CBC) to encrypt stored exchange API keys |

---

## Terminal Navigation & Shortcuts

| Shortcut / Input | Action |
| :--- | :--- |
| `Cmd/Ctrl + K` | Toggle Command Palette (modules, live quotes, custom features, quick actions) |
| `[` | Collapse / expand Left Desk Navigation Rail |
| `/` | Focus Desk Rail filter/command input (or Command Palette when rail is collapsed) |
| `?` | Open Keyboard Hotkeys & Syntax HUD |
| `F1` – `F5` | Switch ONE Terminal Cockpit tabs (`DESK`, `EMSX`, `PORT`, `ALLQ`, `MARS`) |
| `F6` – `F12` | Jump directly to Frontier Compute & Sovereign CBDC studios |
| `Alt + 0 / 1 / 2 / 3` | Quick jump to Markets (`WATCH`), `SPOT`, `FUTURES`, and `OPTIONS` |
| `<CMD> <GO>` | Execute commands in the rail or palette (e.g., `BTC SPOT`, `ETH OMON`, `CUSTOM`, `MACROPAIR`, `SOLARB`) |

---

## Project Structure

```text
.
├── App.tsx                     # Top-level app shell, keyboard shortcuts, and ViewState router
├── server.ts                   # Express API server (market proxies, /api/v1/orders/smart, MCP, quant engines)
├── mcp-server.ts               # Standalone stdio Model Context Protocol (MCP) server
├── types.ts                    # Shared TypeScript interfaces and ViewState enum
├── config/
│   └── views.tsx               # Central view registry mapping ViewState -> React components
├── components/
│   ├── chart/                  # ChartComponent, VPVR, risk brackets, drawing tools, OHLC HUD
│   ├── common/                 # Auth pages, StudioPrimitives, unified instrument header, skeleton loaders
│   ├── modals/                 # CommandPalette, ThemeMatrix, PreTradeRisk, WorkspaceLayout, Hotkeys
│   ├── navigation/             # InstitutionalTerminalBar (3-zone top bar) & WorkspaceDeskRail
│   ├── orderflow/              # DOM ladder, imbalance bar, liquidity heatmap, footprint inspector
│   ├── quant/                  # Consolidated institutional hubs & CustomFeatureStudio
│   └── trading/                # WatchList, SpotTrading, FuturesTrading, OptionsVolatilityHub, MultiChart, P2P, Wallet
└── services/
    ├── market/                 # Binance REST/WS market data, indicators, order flow, liquidity aggregator
    ├── quant/                  # Options Greeks, basis carry, XVA, portfolio risk, macro datastream, Aladdin
    └── system/                 # Theme engine, workspace command router, customFeatureService, audio, backend DB
```

---

## Architecture & Design Docs

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — Detailed technical specifications across all trading, institutional clearing, frontier compute, and UI/UX consolidation phases.
- [`BACKEND_ROADMAP.md`](./BACKEND_ROADMAP.md) — Backend service, API, and risk engine implementation roadmap.
