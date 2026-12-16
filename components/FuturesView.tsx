import React, { useState } from 'react';
import { FuturesTrading } from './FuturesTrading';
import { ViewState } from '../types';

interface FuturesViewProps {
  symbol?: string;
  onBack?: () => void;
  onSymbolChange?: (symbol: string) => void;
  onSwitchMarketMode?: (mode: 'SPOT' | 'FUTURES') => void;
  onNavigateToView?: (view: ViewState, symbol?: string) => void;
}

export const FuturesView: React.FC<FuturesViewProps> = ({
  symbol: propSymbol,
  onBack,
  onSymbolChange,
  onSwitchMarketMode,
  onNavigateToView,
}) => {
  const [localSymbol, setLocalSymbol] = useState<string>('BTCUSDT');
  const activeSymbol = propSymbol || localSymbol;

  return (
    <FuturesTrading
      symbol={activeSymbol}
      onBack={onBack || (() => {})}
      onSymbolChange={onSymbolChange || setLocalSymbol}
      onSwitchMarketMode={onSwitchMarketMode}
      onNavigateToView={onNavigateToView}
    />
  );
};