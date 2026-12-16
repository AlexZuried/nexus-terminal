import { CandleData } from '../types';

export const calculateSMA = (data: CandleData[], period: number) => {
  if (!data || data.length < period) return [];
  const result = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      result.push({ time: data[i].time, value: NaN });
      continue;
    }
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += data[i - j].close;
    }
    result.push({ time: data[i].time, value: sum / period });
  }
  return result.filter(d => !isNaN(d.value));
};

export const calculateEMA = (data: CandleData[], period: number) => {
  if (!data || data.length === 0) return [];
  const k = 2 / (period + 1);
  let ema = data[0].close;
  const result = [{ time: data[0].time, value: ema }];
  
  for (let i = 1; i < data.length; i++) {
    ema = data[i].close * k + ema * (1 - k);
    result.push({ time: data[i].time, value: ema });
  }
  return result;
};

export const calculateBollingerBands = (data: CandleData[], period: number = 20, multiplier: number = 2) => {
  if (!data || data.length < period) return [];
  const sma = calculateSMA(data, period);
  const result = [];
  
  const offset = data.length - sma.length;

  for (let i = 0; i < sma.length; i++) {
    const dataIndex = i + offset;
    const currentSma = sma[i].value;
    
    let sumSqDiff = 0;
    for (let j = 0; j < period; j++) {
      const val = data[dataIndex - j].close;
      sumSqDiff += Math.pow(val - currentSma, 2);
    }
    const stdDev = Math.sqrt(sumSqDiff / period);

    result.push({
      time: sma[i].time,
      upper: currentSma + multiplier * stdDev,
      lower: currentSma - multiplier * stdDev,
      basis: currentSma
    });
  }
  return result;
};

export const calculateRSI = (data: CandleData[], period: number = 14) => {
  if (!data || data.length <= period) return [];
  const result = [];
  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i <= period; i++) {
    const change = data[i].close - data[i - 1].close;
    if (change > 0) avgGain += change;
    else avgLoss += Math.abs(change);
  }
  avgGain /= period;
  avgLoss /= period;

  const initialRsi = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - (100 / (1 + avgGain / avgLoss));
  result.push({ time: data[period].time, value: initialRsi });

  for (let i = period + 1; i < data.length; i++) {
    const change = data[i].close - data[i - 1].close;
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? Math.abs(change) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    const rsiVal = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - (100 / (1 + avgGain / avgLoss));
    result.push({ time: data[i].time, value: rsiVal });
  }
  return result;
};

export const calculateMACD = (data: CandleData[]) => {
  if (!data || data.length < 26) return { macd: [], signal: [], histogram: [] };
  
  // MACD standard: 12, 26, 9
  const ema12 = calculateEMA(data, 12);
  const ema26 = calculateEMA(data, 26);
  
  if (ema12.length === 0 || ema26.length === 0) return { macd: [], signal: [], histogram: [] };

  const result = [];
  const minLen = Math.min(ema12.length, ema26.length);
  const offset12 = ema12.length - minLen;
  const offset26 = ema26.length - minLen;

  const macdLine = [];
  
  for(let i=0; i<minLen; i++) {
      const val12 = ema12[i + offset12].value;
      const val26 = ema26[i + offset26].value;
      macdLine.push({ time: ema12[i+offset12].time, value: val12 - val26 });
  }

  // Signal line (9 EMA of MACD Line)
  const macdAsCandles = macdLine.map(m => ({ ...m, close: m.value } as any));
  const signalLine = calculateEMA(macdAsCandles, 9);
  
  if (signalLine.length === 0) return { macd: [], signal: [], histogram: [] };

  const histogram = [];
  const sigOffset = macdLine.length - signalLine.length;
  
  for(let i=0; i<signalLine.length; i++) {
      const macdVal = macdLine[i + sigOffset].value;
      const sigVal = signalLine[i].value;
      histogram.push({
          time: signalLine[i].time,
          value: macdVal - sigVal,
          color: (macdVal - sigVal) >= 0 ? '#0ecb81' : '#f6465d'
      });
  }

  return {
      macd: macdLine.slice(sigOffset),
      signal: signalLine,
      histogram
  };
};
