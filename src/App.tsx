import { useState, useEffect, useRef, useCallback } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell,
} from 'recharts';
import {
  TrendingUp, TrendingDown, Activity, Zap, Target, Shield,
  AlertTriangle, BarChart3, Clock, Hash, Eye, Rocket,
  ArrowUpRight, ArrowDownRight, Minus,
  Crosshair, Layers, Wifi, WifiOff, Pause, Play,
} from 'lucide-react';
import { LiveCrashGraph } from './components/LiveCrashGraph';
import {
  calculateStatistics, predictNextCrash, generateInitialHistory, generateNextEntry,
  type CrashEntry, type PredictionResult, type Statistics,
} from './utils/crashEngine';

// ====== Crash Badge ======
function CrashBadge({ value, size = 'sm' }: { value: number; size?: 'sm' | 'md' | 'lg' }) {
  const color = value < 1.3
    ? 'bg-red-600/25 text-red-400 border-red-500/40'
    : value < 2
      ? 'bg-orange-500/20 text-orange-400 border-orange-500/30'
      : value < 3
        ? 'bg-green-500/20 text-green-400 border-green-500/30'
        : value < 5
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
          : value < 10
            ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
            : 'bg-purple-500/25 text-purple-300 border-purple-500/40';

  const sizeClass = size === 'lg' ? 'px-3 py-1.5 text-lg' : size === 'md' ? 'px-2.5 py-1 text-sm' : 'px-2 py-0.5 text-xs';

  return (
    <span className={`inline-flex items-center rounded-md font-bold font-mono border ${color} ${sizeClass}`}>
      {value.toFixed(2)}x
    </span>
  );
}

