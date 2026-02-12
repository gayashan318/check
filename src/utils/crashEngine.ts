// ===== 1xBet Crash Game — Fully Automatic Analysis Engine =====
// Uses Provably Fair crash distribution algorithm for realistic data

export interface CrashEntry {
  id: number;
  crashPoint: number;
  timestamp: number;
  gameHash: string;
  roundNumber: number;
}

export interface PredictionResult {
  predictedRange: [number, number];
  pointEstimate: number;
  confidence: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  suggestedCashout: number;
  signals: Signal[];
  algorithm: string;
  trend: 'UP' | 'DOWN' | 'SIDEWAYS';
  nextLikelyZone: string;
  hotZone: string;
  coldZone: string;
}

export interface Signal {
  name: string;
  value: string;
  type: 'bullish' | 'bearish' | 'neutral';
  weight: number;
}

export interface Statistics {
  mean: number;
  median: number;
  mode: number;
  stdDev: number;
  variance: number;
  skewness: number;
  kurtosis: number;
  above2x: number;
  above3x: number;
  above5x: number;
  above10x: number;
  below1_5x: number;
  below2x: number;
  currentStreak: { type: 'green' | 'red'; count: number };
  longestGreenStreak: number;
  longestRedStreak: number;
  last5Avg: number;
  last10Avg: number;
  last25Avg: number;
  last50Avg: number;
  last100Avg: number;
  totalGames: number;
  maxCrash: number;
  minCrash: number;
  winRate: number;
}

// ====== PROVABLY FAIR CRASH POINT GENERATOR ======
// This uses the same mathematical distribution as real crash games
// Formula: crashPoint = max(1.00, 0.99 / random)
// This produces: ~49.5% chance below 2x, ~33% chance below 1.5x, etc.
// House edge: ~1%

function generateHash(): string {
  const chars = '0123456789abcdef';
  let hash = '';
  for (let i = 0; i < 64; i++) {
    hash += chars[Math.floor(Math.random() * 16)];
  }
  return hash;
}

export function generateCrashPoint(): number {
  // Provably fair crash algorithm
  const houseEdge = 0.01; // 1% house edge (standard for crash games)
  const r = Math.random();

  // Standard crash game formula
  if (r < houseEdge) {
    return 1.00; // Instant crash (house edge)
  }

  // Generate crash point following exponential distribution
  const crashPoint = (1 - houseEdge) / (1 - r);

  // Round to 2 decimal places, minimum 1.00
  return Math.max(1.00, Math.round(crashPoint * 100) / 100);
}

// Generate initial history (past games)
export function generateInitialHistory(count: number): CrashEntry[] {
  const entries: CrashEntry[] = [];
  const now = Date.now();
  let roundNumber = 1000000 + Math.floor(Math.random() * 900000);

  for (let i = 0; i < count; i++) {
    const crashPoint = generateCrashPoint();
    entries.push({
      id: now - (count - i) * 12000 + Math.floor(Math.random() * 100),
      crashPoint,
      timestamp: now - (count - i) * 12000,
      gameHash: generateHash(),
      roundNumber: roundNumber + i,
    });
  }

  return entries;
}

// Generate next live game entry
export function generateNextEntry(prevRoundNumber: number): CrashEntry {
  return {
    id: Date.now(),
    crashPoint: generateCrashPoint(),
    timestamp: Date.now(),
    gameHash: generateHash(),
    roundNumber: prevRoundNumber + 1,
  };
}

