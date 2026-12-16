import React, { useEffect, useRef, useState, useMemo } from 'react';
import { createChart, ColorType, IChartApi, ISeriesApi, UTCTimestamp, LineStyle } from 'lightweight-charts';
import { CandleData, ColorTheme, IndicatorState, OnChartOrder, RiskRewardBracketConfig } from '@/types';
import { calculateSMA, calculateEMA, calculateBollingerBands, calculateRSI, calculateMACD } from '@/services/market/indicatorService';
import { OnChartRiskBracket } from '@/components/chart/OnChartRiskBracket';
import { ChartCrosshairQuickAction } from '@/components/chart/ChartCrosshairQuickAction';
import { OnChartOrderPills } from '@/components/chart/OnChartOrderPills';
import { VolumeProfileOverlay } from '@/components/chart/VolumeProfileOverlay';
import { calculateVolumeProfile } from '@/services/market/orderFlowService';
import { ChartDrawingToolbar, ChartDrawingTool, ChartDrawingItem } from '@/components/chart/ChartDrawingToolbar';
import { ChartDrawingOverlay } from '@/components/chart/ChartDrawingOverlay';
import { ChartOhlcHud, ChartTypeMode } from '@/components/chart/ChartOhlcHud';
import { soundService } from '@/services/system/soundService';
import { themeService } from '@/services/system/themeService';
import { formatSymbolPrice, getPriceDecimals } from '@/services/market/binanceService';

interface ChartComponentProps {
  data?: CandleData[];
  candles?: CandleData[];
  indicators: IndicatorState;
  colors?: {
    backgroundColor?: string;
    textColor?: string;
  };
  symbol?: string;
  interval?: string;
  currentPrice?: number;
  openOrders?: OnChartOrder[];
  onCancelOrder?: (orderId: string) => void;
  onSetInputPrice?: (price: string) => void;
  bracketConfig?: RiskRewardBracketConfig;
  onChangeBracketConfig?: (newConfig: RiskRewardBracketConfig) => void;
  onApplyBracketToTicket?: (entry: number, amount: number, tp: number, sl: number, side: 'Buy' | 'Sell') => void;
  onExecuteBracket?: (entry: number, amount: number, tp: number, sl: number, side: 'Buy' | 'Sell') => void;
  showOnChartOrders?: boolean;
  showBracketTool?: boolean;
  onToggleBracketTool?: () => void;
  showVolumeProfile?: boolean;
  onToggleVolumeProfile?: () => void;
}

