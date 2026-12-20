import { useEffect, useState, useRef, useCallback } from 'react';
import { RefreshCw, Flame, Terminal, Clock, Trash2, Sparkles, User, Flag } from 'lucide-react';

const ASSETS = {
  garageBg: 'https://res.cloudinary.com/cbraep73/image/upload/v1797766854/gambar-garasi-cartown.jpg',
  carSprite: 'https://res.cloudinary.com/cbraep73/image/upload/v1797766867/mobil-sprites-cartown1.png',
  treasureBox: 'https://res.cloudinary.com/cbraep73/image/upload/v1797766854/icon-treasurebox-cartown.png',
  coinIcon: 'https://res.cloudinary.com/cbraep73/image/upload/v1797766854/icon-coin-cartown.png',
  fuelIcon: 'https://res.cloudinary.com/cbraep73/image/upload/v1797766854/icon-fuelcan-cartown.png',
};

const formatTimestamp = () => {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  const ms = String(now.getMilliseconds()).padStart(3, '0');
  return `${h}:${m}:${s}.${ms}`;
};

// Simple Retro Sound Generator (Web Audio API - zero external files)
const playSound = (type) => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'fuel') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (type === 'coin') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1174, now + 0.08);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'race') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(95, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.45);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.9);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      osc.start(now);
      osc.stop(now + 1.05);
    } else if (type === 'blocked') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.setValueAtTime(140, now + 0.06);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  } catch {
    // Ignore audio errors if browser blocks autoplay
  }
};