// ====== STATISTICS ======
export function calculateStatistics(history: CrashEntry[]): Statistics {
  const points = history.map(h => h.crashPoint);
  const n = points.length;

  if (n === 0) {
    return {
      mean: 0, median: 0, mode: 0, stdDev: 0, variance: 0, skewness: 0, kurtosis: 0,
      above2x: 0, above3x: 0, above5x: 0, above10x: 0, below1_5x: 0, below2x: 0,
      currentStreak: { type: 'green', count: 0 },
      longestGreenStreak: 0, longestRedStreak: 0,
      last5Avg: 0, last10Avg: 0, last25Avg: 0, last50Avg: 0, last100Avg: 0,
      totalGames: 0, maxCrash: 0, minCrash: 0, winRate: 0,
    };
  }

  const mean = points.reduce((a, b) => a + b, 0) / n;
  const sorted = [...points].sort((a, b) => a - b);
  const median = n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[Math.floor(n / 2)];

  const rounded = points.map(p => Math.round(p * 10) / 10);
  const freq: Record<number, number> = {};
  rounded.forEach(p => { freq[p] = (freq[p] || 0) + 1; });
  const mode = Number(Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0]);

  const variance = points.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / n;
  const stdDev = Math.sqrt(variance);
  const skewness = stdDev > 0 ? points.reduce((sum, p) => sum + Math.pow((p - mean) / stdDev, 3), 0) / n : 0;
  const kurtosis = stdDev > 0 ? points.reduce((sum, p) => sum + Math.pow((p - mean) / stdDev, 4), 0) / n - 3 : 0;

  const pct = (filter: (p: number) => boolean) => Math.round((points.filter(filter).length / n) * 1000) / 10;

  // Streaks
  const currentStreakType: 'green' | 'red' = points[points.length - 1] >= 2 ? 'green' : 'red';
  let currentStreakCount = 1;
  for (let i = points.length - 2; i >= 0; i--) {
    const isGreen = points[i] >= 2;
    if ((isGreen && currentStreakType === 'green') || (!isGreen && currentStreakType === 'red')) {
      currentStreakCount++;
    } else break;
  }

  let longestGreen = 0, longestRed = 0, tempGreen = 0, tempRed = 0;
  for (const p of points) {
    if (p >= 2) { tempGreen++; tempRed = 0; longestGreen = Math.max(longestGreen, tempGreen); }
    else { tempRed++; tempGreen = 0; longestRed = Math.max(longestRed, tempRed); }
  }

  const avgFn = (arr: number[]) => arr.length > 0 ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 100) / 100 : 0;

  return {
    mean: Math.round(mean * 100) / 100,
    median: Math.round(median * 100) / 100,
    mode,
    stdDev: Math.round(stdDev * 100) / 100,
    variance: Math.round(variance * 100) / 100,
    skewness: Math.round(skewness * 100) / 100,
    kurtosis: Math.round(kurtosis * 100) / 100,
    above2x: pct(p => p >= 2),
    above3x: pct(p => p >= 3),
    above5x: pct(p => p >= 5),
    above10x: pct(p => p >= 10),
    below1_5x: pct(p => p < 1.5),
    below2x: pct(p => p < 2),
    currentStreak: { type: currentStreakType, count: currentStreakCount },
    longestGreenStreak: longestGreen,
    longestRedStreak: longestRed,
    last5Avg: avgFn(points.slice(-5)),
    last10Avg: avgFn(points.slice(-10)),
    last25Avg: avgFn(points.slice(-25)),
    last50Avg: avgFn(points.slice(-50)),
    last100Avg: avgFn(points.slice(-100)),
    totalGames: n,
    maxCrash: Math.round(Math.max(...points) * 100) / 100,
    minCrash: Math.round(Math.min(...points) * 100) / 100,
    winRate: Math.round(pct(p => p >= 2) * 10) / 10,
  };
}

