import { useEffect, useState, useRef, useCallback } from 'react';
import { RefreshCw, Flame, Terminal, Clock, Trash2, Sparkles, User, Flag, Trophy, ArrowRight } from 'lucide-react';

const ASSETS = {
  garageBg: 'https://res.cloudinary.com/cbraep73/image/upload/v1797766854/gambar-garasi-cartown.jpg',
  carSprite: 'https://res.cloudinary.com/cbraep73/image/upload/v1797766867/mobil-sprites-cartown1.png',
  treasureBox: 'https://res.cloudinary.com/cbraep73/image/upload/v1797766854/icon-treasurebox-cartown.png',
  coinIcon: 'https://res.cloudinary.com/cbraep73/image/upload/v1797766854/icon-coin-cartown.png',
  fuelIcon: 'https://res.cloudinary.com/cbraep73/image/upload/v1797766854/icon-fuelcan-cartown.png',
  // 2D Drag Race Assets
  dragTrack: 'https://res.cloudinary.com/cbraep73/image/upload/v1797807730/gambar-trek-cartown.jpg',
  mustangDrag: 'https://res.cloudinary.com/cbraep73/image/upload/v1797807730/mobil-mustangdrag-cartown.png',
  xpanderDrag: 'https://res.cloudinary.com/cbraep73/image/upload/v1797807730/mobil-xpanderdrag-cartown.png',
};

const FINISH_LINE = 76; // persentase posisi `left` untuk garis finish

const formatTimestamp = () => {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  const ms = String(now.getMilliseconds()).padStart(3, '0');
  return `${h}:${m}:${s}.${ms}`;
};

