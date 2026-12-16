import React, { useState, useEffect, useMemo } from 'react';
import { fixOrcEngineService } from '../../services/quant/fixOrcEngineService';
import { soundService } from '../../services/system/soundService';
import {
  FixOrcEngineState,
  FixSession,
  RawFixMessage,
  DropCopyClearingEvent,
  BinaryItchFeedPacket,
} from '../../types';

interface FixOrcEngineStudioProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

export const FixOrcEngineStudio: React.FC<FixOrcEngineStudioProps> = ({
  embedded = false,
  onBackToTrade,
  onNavigateSpot,
  onOpenOneTerminal,
}) => {
  const [state, setState] = useState<FixOrcEngineState>(fixOrcEngineService.getState());
  const [activeTab, setActiveTab] = useState<'SESSIONS' | 'MESSAGES' | 'DROPCOPY' | 'ITCH' | 'TAGS'>('SESSIONS');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // New FIX Order Single Form State
  const [orderSymbol, setOrderSymbol] = useState('BTC-USDT');
  const [orderSide, setOrderSide] = useState<'1' | '2'>('1');
  const [orderQty, setOrderQty] = useState<number>(1.5);
  const [orderPrice, setOrderPrice] = useState<number>(68450);
  const [orderSender, setOrderSender] = useState('CITADEL_HFT');

  useEffect(() => {
    const unsubscribe = fixOrcEngineService.subscribe((newState) => {
      setState({ ...newState });
    });
    return unsubscribe;
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const formatCurrency = (val: number) => {
    if (Math.abs(val) >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
    if (Math.abs(val) >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
    if (Math.abs(val) >= 1e3) return `$${(val / 1e3).toFixed(1)}k`;
    return `$${val.toLocaleString()}`;
  };

  const handleInjectOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const { clOrdId, execId } = fixOrcEngineService.injectNewOrderSingle(
      orderSymbol,
      orderSide,
      Number(orderQty),
      Number(orderPrice),
      orderSender
    );
    showToast(`FIX MsgType=D transmitted! ClOrdID=${clOrdId} executed as ${execId} via drop-copy.`);
  };

  const handlePingSession = (sessionId: string) => {
    fixOrcEngineService.pingHeartbeat(sessionId);
    showToast(`Heartbeat (35=0) transmitted to session ${sessionId}.`);
  };

  useMemo(() => {
    return state.sessions.find((s) => s.sessionId === state.selectedSessionId) || state.sessions[0];
  }, [state.sessions, state.selectedSessionId]);

  return (
    <div className="h-full bg-surface-primary text-ink-primary font-sans flex flex-col select-none overflow-hidden">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-14 right-5 z-50 bg-surface-elevated text-emerald-400 font-mono tabular-nums text-xs px-4 py-2.5 rounded-lg shadow-xl border border-emerald-500/40 flex items-center gap-2">
          <i className="fa-solid fa-satellite-dish"></i>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. STUDIO HEADER (Standalone only) */}
      {!embedded && (
        <header className="shrink-0 border-b border-line-subtle bg-surface-elevated px-4 py-2.5 flex items-center justify-between flex-wrap gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="font-display font-semibold text-sm sm:text-base text-ink-primary tracking-tight">
                FIX 4.4 / 5.0SP2 Gateway &amp; Drop-Copy Engine
              </h1>
              <span className="text-[11px] font-mono tabular-nums text-emerald-400">
                &lt;130μs Wire
              </span>
            </div>
            <p className="text-[11px] text-ink-muted truncate mt-0.5">
              Institutional FIX Order Routing · Drop-Copy Clearing Feeds · Binary ITCH/OUCH Tick Stream
            </p>
          </div>

          <div className="flex items-center gap-4 sm:gap-5 font-mono tabular-nums text-xs flex-wrap">
            <div>
              <span className="text-[11px] font-sans text-ink-muted mr-1.5">Throughput</span>
              <span className="font-semibold text-ink-primary">{state.totalThroughputMsgsSec.toLocaleString()} msgs/s</span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-ink-muted mr-1.5">Avg Latency</span>
              <span className="font-semibold text-emerald-400">{state.averageLatencyMicrosec} μs</span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-ink-muted mr-1.5">Drop-Copy</span>
              <span className="font-semibold text-sky-400">{state.dropCopyComplianceStatus}</span>
            </div>
            <div>
              <span className="text-[11px] font-sans text-ink-muted mr-1.5">Sessions</span>
              <span className="font-semibold text-accent">{state.sessions.length} Active</span>
            </div>

            <div className="flex items-center gap-2 pl-2 border-l border-line-subtle font-sans">
              <button
                type="button"
                onClick={() => fixOrcEngineService.toggleRawTagDisplay()}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition flex items-center gap-1.5 border whitespace-nowrap shrink-0 ${
                  state.isRawTagDisplayMode
                    ? 'bg-accent-soft text-accent border-accent/50'
                    : 'bg-surface-card text-ink-secondary border-line hover:text-ink-primary'
                }`}
              >
                <i className="fa-solid fa-code text-[11px]"></i>
                <span>Raw Tags (8=FIX)</span>
              </button>

              {onOpenOneTerminal && (
                <button
                  type="button"
                  onClick={onOpenOneTerminal}
                  className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle text-ink-secondary hover:text-ink-primary rounded-lg text-xs font-medium transition flex items-center gap-1.5 border border-line whitespace-nowrap shrink-0"
                >
                  Cockpit
                </button>
              )}
              {onBackToTrade && (
                <button
                  type="button"
                  onClick={onBackToTrade}
                  className="px-2.5 py-1.5 bg-surface-card hover:bg-surface-subtle text-ink-muted hover:text-ink-primary rounded-lg text-xs font-medium transition border border-line whitespace-nowrap shrink-0"
                >
                  Markets
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* 2. NAVIGATION TABS */}
      <div className="shrink-0 border-b border-line-subtle bg-surface-elevated/40 px-4 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar text-xs">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => { soundService.playClick(); setActiveTab('SESSIONS'); }}
            className={`py-2.5 border-b-2 font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'SESSIONS' ? 'border-accent text-ink-primary font-semibold' : 'border-transparent text-ink-muted hover:text-ink-primary'
            }`}
          >
            <i className="fa-solid fa-server text-[11px]"></i>
            <span>FIX Sessions ({state.sessions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => { soundService.playClick(); setActiveTab('MESSAGES'); }}
            className={`py-2.5 border-b-2 font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'MESSAGES' ? 'border-accent text-ink-primary font-semibold' : 'border-transparent text-ink-muted hover:text-ink-primary'
            }`}
          >
            <i className="fa-solid fa-bars-staggered text-[11px]"></i>
            <span>Live Protocol Log (35=D/8)</span>
          </button>

          <button
            type="button"
            onClick={() => { soundService.playClick(); setActiveTab('DROPCOPY'); }}
            className={`py-2.5 border-b-2 font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'DROPCOPY' ? 'border-accent text-ink-primary font-semibold' : 'border-transparent text-ink-muted hover:text-ink-primary'
            }`}
          >
            <i className="fa-solid fa-copy text-[11px]"></i>
            <span>Drop-Copy Clearing</span>
          </button>

          <button
            type="button"
            onClick={() => { soundService.playClick(); setActiveTab('ITCH'); }}
            className={`py-2.5 border-b-2 font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'ITCH' ? 'border-accent text-ink-primary font-semibold' : 'border-transparent text-ink-muted hover:text-ink-primary'
            }`}
          >
            <i className="fa-solid fa-bolt-lightning text-[11px]"></i>
            <span>Binary ITCH/OUCH</span>
          </button>

          <button
            type="button"
            onClick={() => { soundService.playClick(); setActiveTab('TAGS'); }}
            className={`py-2.5 border-b-2 font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'TAGS' ? 'border-accent text-ink-primary font-semibold' : 'border-transparent text-ink-muted hover:text-ink-primary'
            }`}
          >
            <i className="fa-solid fa-book text-[11px]"></i>
            <span>Tag Specification</span>
          </button>
        </div>

        {embedded && (
          <div className="flex items-center gap-3 shrink-0 py-1.5">
            <span className="hidden md:inline text-[11px] font-mono tabular-nums text-ink-muted">
              {state.totalThroughputMsgsSec.toLocaleString()} msgs/s · <span className="text-emerald-400">{state.averageLatencyMicrosec} μs</span>
            </span>
            <button
              type="button"
              onClick={() => fixOrcEngineService.toggleRawTagDisplay()}
              className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold transition flex items-center gap-1.5 border whitespace-nowrap shrink-0 ${
                state.isRawTagDisplayMode
                  ? 'bg-accent-soft text-accent border-accent/50'
                  : 'bg-surface-card text-ink-secondary border-line hover:text-ink-primary'
              }`}
            >
              <i className="fa-solid fa-code text-[10px]"></i>
              <span>Raw Tags (8=FIX)</span>
            </button>
          </div>
        )}
      </div>

      {/* 3. MAIN TAB CONTENT */}
      <main className="flex-1 min-h-0 p-4 overflow-y-auto">
        {/* TAB 1: SESSIONS MATRIX & INJECT ORDER SINGLE */}
        {activeTab === 'SESSIONS' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 font-mono tabular-nums text-xs">
            {/* Left 2 Cols: FIX Sessions Grid */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-surface-card border border-line-subtle rounded-xl p-4">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-line-subtle">
                  <div className="flex items-center gap-2 font-display font-semibold text-ink-primary text-sm">
                    <i className="fa-solid fa-server text-accent"></i>
                    <span>Institutional FIX Client Connections</span>
                  </div>
                  <span className="text-[11px] text-ink-muted">
                    {state.sessions.length} Sessions Online · Direct Market Access
                  </span>
                </div>

                <div className="space-y-3">
                  {state.sessions.map((session) => {
                    const isSelected = state.selectedSessionId === session.sessionId;
                    return (
                      <div
                        key={session.sessionId}
                        onClick={() => {
                          soundService.playClick();
                          fixOrcEngineService.selectSession(session.sessionId);
                          setOrderSender(session.senderCompId);
                        }}
                        className={`p-3.5 rounded-lg border transition cursor-pointer ${
                          isSelected
                            ? 'bg-surface-elevated border-accent/60'
                            : 'bg-surface-elevated/40 border-line-subtle hover:border-line'
                        }`}
                      >
                        <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-sans font-semibold text-ink-primary text-sm">{session.sessionName}</span>
                              <span className="text-[10px] bg-surface-subtle text-ink-secondary font-semibold px-1.5 py-0.5 rounded border border-line-subtle">
                                {session.fixVersion}
                              </span>
                              <span className="text-[10px] bg-emerald-500/15 text-emerald-400 font-semibold px-1.5 py-0.5 rounded">
                                {session.status}
                              </span>
                            </div>
                            <div className="text-[11px] text-ink-muted mt-0.5">
                              Sender: <strong className="text-ink-primary">{session.senderCompId}</strong> &rarr; Target: <strong className="text-ink-primary">{session.targetCompId}</strong> (Port: {session.port})
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="text-sm font-bold text-emerald-400">
                              {session.latencyMicrosec} μs
                            </div>
                            <div className="text-[11px] text-ink-muted">
                              Seq: In #{session.inMsgSeqNum.toLocaleString()} / Out #{session.outMsgSeqNum.toLocaleString()}
                            </div>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-line-subtle flex items-center justify-between flex-wrap gap-2 text-[11px] text-ink-muted">
                          <span>Type: <strong className="text-ink-secondary">{session.sessionType}</strong></span>
                          <span>24h Msgs: <strong className="text-ink-primary">{session.messagesProcessed24h.toLocaleString()}</strong></span>
                          <span>Heartbeat: {session.lastHeartbeat}</span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePingSession(session.sessionId);
                            }}
                            className="px-2 py-1 bg-accent-soft hover:bg-accent hover:text-black text-accent rounded border border-accent/30 text-[10px] font-semibold transition whitespace-nowrap shrink-0"
                          >
                            PING (35=0)
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right 1 Col: Inject NewOrderSingle (MsgType=D) */}
            <div className="bg-surface-card border border-line-subtle rounded-xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 font-display font-semibold text-ink-primary pb-3 border-b border-line-subtle mb-3 text-sm">
                  <i className="fa-solid fa-paper-plane text-accent"></i>
                  <span>Transmit FIX NewOrderSingle (35=D)</span>
                </div>
                <p className="text-[11px] font-sans text-ink-muted mb-4 leading-relaxed">
                  Inject raw tag-delimited FIX order frames to trigger sub-millisecond matching, fill acknowledgement, and drop-copy clearing broadcast.
                </p>

                <form onSubmit={handleInjectOrder} className="space-y-3">
                  <div>
                    <label className="text-ink-muted font-sans text-[10px] uppercase tracking-wider block mb-1">Sender Comp ID (Tag 49)</label>
                    <select
                      value={orderSender}
                      onChange={(e) => setOrderSender(e.target.value)}
                      className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-mono focus:outline-none focus:border-accent"
                    >
                      {state.sessions.map((s) => (
                        <option key={s.sessionId} value={s.senderCompId}>
                          {s.senderCompId} ({s.fixVersion})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-ink-muted font-sans text-[10px] uppercase tracking-wider block mb-1">Instrument Symbol (Tag 55)</label>
                    <select
                      value={orderSymbol}
                      onChange={(e) => setOrderSymbol(e.target.value)}
                      className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-mono focus:outline-none focus:border-accent"
                    >
                      <option value="BTC-USDT">BTC-USDT (Spot / Perp)</option>
                      <option value="ETH-USDT">ETH-USDT (Spot / Perp)</option>
                      <option value="SOL-USDT">SOL-USDT (Spot / Perp)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-ink-muted font-sans text-[10px] uppercase tracking-wider block mb-1">Side (Tag 54)</label>
                      <select
                        value={orderSide}
                        onChange={(e) => setOrderSide(e.target.value as '1' | '2')}
                        className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-mono focus:outline-none focus:border-accent"
                      >
                        <option value="1">1 = Buy</option>
                        <option value="2">2 = Sell</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-ink-muted font-sans text-[10px] uppercase tracking-wider block mb-1">Order Qty (Tag 38)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={orderQty}
                        onChange={(e) => setOrderQty(Number(e.target.value))}
                        className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-bold font-mono tabular-nums focus:outline-none focus:border-accent"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-ink-muted font-sans text-[10px] uppercase tracking-wider block mb-1">Limit Price (Tag 44)</label>
                    <input
                      type="number"
                      step="1"
                      value={orderPrice}
                      onChange={(e) => setOrderPrice(Number(e.target.value))}
                      className="w-full bg-surface-primary border border-line rounded-lg p-2 text-ink-primary font-bold font-mono tabular-nums focus:outline-none focus:border-accent"
                    />
                  </div>

                  <div className="bg-surface-elevated p-3 rounded-lg border border-line-subtle space-y-1.5 text-[11px]">
                    <div className="flex justify-between text-ink-muted">
                      <span>Parsed FIX String:</span>
                      <span className="text-accent font-semibold truncate max-w-[170px]">
                        35=D|54={orderSide}|38={orderQty}|44={orderPrice}
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>Order Notional:</span>
                      <span className="text-emerald-400 font-semibold">
                        {formatCurrency(orderQty * orderPrice)}
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>Drop-Copy Stream:</span>
                      <span className="text-sky-400 font-semibold">Auto-Broadcast (35=8)</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-accent hover:opacity-90 text-black font-semibold rounded-lg transition flex items-center justify-center gap-2 mt-4"
                  >
                    <i className="fa-solid fa-bolt"></i>
                    <span>Dispatch FIX 35=D Wire Frame</span>
                  </button>
                </form>
              </div>

              <div className="mt-4 pt-3 border-t border-line-subtle text-[10px] text-ink-muted text-center font-sans">
                Strict Sequential Message Integrity · Tag-Value SBE Parsing
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LIVE PROTOCOL MESSAGE STREAM */}
        {activeTab === 'MESSAGES' && (
          <div className="space-y-4 font-mono tabular-nums text-xs">
            <div className="bg-surface-card border border-line-subtle rounded-xl p-4">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-line-subtle">
                <div className="flex items-center gap-2 font-display font-semibold text-ink-primary text-sm">
                  <i className="fa-solid fa-bars-staggered text-accent"></i>
                  <span>Real-Time Wire Protocol Frames (Inbound / Outbound)</span>
                </div>
                <span className="text-[11px] text-ink-muted">
                  {state.liveMessages.length} Buffered Messages
                </span>
              </div>

              <div className="space-y-2.5 max-h-[65vh] overflow-y-auto">
                {state.liveMessages.map((msg: RawFixMessage) => (
                  <div
                    key={msg.id}
                    className={`p-3 rounded-lg border transition ${
                      msg.direction === 'INBOUND'
                        ? 'bg-surface-elevated/60 border-line'
                        : 'bg-surface-elevated/40 border-emerald-500/30'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            msg.direction === 'INBOUND'
                              ? 'bg-accent-soft text-accent'
                              : 'bg-emerald-500/15 text-emerald-400'
                          }`}
                        >
                          {msg.direction}
                        </span>
                        <span className="font-semibold text-ink-primary">{msg.msgTypeName} (35={msg.msgType})</span>
                        <span className="text-ink-muted text-[10px]">Seq #{msg.seqNum}</span>
                      </div>
                      <span className="text-[10px] text-ink-muted">{msg.timestamp}</span>
                    </div>

                    {state.isRawTagDisplayMode ? (
                      <div className="bg-surface-primary p-2 rounded border border-line-subtle text-[11px] text-accent font-mono break-all">
                        {msg.rawFixString}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 flex-wrap">
                        {Object.entries(msg.tagsParsed).map(([k, v]) => (
                          <span
                            key={k}
                            className="bg-surface-primary border border-line-subtle text-ink-secondary px-2 py-0.5 rounded text-[10px]"
                          >
                            <span className="text-accent font-semibold">{k}:</span> {v}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: DROP-COPY CLEARING BLOTTER */}
        {activeTab === 'DROPCOPY' && (
          <div className="space-y-4 font-mono tabular-nums text-xs">
            <div className="bg-surface-card border border-line-subtle rounded-xl p-4">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-line-subtle">
                <div className="flex items-center gap-2 font-display font-semibold text-ink-primary text-sm">
                  <i className="fa-solid fa-copy text-accent"></i>
                  <span>Drop-Copy Audit Trail &amp; Clearing Confirmations</span>
                </div>
                <span className="text-[10px] bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded font-semibold">
                  SURVEILLANCE COMPLIANT
                </span>
              </div>

              <div className="space-y-2.5">
                {state.dropCopyEvents.map((event: DropCopyClearingEvent) => (
                  <div
                    key={event.execId}
                    className="p-3.5 bg-surface-elevated/50 border border-line-subtle rounded-lg flex items-center justify-between flex-wrap gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-ink-primary">{event.execId}</span>
                        <span className="text-[10px] text-ink-muted">ClOrdID: {event.clOrdId}</span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            event.side === 'BUY'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {event.side} {event.orderQty} {event.symbol}
                        </span>
                        <span className="text-[10px] bg-accent-soft text-accent px-1.5 py-0.5 rounded font-semibold">
                          {event.execType}
                        </span>
                      </div>
                      <div className="text-[11px] text-ink-muted mt-1 font-sans">
                        Clearing Firm: <strong className="text-ink-primary">{event.clearingFirm}</strong> · Counterparty: <strong className="text-ink-secondary">{event.matchedCounterparty}</strong>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-sm font-bold text-ink-primary">
                        {formatCurrency(event.notionalUsd)}
                      </div>
                      <div className="text-[10px] text-ink-muted">
                        @{event.price.toLocaleString()} · {event.timestamp}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: BINARY ITCH / OUCH FEED PACKETS */}
        {activeTab === 'ITCH' && (
          <div className="space-y-4 font-mono tabular-nums text-xs">
            <div className="bg-surface-card border border-line-subtle rounded-xl p-4">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-line-subtle">
                <div className="flex items-center gap-2 font-display font-semibold text-ink-primary text-sm">
                  <i className="fa-solid fa-bolt-lightning text-accent"></i>
                  <span>NASDAQ ITCH 5.0 Binary Tick Decoder</span>
                </div>
                <span className="text-[11px] text-ink-muted">
                  Sub-Nanosecond Tick Resolution
                </span>
              </div>

              <div className="space-y-2.5">
                {state.itchPackets.map((pkt: BinaryItchFeedPacket) => (
                  <div
                    key={pkt.packetSequence}
                    className="p-3 bg-surface-elevated/50 border border-line-subtle rounded-lg flex items-center justify-between flex-wrap gap-2"
                  >
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-semibold text-sky-400">Seq #{pkt.packetSequence}</span>
                      <span className="bg-accent-soft text-accent px-2 py-0.5 rounded text-[10px] font-semibold">
                        MSG [{pkt.messageType}]
                      </span>
                      <span className="text-ink-primary font-semibold">{pkt.symbol}</span>
                      <span className={pkt.side === 'B' ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                        {pkt.side === 'B' ? 'BID' : 'ASK'} {pkt.shares} @ ${pkt.priceScaled.toLocaleString()}
                      </span>
                    </div>

                    <div className="text-ink-muted text-[10px]">
                      Ref: {pkt.orderReferenceNumber} · Time: {pkt.timestampNanosec}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: PROTOCOL TAG DICTIONARY SPECIFICATION */}
        {activeTab === 'TAGS' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-sans text-xs">
            <div className="bg-surface-card border border-line-subtle p-5 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-accent font-display font-semibold text-sm">
                <i className="fa-solid fa-book"></i>
                <span>Core FIX Tag Definitions (Session &amp; Application)</span>
              </div>
              <ul className="space-y-2 text-ink-secondary text-[11px] leading-relaxed">
                <li><strong className="text-accent font-mono">Tag 8 (BeginString):</strong> FIX protocol version (e.g. FIX.4.4, FIX.5.0SP2).</li>
                <li><strong className="text-accent font-mono">Tag 35 (MsgType):</strong> Message type (D=NewOrderSingle, 8=ExecutionReport, 0=Heartbeat, A=Logon).</li>
                <li><strong className="text-accent font-mono">Tag 49 (SenderCompID):</strong> Assigned institutional participant mnemonic.</li>
                <li><strong className="text-accent font-mono">Tag 56 (TargetCompID):</strong> Exchange gateway identifier.</li>
                <li><strong className="text-accent font-mono">Tag 34 (MsgSeqNum):</strong> Strict continuous monotonic integer sequence tracking.</li>
                <li><strong className="text-accent font-mono">Tag 11 (ClOrdID):</strong> Unique client order tracking identifier.</li>
                <li><strong className="text-accent font-mono">Tag 150 (ExecType):</strong> Reason for execution report (0=New, 1=Partial, 2=Fill, 4=Cancelled).</li>
              </ul>
            </div>

            <div className="bg-surface-card border border-line-subtle p-5 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-emerald-400 font-display font-semibold text-sm">
                <i className="fa-solid fa-shield-halved"></i>
                <span>Drop-Copy Clearing Surveillance &amp; OUCH Architecture</span>
              </div>
              <p className="text-ink-secondary leading-relaxed text-[11px]">
                Drop-Copy is an out-of-band redundant data feed replicating all executions to clearing firms, prime brokers, and risk management systems without introducing latency onto the primary execution path:
              </p>
              <div className="bg-surface-primary p-3 rounded-lg border border-line-subtle text-emerald-400 font-mono tabular-nums font-semibold">
                Latency_OrderRouting &lt; 130μs · DropCopy_Broadcast &lt; 400μs
              </div>
              <p className="text-ink-muted text-[11px]">
                Ensures instantaneous settlement reconciliation, margin updates, and audit compliance across global clearing houses.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