export const ChartComponent: React.FC<ChartComponentProps> = ({
  data: propData,
  candles: propCandles,
  indicators,
  colors,
  symbol = 'BTCUSDT',
  interval = '15m',
  currentPrice = 0,
  openOrders = [],
  onCancelOrder,
  onSetInputPrice,
  bracketConfig,
  onChangeBracketConfig,
  onApplyBracketToTicket,
  onExecuteBracket,
  showOnChartOrders = true,
  showBracketTool = false,
  onToggleBracketTool,
  showVolumeProfile = false,
  onToggleVolumeProfile,
}) => {
  // Normalize candle data
  const data = useMemo(() => {
    if (Array.isArray(propData) && propData.length > 0) return propData;
    if (Array.isArray(propCandles) && propCandles.length > 0) return propCandles;
    return [];
  }, [propData, propCandles]);

  // Container Refs
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const secondaryContainerRef = useRef<HTMLDivElement>(null);
  
  // Volume Profile (VPVR) State
  const [vpvrBins, setVpvrBins] = useState<number>(36);
  const vpvrData = useMemo(() => {
    if (!showVolumeProfile || !data || data.length === 0) return null;
    return calculateVolumeProfile(data, vpvrBins);
  }, [data, showVolumeProfile, vpvrBins]);
  
  // API Refs
  const chartRef = useRef<IChartApi | null>(null);
  const secondaryChartRef = useRef<IChartApi | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const isMainDisposedRef = useRef<boolean>(false);
  const isSecDisposedRef = useRef<boolean>(false);

  // Synchronization and Event Listener Refs (to allow clean unsubscription)
  const crosshairHandlerRef = useRef<((param: any) => void) | null>(null);
  const mainSyncHandlerRef = useRef<((range: any) => void) | null>(null);
  const secSyncHandlerRef = useRef<((range: any) => void) | null>(null);

  // Series Refs (to update data without re-creating)
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const lineSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const areaSeriesRef = useRef<ISeriesApi<"Area"> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  
  // Overlay Series Refs
  const maSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const emaSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const bbUpperRef = useRef<ISeriesApi<"Line"> | null>(null);
  const bbLowerRef = useRef<ISeriesApi<"Line"> | null>(null);

  // Secondary Chart Series Refs
  const rsiSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const macdSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const signalSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const histSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);

  // Phase 2 & Phase 8: Price Line & Crosshair Refs
  const orderPriceLinesRef = useRef<{ series: any; line: any }[]>([]);
  const bracketPriceLinesRef = useRef<{ series: any; entry: any; tp: any; sl: any }>({ series: null, entry: null, tp: null, sl: null });
  const [hoverPrice, setHoverPrice] = useState<number | null>(null);
  const [hoverCandle, setHoverCandle] = useState<CandleData | null>(null);

  // Phase 8: Chart Modes, Drawing Tools & Viewport Telemetry State
  const [chartType, setChartType] = useState<ChartTypeMode>('CANDLES');
  const [activeDrawingTool, setActiveDrawingTool] = useState<ChartDrawingTool>('CURSOR');
  const [drawings, setDrawings] = useState<ChartDrawingItem[]>([]);
  const [currentDrawing, setCurrentDrawing] = useState<ChartDrawingItem | null>(null);
  const [containerDimensions, setContainerDimensions] = useState<{ width: number; height: number }>({ width: 800, height: 500 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const chartTypeRef = useRef<ChartTypeMode>(chartType);
  chartTypeRef.current = chartType;

  // Refs for fresh closure access inside Lightweight Charts subscriptions
  const dataRef = useRef<CandleData[]>(data);
  dataRef.current = data;

  const refPriceForDecimals = currentPrice > 0 ? currentPrice : (data.length > 0 ? data[data.length - 1].close : 100);
  const priceDecimals = getPriceDecimals(refPriceForDecimals);
  const priceDecimalsRef = useRef<number>(priceDecimals);
  priceDecimalsRef.current = priceDecimals;

  // State to track first load for fitContent
  const isFirstLoad = useRef(true);

  // Base asset helper
  const baseAsset = useMemo(() => symbol.replace('USDT', ''), [symbol]);

  // Orders filtered for current symbol
  const symbolOrders = useMemo(() => {
    if (!openOrders) return [];
    return openOrders.filter((o) => o.symbol === symbol || (o as any).pair === symbol);
  }, [openOrders, symbol]);

  // Active Theme Palette Synchronization
  const [activeTheme, setActiveTheme] = useState<ColorTheme>(() => themeService.getTheme());

  useEffect(() => {
    return themeService.subscribe((nextTheme) => {
      setActiveTheme(nextTheme);
    });
  }, []);

  const resolvedPalette = useMemo(() => {
    const cfg = themeService.getThemeConfig(activeTheme);
    return {
      backgroundColor: colors?.backgroundColor || cfg.primaryBg,
      textColor: colors?.textColor || '#949eae',
      gridColor: cfg.border,
      borderColor: cfg.border,
    };
  }, [activeTheme, colors?.backgroundColor, colors?.textColor]);

  // Reset firstLoad and hover state on symbol or interval change
  useEffect(() => {
    isFirstLoad.current = true;
    setHoverPrice(null);
    setHoverCandle(null);
  }, [symbol, interval]);

  // Dynamically react to theme/color palette changes
  useEffect(() => {
    if (chartRef.current && !isMainDisposedRef.current) {
      try {
        chartRef.current.applyOptions({
          layout: {
            background: { type: ColorType.Solid, color: resolvedPalette.backgroundColor },
            textColor: resolvedPalette.textColor,
          },
          grid: {
            vertLines: { color: resolvedPalette.gridColor },
            horzLines: { color: resolvedPalette.gridColor },
          },
          timeScale: {
            borderColor: resolvedPalette.borderColor,
          },
          rightPriceScale: {
            borderColor: resolvedPalette.borderColor,
          },
        });
      } catch (e) {}
    }
    if (secondaryChartRef.current && !isSecDisposedRef.current) {
      try {
        secondaryChartRef.current.applyOptions({
          layout: {
            background: { type: ColorType.Solid, color: resolvedPalette.backgroundColor },
            textColor: resolvedPalette.textColor,
          },
          grid: {
            vertLines: { color: resolvedPalette.gridColor },
            horzLines: { color: resolvedPalette.gridColor },
          },
          timeScale: {
            borderColor: resolvedPalette.borderColor,
          },
          rightPriceScale: {
            borderColor: resolvedPalette.borderColor,
          },
        });
      } catch (e) {}
    }
  }, [resolvedPalette]);

  // 1. Initialize Main Chart & Attach ResizeObserver
  useEffect(() => {
    if (!chartContainerRef.current) return;
    isMountedRef.current = true;
    isMainDisposedRef.current = false;

    const container = chartContainerRef.current;
    // Clean any prior DOM fragments
    container.innerHTML = '';

    const initialWidth = Math.max(container.clientWidth || container.parentElement?.clientWidth || window.innerWidth || 600, 200);
    const initialHeight = Math.max(container.clientHeight || container.parentElement?.clientHeight || 450, 180);

    // Main Chart Init
    const mainChart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: resolvedPalette.backgroundColor },
        textColor: resolvedPalette.textColor,
      },
      grid: {
        vertLines: { color: resolvedPalette.gridColor },
        horzLines: { color: resolvedPalette.gridColor },
      },
      width: initialWidth,
      height: initialHeight,
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        borderColor: resolvedPalette.borderColor,
      },
      rightPriceScale: {
        borderColor: resolvedPalette.borderColor,
      },
      // Enable scroll and scale
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    });
    
    chartRef.current = mainChart;
    
    // Create Base Series immediately
    candleSeriesRef.current = mainChart.addCandlestickSeries({
      upColor: '#0ecb81',
      downColor: '#f6465d',
      borderVisible: false,
      wickUpColor: '#0ecb81',
      wickDownColor: '#f6465d',
      visible: true,
    });

    lineSeriesRef.current = mainChart.addLineSeries({
      color: '#38bdf8',
      lineWidth: 2,
      visible: false,
    });

    areaSeriesRef.current = mainChart.addAreaSeries({
      lineColor: '#fcd535',
      topColor: 'rgba(252, 213, 53, 0.28)',
      bottomColor: 'rgba(252, 213, 53, 0.02)',
      lineWidth: 2,
      visible: false,
    });

    // Subscribe to crosshair move using refs so data & decimals are never stale
    const handleCrosshair = (param: any) => {
      if (!isMountedRef.current || isMainDisposedRef.current || !candleSeriesRef.current) {
        setHoverPrice(null);
        setHoverCandle(null);
        return;
      }
      try {
        if (!param.point || !param.time) {
          setHoverPrice(null);
          setHoverCandle(null);
          return;
        }
        const mode = chartTypeRef.current;
        const activeSeries =
          mode === 'LINE'
            ? lineSeriesRef.current
            : mode === 'AREA'
            ? areaSeriesRef.current
            : candleSeriesRef.current;
        const p = activeSeries ? activeSeries.coordinateToPrice(param.point.y) : null;
        if (p && isFinite(p) && p > 0) {
          setHoverPrice(Number(p.toFixed(priceDecimalsRef.current)));
        } else {
          setHoverPrice(null);
        }

        const paramTime = typeof param.time === 'number' ? Math.floor(param.time) : param.time;
        const found = dataRef.current.find((c) => Math.floor(c.time) === paramTime);
        if (found) {
          setHoverCandle(found);
        } else {
          setHoverCandle(null);
        }
      } catch (e) {
        setHoverPrice(null);
        setHoverCandle(null);
      }
    };
    crosshairHandlerRef.current = handleCrosshair;
    mainChart.subscribeCrosshairMove(handleCrosshair);

    let rafId: number | null = null;
    // ResizeObserver: Automatically handles container size changes (Focus mode, hiding secondary chart)
    const resizeObserver = new ResizeObserver((entries) => {
        if (!isMountedRef.current || isMainDisposedRef.current || !chartRef.current || entries.length === 0) return;
        const { width, height } = entries[0].contentRect;
        
        if (width > 20 && height > 20) {
          setContainerDimensions({ width, height });
          if (rafId) cancelAnimationFrame(rafId);
          rafId = window.requestAnimationFrame(() => {
            try {
              if (isMountedRef.current && !isMainDisposedRef.current && chartRef.current) {
                 chartRef.current.applyOptions({ width, height });
              }
            } catch (e) {}
          });
        }
    });
    
    resizeObserver.observe(container);

    // Initial delayed reflow trigger to guarantee layout calculation in tabs
    const initTimer = setTimeout(() => {
      if (isMountedRef.current && !isMainDisposedRef.current && chartRef.current && container) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w > 20 && h > 20) {
          setContainerDimensions({ width: w, height: h });
          try {
            chartRef.current.applyOptions({ width: w, height: h });
            chartRef.current.timeScale().fitContent();
          } catch (e) {}
        }
      }
    }, 150);

    return () => {
        isMountedRef.current = false;
        isMainDisposedRef.current = true;
        clearTimeout(initTimer);
        if (rafId) cancelAnimationFrame(rafId);
        resizeObserver.disconnect();

        // 1. Unsubscribe crosshair move handler
        if (chartRef.current && crosshairHandlerRef.current) {
          try {
            chartRef.current.unsubscribeCrosshairMove(crosshairHandlerRef.current);
          } catch (e) {}
          crosshairHandlerRef.current = null;
        }

        // 2. Unsubscribe main sync handler if attached
        if (chartRef.current && mainSyncHandlerRef.current) {
          try {
            chartRef.current.timeScale().unsubscribeVisibleLogicalRangeChange(mainSyncHandlerRef.current);
          } catch (e) {}
          mainSyncHandlerRef.current = null;
        }

        // 3. Clear series references before removing chart
        candleSeriesRef.current = null;
        lineSeriesRef.current = null;
        areaSeriesRef.current = null;
        volumeSeriesRef.current = null;
        maSeriesRef.current = null;
        emaSeriesRef.current = null;
        bbUpperRef.current = null;
        bbLowerRef.current = null;
        orderPriceLinesRef.current = [];
        bracketPriceLinesRef.current = { series: null, entry: null, tp: null, sl: null };

        // 4. Safely remove main chart
        if (chartRef.current) {
          const chartToDestroy = chartRef.current;
          chartRef.current = null;
          try {
            chartToDestroy.remove();
          } catch (e) {}
        }

        // Clean container DOM
        if (container) {
          container.innerHTML = '';
        }
    };
  }, []); 

  // 2. Manage Secondary Chart & its ResizeObserver
  useEffect(() => {
     const showSecondary = indicators.rsi || indicators.macd;
     let observer: ResizeObserver | null = null;
     let secRafId: number | null = null;
     
     if (showSecondary && secondaryContainerRef.current) {
        // Create Secondary Chart if needed and doesn't exist
        if (!secondaryChartRef.current) {
            try {
              isSecDisposedRef.current = false;
              if (secondaryContainerRef.current) {
                secondaryContainerRef.current.innerHTML = '';
              }
              const secChart = createChart(secondaryContainerRef.current, {
                  layout: {
                      background: { type: ColorType.Solid, color: resolvedPalette.backgroundColor },
                      textColor: resolvedPalette.textColor,
                  },
                  grid: {
                      vertLines: { color: resolvedPalette.gridColor },
                      horzLines: { color: resolvedPalette.gridColor },
                  },
                  width: secondaryContainerRef.current.clientWidth,
                  height: secondaryContainerRef.current.clientHeight || 130,
                  timeScale: { timeVisible: true, secondsVisible: false, borderColor: resolvedPalette.borderColor },
                  rightPriceScale: { borderColor: resolvedPalette.borderColor },
              });
              secondaryChartRef.current = secChart;

              // Unsubscribe any prior sync handlers
              if (chartRef.current && mainSyncHandlerRef.current) {
                try {
                  chartRef.current.timeScale().unsubscribeVisibleLogicalRangeChange(mainSyncHandlerRef.current);
                } catch (e) {}
                mainSyncHandlerRef.current = null;
              }
              if (secondaryChartRef.current && secSyncHandlerRef.current) {
                try {
                  secondaryChartRef.current.timeScale().unsubscribeVisibleLogicalRangeChange(secSyncHandlerRef.current);
                } catch (e) {}
                secSyncHandlerRef.current = null;
              }

              // Create managed timescale sync callbacks
              const onMainRangeChange = (range: any) => {
                if (!isMountedRef.current || isSecDisposedRef.current || !secondaryChartRef.current || !range) return;
                try {
                  secondaryChartRef.current.timeScale().setVisibleLogicalRange(range);
                } catch (e) {}
              };

              const onSecRangeChange = (range: any) => {
                if (!isMountedRef.current || isMainDisposedRef.current || !chartRef.current || !range) return;
                try {
                  chartRef.current.timeScale().setVisibleLogicalRange(range);
                } catch (e) {}
              };

              mainSyncHandlerRef.current = onMainRangeChange;
              secSyncHandlerRef.current = onSecRangeChange;

              if (chartRef.current) {
                try {
                  chartRef.current.timeScale().subscribeVisibleLogicalRangeChange(onMainRangeChange);
                } catch (e) {}
              }
              try {
                secChart.timeScale().subscribeVisibleLogicalRangeChange(onSecRangeChange);
              } catch (e) {}
            } catch (e) {}
        }

        // Attach Observer to Secondary Container
        observer = new ResizeObserver((entries) => {
             if (!isMountedRef.current || isSecDisposedRef.current || !secondaryChartRef.current || entries.length === 0) return;
             const { width, height } = entries[0].contentRect;
             
             if (secRafId) cancelAnimationFrame(secRafId);
             secRafId = window.requestAnimationFrame(() => {
                 try {
                   if (isMountedRef.current && !isSecDisposedRef.current && secondaryChartRef.current) {
                      secondaryChartRef.current.applyOptions({ width, height });
                   }
                 } catch (e) {}
             });
        });
        observer.observe(secondaryContainerRef.current);

     } else if (!showSecondary && secondaryChartRef.current) {
         // Destroy if not needed
         isSecDisposedRef.current = true;
         // Unsubscribe range change listeners cleanly
         if (chartRef.current && mainSyncHandlerRef.current) {
           try {
             chartRef.current.timeScale().unsubscribeVisibleLogicalRangeChange(mainSyncHandlerRef.current);
           } catch (e) {}
           mainSyncHandlerRef.current = null;
         }
         if (secondaryChartRef.current && secSyncHandlerRef.current) {
           try {
             secondaryChartRef.current.timeScale().unsubscribeVisibleLogicalRangeChange(secSyncHandlerRef.current);
           } catch (e) {}
           secSyncHandlerRef.current = null;
         }

         const secToDestroy = secondaryChartRef.current;
         secondaryChartRef.current = null;
         // Reset series refs
         rsiSeriesRef.current = null;
         macdSeriesRef.current = null;
         signalSeriesRef.current = null;
         histSeriesRef.current = null;

         try {
           secToDestroy.remove();
         } catch (e) {}

         if (secondaryContainerRef.current) {
           secondaryContainerRef.current.innerHTML = '';
         }
     }

     return () => {
         isSecDisposedRef.current = true;
         if (secRafId) cancelAnimationFrame(secRafId);
         if (observer) observer.disconnect();

         // Unsubscribe range change listeners cleanly
         if (chartRef.current && mainSyncHandlerRef.current) {
           try {
             chartRef.current.timeScale().unsubscribeVisibleLogicalRangeChange(mainSyncHandlerRef.current);
           } catch (e) {}
           mainSyncHandlerRef.current = null;
         }
         if (secondaryChartRef.current && secSyncHandlerRef.current) {
           try {
             secondaryChartRef.current.timeScale().unsubscribeVisibleLogicalRangeChange(secSyncHandlerRef.current);
           } catch (e) {}
           secSyncHandlerRef.current = null;
         }

         const secToDestroy = secondaryChartRef.current;
         secondaryChartRef.current = null;
         rsiSeriesRef.current = null;
         macdSeriesRef.current = null;
         signalSeriesRef.current = null;
         histSeriesRef.current = null;

         if (secToDestroy) {
           try {
             secToDestroy.remove();
           } catch (e) {}
         }

         if (secondaryContainerRef.current) {
           secondaryContainerRef.current.innerHTML = '';
         }
     };
  }, [indicators.rsi, indicators.macd]);

  // 3. Update Data & Indicators (Runs on every data update)
  useEffect(() => {
    if (!isMountedRef.current || isMainDisposedRef.current || !chartRef.current) return;

    if (!Array.isArray(data) || data.length === 0) {
      try {
        candleSeriesRef.current?.setData([]);
        lineSeriesRef.current?.setData([]);
        areaSeriesRef.current?.setData([]);
        volumeSeriesRef.current?.setData([]);
        maSeriesRef.current?.setData([]);
        emaSeriesRef.current?.setData([]);
        bbUpperRef.current?.setData([]);
        bbLowerRef.current?.setData([]);
        rsiSeriesRef.current?.setData([]);
        macdSeriesRef.current?.setData([]);
        signalSeriesRef.current?.setData([]);
        histSeriesRef.current?.setData([]);
      } catch (e) {}
      return;
    }

    try {
      const mainChart = chartRef.current;
      
      // Strict Deduplication & Sanitization: prevents lightweight-charts fatal assertion crashes
      const candleMap = new Map<number, CandleData>();
      data.forEach((d) => {
        if (
          d &&
          typeof d.time === 'number' &&
          !isNaN(d.time) &&
          d.time > 0 &&
          !isNaN(d.open) &&
          !isNaN(d.high) &&
          !isNaN(d.low) &&
          !isNaN(d.close)
        ) {
          const t = Math.floor(d.time);
          const open = Number(d.open);
          const close = Number(d.close);
          const high = Math.max(Number(d.high), open, close);
          const low = Math.min(Number(d.low), open, close);
          candleMap.set(t, {
            time: t,
            open,
            high,
            low,
            close,
            volume: Number(d.volume || 0),
          });
        }
      });

      const sortedData = Array.from(candleMap.values()).sort((a, b) => a.time - b.time);
      if (sortedData.length === 0) return;

      const latestClose = sortedData[sortedData.length - 1].close;
      const dynPrecision = getPriceDecimals(latestClose);
      const dynMinMove = Number(Math.pow(10, -dynPrecision).toFixed(dynPrecision));
      const dynPriceFormat = {
        type: 'price' as const,
        precision: dynPrecision,
        minMove: dynMinMove,
      };

      // Update Candle Data
      const candleData = sortedData.map(d => ({
          time: d.time as UTCTimestamp,
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close
      }));
      const closeLineData = sortedData.map(d => ({
          time: d.time as UTCTimestamp,
          value: d.close,
      }));

      if (candleSeriesRef.current) {
        try {
          candleSeriesRef.current.applyOptions({ priceFormat: dynPriceFormat });
          candleSeriesRef.current.setData(candleData);
        } catch (e) {
          console.warn('Candle setData warning', e);
        }
      }
      if (lineSeriesRef.current) {
        try {
          lineSeriesRef.current.applyOptions({ priceFormat: dynPriceFormat });
          lineSeriesRef.current.setData(closeLineData);
        } catch (e) {}
      }
      if (areaSeriesRef.current) {
        try {
          areaSeriesRef.current.applyOptions({ priceFormat: dynPriceFormat });
          areaSeriesRef.current.setData(closeLineData);
        } catch (e) {}
      }

      // --- INDICATORS MANAGEMENT ---

      // Volume
      if (indicators.vol) {
          if (!volumeSeriesRef.current) {
               volumeSeriesRef.current = mainChart.addHistogramSeries({
                  priceFormat: { type: 'volume' },
                  priceScaleId: '', 
              });
              volumeSeriesRef.current.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
          }
          const volData = sortedData.map(d => ({
              time: d.time as UTCTimestamp,
              value: d.volume, // Use actual volume
              color: d.close >= d.open ? 'rgba(14, 203, 129, 0.3)' : 'rgba(246, 70, 93, 0.3)',
          }));
          try {
            volumeSeriesRef.current.setData(volData);
          } catch (e) {}
      } else if (volumeSeriesRef.current) {
          try {
            mainChart.removeSeries(volumeSeriesRef.current);
          } catch (e) {}
          volumeSeriesRef.current = null;
      }

      // MA
      if (indicators.ma) {
          const smaData = calculateSMA(sortedData, 20);
          if (!maSeriesRef.current) {
              maSeriesRef.current = mainChart.addLineSeries({ color: '#fcd535', lineWidth: 2, title: 'MA(20)' });
          }
          try {
            maSeriesRef.current.setData(smaData.map(d => ({ time: d.time as UTCTimestamp, value: d.value })));
          } catch (e) {}
      } else if (maSeriesRef.current) {
          try {
            mainChart.removeSeries(maSeriesRef.current);
          } catch (e) {}
          maSeriesRef.current = null;
      }

      // EMA
      if (indicators.ema) {
          const emaData = calculateEMA(sortedData, 9);
          if (!emaSeriesRef.current) {
              emaSeriesRef.current = mainChart.addLineSeries({ color: '#3b82f6', lineWidth: 2, title: 'EMA(9)' });
          }
          try {
            emaSeriesRef.current.setData(emaData.map(d => ({ time: d.time as UTCTimestamp, value: d.value })));
          } catch (e) {}
      } else if (emaSeriesRef.current) {
          try {
            mainChart.removeSeries(emaSeriesRef.current);
          } catch (e) {}
          emaSeriesRef.current = null;
      }

      // BB
      if (indicators.bb) {
          const bbData = calculateBollingerBands(sortedData);
          if (!bbUpperRef.current) {
               bbUpperRef.current = mainChart.addLineSeries({ color: 'rgba(14, 203, 129, 0.5)', lineWidth: 1, title: 'BB Upper' });
               bbLowerRef.current = mainChart.addLineSeries({ color: 'rgba(14, 203, 129, 0.5)', lineWidth: 1, title: 'BB Lower' });
          }
          try {
            bbUpperRef.current.setData(bbData.map(d => ({ time: d.time as UTCTimestamp, value: d.upper })));
            if (bbLowerRef.current) bbLowerRef.current.setData(bbData.map(d => ({ time: d.time as UTCTimestamp, value: d.lower })));
          } catch (e) {}
      } else if (bbUpperRef.current) {
          try {
            mainChart.removeSeries(bbUpperRef.current);
            if (bbLowerRef.current) mainChart.removeSeries(bbLowerRef.current);
          } catch (e) {}
          bbUpperRef.current = null;
          bbLowerRef.current = null;
      }

      // Secondary Indicators
      if (secondaryChartRef.current && !isSecDisposedRef.current) {
          const secChart = secondaryChartRef.current;
          
          // RSI
          if (indicators.rsi) {
              const rsiData = calculateRSI(sortedData);
              if (!rsiSeriesRef.current) {
                  rsiSeriesRef.current = secChart.addLineSeries({ color: '#a855f7', lineWidth: 2, title: 'RSI(14)' });
              }
              try {
                rsiSeriesRef.current.setData(rsiData.map(d => ({ time: d.time as UTCTimestamp, value: d.value })));
              } catch (e) {}
              // Remove MACD if switched
              if (macdSeriesRef.current) {
                  try {
                    secChart.removeSeries(macdSeriesRef.current); 
                    if (signalSeriesRef.current) secChart.removeSeries(signalSeriesRef.current); 
                    if (histSeriesRef.current) secChart.removeSeries(histSeriesRef.current);
                  } catch (e) {}
                  macdSeriesRef.current = null;
                  signalSeriesRef.current = null;
                  histSeriesRef.current = null;
              }
          } 
          
          // MACD
          else if (indicators.macd) {
              const macdData = calculateMACD(sortedData);
              if (!macdSeriesRef.current) {
                  macdSeriesRef.current = secChart.addLineSeries({ color: '#3b82f6', lineWidth: 1, title: 'MACD' });
                  signalSeriesRef.current = secChart.addLineSeries({ color: '#f6465d', lineWidth: 1, title: 'Signal' });
                  histSeriesRef.current = secChart.addHistogramSeries({ title: 'Hist' });
              }
              try {
                macdSeriesRef.current.setData(macdData.macd.map(d => ({ time: d.time as UTCTimestamp, value: d.value })));
                if (signalSeriesRef.current) signalSeriesRef.current.setData(macdData.signal.map(d => ({ time: d.time as UTCTimestamp, value: d.value })));
                if (histSeriesRef.current) histSeriesRef.current.setData(macdData.histogram.map(d => ({ time: d.time as UTCTimestamp, value: d.value, color: d.color })));
              } catch (e) {}
              
               // Remove RSI if switched
               if (rsiSeriesRef.current) {
                  try {
                    secChart.removeSeries(rsiSeriesRef.current);
                  } catch (e) {}
                  rsiSeriesRef.current = null;
              }
          }

          if (isFirstLoad.current) {
            try {
              secChart.timeScale().fitContent();
            } catch (e) {}
          }
      }

      // Only fit content on FIRST load to preserve user zoom/scroll
      if (isFirstLoad.current && sortedData.length > 0) {
          try {
            mainChart.timeScale().fitContent();
          } catch (e) {}
          isFirstLoad.current = false;
      }
    } catch (e) {
      console.warn('Indicators render error guarded', e);
    }

  }, [data, indicators]); // Runs when data or indicators change

  // 4. Phase 2: Manage Active Order Price Lines on active price series
  useEffect(() => {
    if (!isMountedRef.current) return;
    const series =
      chartType === 'LINE'
        ? lineSeriesRef.current
        : chartType === 'AREA'
        ? areaSeriesRef.current
        : candleSeriesRef.current;

    // Clear existing order price lines
    orderPriceLinesRef.current.forEach(({ series: lineSeries, line }) => {
      try {
        lineSeries?.removePriceLine(line);
      } catch (e) {}
    });
    orderPriceLinesRef.current = [];

    if (!series || !showOnChartOrders || symbolOrders.length === 0) return;

    symbolOrders.forEach((order) => {
      try {
        const isBuy = order.side === 'Buy';
        const line = series.createPriceLine({
          price: Number(order.price),
          color: isBuy ? '#0ecb81' : '#f6465d',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: `${order.side.toUpperCase()} ${order.amount}`,
        });
        orderPriceLinesRef.current.push({ series, line });
      } catch (e) {
        console.warn('Failed to create order price line', e);
      }
    });

    return () => {
      if (isMountedRef.current && !isMainDisposedRef.current) {
        orderPriceLinesRef.current.forEach(({ series: lineSeries, line }) => {
          try {
            lineSeries?.removePriceLine(line);
          } catch (e) {}
        });
      }
      orderPriceLinesRef.current = [];
    };
  }, [symbolOrders, showOnChartOrders, chartType]);

  // 5. Phase 2: Manage Dynamic SL/TP Risk & Reward Bracket Lines
  useEffect(() => {
    if (!isMountedRef.current || isMainDisposedRef.current) return;
    const prevSeries = bracketPriceLinesRef.current.series;
    if (prevSeries) {
      if (bracketPriceLinesRef.current.entry) {
        try { prevSeries.removePriceLine(bracketPriceLinesRef.current.entry); } catch (e) {}
      }
      if (bracketPriceLinesRef.current.tp) {
        try { prevSeries.removePriceLine(bracketPriceLinesRef.current.tp); } catch (e) {}
      }
      if (bracketPriceLinesRef.current.sl) {
        try { prevSeries.removePriceLine(bracketPriceLinesRef.current.sl); } catch (e) {}
      }
    }
    bracketPriceLinesRef.current = { series: null, entry: null, tp: null, sl: null };

    const series =
      chartType === 'LINE'
        ? lineSeriesRef.current
        : chartType === 'AREA'
        ? areaSeriesRef.current
        : candleSeriesRef.current;

    if (!series || !showBracketTool || !bracketConfig || !bracketConfig.enabled) return;

    try {
      const isLong = bracketConfig.side === 'Long';
      const entry = bracketConfig.entryPrice > 0 ? bracketConfig.entryPrice : currentPrice;
      const nextLines: { series: any; entry: any; tp: any; sl: any } = { series, entry: null, tp: null, sl: null };

      if (entry > 0) {
        nextLines.entry = series.createPriceLine({
          price: entry,
          color: '#fcd535',
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: `ENTRY (${bracketConfig.side.toUpperCase()})`,
        });
      }

      if (bracketConfig.takeProfitPrice > 0) {
        const tpDiff = entry > 0 
          ? (isLong ? (bracketConfig.takeProfitPrice - entry) / entry : (entry - bracketConfig.takeProfitPrice) / entry) * 100 
          : 0;
        nextLines.tp = series.createPriceLine({
          price: bracketConfig.takeProfitPrice,
          color: '#0ecb81',
          lineWidth: 2,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: `TP (+${tpDiff.toFixed(1)}%)`,
        });
      }

      if (bracketConfig.stopLossPrice > 0) {
        const slDiff = entry > 0 
          ? (isLong ? (entry - bracketConfig.stopLossPrice) / entry : (bracketConfig.stopLossPrice - entry) / entry) * 100 
          : 0;
        nextLines.sl = series.createPriceLine({
          price: bracketConfig.stopLossPrice,
          color: '#f6465d',
          lineWidth: 2,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: `SL (-${slDiff.toFixed(1)}%)`,
        });
      }
      bracketPriceLinesRef.current = nextLines;
    } catch (e) {
      console.warn('Failed to draw bracket lines', e);
    }

    return () => {
      if (isMountedRef.current && !isMainDisposedRef.current && bracketPriceLinesRef.current.series) {
        const s = bracketPriceLinesRef.current.series;
        if (bracketPriceLinesRef.current.entry) {
          try { s.removePriceLine(bracketPriceLinesRef.current.entry); } catch (e) {}
        }
        if (bracketPriceLinesRef.current.tp) {
          try { s.removePriceLine(bracketPriceLinesRef.current.tp); } catch (e) {}
        }
        if (bracketPriceLinesRef.current.sl) {
          try { s.removePriceLine(bracketPriceLinesRef.current.sl); } catch (e) {}
        }
      }
      bracketPriceLinesRef.current = { series: null, entry: null, tp: null, sl: null };
    };
  }, [bracketConfig, showBracketTool, currentPrice, chartType]);

  // Phase 8: Chart Snapshot Handler
  const handleTakeSnapshot = () => {
    if (!chartRef.current || isMainDisposedRef.current) return;
    try {
      const canvas = chartRef.current.takeScreenshot();
      const link = document.createElement('a');
      link.download = `nexus-${symbol}-${interval}-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      soundService.playChime();
    } catch (e) {
      console.error('Failed to take screenshot', e);
    }
  };

  // Phase 8: Fullscreen Toggle Handler
  const handleToggleFullscreen = () => {
    if (!chartContainerRef.current) return;
    if (!document.fullscreenElement) {
      chartContainerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // Phase 8: Interactive SVG Drawing Handlers
  const handleDrawingMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (activeDrawingTool === 'CURSOR') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setCurrentDrawing({
      id: `draw-${Date.now()}`,
      type: activeDrawingTool,
      startX: x,
      startY: y,
      endX: x,
      endY: y,
      startPrice: hoverPrice || undefined,
    });
  };

  const handleDrawingMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!currentDrawing) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setCurrentDrawing((prev) =>
      prev ? { ...prev, endX: x, endY: y, endPrice: hoverPrice || undefined } : null
    );
  };

  const handleDrawingMouseUp = () => {
    if (!currentDrawing) return;
    setDrawings((prev) => [...prev, currentDrawing]);
    setCurrentDrawing(null);
    soundService.playClick();
  };

  const handleClearDrawings = () => {
    setDrawings([]);
    setCurrentDrawing(null);
    soundService.playClick();
  };

  // React to chartType changes using genuine series visibility
  useEffect(() => {
    if (isMainDisposedRef.current) return;
    try {
      candleSeriesRef.current?.applyOptions({ visible: chartType === 'CANDLES' });
      lineSeriesRef.current?.applyOptions({ visible: chartType === 'LINE' });
      areaSeriesRef.current?.applyOptions({ visible: chartType === 'AREA' });
    } catch (e) {}
  }, [chartType]);

  const showSecondary = indicators.rsi || indicators.macd;

  return (
    <div className="relative flex flex-col w-full h-full select-none">
      <div
        className="w-full relative overflow-hidden"
        style={{ height: showSecondary ? '74%' : '100%' }}
        onMouseLeave={() => {
          setHoverPrice(null);
          setHoverCandle(null);
        }}
      >
        {/* Dedicated Lightweight Charts Canvas Mount Point (Empty, isolated from React reconciler) */}
        <div
          ref={chartContainerRef}
          className="absolute inset-0 w-full h-full"
        />

        {/* Phase 8: Floating OHLC HUD Legend & Candle Countdown */}
        <ChartOhlcHud
          symbol={symbol}
          interval={interval}
          hoverCandle={hoverCandle}
          lastCandle={data.length > 0 ? data[data.length - 1] : null}
          chartType={chartType}
          onChangeChartType={setChartType}
        />

        {/* Phase 8: Vertical Technical Drawing Toolbar */}
        <ChartDrawingToolbar
          activeTool={activeDrawingTool}
          onSelectTool={setActiveDrawingTool}
          drawingsCount={drawings.length}
          onClearDrawings={handleClearDrawings}
          onTakeSnapshot={handleTakeSnapshot}
          onToggleFullscreen={handleToggleFullscreen}
          isFullscreen={isFullscreen}
        />

        {/* Phase 8: Interactive SVG Drawing Canvas Overlay */}
        <ChartDrawingOverlay
          drawings={drawings}
          activeTool={activeDrawingTool}
          currentDrawing={currentDrawing}
          width={containerDimensions.width}
          height={containerDimensions.height}
          onMouseDown={handleDrawingMouseDown}
          onMouseMove={handleDrawingMouseMove}
          onMouseUp={handleDrawingMouseUp}
        />

        {/* Phase 2: Active Open Order Pills with 1-Click Quick Cancels */}
        {showOnChartOrders && onCancelOrder && symbolOrders.length > 0 && (
          <OnChartOrderPills
            orders={symbolOrders}
            currentPrice={currentPrice}
            baseAsset={baseAsset}
            onCancelOrder={onCancelOrder}
            onSelectPrice={(p) => onSetInputPrice && onSetInputPrice(formatSymbolPrice(p))}
          />
        )}

        {/* Phase 3: Dynamic Volume Profile (VPVR) Overlay */}
        {showVolumeProfile && vpvrData && (
          <VolumeProfileOverlay
            profile={vpvrData}
            visible={showVolumeProfile}
            onToggleVisible={onToggleVolumeProfile || (() => {})}
            binsCount={vpvrBins}
            onChangeBins={setVpvrBins}
          />
        )}

        {/* Phase 2: Interactive On-Chart Risk & Reward Bracket Tool */}
        {showBracketTool && bracketConfig && onChangeBracketConfig && onApplyBracketToTicket && onToggleBracketTool && (
          <OnChartRiskBracket
            currentPrice={currentPrice}
            baseAsset={baseAsset}
            config={bracketConfig}
            onChangeConfig={onChangeBracketConfig}
            onApplyToTicket={onApplyBracketToTicket}
            onExecuteBracket={onExecuteBracket}
            onClose={onToggleBracketTool}
          />
        )}

        {/* Phase 2: Chart Execution Crosshair Quick Action Pill */}
        {hoverPrice && hoverPrice > 0 && onSetInputPrice && (
          <ChartCrosshairQuickAction
            price={hoverPrice}
            currentMidPrice={currentPrice}
            baseAsset={baseAsset}
            onSetLimitPrice={(p) => {
              onSetInputPrice(formatSymbolPrice(p));
            }}
            onSetBracketEntry={
              onChangeBracketConfig && bracketConfig
                ? (p) => {
                    const decimals = getPriceDecimals(p);
                    const isLong = bracketConfig.side === 'Long';
                    const newTp = isLong ? p * 1.05 : p * 0.95;
                    const newSl = isLong ? p * 0.98 : p * 1.02;
                    onChangeBracketConfig({
                      ...bracketConfig,
                      entryPrice: p,
                      takeProfitPrice: Number(newTp.toFixed(decimals)),
                      stopLossPrice: Number(newSl.toFixed(decimals)),
                      enabled: true,
                    });
                  }
                : undefined
            }
            onClose={() => setHoverPrice(null)}
          />
        )}
      </div>

      {showSecondary && (
        <div
          ref={secondaryContainerRef}
          className="w-full border-t border-line shrink-0"
          style={{ height: '26%' }}
        />
      )}
    </div>
  );
};