// Simple Retro Sound Generator (Web Audio API)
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
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.35);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.48);
    } else if (type === 'beep') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (type === 'go') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'tap') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160 + Math.random() * 60, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (type === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.1);
      osc.frequency.setValueAtTime(784, now + 0.2);
      osc.frequency.setValueAtTime(1046, now + 0.32);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.58);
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

  // Drag Race Mini-Game States
  const [racePhase, setRacePhase] = useState('idle'); // 'idle' | 'countdown' | 'racing' | 'finished'
  const [raceCountdown, setRaceCountdown] = useState(3);
  const [playerPos, setPlayerPos] = useState(2);
  const [xpanderPos, setXpanderPos] = useState(2);
  const [raceResult, setRaceResult] = useState(null); // 'win' | 'lose' | null
  const raceEndedRef = useRef(false);

  const [logs, setLogs] = useState([]);
  const [isBurstBusy, setIsBurstBusy] = useState(false);
  const [apiConnected, setApiConnected] = useState(null);
  const [floatingNotice, setFloatingNotice] = useState(null);
  const logEndRef = useRef(null);
  const clickCounterRef = useRef(0);

  const isRaceActive = racePhase !== 'idle';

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

  // Finish race & report result to backend Go
  const finishRace = useCallback(async (won) => {
    if (raceEndedRef.current) return;
    raceEndedRef.current = true;
    setRacePhase('finished');
    setRaceResult(won ? 'win' : 'lose');

    if (won) {
      playSound('win');
    } else {
      playSound('blocked');
    }

    const start = performance.now();
    try {
      const res = await fetch('/api/race-finish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ won }),
      });
      const data = await res.json();
      const took = data.took_ms ?? Math.round(performance.now() - start);

      if (res.ok) {
        setGarage((prev) => ({ ...prev, cash: data.cash }));
        addLog(
          won ? 'ok' : 'conflict',
          `POST /api/race-finish - 200 OK | ${data.message} Cash: $${data.cash} (${took}ms)`
        );
      } else {
        addLog('error', `POST /api/race-finish - ${res.status} | ${data.error || 'Failed'} (${took}ms)`);
      }
    } catch {
      addLog('error', 'POST /api/race-finish - Network Error.');
    }
  }, [addLog]);

  // Countdown Effect
  useEffect(() => {
    if (racePhase !== 'countdown') return;
    if (raceCountdown <= 0) {
      playSound('go');
      setRacePhase('racing');
      return;
    }
    playSound('beep');
    const t = setTimeout(() => setRaceCountdown((c) => c - 1), 750);
    return () => clearTimeout(t);
  }, [racePhase, raceCountdown]);

  // AI Xpander Movement Loop
  useEffect(() => {
    if (racePhase !== 'racing') return;
    const loop = setInterval(() => {
      setXpanderPos((prev) => {
        const next = prev + 3.1;
        if (next >= FINISH_LINE) {
          finishRace(false);
          return FINISH_LINE;
        }
        return next;
      });
    }, 60);
    return () => clearInterval(loop);
  }, [racePhase, finishRace]);

  // Player Gas Handler (Keyboard ArrowRight & Tap Button)
  const boostPlayer = useCallback(() => {
    if (racePhase !== 'racing' || raceEndedRef.current) return;
    playSound('tap');
    setPlayerPos((prev) => {
      const next = prev + 4.2; // tiap spam → maju 4.2%
      if (next >= FINISH_LINE) {
        finishRace(true);
        return FINISH_LINE;
      }
      return next;
    });
  }, [racePhase, finishRace]);

  useEffect(() => {
    if (racePhase !== 'racing') return;
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (!e.repeat) boostPlayer(); // cegah tahan tombol (wajib spam!)
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [racePhase, boostPlayer]);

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
    if (isRaceActive) return;
    addLog('info', 'Sending POST /api/race...');
    const start = performance.now();
    try {
      const res = await fetch('/api/race', { method: 'POST' });
      const data = await res.json();
      const took = data.took_ms ?? Math.round(performance.now() - start);

      if (res.status === 200) {
        playSound('race');
        setGarage((prev) => ({ ...prev, fuel: data.fuel }));
        addLog(
          'ok',
          `POST /api/race - 200 OK | ${data.message} Fuel: ${data.fuel} (${took}ms)`
        );
        // Mulai 2D Drag Race Mini-Game
        raceEndedRef.current = false;
        setRaceResult(null);
        setPlayerPos(2);
        setXpanderPos(2);
        setRaceCountdown(3);
        setRacePhase('countdown');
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

  const closeRaceOverlay = () => {
    setRacePhase('idle');
    setRaceResult(null);
    setPlayerPos(2);
    setXpanderPos(2);
  };

  const handleSpamBurst = async () => {
    if (isBurstBusy || isRaceActive) return;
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
    if (isBurstBusy || isRaceActive) return;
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
                  Earned by winning drag races (+$100 per win).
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
          {/* CENTER GARAGE / DRAG RACE VISUAL */}
          <section className="lg:col-span-7 space-y-4">
            <div className="relative rounded-2xl overflow-hidden border border-white/25 shadow-[0_18px_48px_rgba(0,0,0,0.4)] bg-slate-900 aspect-[16/10]">
              {/* GARAGE VIEW */}
              {!isRaceActive && (
                <>
                  <img
                    src={ASSETS.garageBg}
                    alt="Car Town Garage Background"
                    className="absolute inset-0 w-full h-full object-cover"
                  />

                  <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div className="animate-garage-shimmer absolute -inset-y-10 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                  </div>

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-white/5" />

                  {floatingNotice && (
                    <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-50">
                      <span
                        className={`px-3.5 py-1 rounded-full text-xs font-normal shadow-lg border backdrop-blur-md ${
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

                  {/* Top Left Guide: Mini Reward */}
                  <div className="group absolute top-4 left-4 z-30">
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
                    <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute left-0 top-full mt-2 w-56 rounded-xl bg-slate-900/95 text-white text-[11px] leading-relaxed px-3 py-2 shadow-2xl z-50">
                      Peti hadiah muncul setiap <span className="text-amber-300 font-semibold">60 detik</span> di sebelah kiri mobil. Klik petinya untuk klaim <span className="text-amber-300 font-semibold">+50 Coins</span>!
                    </div>
                  </div>

                  {/* Top Right Guide: Ready Fuel */}
                  <div className="group absolute top-4 right-4 z-30">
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
                    <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute right-0 top-full mt-2 w-56 rounded-xl bg-slate-900/95 text-white text-[11px] leading-relaxed px-3 py-2 shadow-2xl z-50">
                      Fuel terisi <span className="text-emerald-300 font-semibold">+10 setiap 30 detik</span>. Klik jerrycan di sebelah kanan mobil untuk mengisi tangki (butuh <span className="text-amber-300 font-semibold">20 Fuel</span> per balapan).
                    </div>
                  </div>

                  {/* DROP 1: Treasure Box */}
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

                  {/* Retro Car Sprite + Soft Red Neon */}
                  <div className="absolute inset-x-0 bottom-12 flex justify-center z-10 pointer-events-none">
                    <div className="relative">
                      <div className="animate-neon-breath absolute bottom-2 left-1/2 -translate-x-1/2 w-[82%] h-12 rounded-full bg-gradient-to-r from-red-600/45 via-rose-500/60 to-red-600/45 blur-xl" />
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

                  {/* DROP 2: Fuel Canister */}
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

                  {/* Bottom In-Game Bar */}
                  <div className="absolute bottom-3 inset-x-3 z-20 flex items-center justify-between gap-2 rounded-xl bg-white/90 backdrop-blur-md border border-white px-3.5 py-2 text-xs md:text-sm shadow-md">
                    <span className="font-semibold text-slate-700 truncate">
                      {garage.pending_fuel > 0 || rewardReady
                        ? 'Click dropped items beside your car to collect!'
                        : garage.fuel < 20
                        ? 'Not enough fuel to race (need 20 Fuel). Wait for refill!'
                        : 'All drops collected. Ready to hit the road!'}
                    </span>
                    <button
                      onClick={handleRace}
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 active:scale-95 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Race (-20 Fuel / Win +$100)
                    </button>
                  </div>
                </>
              )}

              {/* 2D PLAYABLE DRAG RACE VIEW */}
              {isRaceActive && (
                <div className="absolute inset-0 z-40">
                  <img
                    src={ASSETS.dragTrack}
                    alt="Drag Race Strip"
                    className="absolute inset-0 w-full h-full object-cover"
                  />

                  {/* Garis Finish Checkered di Ujung Kanan */}
                  <div
                    className="absolute top-[58%] bottom-[4%] w-3 z-10 border-l-2 border-r-2 border-white/80"
                    style={{
                      left: `${FINISH_LINE + 10}%`,
                      backgroundImage:
                        'repeating-linear-gradient(0deg, #fff 0px, #fff 8px, #0f172a 8px, #0f172a 16px)',
                    }}
                  />

                  {/* Top HUD Status */}
                  <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between">
                    <span className="px-3 py-1 rounded-full bg-slate-900/80 border border-white/25 text-white text-xs font-bold backdrop-blur-sm">
                      Mustang (YOU) vs Xpander (AI)
                    </span>
                    {racePhase === 'racing' && (
                      <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold shadow-lg animate-pulse">
                        SPAM [→] ARROW!
                      </span>
                    )}
                  </div>

                  {/* Lane 1 (Atas): Mitsubishi Xpander AI */}
                  <div
                    className="absolute bottom-[22%] z-20 w-[26%] transition-[left] duration-75 ease-linear"
                    style={{ left: `${xpanderPos}%` }}
                  >
                    <span className="block text-center text-[10px] font-bold text-sky-200 drop-shadow mb-0.5">
                      Xpander AI
                    </span>
                    <img
                      src={ASSETS.xpanderDrag}
                      alt="Mitsubishi Xpander Opponent"
                      className="w-full object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.7)]"
                    />
                  </div>

                  {/* Lane 2 (Bawah): Mustang Player */}
                  <div
                    className="absolute bottom-[6%] z-30 w-[28%] transition-[left] duration-75 ease-out"
                    style={{ left: `${playerPos}%` }}
                  >
                    <span className="block text-center text-[10px] font-bold text-rose-200 drop-shadow mb-0.5">
                      YOU
                    </span>
                    <img
                      src={ASSETS.mustangDrag}
                      alt="Mustang Player"
                      className="w-full object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,0.8)]"
                    />
                  </div>

                  {/* Countdown Overlay */}
                  {racePhase === 'countdown' && (
                    <div className="absolute inset-0 z-40 bg-slate-950/55 flex flex-col items-center justify-center gap-3 px-4 text-center">
                      <div className="text-7xl md:text-8xl font-black text-amber-300 drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)] animate-bounce">
                        {raceCountdown > 0 ? raceCountdown : 'GO!'}
                      </div>
                      <div className="rounded-xl bg-slate-900/85 border border-white/25 px-4 py-2 text-xs md:text-sm font-semibold text-white shadow-xl backdrop-blur-sm">
                        Tekan / spam tombol <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black">[→] Kanan</span> di keyboard untuk maju, atau tekan tombol <span className="text-rose-400 font-bold">GAS</span>!
                      </div>
                    </div>
                  )}

                  {/* Mobile / Mouse Tap Gas Button */}
                  {racePhase === 'racing' && (
                    <button
                      onClick={boostPlayer}
                      className="absolute bottom-3 right-3 z-40 inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-90 px-4 py-2 text-xs md:text-sm font-black text-white shadow-xl border-2 border-rose-300 transition"
                    >
                      GAS <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  {/* Result Overlay */}
                  {racePhase === 'finished' && (
                    <div className="absolute inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4 text-center">
                      {raceResult === 'win' ? (
                        <>
                          <Trophy className="w-12 h-12 text-amber-400" />
                          <h3 className="text-3xl font-black text-emerald-400 tracking-wide">
                            YOU WIN!
                          </h3>
                          <p className="text-sm text-white/90">
                            You smoked the Xpander! <span className="font-bold text-amber-300">+$100 Cash</span> added.
                          </p>
                        </>
                      ) : (
                        <>
                          <Flag className="w-12 h-12 text-rose-400" />
                          <h3 className="text-3xl font-black text-rose-400 tracking-wide">
                            DEFEAT!
                          </h3>
                          <p className="text-sm text-white/90">
                            Outrun by a family Xpander... Better luck next time!
                          </p>
                        </>
                      )}
                      <button
                        onClick={closeRaceOverlay}
                        className="mt-2 px-5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-sm font-bold shadow-lg transition"
                      >
                        Back to Garage
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* TEST BUTTONS */}
            <div className="flex items-center gap-3">
              <button
                onClick={handleSpamBurst}
                disabled={isBurstBusy || isRaceActive}
                title="Testing mode: fire 5 concurrent claim requests"
                className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-400 hover:to-orange-400 active:scale-[0.99] disabled:opacity-50 px-5 py-3 font-bold text-white shadow-lg shadow-black/25 transition"
              >
                <Flame className="w-5 h-5" />
                Simulate Spam Click (5x Burst Test)
              </button>

              <button
                onClick={handleReset}
                disabled={isBurstBusy || isRaceActive}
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

            {/* Footer Credit */}
            <div className="px-4 py-2.5 border-t border-slate-300/60 bg-white/60 backdrop-blur-md text-center">
              <p className="text-[11px] font-medium text-slate-600">
                Vibe Code with <span className="text-rose-500">❤️</span> by{' '}
                <span className="font-bold text-slate-800">Hatiful Ihsan Yosa</span>
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}