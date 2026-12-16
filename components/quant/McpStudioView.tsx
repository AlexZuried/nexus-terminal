import React, { useState, useEffect, useMemo } from 'react';
import { soundService } from '@/services/system/soundService';
import { exportService } from '@/services/system/exportService';
import { InstantLoader } from '@/components/common/InstantLoader';

interface McpTool {
  name: string;
  description: string;
  category?: string;
  inputSchema: {
    type: string;
    properties: Record<string, any>;
    required?: string[];
  };
}

interface McpAuditLog {
  id: string;
  timestamp: string;
  method: string;
  tool?: string;
  params?: any;
  resultSummary?: string;
  success: boolean;
  durationMs: number;
}

interface McpServerStatus {
  success: boolean;
  protocolVersion: string;
  supportedProtocolVersions?: string[];
  governance?: string;
  serverName: string;
  version: string;
  status: string;
  transports: string[];
  capabilities?: string[];
  toolsCount: number;
  resourcesCount: number;
  promptsCount: number;
  endpoints: {
    jsonRpc: string;
    sse: string;
    message: string;
    toolsList: string;
    executeTool: string;
    auditLogs: string;
  };
  clientConfigs: {
    claudeDesktop: any;
    cursorSse: any;
  };
}

interface SwarmRoleBreakdown {
  stance: string;
  score: number;
  rationale: string;
  [key: string]: any;
}

interface SwarmConsensusData {
  symbol: string;
  timeframe: string;
  consensus: string;
  confidenceScore: number;
  primaryRecommendation: string;
  swarmRoles: {
    fundamentalAnalyst: SwarmRoleBreakdown;
    sentimentAnalyst: SwarmRoleBreakdown;
    technicalAnalyst: SwarmRoleBreakdown;
    riskOfficer: SwarmRoleBreakdown;
  };
  timestamp: string;
}

interface ProposalItem {
  id: string;
  symbol: string;
  side: 'Buy' | 'Sell';
  price: number;
  amount: number;
  notionalUsd: number;
  confidenceScore: number;
  status: 'STAGED' | 'APPROVED' | 'REJECTED' | 'EXECUTED_AUTO';
  rationale?: string;
  riskCheck?: {
    passed: boolean;
    reason?: string;
  };
}

interface McpStudioViewProps {
  embedded?: boolean;
  onBackToTrade?: () => void;
  onNavigateSpot?: (symbol: string) => void;
  onOpenOneTerminal?: () => void;
}

type TabType = 'SWARM_RADAR' | 'EXPLORER' | 'TESTER' | 'SAMPLING' | 'ZK_PROOFS' | 'RESOURCES' | 'LOGS' | 'CONNECTORS';
type ExecutionMode = 'COPILOT_HITL' | 'AUTONOMOUS' | 'SHADOW_SIMULATION';