export default function App() {
  const [garage, setGarage] = useState({
    garage_name: 'Retro Car Town Garage',
    level: 1,
    cash: 1200,
    coins: 500,
    fuel: 0,
    max_fuel: 100,
    pending_fuel: 20,
    next_fuel_in: 30,
  });

  const [rewardReady, setRewardReady] = useState(true);
  const [rewardCountdown, setRewardCountdown] = useState(0);
  const [isRacing, setIsRacing] = useState(false);

  const [logs, setLogs] = useState([]);
  const [isBurstBusy, setIsBurstBusy] = useState(false);
  const [apiConnected, setApiConnected] = useState(null);
  const [floatingNotice, setFloatingNotice] = useState(null);
  const logEndRef = useRef(null);
  const clickCounterRef = useRef(0);

  const triggerNotice = useCallback((text, color = 'emerald') => {
    const id = Date.now() + Math.random();
    setFloatingNotice({ id, text, color });
    setTimeout(() => {
      setFloatingNotice((prev) => (prev?.id === id ? null : prev));
    }, 1100);
  }, []);

  const addLog = useCallback((type, text) => {
    setLogs((prev) => [
      ...prev.slice(-80),
      {
        id: `${Date.now()}-${Math.random()}`,
        time: formatTimestamp(),
        type,
        text,
      },
    ]);
  }, []);

  const fetchStatus = useCallback(async (silent = true) => {
    const start = performance.now();
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      const took = Math.round(performance.now() - start);

      if (!res.ok) {
        setApiConnected(false);
        if (!silent) {
          addLog('error', `GET /api/status - ${res.status} | ${data.error || 'Error'} (${took}ms)`);
        }
        return;
      }

      setApiConnected(true);
      setGarage(data);
      setRewardReady(Boolean(data.reward_ready));
      setRewardCountdown(data.reward_countdown ?? 0);

      if (!silent) {
        addLog(
          'info',
          `GET /api/status - 200 OK | Fuel: ${data.fuel}/${data.max_fuel}, Pending: +${data.pending_fuel} (${took}ms)`
        );
      }
    } catch {
      setApiConnected(false);
      if (!silent) {
        addLog('error', 'GET /api/status - Network Error | Run via `vercel dev` or deploy to Vercel.');
      }
    }
  }, [addLog]);

  useEffect(() => {
    fetchStatus(false);
    const interval = setInterval(() => fetchStatus(true), 3000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  useEffect(() => {
    const timer = setInterval(() => {
      setGarage((prev) => {
        if (prev.fuel + prev.pending_fuel >= prev.max_fuel) return prev;
        if (prev.next_fuel_in <= 1) {
          return {
            ...prev,
            next_fuel_in: 30,
            pending_fuel: Math.min(prev.pending_fuel + 10, prev.max_fuel - prev.fuel),
          };
        }
        return { ...prev, next_fuel_in: prev.next_fuel_in - 1 };
      });

      setRewardCountdown((prev) => {
        if (rewardReady) return 0;
        if (prev <= 1) {
          setRewardReady(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [rewardReady]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const sendSingleClaim = async (label = '') => {
    const start = performance.now();
    try {
      const res = await fetch('/api/claim', { method: 'POST' });
      const data = await res.json();
      const took = data.took_ms ?? Math.round(performance.now() - start);
      const prefix = label ? `[${label}] ` : '';

      if (res.status === 200) {
        playSound('fuel');
        setGarage((prev) => ({ ...prev, fuel: data.fuel, pending_fuel: 0, next_fuel_in: 30 }));
        triggerNotice(`+${data.fuel_claimed} Fuel!`, 'emerald');
        addLog(
          'ok',
          `${prefix}POST /api/claim - 200 OK | +${data.fuel_claimed} Fuel claimed! ${data.message} (${took}ms)`
        );
      } else if (res.status === 409) {
        playSound('blocked');
        triggerNotice('Blocked (409)', 'orange');
        addLog(
          'conflict',
          `${prefix}POST /api/claim - 409 Conflict | ${data.message} (${took}ms)`
        );
      } else {
        addLog(
          'error',
          `${prefix}POST /api/claim - ${res.status} | ${data.error || 'Request failed'} (${took}ms)`
        );
      }
    } catch {
      addLog('error', `${label ? `[${label}] ` : ''}POST /api/claim - Network Error.`);
    }
  };

  const handleClaimFuelDrop = () => {
    if (garage.pending_fuel <= 0) return;
    clickCounterRef.current += 1;
    const tag = `CLICK-${clickCounterRef.current}`;
    triggerNotice('Claiming Fuel...', 'emerald');
    addLog('info', `[${tag}] Sending POST /api/claim...`);
    sendSingleClaim(tag);
  };

  const handleClaimTreasureBox = async () => {
    if (!rewardReady) return;
    clickCounterRef.current += 1;
    const tag = `BOX-${clickCounterRef.current}`;
    triggerNotice('Opening Box...', 'amber');
    addLog('info', `[${tag}] Sending POST /api/reward...`);

    const start = performance.now();
    try {
      const res = await fetch('/api/reward', { method: 'POST' });
      const data = await res.json();
      const took = data.took_ms ?? Math.round(performance.now() - start);

      if (res.status === 200) {
        playSound('coin');
        setGarage((prev) => ({ ...prev, coins: data.coins }));
        setRewardReady(false);
        setRewardCountdown(data.reward_countdown ?? 60);
        triggerNotice(`+${data.coins_claimed} Coins!`, 'amber');
        addLog('ok', `[${tag}] POST /api/reward - 200 OK | +${data.coins_claimed} Coins! ${data.message} (${took}ms)`);
      } else if (res.status === 409) {
        playSound('blocked');
        triggerNotice('Blocked (409)', 'orange');
        addLog('conflict', `[${tag}] POST /api/reward - 409 Conflict | ${data.message} (${took}ms)`);
      } else {
        addLog('error', `[${tag}] POST /api/reward - ${res.status} | ${data.error || 'Request failed'} (${took}ms)`);
      }
    } catch {
      addLog('error', `[${tag}] POST /api/reward - Network Error.`);
    }
  };

  const handleRace = async () => {
    if (isRacing) return;
    addLog('info', 'Sending POST /api/race...');
    const start = performance.now();
    try {
      const res = await fetch('/api/race', { method: 'POST' });
      const data = await res.json();
      const took = data.took_ms ?? Math.round(performance.now() - start);

      if (res.status === 200) {
        playSound('race');
        setGarage((prev) => ({ ...prev, fuel: data.fuel, cash: data.cash }));
        addLog(
          'ok',
          `POST /api/race - 200 OK | ${data.message} Fuel: ${data.fuel}, Cash: $${data.cash} (${took}ms)`
        );
        setIsRacing(true);
        setTimeout(() => setIsRacing(false), 2800);
      } else if (res.status === 409) {
        playSound('blocked');
        triggerNotice('Need 20 Fuel!', 'orange');
        addLog('conflict', `POST /api/race - 409 Conflict | ${data.message} (${took}ms)`);
      } else {
        addLog('error', `POST /api/race - ${res.status} | ${data.error || 'Race failed'} (${took}ms)`);
      }
    } catch {
      addLog('error', 'POST /api/race - Network Error.');
    }
  };

  const handleSpamBurst = async () => {
    if (isBurstBusy) return;
    setIsBurstBusy(true);
    addLog('info', '⚡ Firing 5x concurrent POST /api/claim via Promise.all()...');
    await Promise.all([
      sendSingleClaim('REQ-1'),
      sendSingleClaim('REQ-2'),
      sendSingleClaim('REQ-3'),
      sendSingleClaim('REQ-4'),
      sendSingleClaim('REQ-5'),
    ]);
    await fetchStatus(true);
    setIsBurstBusy(false);
  };

  const handleReset = async () => {
    if (isBurstBusy) return;
    setIsBurstBusy(true);
    const start = performance.now();
    try {
      const res = await fetch('/api/dev-reset', { method: 'POST' });
      const data = await res.json();
      const took = data.took_ms ?? Math.round(performance.now() - start);
      if (res.ok) {
        setRewardReady(true);
        setRewardCountdown(0);
        addLog('info', `POST /api/dev-reset - 200 OK | ${data.message} (${took}ms)`);
        await fetchStatus(true);
      } else {
        addLog('error', `POST /api/dev-reset - ${res.status} | ${data.error || 'Reset failed'} (${took}ms)`);
      }
    } catch {
      addLog('error', 'POST /api/dev-reset - Network Error.');
    }
    setIsBurstBusy(false);
  };

  const fuelPct = Math.min((garage.fuel / (garage.max_fuel || 100)) * 100, 100);
  const isTankFull = garage.fuel >= garage.max_fuel;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1f242d] via-[#262c36] to-[#1a1e26] text-slate-800 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* HUD TOP BAR */}
        <header className="relative z-50 rounded-2xl border border-white/60 bg-white/85 backdrop-blur-2xl p-4 shadow-[0_12px_36px_rgba(0,0,0,0.28)]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-full bg-slate-200/90 border border-slate-300 flex items-center justify-center shadow-inner text-slate-500">
                <User className="w-6 h-6" strokeWidth={2.2} />
              </div>
              <div>
                <h1 className="text-lg md:text-xl font-bold tracking-tight text-slate-900">
                  {garage.garage_name}
                </h1>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-200/80 font-semibold">
                    LVL {garage.level}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border font-medium ${
                      apiConnected
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {apiConnected ? '● Server Connected' : '○ Offline / Waiting API'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Cash */}
              <div className="group relative px-3.5 py-2 rounded-xl bg-white/90 border border-slate-200 text-sm font-semibold text-slate-800 shadow-sm cursor-help">
                <span className="text-emerald-600 mr-1">$</span>
                {garage.cash?.toLocaleString()}
                <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute right-0 top-full mt-2 w-48 rounded-xl bg-slate-900 text-white text-[11px] font-normal px-3 py-2 shadow-2xl z-[999]">
                  Earned from street races (+$100 per race).
                </div>
              </div>

              {/* Coins */}
              <div className="group relative flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/90 border border-slate-200 text-sm font-semibold text-slate-800 shadow-sm cursor-help">
                <img src={ASSETS.coinIcon} alt="Coins" className="w-5 h-5 object-contain" />
                <span>{garage.coins?.toLocaleString()}</span>
                <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute right-0 top-full mt-2 w-52 rounded-xl bg-slate-900 text-white text-[11px] font-normal px-3 py-2 shadow-2xl z-[999]">
                  Earned by clicking the Treasure Box that drops beside your car every 60s.
                </div>
              </div>

              {/* Fuel Meter */}
              <div className="group relative min-w-[220px] px-3.5 py-2 rounded-xl bg-white/90 border border-slate-200 shadow-sm cursor-help">
                <div className="flex items-center justify-between text-xs font-semibold mb-1">
                  <span className="flex items-center gap-1.5 text-amber-600">
                    <img src={ASSETS.fuelIcon} alt="Fuel" className="w-4 h-4 object-contain" />
                    Fuel: {garage.fuel}/{garage.max_fuel}
                  </span>
                  <span className="flex items-center gap-1 text-slate-500">
                    <Clock className="w-3 h-3" />
                    {isTankFull
                      ? 'MAX'
                      : garage.pending_fuel > 0 && garage.fuel + garage.pending_fuel >= garage.max_fuel
                      ? 'READY'
                      : `+10 in ${garage.next_fuel_in}s`}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 via-orange-400 to-emerald-500 transition-all duration-500"
                    style={{ width: `${fuelPct}%` }}
                  />
                </div>
                <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute right-0 top-full mt-2 w-60 rounded-xl bg-slate-900 text-white text-[11px] font-normal px-3 py-2 shadow-2xl z-[999]">
                  Refills <span className="text-amber-300 font-semibold">+10 every 30s</span> (max 100).
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* MAIN GRID */}
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* CENTER GARAGE VISUAL */}
          <section className="lg:col-span-7 space-y-4">
            <div className="relative rounded-2xl overflow-hidden border border-white/25 shadow-[0_18px_48px_rgba(0,0,0,0.4)] bg-slate-900 aspect-[16/10]">
              <img
                src={ASSETS.garageBg}
                alt="Car Town Garage Background"
                className="absolute inset-0 w-full h-full object-cover"
              />

              {/* Animated Box Shadows passing outside both garage doors */}
              <div className="pointer-events-none absolute top-[18%] right-[12%] w-[26%] h-[28%] overflow-hidden opacity-60 rotate-[18deg]">
                <div className="animate-door-shadow w-16 h-full bg-slate-950/75 rounded-sm blur-[2px]" />
              </div>
              <div className="pointer-events-none absolute top-[34%] right-[0%] w-[22%] h-[26%] overflow-hidden opacity-55 rotate-[18deg]">
                <div
                  className="animate-door-shadow w-14 h-full bg-slate-950/70 rounded-sm blur-[2px]"
                  style={{ animationDelay: '3.2s' }}
                />
              </div>

              {/* Subtle Shimmer */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="animate-garage-shimmer absolute -inset-y-10 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              </div>

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-white/5" />

              {/* Instant Click Feedback Toast */}
              {floatingNotice && (
                <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-50">
                  <span
                    className={`px-3.5 py-1 rounded-full text-xs font-extrabold shadow-lg border backdrop-blur-md ${
                      floatingNotice.color === 'orange'
                        ? 'bg-orange-500/95 text-white border-orange-200'
                        : floatingNotice.color === 'amber'
                        ? 'bg-amber-400/95 text-slate-950 border-amber-100'
                        : 'bg-emerald-500/95 text-white border-emerald-200'
                    }`}
                  >
                    {floatingNotice.text}
                  </span>
                </div>
              )}

              {/* RACE TRANSITION OVERLAY (Slowed to 2.8s) */}
              {isRacing && (
                <div className="absolute inset-0 z-40 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center overflow-hidden">
                  <div className="animate-speed-line absolute top-[28%] w-48 h-0.5 bg-cyan-300/70 rounded-full" />
                  <div
                    className="animate-speed-line absolute top-[52%] w-64 h-1 bg-white/80 rounded-full"
                    style={{ animationDelay: '0.25s' }}
                  />
                  <div
                    className="animate-speed-line absolute top-[72%] w-40 h-0.5 bg-amber-300/70 rounded-full"
                    style={{ animationDelay: '0.5s' }}
                  />
                  <div className="absolute top-6 inset-x-0 text-center">
                    <span className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-white/15 border border-white/30 text-white font-bold tracking-widest text-sm uppercase">
                      <Flag className="w-4 h-4 text-emerald-400" />
                      Street Race In Progress...
                    </span>
                  </div>
                  <img
                    src={ASSETS.carSprite}
                    alt="Racing Car"
                    className="animate-race-dash w-64 md:w-80 object-contain drop-shadow-[0_12px_28px_rgba(239,68,68,0.65)]"
                  />
                </div>
              )}

              {/* Top Left Guide: Mini Reward */}
              <div className="group absolute top-4 left-4 z-20">
                <div className="flex items-center gap-2.5 rounded-2xl bg-white/90 backdrop-blur-md border border-white px-3 py-2 shadow-lg cursor-help">
                  <img src={ASSETS.treasureBox} alt="Reward Box" className="w-8 h-8 object-contain" />
                  <div>
                    <p className="text-[11px] text-amber-600 font-bold uppercase tracking-wide flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Mini Reward
                    </p>
                    <p className="text-xs font-semibold text-slate-700">
                      {rewardReady ? 'Box dropped! Click it' : `Next drop in ${rewardCountdown}s`}
                    </p>
                  </div>
                </div>
                <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute left-0 top-full mt-2 w-56 rounded-xl bg-slate-900/95 text-white text-[11px] leading-relaxed px-3 py-2.5 shadow-xl">
                  <p className="font-semibold text-amber-300 mb-0.5">60s Coin Drop</p>
                  A Treasure Box drops left of your car every minute. Click it to collect +50 Coins.
                </div>
              </div>

              {/* Top Right Guide: Ready Fuel */}
              <div className="group absolute top-4 right-4 z-20">
                <div className="flex items-center gap-2.5 rounded-2xl bg-white/90 backdrop-blur-md border border-white px-3 py-2 shadow-lg cursor-help">
                  <img src={ASSETS.fuelIcon} alt="Fuel Canister" className="w-8 h-8 object-contain" />
                  <div className="text-right">
                    <p className="text-[11px] text-emerald-600 font-bold uppercase tracking-wide">Ready Fuel</p>
                    <p className="text-sm font-bold text-slate-900">
                      {garage.pending_fuel > 0
                        ? `+${garage.pending_fuel} Fuel`
                        : isTankFull
                        ? 'Tank Full'
                        : `In ${garage.next_fuel_in}s`}
                    </p>
                  </div>
                </div>
                <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute right-0 top-full mt-2 w-56 rounded-xl bg-slate-900/95 text-white text-[11px] leading-relaxed px-3 py-2.5 shadow-xl">
                  <p className="font-semibold text-emerald-300 mb-0.5">Fuel Canister</p>
                  Click the fuel can beside your car to refill your tank for street racing.
                </div>
              </div>

              {/* DROP 1: Clickable Treasure Box */}
              {rewardReady && (
                <button
                  onClick={handleClaimTreasureBox}
                  title="Click to claim +50 Coins!"
                  className="group animate-loot-drop absolute bottom-16 left-[15%] z-30 flex flex-col items-center focus:outline-none cursor-pointer"
                >
                  <span className="mb-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold shadow-md">
                    +50 COINS
                  </span>
                  <img
                    src={ASSETS.treasureBox}
                    alt="Claim Treasure Box"
                    className="w-16 h-16 md:w-20 md:h-20 object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.65)] transition-transform duration-100 group-hover:scale-110 active:scale-90"
                  />
                </button>
              )}

              {/* Retro Car Sprite — Soft RED Neon Underglow + Warm Yellow Headlight Glow */}
              <div className="absolute inset-x-0 bottom-12 flex justify-center z-10 pointer-events-none">
                <div className="relative">
                  {/* Soft Red Neon Underglow */}
                  <div className="animate-neon-breath absolute bottom-2 left-1/2 -translate-x-1/2 w-[82%] h-12 rounded-full bg-gradient-to-r from-red-600/45 via-rose-500/60 to-red-600/45 blur-xl" />
                  {/* Warm Yellow Headlight Glow */}
                  <div
                    className="animate-neon-breath absolute -bottom-2 -right-14 w-44 h-24 rounded-full bg-gradient-to-br from-amber-200/55 via-yellow-200/30 to-transparent blur-2xl rotate-[24deg]"
                    style={{ animationDelay: '0.2s' }}
                  />
                  <img
                    src={ASSETS.carSprite}
                    alt="Retro Car Sprite"
                    className="relative z-10 w-56 md:w-72 object-contain drop-shadow-[0_16px_22px_rgba(0,0,0,0.55)]"
                  />
                </div>
              </div>

              {/* DROP 2: Clickable Fuel Canister */}
              {garage.pending_fuel > 0 && (
                <button
                  onClick={handleClaimFuelDrop}
                  title="Click to collect fuel!"
                  className="group animate-loot-drop absolute bottom-16 right-[15%] z-30 flex flex-col items-center focus:outline-none cursor-pointer"
                >
                  <span className="mb-1 px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-extrabold shadow-md">
                    +{garage.pending_fuel} FUEL
                  </span>
                  <img
                    src={ASSETS.fuelIcon}
                    alt="Claim Fuel Canister"
                    className="w-16 h-16 md:w-20 md:h-20 object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.65)] transition-transform duration-100 group-hover:scale-110 active:scale-90"
                  />
                </button>
              )}

              {/* Bottom In-Game Bar + Race Button */}
              <div className="absolute bottom-3 inset-x-3 z-20 flex items-center justify-between gap-2 rounded-xl bg-white/90 backdrop-blur-md border border-white px-3.5 py-2 text-xs md:text-sm shadow-md">
                <span className="font-semibold text-slate-700 truncate">
                  {garage.pending_fuel > 0 || rewardReady
                    ? 'Click dropped items beside your car to collect!'
                    : 'All drops collected. Ready to hit the road!'}
                </span>
                <button
                  onClick={handleRace}
                  disabled={isRacing}
                  title="Spend 20 Fuel to run a street race and earn $100"
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 active:scale-95 disabled:opacity-50 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Race (-20 Fuel / +$100)
                </button>
              </div>
            </div>

            {/* TEST BUTTONS ONLY */}
            <div className="flex items-center gap-3">
              <button
                onClick={handleSpamBurst}
                disabled={isBurstBusy}
                title="Testing mode: fire 5 concurrent claim requests"
                className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-400 hover:to-orange-400 active:scale-[0.99] disabled:opacity-50 px-5 py-3 font-bold text-white shadow-lg shadow-black/25 transition"
              >
                <Flame className="w-5 h-5" />
                Simulate Spam Click (5x Burst Test)
              </button>

              <button
                onClick={handleReset}
                disabled={isBurstBusy}
                title="Reset garage state for testing"
                className="flex items-center justify-center gap-1.5 rounded-xl bg-white/90 hover:bg-white border border-white/60 disabled:opacity-50 px-5 py-3 text-sm font-semibold text-slate-800 shadow-lg shadow-black/20 transition"
              >
                <RefreshCw className="w-4 h-4 text-sky-600" />
                Reset
              </button>
            </div>
          </section>

          {/* LIVE SERVER INSPECTOR */}
          <aside className="lg:col-span-5 flex flex-col rounded-2xl border border-white/50 bg-white/75 backdrop-blur-2xl shadow-[0_18px_48px_rgba(0,0,0,0.35)] overflow-hidden min-h-[420px]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-300/60 bg-white/60 backdrop-blur-md">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 mr-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                </div>
                <Terminal className="w-4 h-4 text-slate-700" />
                <h2 className="text-sm font-bold tracking-tight text-slate-900">
                  Live Server Inspector
                </h2>
              </div>
              <button
                onClick={() => setLogs([])}
                className="flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>

            <div className="flex-1 p-4 font-mono text-xs leading-relaxed space-y-2 overflow-y-auto terminal-scroll max-h-[460px]">
              {logs.length === 0 ? (
                <p className="text-slate-500">Waiting for HTTP requests to Go backend...</p>
              ) : (
                logs.map((entry) => {
                  const colorClass =
                    entry.type === 'ok'
                      ? 'text-emerald-800 bg-emerald-50/85 border-emerald-200'
                      : entry.type === 'conflict'
                      ? 'text-orange-800 bg-orange-50/85 border-orange-200'
                      : entry.type === 'error'
                      ? 'text-rose-800 bg-rose-50/85 border-rose-200'
                      : 'text-sky-800 bg-sky-50/85 border-sky-200';

                  return (
                    <div
                      key={entry.id}
                      className={`${colorClass} border rounded-lg px-2.5 py-1.5 break-words shadow-sm`}
                    >
                      <span className="text-slate-500 mr-1.5">[{entry.time}]</span>
                      {entry.text}
                    </div>
                  );
                })
              )}
              <div ref={logEndRef} />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}