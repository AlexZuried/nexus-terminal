import React, { useState, useEffect } from 'react';

interface FuturesCalculatorProps {
  isOpen: boolean;
  onClose: () => void;
  currentPrice: number;
}

type Tab = 'PNL' | 'TARGET' | 'LIQ';
type Side = 'LONG' | 'SHORT';

export const FuturesCalculator: React.FC<FuturesCalculatorProps> = ({ isOpen, onClose, currentPrice }) => {
  const [activeTab, setActiveTab] = useState<Tab>('PNL');
  const [side, setSide] = useState<Side>('LONG');
  const [leverage, setLeverage] = useState<number>(20);
  
  // Inputs
  const [entryPrice, setEntryPrice] = useState<string>('');
  const [exitPrice, setExitPrice] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('');
  const [targetRoe, setTargetRoe] = useState<string>('');
  const [walletBalance, setWalletBalance] = useState<string>('');

  // Results
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    if (isOpen && currentPrice) {
      setEntryPrice(currentPrice.toString());
    }
  }, [isOpen, currentPrice]);

  useEffect(() => {
    calculate();
  }, [activeTab, side, leverage, entryPrice, exitPrice, quantity, targetRoe, walletBalance]);

  const calculate = () => {
    const entry = parseFloat(entryPrice);
    const qty = parseFloat(quantity);
    const lev = leverage;

    if (isNaN(entry) || entry <= 0) {
        setResult(null);
        return;
    }

    if (activeTab === 'PNL') {
        const exit = parseFloat(exitPrice);
        if (isNaN(exit) || isNaN(qty)) {
             setResult(null);
             return;
        }

        const initialMargin = (entry * qty) / lev;
        let pnl = 0;
        
        if (side === 'LONG') {
            pnl = (exit - entry) * qty;
        } else {
            pnl = (entry - exit) * qty;
        }

        const roe = (pnl / initialMargin) * 100;

        setResult({
            initialMargin,
            pnl,
            roe
        });
    } 
    else if (activeTab === 'TARGET') {
        const roeVal = parseFloat(targetRoe);
        if (isNaN(roeVal)) {
            setResult(null);
            return;
        }

        // Formula: ROE% = ((Exit - Entry) * SideDir * Leverage / Entry) * 100
        // Long Exit = Entry * (1 + ROE/100 / Lev)
        // Short Exit = Entry * (1 - ROE/100 / Lev)
        
        let target = 0;
        const roeFactor = (roeVal / 100) / lev;

        if (side === 'LONG') {
            target = entry * (1 + roeFactor);
        } else {
            target = entry * (1 - roeFactor);
        }

        setResult({ targetPrice: target });
    } 
    else if (activeTab === 'LIQ') {
        // Simplified Isolated Liquidation
        // Long Liq = Entry * (1 - 1/Lev)
        // Short Liq = Entry * (1 + 1/Lev)
        // Note: Real binance formula includes maintenance margin, simplified here for estimation
        
        // If wallet balance is provided, we can treat it as isolated margin addition? 
        // For simplicity in this UI, we assume Isolated Mode where Margin = Entry/Lev (standard)
        
        let liq = 0;
        const marginRate = 1 / lev; 
        // Adding a 0.5% maintenance margin buffer approx
        const mm = 0.005; 

        if (side === 'LONG') {
            liq = entry * (1 - marginRate + mm);
        } else {
            liq = entry * (1 + marginRate - mm);
        }
        
        if (liq < 0) liq = 0;

        setResult({ liquidationPrice: liq });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-binance-card w-full max-w-lg rounded-xl border border-binance-border shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">
        
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-binance-border bg-binance-bg/50">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <i className="fa-solid fa-calculator text-binance-yellow"></i> Futures Calculator
          </h2>
          <button onClick={onClose} className="text-binance-muted hover:text-white transition">
            <i className="fa-solid fa-xmark text-xl"></i>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-binance-border">
            {['PNL', 'TARGET', 'LIQ'].map(t => (
                <button
                    key={t}
                    onClick={() => { setActiveTab(t as Tab); setResult(null); }}
                    className={`flex-1 py-3 text-sm font-bold transition border-b-2 ${activeTab === t ? 'text-binance-yellow border-binance-yellow bg-binance-yellow/5' : 'text-binance-muted border-transparent hover:text-white'}`}
                >
                    {t === 'PNL' ? 'PNL' : t === 'TARGET' ? 'Target Price' : 'Liquidation'}
                </button>
            ))}
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto custom-scrollbar space-y-6">
            
            {/* Side & Leverage */}
            <div className="flex gap-4">
                <div className="flex bg-binance-bg p-1 rounded border border-binance-border w-1/2">
                    <button 
                        onClick={() => setSide('LONG')}
                        className={`flex-1 py-1.5 rounded text-xs font-bold transition ${side === 'LONG' ? 'bg-binance-green text-white' : 'text-binance-muted hover:text-white'}`}
                    >
                        Long
                    </button>
                    <button 
                        onClick={() => setSide('SHORT')}
                        className={`flex-1 py-1.5 rounded text-xs font-bold transition ${side === 'SHORT' ? 'bg-binance-red text-white' : 'text-binance-muted hover:text-white'}`}
                    >
                        Short
                    </button>
                </div>
                <div className="w-1/2 relative flex items-center">
                    <span className="absolute left-0 text-xs text-binance-muted uppercase font-bold">Lev</span>
                    <input 
                        type="range" 
                        min="1" max="125" 
                        value={leverage} 
                        onChange={(e) => setLeverage(parseInt(e.target.value))}
                        className="w-full mx-8 accent-binance-yellow h-1 bg-binance-border rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="absolute right-0 text-sm font-bold text-white w-8 text-right">{leverage}x</span>
                </div>
            </div>

            {/* Common Inputs */}
            <div className="space-y-4">
                <div className="relative">
                    <label className="text-xs text-binance-muted mb-1 block">Entry Price</label>
                    <div className="relative">
                        <input 
                            type="number" 
                            value={entryPrice}
                            onChange={(e) => setEntryPrice(e.target.value)}
                            className="w-full bg-binance-bg border border-binance-border rounded p-2 pl-3 text-sm text-white focus:border-binance-yellow outline-none"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-binance-muted">USDT</span>
                    </div>
                </div>

                {/* Conditional Inputs */}
                {activeTab === 'PNL' && (
                    <>
                        <div className="relative">
                            <label className="text-xs text-binance-muted mb-1 block">Exit Price</label>
                            <div className="relative">
                                <input 
                                    type="number" 
                                    value={exitPrice}
                                    onChange={(e) => setExitPrice(e.target.value)}
                                    className="w-full bg-binance-bg border border-binance-border rounded p-2 pl-3 text-sm text-white focus:border-binance-yellow outline-none"
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-binance-muted">USDT</span>
                            </div>
                        </div>
                        <div className="relative">
                            <label className="text-xs text-binance-muted mb-1 block">Quantity</label>
                            <div className="relative">
                                <input 
                                    type="number" 
                                    value={quantity}
                                    onChange={(e) => setQuantity(e.target.value)}
                                    className="w-full bg-binance-bg border border-binance-border rounded p-2 pl-3 text-sm text-white focus:border-binance-yellow outline-none"
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-binance-muted">Asset</span>
                            </div>
                        </div>
                    </>
                )}

                {activeTab === 'TARGET' && (
                    <div className="relative">
                        <label className="text-xs text-binance-muted mb-1 block">Target ROE %</label>
                        <div className="relative">
                            <input 
                                type="number" 
                                value={targetRoe}
                                onChange={(e) => setTargetRoe(e.target.value)}
                                className="w-full bg-binance-bg border border-binance-border rounded p-2 pl-3 text-sm text-white focus:border-binance-yellow outline-none"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-binance-muted">%</span>
                        </div>
                    </div>
                )}
            </div>

            {/* Results Display */}
            <div className="bg-binance-bg/50 border border-binance-border rounded-lg p-4 mt-6">
                {result ? (
                    <div className="space-y-3">
                        {activeTab === 'PNL' && (
                            <>
                                <div className="flex justify-between items-center border-b border-binance-border pb-2">
                                    <span className="text-sm text-binance-muted">Initial Margin</span>
                                    <span className="text-sm font-mono text-white">{result.initialMargin.toFixed(2)} USDT</span>
                                </div>
                                <div className="flex justify-between items-center border-b border-binance-border pb-2">
                                    <span className="text-sm text-binance-muted">PNL</span>
                                    <span className={`text-lg font-mono font-bold ${result.pnl >= 0 ? 'text-binance-green' : 'text-binance-red'}`}>
                                        {result.pnl >= 0 ? '+' : ''}{result.pnl.toFixed(2)} USDT
                                    </span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-binance-muted">ROE</span>
                                    <span className={`text-lg font-mono font-bold ${result.roe >= 0 ? 'text-binance-green' : 'text-binance-red'}`}>
                                        {result.roe >= 0 ? '+' : ''}{result.roe.toFixed(2)}%
                                    </span>
                                </div>
                            </>
                        )}

                        {activeTab === 'TARGET' && (
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-binance-muted">Target Price</span>
                                <span className="text-xl font-mono font-bold text-binance-yellow">
                                    {result.targetPrice.toFixed(2)} USDT
                                </span>
                            </div>
                        )}

                        {activeTab === 'LIQ' && (
                             <div className="flex justify-between items-center">
                                <span className="text-sm text-binance-muted">Est. Liquidation Price</span>
                                <span className="text-xl font-mono font-bold text-binance-red">
                                    {result.liquidationPrice.toFixed(2)} USDT
                                </span>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="text-center text-binance-muted text-sm py-4">
                        Enter values to calculate
                    </div>
                )}
            </div>
        </div>
      </div>
    </div>
  );
};