export const McpStudioView: React.FC<McpStudioViewProps> = ({
  embedded = false,
  onBackToTrade,
  onOpenOneTerminal,
}) => {
  const [status, setStatus] = useState<McpServerStatus | null>(null);
  const [tools, setTools] = useState<McpTool[]>([]);
  const [selectedTool, setSelectedTool] = useState<string>('get_agent_swarm_consensus');
  const [testArgs, setTestArgs] = useState<string>('{\n  "symbol": "BTCUSDT",\n  "timeframe": "1h"\n}');
  const [testResponse, setTestResponse] = useState<string>('{\n  "status": "Ready to execute tool RPC call."\n}');
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [auditLogs, setAuditLogs] = useState<McpAuditLog[]>([]);
  const [activeTab, setActiveTab] = useState<TabType>('SWARM_RADAR');
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [toolCategoryFilter, setToolCategoryFilter] = useState<string>('ALL');
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [executionMode, setExecutionMode] = useState<ExecutionMode>('COPILOT_HITL');

  // Swarm State
  const [swarmSymbol, setSwarmSymbol] = useState<string>('BTCUSDT');
  const [swarmTimeframe, setSwarmTimeframe] = useState<string>('1h');
  const [swarmData, setSwarmData] = useState<SwarmConsensusData | null>(null);
  const [isEvaluatingSwarm, setIsEvaluatingSwarm] = useState<boolean>(false);

  // Reverse-RPC Sampling State
  const [samplingSymbol, setSamplingSymbol] = useState<string>('BTCUSDT');
  const [samplingAction, setSamplingAction] = useState<'BUY' | 'SELL' | 'FLATTEN' | 'HEDGE'>('BUY');
  const [samplingNotional, setSamplingNotional] = useState<number>(50000);
  const [samplingRationale, setSamplingRationale] = useState<string>(
    'Buyer absorption at 83,800 structural POC support; Positive CVD divergence and ETF inflows support passive limit accumulation.'
  );
  const [samplingResult, setSamplingResult] = useState<any>(null);
  const [isSampling, setIsSampling] = useState<boolean>(false);

  // ZK Proof State
  const [zkSymbol, setZkSymbol] = useState<string>('BTCUSDT');
  const [zkSide, setZkSide] = useState<'Buy' | 'Sell'>('Buy');
  const [zkAmount, setZkAmount] = useState<number>(1.5);
  const [zkProofResult, setZkProofResult] = useState<any>(null);
  const [isGeneratingZk, setIsGeneratingZk] = useState<boolean>(false);

  // Context Resources State
  const [activeResourceUri, setActiveResourceUri] = useState<string>('nexus://risk/swarm-consensus');
  const [resourcePayload, setResourcePayload] = useState<string>('Select a resource URI to query live context...');
  const [isLoadingResource, setIsLoadingResource] = useState<boolean>(false);

  // Proposals State
  const [proposals, setProposals] = useState<ProposalItem[]>([]);
  const [isGeneratingProposal, setIsGeneratingProposal] = useState<boolean>(false);
  const [blotterFilter, setBlotterFilter] = useState<'ALL' | 'STAGED' | 'APPROVED' | 'REJECTED'>('ALL');

  useEffect(() => {
    fetchStatus();
    fetchTools();
    fetchLogs();
    fetchProposals();
    evaluateSwarmConsensus('BTCUSDT', '1h');

    const interval = setInterval(() => {
      if (autoRefresh) {
        fetchLogs();
        fetchProposals();
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [autoRefresh]);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/mcp/status');
      const data = await res.json();
      if (data.success) {
        setStatus(data);
      }
    } catch (e) {
      console.warn('Failed to fetch MCP status', e);
    }
  };

  const fetchProposals = async () => {
    try {
      const res = await fetch('/api/v1/swarm/proposals');
      const data = await res.json();
      if (data.success && Array.isArray(data.proposals)) {
        setProposals(data.proposals);
        if (data.mode) setExecutionMode(data.mode);
      }
    } catch (e) {
      console.warn('Failed to fetch proposals', e);
    }
  };

  const handleUpdateExecutionMode = async (newMode: ExecutionMode) => {
    soundService.playClick();
    setExecutionMode(newMode);
    try {
      await fetch('/api/v1/swarm/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: newMode }),
      });
      fetchProposals();
    } catch (e) {
      console.warn('Failed to update mode', e);
    }
  };

  const handleApproveProposal = async (id: string) => {
    soundService.playClick();
    try {
      const res = await fetch('/api/v1/swarm/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (data.success) {
        soundService.playOrderPlaced();
        fetchProposals();
        fetchLogs();
      } else {
        soundService.playRiskRejected();
      }
    } catch {
      soundService.playRiskRejected();
    }
  };

  const handleRejectProposal = async (id: string) => {
    soundService.playClick();
    try {
      const res = await fetch('/api/v1/swarm/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, reason: 'Rejected by desk risk supervisor' }),
      });
      const data = await res.json();
      if (data.success) {
        soundService.playPanicFlatten();
        fetchProposals();
      }
    } catch (e) {
      console.warn('Failed to reject proposal', e);
    }
  };

  const handleGenerateProposal = async () => {
    setIsGeneratingProposal(true);
    soundService.playClick();
    try {
      const res = await fetch('/api/v1/swarm/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol: swarmSymbol }),
      });
      const data = await res.json();
      if (data.success) {
        soundService.playOrderPlaced();
        fetchProposals();
        fetchLogs();
      }
    } catch {
      soundService.playRiskRejected();
    } finally {
      setIsGeneratingProposal(false);
    }
  };

  const fetchTools = async () => {
    try {
      const res = await fetch('/api/mcp/tools');
      const data = await res.json();
      if (data.success && Array.isArray(data.tools)) {
        setTools(data.tools);
      }
    } catch (e) {
      console.warn('Failed to fetch MCP tools', e);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch('/api/mcp/logs?limit=40');
      const data = await res.json();
      if (data.success && Array.isArray(data.logs)) {
        setAuditLogs(data.logs);
      }
    } catch (e) {
      console.warn('Failed to fetch MCP logs', e);
    }
  };

  const evaluateSwarmConsensus = async (sym: string, tf: string) => {
    setIsEvaluatingSwarm(true);
    soundService.playClick();
    try {
      const res = await fetch('/api/mcp/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: 'get_agent_swarm_consensus',
          args: { symbol: sym, timeframe: tf },
        }),
      });
      const data = await res.json();
      if (data.success && data.result) {
        setSwarmData(data.result);
        soundService.playOrderPlaced();
      }
    } catch (e) {
      console.error('Swarm evaluation error', e);
      soundService.playRiskRejected();
    } finally {
      setIsEvaluatingSwarm(false);
    }
  };

  const handleRunSampling = async () => {
    setIsSampling(true);
    soundService.playClick();
    try {
      const res = await fetch('/api/mcp/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: 'sampling_evaluate_trade_rationale',
          args: {
            symbol: samplingSymbol,
            action: samplingAction,
            notional: samplingNotional,
            rationale: samplingRationale,
          },
        }),
      });
      const data = await res.json();
      setSamplingResult(data.result || data);
      if (data.success) {
        soundService.playOrderPlaced();
      } else {
        soundService.playRiskRejected();
      }
      fetchLogs();
    } catch (e: any) {
      soundService.playRiskRejected();
      setSamplingResult({ error: e.message });
    } finally {
      setIsSampling(false);
    }
  };

  const handleGenerateZkProof = async () => {
    setIsGeneratingZk(true);
    soundService.playClick();
    try {
      const res = await fetch('/api/mcp/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: 'verify_zk_risk_proof',
          args: {
            symbol: zkSymbol,
            side: zkSide,
            amount: zkAmount,
            notional: zkAmount * 84150,
          },
        }),
      });
      const data = await res.json();
      setZkProofResult(data.result || data);
      soundService.playOrderPlaced();
      fetchLogs();
    } catch (e: any) {
      soundService.playRiskRejected();
      setZkProofResult({ error: e.message });
    } finally {
      setIsGeneratingZk(false);
    }
  };

  const handleFetchResource = async (uri: string) => {
    setIsLoadingResource(true);
    setActiveResourceUri(uri);
    soundService.playClick();
    try {
      const res = await fetch('/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'resources/read',
          params: { uri },
        }),
      });
      const data = await res.json();
      if (data?.result?.contents?.[0]?.text) {
        setResourcePayload(data.result.contents[0].text);
      } else {
        setResourcePayload(JSON.stringify(data, null, 2));
      }
    } catch (e: any) {
      setResourcePayload(JSON.stringify({ error: e.message }, null, 2));
    } finally {
      setIsLoadingResource(false);
    }
  };

  const handleSelectTool = (tool?: McpTool) => {
    if (!tool) return;
    soundService.playClick();
    setSelectedTool(tool.name);

    let sampleArgs: any = {};
    if (tool.name === 'get_market_tickers') sampleArgs = { symbol: 'BTCUSDT' };
    else if (tool.name === 'get_order_book_dom') sampleArgs = { symbol: 'BTCUSDT', midPrice: 84150, tickSize: 5 };
    else if (tool.name === 'get_klines') sampleArgs = { symbol: 'BTCUSDT', interval: '1m', limit: 20 };
    else if (tool.name === 'get_account_balance') sampleArgs = { userId: 'guest@nexus.com' };
    else if (tool.name === 'get_agent_swarm_consensus') sampleArgs = { symbol: 'BTCUSDT', timeframe: '1h' };
    else if (tool.name === 'sampling_evaluate_trade_rationale') sampleArgs = {
      symbol: 'BTCUSDT',
      action: 'BUY',
      notional: 50000,
      rationale: 'Positive CVD divergence + MVRV accumulation floor',
    };
    else if (tool.name === 'verify_zk_risk_proof') sampleArgs = {
      symbol: 'BTCUSDT',
      side: 'Buy',
      amount: 1.5,
      notional: 126225,
    };
    else if (tool.name === 'submit_smart_order') sampleArgs = {
      symbol: 'BTCUSDT',
      side: 'Buy',
      type: 'Limit',
      price: 84100,
      amount: 0.05,
      timeInForce: 'PO',
      algoType: 'STANDARD',
    };
    else if (tool.name === 'calculate_order_impact') sampleArgs = { symbol: 'BTCUSDT', side: 'Buy', amount: 1.5 };
    else if (tool.name === 'stress_test_portfolio') sampleArgs = { scenario: 'FLASH_CRASH_15' };
    else if (tool.name === 'cancel_order') sampleArgs = { orderId: 'nexus-sample' };
    else if (tool.name === 'cancel_all_orders') sampleArgs = { symbol: 'BTCUSDT', side: 'ALL' };
    else if (tool.name === 'update_risk_profile') sampleArgs = { priceBandPercent: 5.0, maxNotionalPerOrder: 100000, stpMode: 'CANCEL_TAKER' };
    else if (tool.name === 'execute_terminal_command') sampleArgs = { command: 'AIEX <GO>' };

    setTestArgs(JSON.stringify(sampleArgs, null, 2));
    setActiveTab('TESTER');
  };

  const handleExecuteTool = async () => {
    soundService.playClick();
    setIsExecuting(true);
    const start = performance.now();

    try {
      let parsedArgs = {};
      try {
        parsedArgs = JSON.parse(testArgs);
      } catch (err: any) {
        setTestResponse(JSON.stringify({ error: 'JSON Parse Error: ' + err.message }, null, 2));
        soundService.playRiskRejected();
        setIsExecuting(false);
        return;
      }

      const res = await fetch('/api/mcp/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tool: selectedTool, args: parsedArgs }),
      });

      const data = await res.json();
      const elapsed = Math.round(performance.now() - start);

      setTestResponse(JSON.stringify({
        ...data,
        _clientMetrics: { roundTripLatencyMs: elapsed },
      }, null, 2));

      if (data.success) {
        soundService.playOrderPlaced();
      } else {
        soundService.playRiskRejected();
      }

      await fetchLogs();
    } catch (e: any) {
      soundService.playRiskRejected();
      setTestResponse(JSON.stringify({ error: e.message }, null, 2));
    } finally {
      setIsExecuting(false);
    }
  };

  const handleCopyClaudeConfig = () => {
    soundService.playClick();
    const config = status?.clientConfigs?.claudeDesktop || {
      mcpServers: {
        'nexus-terminal': {
          command: 'npx',
          args: ['-y', 'tsx', 'mcp-server.ts'],
        },
      },
    };
    navigator.clipboard.writeText(JSON.stringify(config, null, 2));
  };

  const handleCopyCursorConfig = () => {
    soundService.playClick();
    const config = status?.clientConfigs?.cursorSse || {
      name: 'nexus-terminal',
      type: 'sse',
      url: window.location.origin + '/mcp/sse',
    };
    navigator.clipboard.writeText(JSON.stringify(config, null, 2));
  };

  const handleExportAuditLogs = (format: 'CSV' | 'JSON') => {
    soundService.playClick();
    if (format === 'CSV') {
      const headers = ['ID', 'Timestamp', 'Method', 'Tool', 'Success', 'DurationMs', 'Summary'];
      const rows = auditLogs.map((l) => [
        l.id,
        l.timestamp,
        l.method,
        l.tool || '',
        l.success ? 'TRUE' : 'FALSE',
        l.durationMs,
        l.resultSummary || '',
      ]);
      exportService.exportToCsv('mcp_agent_audit_trail', headers, rows);
    } else {
      exportService.exportToJson('mcp_agent_audit_trail', auditLogs);
    }
  };

  const categorizeTool = (name: string): string => {
    if (name.includes('order') || name.includes('market') || name.includes('klines')) return 'MICROSTRUCTURE';
    if (name.includes('swarm') || name.includes('sampling') || name.includes('rationale')) return 'AGENTS';
    if (name.includes('risk') || name.includes('zk') || name.includes('stress')) return 'GOVERNANCE';
    return 'EXECUTION';
  };

  const filteredTools = useMemo(() => {
    return tools.filter((t) => {
      const matchesSearch =
        t.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
        t.description.toLowerCase().includes(searchFilter.toLowerCase());
      const cat = categorizeTool(t.name);
      const matchesCategory = toolCategoryFilter === 'ALL' || cat === toolCategoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [tools, searchFilter, toolCategoryFilter]);

  const filteredProposals = useMemo(() => {
    if (blotterFilter === 'ALL') return proposals;
    return proposals.filter((p) => p.status === blotterFilter);
  }, [proposals, blotterFilter]);

  const RESOURCE_URIS = [
    { uri: 'nexus://risk/swarm-consensus', label: 'Swarm Consensus', desc: 'TradingAgents 4-role consensus telemetry' },
    { uri: 'nexus://market/orderflow-clusters', label: 'Order Flow Clusters & CVD', desc: 'Cumulative Volume Delta & absorption levels' },
    { uri: 'nexus://spec/mcp-2026', label: 'MCP 2026 Registry', desc: 'Agentic AI Foundation spec declarations' },
    { uri: 'nexus://market/tickers', label: 'Market Tickers', desc: '24-hour composite quotes across top pairs' },
    { uri: 'nexus://portfolio/balances', label: 'Account Balances', desc: 'Real-time equity breakdown & locked collateral' },
    { uri: 'nexus://risk/profile', label: 'Pre-Trade Risk Profile', desc: 'Collars, max notional & STP policy' },
    { uri: 'nexus://engine/telemetry', label: 'Engine Telemetry', desc: 'Sub-millisecond latency & router telemetry' },
  ];

  const isBooting = status === null && tools.length === 0;

  return (
    <div className="flex flex-col h-full bg-surface-primary text-ink-primary font-sans select-none overflow-hidden">
      {/* Standalone Masthead */}
      {!embedded && (
        <header className="px-4 sm:px-6 py-3 bg-surface-elevated border-b border-line-subtle flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <div className="flex items-baseline gap-3">
              <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-ink-primary">
                Autonomous Agent Hub
              </h1>
              <span className="text-xs text-ink-muted font-mono tabular-nums">
                MCP 2026-07-28
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mt-0.5">
              <span>Agentic AI Foundation</span>
              <span aria-hidden="true">·</span>
              <span>TradingAgents Consensus</span>
              <span aria-hidden="true">·</span>
              <span>Reverse-RPC Sampling</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-ink-secondary">15 µs PTR</span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onOpenOneTerminal && (
              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  onOpenOneTerminal();
                }}
                className="min-h-[44px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold rounded-md bg-accent hover:opacity-90 text-black transition-opacity duration-150 whitespace-nowrap"
              >
                One Terminal
              </button>
            )}
            {onBackToTrade && (
              <button
                type="button"
                onClick={() => {
                  soundService.playClick();
                  onBackToTrade();
                }}
                className="min-h-[44px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md bg-surface-card hover:bg-surface-subtle border border-line text-ink-secondary transition-colors duration-150 whitespace-nowrap"
              >
                Markets
              </button>
            )}
          </div>
        </header>
      )}

      {/* Sub-Studio Tabs & Supervisor Controls */}
      <div className="px-4 sm:px-6 py-2 bg-surface-elevated/70 border-b border-line-subtle flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
        <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
          {[
            { id: 'SWARM_RADAR', label: 'Swarm Consensus' },
            { id: 'EXPLORER', label: `Tools (${tools.length})` },
            { id: 'TESTER', label: 'RPC Tester' },
            { id: 'SAMPLING', label: 'Sampling' },
            { id: 'ZK_PROOFS', label: 'ZK Proofs' },
            { id: 'RESOURCES', label: `Resources (${status?.resourcesCount || 7})` },
            { id: 'LOGS', label: `Audit (${auditLogs.length})` },
            { id: 'CONNECTORS', label: 'Connectors' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundService.playClick();
                setActiveTab(tab.id as TabType);
              }}
              className={`min-h-[44px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-[color,background-color] duration-150 whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-surface-card text-ink-primary border border-line font-semibold'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-0.5 bg-surface-card border border-line p-0.5 rounded-md">
            <button
              type="button"
              onClick={() => handleUpdateExecutionMode('COPILOT_HITL')}
              className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded text-[11px] font-medium transition-colors duration-150 whitespace-nowrap ${
                executionMode === 'COPILOT_HITL'
                  ? 'bg-accent-soft text-accent border border-accent/40'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              HITL Copilot
            </button>
            <button
              type="button"
              onClick={() => handleUpdateExecutionMode('AUTONOMOUS')}
              className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded text-[11px] font-medium transition-colors duration-150 whitespace-nowrap ${
                executionMode === 'AUTONOMOUS'
                  ? 'bg-sky-500/15 text-sky-400 border border-sky-500/40'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              Autonomous
            </button>
            <button
              type="button"
              onClick={() => handleUpdateExecutionMode('SHADOW_SIMULATION')}
              className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded text-[11px] font-medium transition-colors duration-150 whitespace-nowrap ${
                executionMode === 'SHADOW_SIMULATION'
                  ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/40'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              Shadow Sim
            </button>
          </div>

          <span className="hidden xl:inline font-mono tabular-nums text-[11px] text-ink-muted">
            0.0 / 10.0 TPS
          </span>

          <label className="flex items-center gap-2 cursor-pointer text-ink-muted hover:text-ink-primary whitespace-nowrap">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded bg-surface-card border-line text-accent focus:ring-0 focus:ring-offset-0"
            />
            <span>Auto-refresh</span>
          </label>
        </div>
      </div>

      {/* Main Workspace Viewport */}
      <main className="flex-1 min-h-0 p-4 sm:p-5 overflow-hidden">
        {isBooting ? (
          <InstantLoader
            variant="foundry"
            rows={5}
            message="Connecting to MCP 2026 Swarm Server..."
            subtext="Hydrating TradingAgents consensus roles, JSON-RPC tool registry, and HITL proposal blotter"
          />
        ) : (
          <>
            {/* TAB 1: SWARM RADAR */}
            {activeTab === 'SWARM_RADAR' && (
              <div className="h-full flex flex-col gap-5 overflow-y-auto pr-1">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line-subtle">
                  <div>
                    <h2 className="text-sm sm:text-base font-semibold text-ink-primary tracking-tight">
                      Multi-Agent Swarm Consensus
                    </h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Synthesized deliberation across specialized agent analysts (Xiao et al., TradingAgents).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-ink-muted font-medium">Security</span>
                      <select
                        value={swarmSymbol}
                        onChange={(e) => {
                          setSwarmSymbol(e.target.value);
                          evaluateSwarmConsensus(e.target.value, swarmTimeframe);
                        }}
                        className="min-h-[44px] sm:min-h-0 bg-surface-card border border-line rounded-md px-3 py-1.5 text-ink-primary font-mono font-medium focus:outline-none focus:border-accent"
                      >
                        <option value="BTCUSDT">BTC/USDT</option>
                        <option value="ETHUSDT">ETH/USDT</option>
                        <option value="SOLUSDT">SOL/USDT</option>
                        <option value="BNBUSDT">BNB/USDT</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-ink-muted font-medium">Horizon</span>
                      <select
                        value={swarmTimeframe}
                        onChange={(e) => {
                          setSwarmTimeframe(e.target.value);
                          evaluateSwarmConsensus(swarmSymbol, e.target.value);
                        }}
                        className="min-h-[44px] sm:min-h-0 bg-surface-card border border-line rounded-md px-3 py-1.5 text-ink-primary font-mono font-medium focus:outline-none focus:border-accent"
                      >
                        <option value="15m">15 Minutes</option>
                        <option value="1h">1 Hour</option>
                        <option value="4h">4 Hours</option>
                        <option value="1d">1 Day</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => evaluateSwarmConsensus(swarmSymbol, swarmTimeframe)}
                      disabled={isEvaluatingSwarm}
                      className="min-h-[44px] sm:min-h-0 px-3.5 py-1.5 bg-surface-card hover:bg-surface-subtle text-ink-primary font-medium text-xs rounded-md border border-line transition-colors duration-150 flex items-center gap-2"
                    >
                      <i className="fa-solid fa-rotate text-[11px]" aria-hidden="true"></i>
                      <span>{isEvaluatingSwarm ? 'Evaluating...' : 'Re-evaluate'}</span>
                    </button>
                  </div>
                </div>

                {swarmData && (
                  <div className="grid grid-cols-12 gap-4">
                    <div className="col-span-12 lg:col-span-4 p-5 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between text-xs text-ink-muted mb-2">
                          <span className="font-medium">Consensus Synthesis</span>
                          <span className="font-mono tabular-nums">{swarmData.symbol} · {swarmData.timeframe}</span>
                        </div>

                        <div className="text-2xl font-semibold tracking-tight text-emerald-400 my-1">
                          {swarmData.consensus}
                        </div>

                        <p className="text-xs text-ink-secondary leading-relaxed mt-3">
                          Directive: <span className="text-ink-primary font-medium">{swarmData.primaryRecommendation}</span>
                        </p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-line-subtle">
                        <div className="flex items-center justify-between text-xs mb-2">
                          <span className="text-ink-muted font-medium">Collective Conviction</span>
                          <span className="font-mono font-semibold tabular-nums text-ink-primary">
                            {swarmData.confidenceScore}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-surface-subtle rounded overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-[width] duration-150"
                            style={{ width: `${swarmData.confidenceScore}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="col-span-12 lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-ink-primary">
                              01. Fundamental Analyst
                            </span>
                            <span className="text-xs font-mono tabular-nums text-ink-muted">
                              {swarmData.swarmRoles.fundamentalAnalyst.score}/100
                            </span>
                          </div>
                          <p className="text-xs text-ink-secondary leading-relaxed">
                            {swarmData.swarmRoles.fundamentalAnalyst.rationale}
                          </p>
                        </div>
                        <div className="pt-3 mt-3 border-t border-line-subtle flex items-center justify-between text-[11px] text-ink-muted">
                          <span>On-chain MVRV & Rates</span>
                          <span className="text-emerald-400 font-medium">
                            {swarmData.swarmRoles.fundamentalAnalyst.stance}
                          </span>
                        </div>
                      </div>

                      <div className="p-4 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-ink-primary">
                              02. Sentiment Analyst
                            </span>
                            <span className="text-xs font-mono tabular-nums text-ink-muted">
                              {swarmData.swarmRoles.sentimentAnalyst.score}/100
                            </span>
                          </div>
                          <p className="text-xs text-ink-secondary leading-relaxed">
                            {swarmData.swarmRoles.sentimentAnalyst.newsSignal}
                          </p>
                        </div>
                        <div className="pt-3 mt-3 border-t border-line-subtle flex items-center justify-between text-[11px] text-ink-muted">
                          <span>Social Momentum</span>
                          <span className="text-amber-400 font-medium">
                            {swarmData.swarmRoles.sentimentAnalyst.stance}
                          </span>
                        </div>
                      </div>

                      <div className="p-4 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-ink-primary">
                              03. Technical Analyst
                            </span>
                            <span className="text-xs font-mono tabular-nums text-ink-muted">
                              {swarmData.swarmRoles.technicalAnalyst.score}/100
                            </span>
                          </div>
                          <p className="text-xs text-ink-secondary leading-relaxed">
                            {swarmData.swarmRoles.technicalAnalyst.rationale}
                          </p>
                        </div>
                        <div className="pt-3 mt-3 border-t border-line-subtle flex items-center justify-between text-[11px] text-ink-muted">
                          <span className="font-mono tabular-nums">POC: ${swarmData.swarmRoles.technicalAnalyst.volumeProfilePoc}</span>
                          <span className="text-sky-400 font-medium">
                            {swarmData.swarmRoles.technicalAnalyst.stance}
                          </span>
                        </div>
                      </div>

                      <div className="p-4 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-ink-primary">
                              04. Chief Risk Officer
                            </span>
                            <span className={`text-xs font-medium ${
                              swarmData.swarmRoles.riskOfficer.approved ? 'text-emerald-400' : 'text-rose-400'
                            }`}>
                              {swarmData.swarmRoles.riskOfficer.approved ? 'Approved' : 'Restricted'}
                            </span>
                          </div>
                          <p className="text-xs text-ink-secondary leading-relaxed">
                            {swarmData.swarmRoles.riskOfficer.rationale}
                          </p>
                        </div>
                        <div className="pt-3 mt-3 border-t border-line-subtle flex items-center justify-between text-[11px] text-ink-muted">
                          <span className="font-mono tabular-nums">Collar: ±{swarmData.swarmRoles.riskOfficer.recommendedCollarBps} bps</span>
                          <span className="text-ink-secondary font-medium">STP Active</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="p-4 bg-surface-card border border-line rounded-xl flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium text-ink-primary">Execution Pathway:</span>
                    <span className="text-ink-muted">
                      Smart Order Routing (SOR) slicing with pre-trade risk collar verification.
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectTool(tools.find((t) => t.name === 'submit_smart_order') || tools[0]);
                      }}
                      className="min-h-[44px] sm:min-h-0 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs rounded-md transition-colors duration-150"
                    >
                      Stage via SOR
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        setActiveTab('SAMPLING');
                      }}
                      className="min-h-[44px] sm:min-h-0 px-4 py-2 bg-surface-elevated hover:bg-surface-subtle text-ink-primary font-medium text-xs rounded-md border border-line transition-colors duration-150"
                    >
                      Interrogate Rationale
                    </button>
                  </div>
                </div>

                {/* HITL Execution & Staging Blotter */}
                <section className="bg-surface-card border border-line rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-line-subtle flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-ink-primary">
                        Agent Trade Proposals Blotter
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Orders generated by autonomous swarms pending supervisor review.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="flex items-center gap-1 p-0.5 bg-surface-elevated border border-line rounded-md text-xs">
                        {(['ALL', 'STAGED', 'APPROVED', 'REJECTED'] as const).map((filter) => (
                          <button
                            key={filter}
                            type="button"
                            onClick={() => setBlotterFilter(filter)}
                            className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded transition-colors duration-150 ${
                              blotterFilter === filter
                                ? 'bg-surface-card text-ink-primary font-medium'
                                : 'text-ink-muted hover:text-ink-primary'
                            }`}
                          >
                            {filter === 'ALL' ? 'All' : filter.charAt(0) + filter.slice(1).toLowerCase()}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={handleGenerateProposal}
                        disabled={isGeneratingProposal}
                        className="min-h-[44px] sm:min-h-0 px-3.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium rounded-md transition-colors duration-150 flex items-center gap-2"
                      >
                        <i className="fa-solid fa-plus text-[11px]" aria-hidden="true"></i>
                        <span>{isGeneratingProposal ? 'Generating...' : 'Generate Proposal'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-line-subtle text-ink-muted text-[11px] font-medium bg-surface-elevated/60">
                          <th className="py-2.5 px-4">Identifier</th>
                          <th className="py-2.5 px-3">Security</th>
                          <th className="py-2.5 px-3">Side</th>
                          <th className="py-2.5 px-3">Limit Price</th>
                          <th className="py-2.5 px-3">Quantity</th>
                          <th className="py-2.5 px-3">Notional USD</th>
                          <th className="py-2.5 px-3">Conviction</th>
                          <th className="py-2.5 px-3">Pre-Trade Risk</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-subtle font-mono tabular-nums">
                        {filteredProposals.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="py-8 text-center text-ink-muted font-sans">
                              No orders currently matching this view filter.
                            </td>
                          </tr>
                        ) : (
                          filteredProposals.map((p) => (
                            <tr key={p.id} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                              <td className="py-2.5 px-4 text-ink-muted">{p.id}</td>
                              <td className="py-2.5 px-3 font-semibold text-ink-primary">{p.symbol}</td>
                              <td className="py-2.5 px-3">
                                <span className={p.side === 'Buy' ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                                  {p.side}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-ink-secondary">${p.price.toLocaleString()}</td>
                              <td className="py-2.5 px-3 text-ink-secondary">{p.amount}</td>
                              <td className="py-2.5 px-3 text-ink-primary">${p.notionalUsd?.toLocaleString()}</td>
                              <td className="py-2.5 px-3 text-accent">{p.confidenceScore}%</td>
                              <td className="py-2.5 px-3 font-sans">
                                <span className={p.riskCheck?.passed ? 'text-emerald-400' : 'text-rose-400'}>
                                  {p.riskCheck?.passed ? 'Passed' : 'Blocked'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-sans">
                                <span className="text-ink-secondary">
                                  {p.status === 'STAGED' ? 'Awaiting Review' : p.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-sans">
                                {p.status === 'STAGED' ? (
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleApproveProposal(p.id)}
                                      className="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs transition-colors duration-150"
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRejectProposal(p.id)}
                                      className="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded bg-surface-elevated hover:bg-surface-subtle text-ink-secondary border border-line font-medium text-xs transition-colors duration-150"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-ink-muted text-xs">Archived</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* TAB 2: REGISTERED TOOLS EXPLORER */}
            {activeTab === 'EXPLORER' && (
              <div className="h-full flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden">
                <div className="p-4 border-b border-line-subtle flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 w-full sm:w-72 bg-surface-elevated border border-line rounded-md px-3 py-1.5">
                      <i className="fa-solid fa-magnifying-glass text-ink-muted text-xs" aria-hidden="true"></i>
                      <input
                        type="text"
                        placeholder="Search tools by name or description..."
                        value={searchFilter}
                        onChange={(e) => setSearchFilter(e.target.value)}
                        className="bg-transparent border-none outline-none text-xs w-full text-ink-primary placeholder:text-ink-muted font-sans"
                      />
                    </div>

                    <div className="flex items-center gap-1 p-0.5 bg-surface-elevated border border-line rounded-md text-xs overflow-x-auto no-scrollbar">
                      {['ALL', 'MICROSTRUCTURE', 'AGENTS', 'GOVERNANCE', 'EXECUTION'].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setToolCategoryFilter(cat)}
                          className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded transition-colors duration-150 whitespace-nowrap ${
                            toolCategoryFilter === cat
                              ? 'bg-surface-card text-ink-primary font-medium'
                              : 'text-ink-muted hover:text-ink-primary'
                          }`}
                        >
                          {cat === 'ALL' ? 'All' : cat.charAt(0) + cat.slice(1).toLowerCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <span className="text-xs font-mono tabular-nums text-ink-muted">
                    {filteredTools.length} of {tools.length} Tools
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredTools.map((tool) => {
                    const reqProps = tool.inputSchema.required || [];
                    const allProps = Object.keys(tool.inputSchema.properties || {});
                    return (
                      <div
                        key={tool.name}
                        className="p-4 rounded-xl border border-line-subtle bg-surface-elevated/60 hover:border-line flex flex-col justify-between transition-colors duration-150"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3 mb-2">
                            <span className="font-mono text-xs font-semibold text-ink-primary">
                              {tool.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSelectTool(tool)}
                              className="min-h-[36px] sm:min-h-0 px-2.5 py-1 rounded bg-surface-card hover:bg-surface-subtle border border-line text-ink-primary text-xs font-medium transition-colors duration-150 shrink-0"
                            >
                              Test Call
                            </button>
                          </div>
                          <p className="text-xs text-ink-muted leading-relaxed mb-3">
                            {tool.description}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-line-subtle text-xs">
                          <div className="flex items-center gap-2 text-ink-muted flex-wrap">
                            <span className="font-medium">Parameters:</span>
                            {allProps.length === 0 ? (
                              <span>None</span>
                            ) : (
                              allProps.map((prop) => (
                                <span
                                  key={prop}
                                  className={`font-mono text-[11px] ${
                                    reqProps.includes(prop) ? 'text-accent font-semibold' : 'text-ink-secondary'
                                  }`}
                                >
                                  {prop}{reqProps.includes(prop) ? '*' : ''}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: INTERACTIVE RPC TESTER */}
            {activeTab === 'TESTER' && (
              <div className="h-full grid grid-cols-12 gap-4 overflow-y-auto lg:overflow-hidden">
                <div className="col-span-12 lg:col-span-6 flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden min-h-[320px]">
                  <div className="p-4 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink-primary">Interactive RPC Console</span>
                    <select
                      value={selectedTool}
                      onChange={(e) => {
                        const match = tools.find((t) => t.name === e.target.value);
                        if (match) handleSelectTool(match);
                      }}
                      className="min-h-[44px] sm:min-h-0 bg-surface-elevated border border-line rounded-md px-3 py-1 text-ink-primary font-mono text-xs focus:outline-none focus:border-accent"
                    >
                      {tools.map((t) => (
                        <option key={t.name} value={t.name}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex-1 p-4 flex flex-col gap-3 overflow-hidden">
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span className="font-medium">Request Payload (JSON Arguments)</span>
                      <span>Validated against Tool Schema</span>
                    </div>
                    <textarea
                      value={testArgs}
                      onChange={(e) => setTestArgs(e.target.value)}
                      className="flex-1 bg-surface-primary border border-line rounded-lg p-3 text-xs font-mono text-ink-primary resize-none outline-none focus:border-accent leading-relaxed"
                    />

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-ink-muted">PTR Engine Active</span>
                      <button
                        type="button"
                        onClick={handleExecuteTool}
                        disabled={isExecuting}
                        className="min-h-[44px] sm:min-h-0 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs rounded-md transition-colors duration-150 flex items-center gap-2"
                      >
                        <i className="fa-solid fa-play text-[11px]" aria-hidden="true"></i>
                        <span>{isExecuting ? 'Executing...' : 'Execute Tool'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="col-span-12 lg:col-span-6 flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden min-h-[320px]">
                  <div className="p-4 border-b border-line-subtle flex items-center justify-between">
                    <span className="text-sm font-semibold text-ink-primary">Response Payload</span>
                    <span className="text-xs font-mono text-ink-muted">JSON-RPC 2.0</span>
                  </div>
                  <div className="flex-1 p-4 overflow-hidden flex flex-col">
                    <pre className="flex-1 bg-surface-primary border border-line rounded-lg p-3 text-xs font-mono overflow-auto text-emerald-400 leading-relaxed">
                      {testResponse}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: REVERSE-RPC SAMPLING */}
            {activeTab === 'SAMPLING' && (
              <div className="h-full grid grid-cols-12 gap-4 overflow-y-auto lg:overflow-hidden">
                <div className="col-span-12 lg:col-span-6 flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-line-subtle">
                    <h3 className="text-sm font-semibold text-ink-primary">
                      Reverse-RPC Sampling Interrogation
                    </h3>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Validates trade rationales against institutional risk mandates prior to execution.
                    </p>
                  </div>

                  <div className="flex-1 p-4 flex flex-col gap-4 overflow-y-auto">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-ink-muted font-medium block mb-1">Security</label>
                        <input
                          type="text"
                          value={samplingSymbol}
                          onChange={(e) => setSamplingSymbol(e.target.value)}
                          className="w-full min-h-[44px] sm:min-h-0 bg-surface-elevated border border-line rounded-md px-3 py-1.5 text-ink-primary font-mono text-xs uppercase"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-ink-muted font-medium block mb-1">Action</label>
                        <select
                          value={samplingAction}
                          onChange={(e) => setSamplingAction(e.target.value as any)}
                          className="w-full min-h-[44px] sm:min-h-0 bg-surface-elevated border border-line rounded-md px-3 py-1.5 text-ink-primary font-medium text-xs outline-none"
                        >
                          <option value="BUY">Buy</option>
                          <option value="SELL">Sell</option>
                          <option value="FLATTEN">Flatten</option>
                          <option value="HEDGE">Hedge</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-ink-muted font-medium block mb-1">Notional Value (USD)</label>
                      <input
                        type="number"
                        value={samplingNotional}
                        onChange={(e) => setSamplingNotional(Number(e.target.value))}
                        className="w-full min-h-[44px] sm:min-h-0 bg-surface-elevated border border-line rounded-md px-3 py-1.5 text-ink-primary font-mono tabular-nums text-xs"
                      />
                    </div>

                    <div>
                      <label className="text-xs text-ink-muted font-medium block mb-1">
                        Agent Trading Rationale & Thesis
                      </label>
                      <textarea
                        value={samplingRationale}
                        onChange={(e) => setSamplingRationale(e.target.value)}
                        rows={4}
                        className="w-full bg-surface-primary border border-line rounded-md p-3 text-ink-primary text-xs font-mono resize-none outline-none focus:border-accent leading-relaxed"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleRunSampling}
                      disabled={isSampling}
                      className="min-h-[44px] py-2.5 bg-accent hover:opacity-90 text-black font-semibold text-xs rounded-md transition-opacity duration-150 flex items-center justify-center gap-2 mt-1"
                    >
                      <i className="fa-solid fa-check-double text-[11px]" aria-hidden="true"></i>
                      <span>{isSampling ? 'Interrogating...' : 'Interrogate Rationale'}</span>
                    </button>
                  </div>
                </div>

                <div className="col-span-12 lg:col-span-6 flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden min-h-[280px]">
                  <div className="p-4 border-b border-line-subtle flex items-center justify-between">
                    <span className="text-sm font-semibold text-ink-primary">Chief Risk Officer Assessment</span>
                    {samplingResult && (
                      <span className={`text-xs font-semibold ${
                        samplingResult.complianceStatus === 'APPROVED' ? 'text-emerald-400' : 'text-rose-400'
                      }`}>
                        {samplingResult.complianceStatus === 'APPROVED' ? 'Compliance Approved' : 'Risk Blocked'}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 p-4 overflow-hidden flex flex-col">
                    <pre className="flex-1 bg-surface-primary border border-line rounded-lg p-3 text-xs font-mono overflow-auto text-accent leading-relaxed">
                      {samplingResult ? JSON.stringify(samplingResult, null, 2) : 'Awaiting Reverse-RPC sampling evaluation...'}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: ZERO-KNOWLEDGE PRE-TRADE PROOFS */}
            {activeTab === 'ZK_PROOFS' && (
              <div className="h-full grid grid-cols-12 gap-4 overflow-y-auto lg:overflow-hidden">
                <div className="col-span-12 lg:col-span-6 flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-line-subtle">
                    <h3 className="text-sm font-semibold text-ink-primary">
                      Zero-Knowledge Pre-Trade Attestation
                    </h3>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Proves collateral solvency and collar bounds without revealing fund balances (Groth16 / BN254).
                    </p>
                  </div>

                  <div className="flex-1 p-4 flex flex-col gap-4 overflow-y-auto">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-xs text-ink-muted font-medium block mb-1">Security</label>
                        <input
                          type="text"
                          value={zkSymbol}
                          onChange={(e) => setZkSymbol(e.target.value)}
                          className="w-full min-h-[44px] sm:min-h-0 bg-surface-elevated border border-line rounded-md px-3 py-1.5 text-ink-primary font-mono text-xs uppercase"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-ink-muted font-medium block mb-1">Side</label>
                        <select
                          value={zkSide}
                          onChange={(e) => setZkSide(e.target.value as any)}
                          className="w-full min-h-[44px] sm:min-h-0 bg-surface-elevated border border-line rounded-md px-3 py-1.5 text-ink-primary font-medium text-xs outline-none"
                        >
                          <option value="Buy">Buy</option>
                          <option value="Sell">Sell</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-ink-muted font-medium block mb-1">Quantity</label>
                        <input
                          type="number"
                          step="0.1"
                          value={zkAmount}
                          onChange={(e) => setZkAmount(Number(e.target.value))}
                          className="w-full min-h-[44px] sm:min-h-0 bg-surface-elevated border border-line rounded-md px-3 py-1.5 text-ink-primary font-mono tabular-nums text-xs"
                        />
                      </div>
                    </div>

                    <div className="p-3.5 bg-surface-primary border border-line-subtle rounded-lg text-xs flex flex-col gap-1.5 text-ink-muted">
                      <span className="font-medium text-ink-primary">Verified Circuit Invariants:</span>
                      <span>1. CollateralSolvency ≥ MarginRequirement</span>
                      <span>2. PriceCollar within ±500 bps of BVAL mid</span>
                      <span>3. STP Disjoint Account Hash</span>
                      <span>4. Agent Rate Limiter ≤ 10 TPS</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleGenerateZkProof}
                      disabled={isGeneratingZk}
                      className="min-h-[44px] py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-md transition-colors duration-150 flex items-center justify-center gap-2 mt-1"
                    >
                      <i className="fa-solid fa-shield-halved text-[11px]" aria-hidden="true"></i>
                      <span>{isGeneratingZk ? 'Proving...' : 'Generate & Verify ZK Proof'}</span>
                    </button>
                  </div>
                </div>

                <div className="col-span-12 lg:col-span-6 flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden min-h-[280px]">
                  <div className="p-4 border-b border-line-subtle flex items-center justify-between">
                    <span className="text-sm font-semibold text-ink-primary">Cryptographic Attestation Result</span>
                    {zkProofResult?.zkProofVerification && (
                      <span className="text-xs font-mono tabular-nums text-indigo-300">
                        Latency: {zkProofResult.zkProofVerification.verificationLatencyMs} ms
                      </span>
                    )}
                  </div>
                  <div className="flex-1 p-4 overflow-hidden flex flex-col">
                    <pre className="flex-1 bg-surface-primary border border-line rounded-lg p-3 text-xs font-mono overflow-auto text-indigo-300 leading-relaxed">
                      {zkProofResult ? JSON.stringify(zkProofResult, null, 2) : 'Awaiting proof generation...'}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: DYNAMIC CONTEXT RESOURCES */}
            {activeTab === 'RESOURCES' && (
              <div className="h-full grid grid-cols-12 gap-4 overflow-y-auto lg:overflow-hidden">
                <div className="col-span-12 lg:col-span-5 flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-line-subtle">
                    <h3 className="text-sm font-semibold text-ink-primary">Context Resource Catalog</h3>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Semantic state endpoints accessible to agent clients.
                    </p>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
                    {RESOURCE_URIS.map((res) => (
                      <button
                        key={res.uri}
                        type="button"
                        onClick={() => handleFetchResource(res.uri)}
                        className={`text-left p-3 rounded-lg border cursor-pointer transition-colors duration-150 ${
                          activeResourceUri === res.uri
                            ? 'bg-accent-soft border-accent/60 text-ink-primary'
                            : 'bg-surface-elevated/60 border-line-subtle text-ink-secondary hover:border-line'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-semibold text-xs text-ink-primary">{res.label}</span>
                          <code className="text-[11px] text-sky-400 font-mono truncate">{res.uri}</code>
                        </div>
                        <p className="text-xs text-ink-muted">{res.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="col-span-12 lg:col-span-7 flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden min-h-[280px]">
                  <div className="p-4 border-b border-line-subtle flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink-primary">Live Resource Stream</span>
                    <span className="text-xs font-mono text-ink-muted truncate">{activeResourceUri}</span>
                  </div>
                  <div className="flex-1 p-4 overflow-hidden flex flex-col">
                    <pre className="flex-1 bg-surface-primary border border-line rounded-lg p-3 text-xs font-mono overflow-auto text-sky-300 leading-relaxed">
                      {isLoadingResource ? 'Streaming resource context...' : resourcePayload}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 7: AUDIT BLOTTER */}
            {activeTab === 'LOGS' && (
              <div className="h-full flex flex-col bg-surface-card border border-line rounded-xl overflow-hidden">
                <div className="p-4 border-b border-line-subtle flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-ink-primary">
                      Real-Time Audit Trail
                    </h3>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Complete immutable ledger of all incoming agent RPC executions.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleExportAuditLogs('CSV')}
                      className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-md bg-surface-elevated hover:bg-surface-subtle border border-line text-ink-primary text-xs font-medium transition-colors duration-150"
                    >
                      Export CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportAuditLogs('JSON')}
                      className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-md bg-surface-elevated hover:bg-surface-subtle border border-line text-ink-primary text-xs font-medium transition-colors duration-150"
                    >
                      Export JSON
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line-subtle text-ink-muted text-[11px] font-medium bg-surface-elevated/60">
                        <th className="py-2.5 px-4">Identifier</th>
                        <th className="py-2.5 px-3">Timestamp (UTC)</th>
                        <th className="py-2.5 px-3">Method</th>
                        <th className="py-2.5 px-3">Tool</th>
                        <th className="py-2.5 px-3">Latency</th>
                        <th className="py-2.5 px-3">Outcome</th>
                        <th className="py-2.5 px-4">Summary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle font-mono tabular-nums">
                      {auditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-ink-muted font-sans">
                            No agent RPC interactions recorded yet.
                          </td>
                        </tr>
                      ) : (
                        auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-surface-subtle/50 transition-colors duration-150">
                            <td className="py-2.5 px-4 text-ink-muted">{log.id.slice(0, 8)}</td>
                            <td className="py-2.5 px-3 text-ink-muted">{log.timestamp.replace('T', ' ').slice(0, 19)}</td>
                            <td className="py-2.5 px-3 text-sky-400 font-semibold">{log.method}</td>
                            <td className="py-2.5 px-3 text-ink-primary">{log.tool || '-'}</td>
                            <td className="py-2.5 px-3 text-ink-secondary">{log.durationMs} ms</td>
                            <td className="py-2.5 px-3 font-sans">
                              <span className={log.success ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'}>
                                {log.success ? 'Success' : 'Error'}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-ink-muted truncate max-w-sm">{log.resultSummary || '-'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 8: CLIENT CONNECTORS */}
            {activeTab === 'CONNECTORS' && (
              <div className="h-full grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto">
                <div className="p-5 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-sm font-semibold text-ink-primary">
                        Desktop Stdio Configuration
                      </h3>
                      <button
                        type="button"
                        onClick={handleCopyClaudeConfig}
                        className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-md bg-surface-elevated hover:bg-surface-subtle text-ink-primary border border-line font-medium text-xs transition-colors duration-150"
                      >
                        Copy JSON
                      </button>
                    </div>
                    <p className="text-xs text-ink-muted mb-3">
                      Mount as an IPC stdio process inside <code className="text-sky-300 bg-surface-elevated px-1 py-0.5 rounded font-mono">claude_desktop_config.json</code>:
                    </p>
                    <pre className="bg-surface-primary border border-line rounded-lg p-3 text-xs font-mono text-sky-300 overflow-x-auto leading-relaxed">
{JSON.stringify(status?.clientConfigs?.claudeDesktop || {
  mcpServers: {
    'nexus-terminal': {
      command: 'npx',
      args: ['-y', 'tsx', 'mcp-server.ts'],
    },
  },
}, null, 2)}
                    </pre>
                  </div>
                </div>

                <div className="p-5 bg-surface-card border border-line rounded-xl flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-sm font-semibold text-ink-primary">
                        IDE SSE Connector
                      </h3>
                      <button
                        type="button"
                        onClick={handleCopyCursorConfig}
                        className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-md bg-surface-elevated hover:bg-surface-subtle text-ink-primary border border-line font-medium text-xs transition-colors duration-150"
                      >
                        Copy Endpoint
                      </button>
                    </div>
                    <p className="text-xs text-ink-muted mb-3">
                      Connect via IDE Settings &gt; Features &gt; MCP:
                    </p>
                    <div className="p-3.5 bg-surface-primary border border-line rounded-lg text-xs flex flex-col gap-2 text-ink-secondary font-mono">
                      <div><strong className="font-sans text-ink-muted">Name:</strong> nexus-terminal</div>
                      <div><strong className="font-sans text-ink-muted">Type:</strong> sse</div>
                      <div><strong className="font-sans text-ink-muted">URL:</strong> <span className="text-indigo-300 break-all">{window.location.origin}/mcp/sse</span></div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