// ====== Stat Card ======
function StatCard({ label, value, icon: Icon, color = 'text-white', sub }: {
  label: string; value: string; icon: React.ComponentType<{ className?: string }>; color?: string; sub?: string;
}) {
  return (
    <div className="glass-card rounded-xl p-3 hover:border-gray-600/30 transition-all group">
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-3.5 h-3.5 ${color} opacity-70 group-hover:opacity-100 transition-opacity`} />
        <span className="text-[10px] uppercase tracking-wider text-gray-500 font-medium">{label}</span>
      </div>
      <div className={`text-lg font-bold font-mono ${color}`}>{value}</div>
      {sub && <div className="text-[10px] text-gray-500 mt-0.5">{sub}</div>}
    </div>
  );
}

// ====== Main App ======
export function App() {
  const [history, setHistory] = useState<CrashEntry[]>([]);
  const [stats, setStats] = useState<Statistics | null>(null);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [activeTab, setActiveTab] = useState<'chart' | 'history' | 'stats'>('chart');
  const [isLive, setIsLive] = useState(true);
  const [isFlying, setIsFlying] = useState(false);
  const [crashed, setCrashed] = useState(false);
  const [currentMultiplier, setCurrentMultiplier] = useState(1.0);
  const nextCrashTargetRef = useRef(1.0);
  const [gamePhase, setGamePhase] = useState<'waiting' | 'flying' | 'crashed'>('waiting');
  const [countdown, setCountdown] = useState(0);
  const [lastCrash, setLastCrash] = useState<number | null>(null);
  const [speed, setSpeed] = useState(1); // 1x, 2x, 3x speed
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flyRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const initialized = useRef(false);

  // Initialize with historical data
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const initialHistory = generateInitialHistory(200);
    setHistory(initialHistory);
  }, []);

  // Recalculate stats/prediction whenever history changes
  useEffect(() => {
    if (history.length > 5) {
      setStats(calculateStatistics(history));
      setPrediction(predictNextCrash(history));
    }
  }, [history]);

  // Start a new round
  const startRound = useCallback(() => {
    if (!isLive) return;

    // Countdown phase
    setGamePhase('waiting');
    setCrashed(false);
    setIsFlying(false);
    setCurrentMultiplier(1.0);

    const waitTime = Math.max(1000, 4000 / speed);
    let countVal = Math.ceil(waitTime / 1000);
    setCountdown(countVal);

    const countInterval = setInterval(() => {
      countVal--;
      setCountdown(countVal);
      if (countVal <= 0) clearInterval(countInterval);
    }, 1000 / speed);

    timerRef.current = setTimeout(() => {
      clearInterval(countInterval);
      setCountdown(0);

      // Generate the crash point for this round
      const lastRound = history.length > 0 ? history[history.length - 1].roundNumber : 1000000;
      const newEntry = generateNextEntry(lastRound);
      const target = newEntry.crashPoint;
      nextCrashTargetRef.current = target;

      // Flying phase
      setGamePhase('flying');
      setIsFlying(true);
      setCrashed(false);
      let mult = 1.0;
      const baseInterval = 50;
      const interval = baseInterval / speed;

      flyRef.current = setInterval(() => {
        mult += 0.01 * speed * (1 + (mult - 1) * 0.08);
        mult = Math.round(mult * 100) / 100;
        setCurrentMultiplier(mult);

        if (mult >= target) {
          if (flyRef.current) clearInterval(flyRef.current);
          setCurrentMultiplier(target);
          setCrashed(true);
          setIsFlying(false);
          setGamePhase('crashed');
          setLastCrash(target);

          // Add to history
          setHistory(prev => [...prev, newEntry]);

          // Start next round after delay
          setTimeout(() => {
            startRound();
          }, Math.max(1500, 3000 / speed));
        }
      }, interval);
    }, waitTime);
  }, [isLive, history, speed]);

  // Auto-start game loop
  useEffect(() => {
    if (isLive && history.length > 0 && gamePhase === 'waiting' && countdown === 0 && !timerRef.current) {
      const delay = setTimeout(() => startRound(), 500);
      return () => clearTimeout(delay);
    }
  }, [isLive, history.length, gamePhase, countdown, startRound]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (flyRef.current) clearInterval(flyRef.current);
    };
  }, []);

  // Pause/Resume
  const toggleLive = () => {
    if (isLive) {
      setIsLive(false);
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
      if (flyRef.current) { clearInterval(flyRef.current); flyRef.current = null; }
      setGamePhase('waiting');
      setIsFlying(false);
      setCrashed(false);
      setCountdown(0);
    } else {
      setIsLive(true);
    }
  };

  // Chart data
  const chartData = history.slice(-60).map((h, i) => ({
    game: i + 1,
    crash: h.crashPoint,
  }));

  const distributionData = history.length > 0 ? [
    { range: '1.0-1.5x', count: history.filter(h => h.crashPoint >= 1 && h.crashPoint < 1.5).length, color: '#ef4444' },
    { range: '1.5-2x', count: history.filter(h => h.crashPoint >= 1.5 && h.crashPoint < 2).length, color: '#f97316' },
    { range: '2-3x', count: history.filter(h => h.crashPoint >= 2 && h.crashPoint < 3).length, color: '#eab308' },
    { range: '3-5x', count: history.filter(h => h.crashPoint >= 3 && h.crashPoint < 5).length, color: '#22c55e' },
    { range: '5-10x', count: history.filter(h => h.crashPoint >= 5 && h.crashPoint < 10).length, color: '#3b82f6' },
    { range: '10x+', count: history.filter(h => h.crashPoint >= 10).length, color: '#a855f7' },
  ] : [];

  const riskColor: Record<string, string> = {
    LOW: 'text-green-400', MEDIUM: 'text-yellow-400', HIGH: 'text-orange-400', EXTREME: 'text-red-400',
  };
  const riskBg: Record<string, string> = {
    LOW: 'bg-green-500/10 border-green-500/20', MEDIUM: 'bg-yellow-500/10 border-yellow-500/20',
    HIGH: 'bg-orange-500/10 border-orange-500/20', EXTREME: 'bg-red-500/10 border-red-500/20',
  };
  const trendIcon = {
    UP: <ArrowUpRight className="w-4 h-4 text-green-400" />,
    DOWN: <ArrowDownRight className="w-4 h-4 text-red-400" />,
    SIDEWAYS: <Minus className="w-4 h-4 text-gray-400" />,
  };

  return (
    <div className="min-h-screen bg-[#060a13] text-white">
      {/* HEADER */}
      <header className="border-b border-gray-800/60 bg-[#0a0f1a]/95 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-green-400 to-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-green-500/20">
              <Rocket className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight">
                1xBet <span className="shimmer-text">Crash Analyzer</span>
              </h1>
              <p className="text-[10px] text-gray-500 font-medium tracking-wide">
                LIVE AUTO-ANALYSIS · REAL-TIME PREDICTION
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Speed control */}
            <div className="hidden sm:flex items-center gap-1 bg-gray-800/50 rounded-lg p-1">
              {[1, 2, 3].map(s => (
                <button
                  key={s}
                  onClick={() => setSpeed(s)}
                  className={`px-2.5 py-1 rounded text-xs font-bold transition-all ${speed === s
                    ? 'bg-green-500/20 text-green-400'
                    : 'text-gray-500 hover:text-gray-300'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            {/* Pause/Play */}
            <button
              onClick={toggleLive}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${isLive
                ? 'bg-green-500/10 text-green-400 pulse-glow'
                : 'bg-red-500/10 text-red-400'
              }`}
            >
              {isLive ? (
                <>
                  <Wifi className="w-3 h-3" />
                  <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                  LIVE
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3" />
                  PAUSED
                </>
              )}
            </button>

            <button
              onClick={toggleLive}
              className="p-2 rounded-lg bg-gray-800/50 text-gray-400 hover:text-white hover:bg-gray-700/50 transition-all"
            >
              {isLive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* MAIN */}
      <main className="max-w-[1600px] mx-auto px-4 py-4">

        {/* LIVE GAME SECTION */}
        <div className="grid grid-cols-12 gap-4 mb-4">
          {/* Live Crash Graph */}
          <div className="col-span-12 lg:col-span-7">
            <div className={`rounded-2xl overflow-hidden border ${
              gamePhase === 'flying' ? 'glow-green border-green-500/20' :
              gamePhase === 'crashed' ? 'glow-red border-red-500/20' :
              'border-gray-800/60'
            }`} style={{ background: 'linear-gradient(135deg, rgba(8,12,24,0.95), rgba(13,18,32,0.95))' }}>
              <div className="px-4 py-2.5 border-b border-gray-800/40 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className={`w-4 h-4 ${gamePhase === 'flying' ? 'text-green-400' : gamePhase === 'crashed' ? 'text-red-400' : 'text-gray-400'}`} />
                  <span className="text-sm font-bold">Live Crash Game</span>
                  {history.length > 0 && (
                    <span className="text-[10px] text-gray-500 font-mono">
                      Round #{history[history.length - 1].roundNumber + (gamePhase !== 'waiting' ? 1 : 0)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {gamePhase === 'waiting' && countdown > 0 && (
                    <span className="text-xs text-yellow-400 font-bold animate-pulse">
                      Next round in {countdown}s...
                    </span>
                  )}
                  {gamePhase === 'flying' && (
                    <span className="text-xs text-green-400 font-mono font-bold">
                      🚀 FLYING
                    </span>
                  )}
                  {gamePhase === 'crashed' && (
                    <span className="text-xs text-red-400 font-mono font-bold">
                      💥 CRASHED @ {lastCrash?.toFixed(2)}x
                    </span>
                  )}
                </div>
              </div>
              <div className="h-[280px] md:h-[320px]">
                <LiveCrashGraph
                  history={history.map(h => h.crashPoint)}
                  currentMultiplier={currentMultiplier}
                  isFlying={isFlying || gamePhase === 'flying'}
                  crashed={crashed}
                />
              </div>
            </div>
          </div>

          {/* Prediction Panel */}
          <div className="col-span-12 lg:col-span-5">
            {prediction && (
              <div className={`h-full rounded-2xl overflow-hidden border ${riskBg[prediction.riskLevel]}`}
                style={{ background: 'linear-gradient(135deg, rgba(8,12,24,0.95), rgba(13,18,32,0.95))' }}>
                <div className="px-4 py-2.5 border-b border-gray-800/40 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-green-400" />
                    <span className="text-sm font-bold">Next Crash Prediction</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {trendIcon[prediction.trend]}
                    <span className="text-[10px] text-gray-400 font-medium">{prediction.trend}</span>
                  </div>
                </div>

                <div className="p-4 space-y-4">
                  {/* Main Prediction */}
                  <div className="text-center">
                    <div className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Predicted Range</div>
                    <div className="text-3xl font-black font-mono shimmer-text animate-number-pop">
                      {prediction.predictedRange[0].toFixed(2)}x — {prediction.predictedRange[1].toFixed(2)}x
                    </div>
                    <div className="text-sm text-gray-400 mt-1 font-mono">
                      Point: <span className="text-white font-bold">{prediction.pointEstimate.toFixed(2)}x</span>
                    </div>
                  </div>

                  {/* Confidence & Risk */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="text-center">
                      <div className="text-[10px] text-gray-500 uppercase tracking-widest mb-2">Confidence</div>
                      <div className="relative w-20 h-20 mx-auto">
                        <svg className="w-20 h-20 transform -rotate-90" viewBox="0 0 80 80">
                          <circle cx="40" cy="40" r="33" stroke="rgba(255,255,255,0.05)" strokeWidth="5" fill="none" />
                          <circle cx="40" cy="40" r="33"
                            stroke={prediction.confidence > 55 ? '#22c55e' : prediction.confidence > 35 ? '#eab308' : '#ef4444'}
                            strokeWidth="5" fill="none"
                            strokeDasharray={`${prediction.confidence * 2.07} 207`}
                            strokeLinecap="round"
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-xl font-black font-mono">{prediction.confidence}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className={`rounded-xl p-2.5 border text-center ${riskBg[prediction.riskLevel]}`}>
                        <div className="text-[9px] uppercase tracking-widest text-gray-400 mb-0.5">Risk</div>
                        <div className={`text-xl font-black ${riskColor[prediction.riskLevel]}`}>{prediction.riskLevel}</div>
                        <div className="flex justify-center gap-1 mt-1.5">
                          {[1, 2, 3, 4].map(i => (
                            <div key={i} className={`w-5 h-1.5 rounded-full ${
                              i <= (prediction.riskLevel === 'LOW' ? 1 : prediction.riskLevel === 'MEDIUM' ? 2 : prediction.riskLevel === 'HIGH' ? 3 : 4)
                                ? prediction.riskLevel === 'LOW' ? 'bg-green-400' : prediction.riskLevel === 'MEDIUM' ? 'bg-yellow-400' : prediction.riskLevel === 'HIGH' ? 'bg-orange-400' : 'bg-red-400'
                                : 'bg-gray-700'
                            }`} />
                          ))}
                        </div>
                      </div>

                      <div className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/20 rounded-xl p-2.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Shield className="w-3.5 h-3.5 text-green-400/60" />
                          <span className="text-[9px] text-green-400/70 uppercase tracking-widest">Safe Cashout</span>
                        </div>
                        <div className="text-2xl font-black text-green-400 font-mono mt-0.5">{prediction.suggestedCashout.toFixed(2)}x</div>
                      </div>
                    </div>
                  </div>

                  {/* Zones */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-gray-900/50 rounded-lg p-2 text-center border border-gray-800/20">
                      <div className="text-[9px] text-gray-500 uppercase">Hot</div>
                      <div className="text-xs font-bold text-orange-400 font-mono">{prediction.hotZone}</div>
                    </div>
                    <div className="bg-gray-900/50 rounded-lg p-2 text-center border border-gray-800/20">
                      <div className="text-[9px] text-gray-500 uppercase">Cold</div>
                      <div className="text-xs font-bold text-blue-400 font-mono">{prediction.coldZone}</div>
                    </div>
                    <div className="bg-gray-900/50 rounded-lg p-2 text-center border border-gray-800/20">
                      <div className="text-[9px] text-gray-500 uppercase">Next</div>
                      <div className="text-xs font-bold text-green-400 font-mono">{prediction.nextLikelyZone.split('(')[0]}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RECENT RESULTS STRIP */}
        {history.length > 0 && (
          <div className="glass-card rounded-2xl p-4 mb-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-gray-400" />
                <span className="text-sm font-semibold">Recent Results</span>
                <span className="text-[10px] text-gray-500 font-mono">({history.length} total)</span>
              </div>
              {lastCrash !== null && (
                <div className="animate-number-pop flex items-center gap-2">
                  <span className="text-[10px] text-gray-500">LAST:</span>
                  <CrashBadge value={lastCrash} size="md" />
                </div>
              )}
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
              {history.slice(-50).reverse().map((h, i) => (
                <div key={h.id} className="flex-shrink-0 animate-slide-in" style={{ animationDelay: `${i * 10}ms` }}>
                  <CrashBadge value={h.crashPoint} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MAIN GRID */}
        <div className="grid grid-cols-12 gap-4">
          {/* LEFT COLUMN */}
          <div className="col-span-12 lg:col-span-8 space-y-4">

            {/* Analysis Signals */}
            {prediction && (
              <div className="glass-card rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-800/40 flex items-center gap-2">
                  <Eye className="w-4 h-4 text-blue-400" />
                  <span className="text-sm font-bold">Live Analysis Signals</span>
                  <span className="text-[10px] text-gray-500 font-mono ml-auto">{prediction.algorithm}</span>
                </div>
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {prediction.signals.map((signal, i) => (
                    <div key={i} className="flex items-center justify-between py-2.5 px-3 rounded-xl bg-gray-900/40 hover:bg-gray-800/50 transition-all border border-transparent hover:border-gray-700/30">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-2 h-2 rounded-full ${signal.type === 'bullish' ? 'bg-green-400 shadow-sm shadow-green-400/50' : signal.type === 'bearish' ? 'bg-red-400 shadow-sm shadow-red-400/50' : 'bg-gray-500'}`} />
                        <span className="text-xs text-gray-300 font-medium">{signal.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold text-gray-200">{signal.value}</span>
                        {signal.type === 'bullish' ? <TrendingUp className="w-3.5 h-3.5 text-green-400" /> :
                         signal.type === 'bearish' ? <TrendingDown className="w-3.5 h-3.5 text-red-400" /> :
                         <Minus className="w-3.5 h-3.5 text-gray-500" />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tabs */}
            {history.length > 0 && (
              <div className="glass-card rounded-2xl overflow-hidden">
                <div className="flex border-b border-gray-800/40">
                  {([
                    { key: 'chart' as const, icon: Activity, label: 'Charts' },
                    { key: 'history' as const, icon: Layers, label: 'History' },
                    { key: 'stats' as const, icon: BarChart3, label: 'Deep Stats' },
                  ]).map(tab => (
                    <button
                      key={tab.key}
                      onClick={() => setActiveTab(tab.key)}
                      className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-all ${activeTab === tab.key
                        ? 'text-green-400 border-b-2 border-green-400 bg-green-500/5'
                        : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800/30'
                      }`}
                    >
                      <tab.icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="p-4">
                  {activeTab === 'chart' && (
                    <div className="space-y-5">
                      <div>
                        <h3 className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-3">
                          Trend View — Last 60 Rounds
                        </h3>
                        <div className="h-[200px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData}>
                              <defs>
                                <linearGradient id="crashGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                                </linearGradient>
                              </defs>
                              <XAxis dataKey="game" stroke="#1f2937" tick={{ fontSize: 10, fill: '#6b7280' }} />
                              <YAxis stroke="#1f2937" tick={{ fontSize: 10, fill: '#6b7280' }} />
                              <Tooltip
                                contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 10, fontSize: 12, fontFamily: 'JetBrains Mono' }}
                                labelStyle={{ color: '#9ca3af' }}
                                formatter={(value?: number | string) => [`${Number(value ?? 0).toFixed(2)}x`, 'Crash']}
                              />
                              <Area type="monotone" dataKey="crash" stroke="#22c55e" fill="url(#crashGrad)" strokeWidth={2} />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {distributionData.length > 0 && (
                        <div>
                          <h3 className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-3">
                            Crash Distribution
                          </h3>
                          <div className="h-[180px]">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={distributionData}>
                                <XAxis dataKey="range" stroke="#1f2937" tick={{ fontSize: 10, fill: '#6b7280' }} />
                                <YAxis stroke="#1f2937" tick={{ fontSize: 10, fill: '#6b7280' }} />
                                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 10, fontSize: 12 }} />
                                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                                  {distributionData.map((entry, index) => (
                                    <Cell key={index} fill={entry.color} />
                                  ))}
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'history' && (
                    <div className="max-h-[500px] overflow-y-auto scrollbar-thin">
                      <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-[#0d1220] z-10">
                          <tr className="text-gray-500 text-[10px] uppercase tracking-wider">
                            <th className="text-left py-2.5 px-3">Round</th>
                            <th className="text-left py-2.5 px-3">Crash</th>
                            <th className="text-left py-2.5 px-3">Result</th>
                            <th className="text-left py-2.5 px-3">Time</th>
                            <th className="text-left py-2.5 px-3 hidden sm:table-cell">Hash</th>
                          </tr>
                        </thead>
                        <tbody>
                          {history.slice().reverse().slice(0, 100).map((h) => (
                            <tr key={h.id} className="border-t border-gray-800/20 hover:bg-gray-800/20 transition-colors">
                              <td className="py-2 px-3 font-mono text-gray-500 text-xs">#{h.roundNumber}</td>
                              <td className="py-2 px-3"><CrashBadge value={h.crashPoint} /></td>
                              <td className="py-2 px-3">
                                {h.crashPoint >= 2 ? (
                                  <span className="text-green-400 text-xs font-medium">✓ Win</span>
                                ) : (
                                  <span className="text-red-400 text-xs font-medium">✗ Bust</span>
                                )}
                              </td>
                              <td className="py-2 px-3 text-gray-500 text-xs font-mono">
                                {new Date(h.timestamp).toLocaleTimeString()}
                              </td>
                              <td className="py-2 px-3 text-gray-600 text-[10px] font-mono hidden sm:table-cell">
                                {h.gameHash.slice(0, 12)}...
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {activeTab === 'stats' && stats && (
                    <div className="space-y-4">
                      {/* Moving Averages */}
                      <div className="bg-gray-900/30 rounded-xl p-4 border border-gray-800/20">
                        <h4 className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-3 flex items-center gap-2">
                          <TrendingUp className="w-3 h-3" /> Moving Averages
                        </h4>
                        <div className="space-y-2.5">
                          {[
                            { label: 'MA-5', value: stats.last5Avg },
                            { label: 'MA-10', value: stats.last10Avg },
                            { label: 'MA-25', value: stats.last25Avg },
                            { label: 'MA-50', value: stats.last50Avg },
                            { label: 'MA-100', value: stats.last100Avg },
                          ].filter(m => m.value > 0).map(ma => (
                            <div key={ma.label} className="flex items-center justify-between">
                              <span className="text-sm text-gray-400 font-mono w-16">{ma.label}</span>
                              <div className="flex-1 mx-3 h-2 bg-gray-800 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${ma.value >= stats.mean ? 'bg-green-400' : 'bg-red-400'}`}
                                  style={{ width: `${Math.min(100, (ma.value / Math.max(stats.mean * 2, 5)) * 100)}%` }}
                                />
                              </div>
                              <span className={`text-sm font-bold font-mono w-16 text-right ${ma.value >= stats.mean ? 'text-green-400' : 'text-red-400'}`}>
                                {ma.value.toFixed(2)}x
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Probability Zones */}
                      <div className="bg-gray-900/30 rounded-xl p-4 border border-gray-800/20">
                        <h4 className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-3">Probability Zones</h4>
                        <div className="space-y-2.5">
                          {[
                            { label: 'Below 1.5x', pct: stats.below1_5x, color: 'bg-red-400' },
                            { label: 'Below 2x', pct: stats.below2x, color: 'bg-orange-400' },
                            { label: 'Above 2x', pct: stats.above2x, color: 'bg-green-400' },
                            { label: 'Above 3x', pct: stats.above3x, color: 'bg-emerald-400' },
                            { label: 'Above 5x', pct: stats.above5x, color: 'bg-blue-400' },
                            { label: 'Above 10x', pct: stats.above10x, color: 'bg-purple-400' },
                          ].map(zone => (
                            <div key={zone.label} className="flex items-center justify-between">
                              <span className="text-sm text-gray-400 w-24">{zone.label}</span>
                              <div className="flex-1 mx-3 h-2 bg-gray-800 rounded-full overflow-hidden">
                                <div className={`h-full rounded-full ${zone.color} transition-all`} style={{ width: `${zone.pct}%` }} />
                              </div>
                              <span className="text-sm font-mono text-gray-300 w-14 text-right">{zone.pct}%</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Streaks */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-gray-900/30 rounded-xl p-4 border border-gray-800/20">
                          <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Current Streak</div>
                          <div className={`text-2xl font-black font-mono ${stats.currentStreak.type === 'green' ? 'text-green-400' : 'text-red-400'}`}>
                            {stats.currentStreak.count}
                          </div>
                          <div className="text-xs text-gray-500">{stats.currentStreak.type === 'green' ? '≥ 2x in a row' : '< 2x in a row'}</div>
                        </div>
                        <div className="bg-gray-900/30 rounded-xl p-4 border border-gray-800/20">
                          <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Longest Streaks</div>
                          <div className="flex items-center gap-3 mt-1">
                            <div>
                              <span className="text-lg font-black font-mono text-green-400">{stats.longestGreenStreak}</span>
                              <span className="text-[10px] text-gray-500 ml-1">G</span>
                            </div>
                            <div>
                              <span className="text-lg font-black font-mono text-red-400">{stats.longestRedStreak}</span>
                              <span className="text-[10px] text-gray-500 ml-1">R</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Advanced */}
                      <div className="bg-gray-900/30 rounded-xl p-4 border border-gray-800/20">
                        <h4 className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-3">Advanced Metrics</h4>
                        <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                          {[
                            { label: 'Skewness', value: stats.skewness.toFixed(2) },
                            { label: 'Kurtosis', value: stats.kurtosis.toFixed(2) },
                            { label: 'Variance', value: stats.variance.toFixed(2) },
                            { label: 'Std Dev', value: stats.stdDev.toFixed(2) },
                            { label: 'Max', value: `${stats.maxCrash}x` },
                            { label: 'Min', value: `${stats.minCrash}x` },
                          ].map(m => (
                            <div key={m.label} className="flex justify-between py-1">
                              <span className="text-xs text-gray-500">{m.label}</span>
                              <span className="text-xs font-mono text-gray-300">{m.value}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT SIDEBAR */}
          <div className="col-span-12 lg:col-span-4 space-y-4">
            {/* Quick Stats */}
            {stats && (
              <div className="glass-card rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-800/40 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-blue-400" />
                  <span className="text-sm font-bold">Statistics</span>
                  <span className="text-[10px] text-gray-500 font-mono ml-auto">{stats.totalGames} games</span>
                </div>
                <div className="p-3 grid grid-cols-2 gap-2">
                  <StatCard label="Mean" value={`${stats.mean}x`} icon={Activity} color="text-blue-400" />
                  <StatCard label="Median" value={`${stats.median}x`} icon={Target} color="text-purple-400" />
                  <StatCard label="Mode" value={`${stats.mode}x`} icon={Hash} color="text-cyan-400" sub="Most common" />
                  <StatCard label="Std Dev" value={`${stats.stdDev}`} icon={Zap} color="text-yellow-400" />
                  <StatCard label="Win Rate" value={`${stats.winRate}%`} icon={TrendingUp} color="text-green-400" sub="≥ 2x games" />
                  <StatCard label="Bust Rate" value={`${stats.below2x}%`} icon={AlertTriangle} color="text-red-400" sub="< 2x games" />
                </div>
              </div>
            )}

            {/* Quick Prediction */}
            {prediction && (
              <div className="glass-card rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-800/40 flex items-center gap-2">
                  <Crosshair className="w-4 h-4 text-green-400" />
                  <span className="text-sm font-bold">Quick Summary</span>
                </div>
                <div className="p-4 space-y-3">
                  {[
                    { label: 'Prediction', value: `${prediction.pointEstimate.toFixed(2)}x`, color: 'text-green-400' },
                    { label: 'Confidence', value: `${prediction.confidence}%`, color: 'text-white' },
                    { label: 'Safe Cashout', value: `${prediction.suggestedCashout.toFixed(2)}x`, color: 'text-emerald-400' },
                    { label: 'Risk', value: prediction.riskLevel, color: riskColor[prediction.riskLevel] },
                  ].map(item => (
                    <div key={item.label} className="flex justify-between items-center">
                      <span className="text-xs text-gray-400">{item.label}</span>
                      <span className={`font-bold font-mono ${item.color}`}>{item.value}</span>
                    </div>
                  ))}
                  <hr className="border-gray-800/40" />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-400">Trend</span>
                    <div className="flex items-center gap-1">
                      {trendIcon[prediction.trend]}
                      <span className="text-sm font-medium">{prediction.trend}</span>
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-400">Hot Zone</span>
                    <span className="text-xs font-mono text-orange-400">{prediction.hotZone}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-400">Cold Zone</span>
                    <span className="text-xs font-mono text-blue-400">{prediction.coldZone}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Streak Alert */}
            {stats && stats.currentStreak.count >= 3 && (
              <div className={`rounded-2xl p-4 border animate-fade-in-up ${stats.currentStreak.type === 'red'
                ? 'bg-red-500/5 border-red-500/20'
                : 'bg-green-500/5 border-green-500/20'
              }`}>
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className={`w-4 h-4 ${stats.currentStreak.type === 'red' ? 'text-red-400' : 'text-green-400'}`} />
                  <span className="text-sm font-bold">Streak Alert!</span>
                </div>
                <p className="text-xs text-gray-400">
                  {stats.currentStreak.type === 'red'
                    ? `${stats.currentStreak.count} consecutive below 2x. Recovery may be approaching.`
                    : `${stats.currentStreak.count} consecutive above 2x. Correction may come soon.`
                  }
                </p>
              </div>
            )}

            {/* Live Status */}
            <div className="glass-card rounded-2xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <Activity className="w-4 h-4 text-green-400" />
                <span className="text-sm font-bold text-gray-300">Live Status</span>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">Connection</span>
                  <span className="flex items-center gap-1.5 text-xs text-green-400 font-medium">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                    Connected
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">Data Points</span>
                  <span className="text-xs font-mono text-gray-300">{history.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">Speed</span>
                  <span className="text-xs font-mono text-gray-300">{speed}x</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">Auto Analysis</span>
                  <span className={`text-xs font-medium ${isLive ? 'text-green-400' : 'text-red-400'}`}>
                    {isLive ? 'Active' : 'Paused'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">Algorithm</span>
                  <span className="text-xs text-gray-300">v4.2 · 12 Signals</span>
                </div>
              </div>
            </div>

            {/* Disclaimer */}
            <div className="bg-yellow-500/5 border border-yellow-500/15 rounded-xl p-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                <p className="text-[10px] text-yellow-500/80 leading-relaxed">
                  <strong>Disclaimer:</strong> Crash games use provably fair RNG with a house edge. Past results cannot guarantee future outcomes. This tool provides statistical analysis only. Gamble responsibly.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