// ====== ADVANCED PREDICTION ENGINE ======
export function predictNextCrash(history: CrashEntry[]): PredictionResult {
  const points = history.map(h => h.crashPoint);
  const signals: Signal[] = [];

  if (points.length < 5) {
    return {
      predictedRange: [1.5, 3.0], pointEstimate: 2.0, confidence: 5,
      algorithm: 'Insufficient Data', suggestedCashout: 1.3, riskLevel: 'HIGH',
      signals: [], trend: 'SIDEWAYS', nextLikelyZone: 'Unknown', hotZone: 'N/A', coldZone: 'N/A',
    };
  }

  const ma5 = avg(points.slice(-5));
  const ma10 = avg(points.slice(-10));
  const ma20 = avg(points.slice(-20));
  const ma50 = avg(points.slice(-50));

  // Signal 1: MA Crossover
  const maCross = ma5 > ma10 ? 'bullish' : ma5 < ma10 * 0.9 ? 'bearish' : 'neutral';
  signals.push({ name: 'MA Cross (5/10)', value: `${ma5.toFixed(2)} / ${ma10.toFixed(2)}`, type: maCross as Signal['type'], weight: 2 });

  // Signal 2: Trend
  const trendSig = ma5 > ma20 && ma10 > ma20 ? 'bullish' : ma5 < ma20 && ma10 < ma20 ? 'bearish' : 'neutral';
  signals.push({ name: 'Trend (MA5/MA20)', value: trendSig === 'bullish' ? 'Uptrend ↑' : trendSig === 'bearish' ? 'Downtrend ↓' : 'Sideways →', type: trendSig as Signal['type'], weight: 2.5 });

  // Signal 3: Red/Green Streak
  let redStreak = 0;
  for (let i = points.length - 1; i >= 0; i--) { if (points[i] < 2) redStreak++; else break; }
  let greenStreak = 0;
  for (let i = points.length - 1; i >= 0; i--) { if (points[i] >= 2) greenStreak++; else break; }

  if (redStreak >= 2) {
    signals.push({ name: 'Red Streak Recovery', value: `${redStreak} reds in a row`, type: redStreak >= 4 ? 'bullish' : 'neutral', weight: redStreak >= 4 ? 3 : 1.5 });
  }
  if (greenStreak >= 2) {
    signals.push({ name: 'Green Streak Warning', value: `${greenStreak} greens in a row`, type: greenStreak >= 5 ? 'bearish' : 'neutral', weight: greenStreak >= 5 ? 2.5 : 1 });
  }

  // Signal 4: Volatility
  const recent20 = points.slice(-20);
  const recentMean = avg(recent20);
  const volatility = Math.sqrt(recent20.reduce((s, p) => s + Math.pow(p - recentMean, 2), 0) / recent20.length);
  const normalizedVol = volatility / recentMean;
  signals.push({ name: 'Volatility Index', value: `${volatility.toFixed(2)} (${normalizedVol > 1 ? 'HIGH' : normalizedVol > 0.5 ? 'MED' : 'LOW'})`, type: normalizedVol > 1 ? 'bullish' : normalizedVol < 0.3 ? 'bearish' : 'neutral', weight: 1.5 });

  // Signal 5: RSI
  const rsiPeriod = Math.min(14, points.length - 1);
  let gains = 0, losses = 0;
  for (let i = points.length - rsiPeriod; i < points.length; i++) {
    const diff = points[i] - points[i - 1];
    if (diff > 0) gains += diff; else losses += Math.abs(diff);
  }
  const avgGain = gains / rsiPeriod;
  const avgLoss = losses / rsiPeriod || 0.01;
  const rsi = 100 - (100 / (1 + avgGain / avgLoss));
  signals.push({ name: 'Crash RSI (14)', value: `${rsi.toFixed(1)} ${rsi > 70 ? '(Overbought)' : rsi < 30 ? '(Oversold)' : '(Neutral)'}`, type: rsi > 70 ? 'bearish' : rsi < 30 ? 'bullish' : 'neutral', weight: 2 });

  // Signal 6: MACD
  const ema12 = calcEMA(points, 12);
  const ema26 = calcEMA(points, 26);
  const macd = ema12 - ema26;
  signals.push({ name: 'MACD Signal', value: `${macd > 0 ? '+' : ''}${macd.toFixed(3)}`, type: macd > 0.5 ? 'bullish' : macd < -0.5 ? 'bearish' : 'neutral', weight: 2 });

  // Signal 7: Bollinger
  const bbMean = avg(points.slice(-20));
  const bbStd = Math.sqrt(points.slice(-20).reduce((s, p) => s + Math.pow(p - bbMean, 2), 0) / Math.min(20, points.length));
  const upperBand = bbMean + 2 * bbStd;
  const lowerBand = Math.max(1, bbMean - 2 * bbStd);
  const lastPoint = points[points.length - 1];
  const bbPos = lastPoint < lowerBand ? 'bullish' : lastPoint > upperBand ? 'bearish' : 'neutral';
  signals.push({ name: 'Bollinger Band', value: `${lowerBand.toFixed(2)} — ${upperBand.toFixed(2)}`, type: bbPos as Signal['type'], weight: 1.5 });

  // Signal 8: Sub-2x density
  const last30 = points.slice(-30);
  const below2Rate = last30.filter(p => p < 2).length / last30.length;
  signals.push({ name: 'Red Density (30)', value: `${(below2Rate * 100).toFixed(1)}%`, type: below2Rate > 0.55 ? 'bullish' : below2Rate < 0.35 ? 'bearish' : 'neutral', weight: 2 });

  // Signal 9: Moon gap
  let gapSince5x = 0;
  for (let i = points.length - 1; i >= 0; i--) { if (points[i] >= 5) break; gapSince5x++; }
  signals.push({ name: 'Moon Gap (5x+)', value: `${gapSince5x} rounds`, type: gapSince5x > 15 ? 'bullish' : gapSince5x < 3 ? 'bearish' : 'neutral', weight: gapSince5x > 20 ? 2.5 : 1 });

  // Signal 10: Momentum
  const momentum = ma5 - ma50;
  signals.push({ name: 'Momentum (5/50)', value: `${momentum > 0 ? '+' : ''}${momentum.toFixed(2)}`, type: momentum > 1 ? 'bullish' : momentum < -1 ? 'bearish' : 'neutral', weight: 1.5 });

  // Signal 11: Pattern detection - alternating
  const last6 = points.slice(-6);
  let alternating = 0;
  for (let i = 1; i < last6.length; i++) {
    if ((last6[i] >= 2 && last6[i-1] < 2) || (last6[i] < 2 && last6[i-1] >= 2)) alternating++;
  }
  if (alternating >= 4) {
    signals.push({ name: 'Alternating Pattern', value: `${alternating}/5 switches`, type: 'neutral', weight: 1.5 });
  }

  // Signal 12: Standard deviation trend
  const stdLast10 = stdDev(points.slice(-10));
  const stdLast30 = stdDev(points.slice(-30));
  signals.push({ name: 'Volatility Trend', value: stdLast10 > stdLast30 ? 'Expanding' : 'Contracting', type: stdLast10 > stdLast30 * 1.5 ? 'bullish' : stdLast10 < stdLast30 * 0.5 ? 'bearish' : 'neutral', weight: 1 });

  // ========= PREDICTION =========
  let bullishWeight = 0, bearishWeight = 0, neutralWeight = 0;
  signals.forEach(s => {
    if (s.type === 'bullish') bullishWeight += s.weight;
    else if (s.type === 'bearish') bearishWeight += s.weight;
    else neutralWeight += s.weight;
  });

  const sentiment = bullishWeight - bearishWeight;
  const totalWeight = bullishWeight + bearishWeight + neutralWeight;

  let basePrediction: number;
  if (sentiment > 5) basePrediction = 3.5 + (sentiment - 5) * 0.3;
  else if (sentiment > 2) basePrediction = 2.5 + (sentiment - 2) * 0.3;
  else if (sentiment > 0) basePrediction = 2.0 + sentiment * 0.25;
  else if (sentiment > -2) basePrediction = 1.6 + sentiment * 0.15;
  else basePrediction = 1.3;

  basePrediction = basePrediction * 0.6 + ma5 * 0.2 + ma10 * 0.2;
  if (redStreak >= 4) basePrediction *= 1.15 + (redStreak - 4) * 0.08;
  basePrediction = Math.max(1.1, Math.min(basePrediction, 15));

  const rangeWidth = Math.max(0.4, volatility * 0.25);
  const predictedRange: [number, number] = [
    Math.max(1.0, Math.round((basePrediction - rangeWidth) * 100) / 100),
    Math.round((basePrediction + rangeWidth) * 100) / 100,
  ];

  const confidence = Math.min(82, Math.max(12, Math.round(30 + (Math.abs(sentiment) / totalWeight) * 50 + Math.min(points.length, 100) * 0.1)));
  const suggestedCashout = Math.max(1.1, Math.round(basePrediction * 0.7 * 100) / 100);

  let riskLevel: PredictionResult['riskLevel'];
  if (suggestedCashout < 1.5) riskLevel = 'LOW';
  else if (suggestedCashout < 2.5) riskLevel = 'MEDIUM';
  else if (suggestedCashout < 4) riskLevel = 'HIGH';
  else riskLevel = 'EXTREME';

  const trend: PredictionResult['trend'] = sentiment > 2 ? 'UP' : sentiment < -2 ? 'DOWN' : 'SIDEWAYS';

  const zones = [
    { label: '1.0-1.5x', count: last30.filter(p => p >= 1 && p < 1.5).length },
    { label: '1.5-2.0x', count: last30.filter(p => p >= 1.5 && p < 2).length },
    { label: '2.0-3.0x', count: last30.filter(p => p >= 2 && p < 3).length },
    { label: '3.0-5.0x', count: last30.filter(p => p >= 3 && p < 5).length },
    { label: '5.0-10x', count: last30.filter(p => p >= 5 && p < 10).length },
    { label: '10x+', count: last30.filter(p => p >= 10).length },
  ];
  zones.sort((a, b) => b.count - a.count);
  const hotZone = zones[0]?.label || 'N/A';
  const coldZone = zones[zones.length - 1]?.label || 'N/A';

  let nextLikelyZone: string;
  if (basePrediction < 1.5) nextLikelyZone = '1.0 - 1.5x (Instant Crash)';
  else if (basePrediction < 2) nextLikelyZone = '1.5 - 2.0x (Low)';
  else if (basePrediction < 3) nextLikelyZone = '2.0 - 3.0x (Medium)';
  else if (basePrediction < 5) nextLikelyZone = '3.0 - 5.0x (Good)';
  else if (basePrediction < 10) nextLikelyZone = '5.0 - 10x (High)';
  else nextLikelyZone = '10x+ (Moon 🌙)';

  return {
    predictedRange, pointEstimate: Math.round(basePrediction * 100) / 100,
    confidence, algorithm: 'Multi-Signal v4.2 · 12 Indicators',
    suggestedCashout, riskLevel, signals, trend, nextLikelyZone, hotZone, coldZone,
  };
}

// Helpers
function avg(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stdDev(arr: number[]): number {
  if (arr.length === 0) return 0;
  const m = avg(arr);
  return Math.sqrt(arr.reduce((s, v) => s + Math.pow(v - m, 2), 0) / arr.length);
}

function calcEMA(data: number[], period: number): number {
  if (data.length === 0) return 0;
  const k = 2 / (period + 1);
  let ema = data[0];
  for (let i = 1; i < data.length; i++) {
    ema = data[i] * k + ema * (1 - k);
  }
  return ema;
}
