import React from 'react';
import {
  OptionsVolatilityHub,
  OptionsHubTab,
} from '@/components/trading/OptionsVolatilityHub';

interface OptionsViewProps {
  initialTab?: OptionsHubTab;
  selectedSymbol?: string;
  onSelectSymbol?: (symbol: string) => void;
  onBackToTrade?: () => void;
  onOpenOneTerminal?: () => void;
  onOpenVolSurface?: () => void;
  onOpenRatesYieldHub?: () => void;
}

export const OptionsView: React.FC<OptionsViewProps> = ({
  initialTab = 'CHAIN',
  selectedSymbol,
  onSelectSymbol,
  onBackToTrade,
  onOpenOneTerminal,
  onOpenRatesYieldHub,
}) => {
  return (
    <OptionsVolatilityHub
      initialTab={initialTab}
      selectedSymbol={selectedSymbol}
      onSelectSymbol={onSelectSymbol}
      onBackToTrade={onBackToTrade}
      onOpenOneTerminal={onOpenOneTerminal}
      onOpenRatesYieldHub={onOpenRatesYieldHub}
    />
  );
};
