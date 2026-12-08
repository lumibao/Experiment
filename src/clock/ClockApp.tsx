import { useEffect, useState } from "react";
import { ArrowLeft, Minus, Pause, Play, Plus, RotateCcw, Flag } from "lucide-react";
import { useNow } from "../hooks/useNow";
import { sound } from "../sound";
import { dayLabel, formatCountdown, formatStopwatch, relativeLabel } from "./time";

interface ClockAppProps {
  onBack: () => void;
}

type Tab = "world" | "stopwatch" | "timer";

const CITIES = [
  { name: "Manila", zone: "Asia/Manila" },
  { name: "Tokyo", zone: "Asia/Tokyo" },
  { name: "Sydney", zone: "Australia/Sydney" },
  { name: "London", zone: "Europe/London" },
  { name: "New York", zone: "America/New_York" },
  { name: "Los Angeles", zone: "America/Los_Angeles" },
];

const TIMER_KEY = "pocket_garden_timer_v1";
const PRESET_MINUTES = [1, 5, 10, 25, 60];
const MIN_MINUTES = 1;
const MAX_MINUTES = 99;

/** What the timer remembers between visits: its length, and either when it ends or how much time is left. */
interface StoredTimer {
  totalMs: number;
  endAt: number | null;
  remainingMs: number;
}

function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function loadTimer(): StoredTimer {
  const fallback: StoredTimer = { totalMs: 5 * 60000, endAt: null, remainingMs: 5 * 60000 };
  try {
    const raw = localStorage.getItem(TIMER_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredTimer>;
    if (typeof parsed.totalMs !== "number" || typeof parsed.remainingMs !== "number") return fallback;
    return {
      totalMs: parsed.totalMs,
      endAt: typeof parsed.endAt === "number" ? parsed.endAt : null,
      remainingMs: parsed.remainingMs,
    };
  } catch {
    return fallback;
  }
}

function saveTimer(t: StoredTimer) {
  try {
    localStorage.setItem(TIMER_KEY, JSON.stringify(t));
  } catch {
    // Storage can be full or blocked; the timer still works for this visit.
  }
}

/** Clock: world clock, stopwatch with laps, and a countdown timer that keeps running between visits. */
export function ClockApp({ onBack }: ClockAppProps) {
  const [tab, setTab] = useState<Tab>("world");
  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "world", label: "World" },
    { id: "stopwatch", label: "Stopwatch" },
    { id: "timer", label: "Timer" },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0E0A18] text-white">
      <header className="flex items-center gap-2 px-4 pb-2 pt-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home Screen"
          className="flex items-center gap-1 rounded-full px-2 py-1 font-vt text-[17px] text-[#D3C2EE] transition active:scale-95"
        >
          <ArrowLeft size={17} /> Home
        </button>
      </header>
      <div className="px-5">
        <p className="font-pixel text-[9px] tracking-[0.2em] text-[#F3E6C8]/80">CLOCK</p>
      </div>
      <div role="tablist" aria-label="Clock sections" className="mx-4 mt-2 grid grid-cols-3 gap-1 rounded-full border border-white/10 bg-white/[0.035] p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => {
              sound.tap();
              setTab(t.id);
            }}
            className={`rounded-full py-1.5 font-vt text-[16px] transition active:scale-95 ${
              tab === t.id ? "bg-[#8C64AE] text-white" : "text-[#C6B3D8]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-4">
        {tab === "world" && <WorldClock />}
        {tab === "stopwatch" && <Stopwatch />}
        {tab === "timer" && <Timer />}
      </div>
    </div>
  );
}

function WorldClock() {
  const now = useNow(1000);
  const reference = deviceZone();
  return (
    <ul aria-label="World clock" className="space-y-2">
      {CITIES.map((city) => {
        const time = new Intl.DateTimeFormat("en-US", { timeZone: city.zone, hour: "numeric", minute: "2-digit" }).format(now);
        return (
          <li key={city.zone} className="flex items-center justify-between rounded-[18px] border border-white/10 bg-white/[0.035] px-4 py-3">
            <div>
              <p className="font-vt text-[19px] leading-tight text-[#F6EEDC]">{city.name}</p>
              <p className="font-vt text-[13px] text-[#A992D2]">
                {dayLabel(city.zone, reference, now)} · {relativeLabel(city.zone, reference, now)}
              </p>
            </div>
            <p className="font-vt text-[30px] leading-none text-[#F6EEDC]" aria-label={`${city.name} time ${time}`}>
              {time}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

interface StopwatchState {
  running: boolean;
  /** Milliseconds banked before the current run. */
  banked: number;
  /** performance.now() when the current run started. */
  startedAt: number;
  /** Cumulative times at each lap press, oldest first. */
  laps: number[];
}

function Stopwatch() {
  const [sw, setSw] = useState<StopwatchState>({ running: false, banked: 0, startedAt: 0, laps: [] });
  const [, setFrame] = useState(0);

  useEffect(() => {
    if (!sw.running) return;
    const id = window.setInterval(() => setFrame((f) => f + 1), 50);
    return () => window.clearInterval(id);
  }, [sw.running]);

  const elapsed = sw.running ? sw.banked + (performance.now() - sw.startedAt) : sw.banked;

  const toggle = () => {
    sound.tap();
    if (sw.running) {
      setSw({ ...sw, running: false, banked: elapsed });
    } else {
      setSw({ ...sw, running: true, startedAt: performance.now() });
    }
  };
  const lap = () => {
    sound.tap();
    setSw({ ...sw, laps: [...sw.laps, elapsed] });
  };
  const reset = () => {
    sound.tap();
    setSw({ running: false, banked: 0, startedAt: 0, laps: [] });
  };

  // Newest lap first, each with its own split time.
  const rows = sw.laps
    .map((total, i) => ({ n: i + 1, total, split: total - (i === 0 ? 0 : sw.laps[i - 1]) }))
    .reverse();

  return (
    <section aria-label="Stopwatch" className="flex flex-col items-center">
      <p className="mt-4 font-vt text-[58px] leading-none text-[#F6EEDC] tabular-nums" aria-live="off" data-testid="stopwatch-time">
        {formatStopwatch(elapsed)}
      </p>
      <div className="mt-6 flex w-full justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          disabled={sw.running || (sw.banked === 0 && sw.laps.length === 0)}
          aria-label="Reset stopwatch"
          className="grid h-14 w-14 place-items-center rounded-full border border-white/15 text-[#D3C2EE] transition active:scale-95 disabled:opacity-40"
        >
          <RotateCcw size={20} />
        </button>
        <button
          type="button"
          onClick={lap}
          disabled={!sw.running}
          aria-label="Lap"
          className="grid h-14 w-14 place-items-center rounded-full border border-white/15 text-[#D3C2EE] transition active:scale-95 disabled:opacity-40"
        >
          <Flag size={20} />
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={sw.running ? "Stop" : "Start"}
          className={`grid h-14 w-14 place-items-center rounded-full text-[#24153B] transition active:scale-95 ${
            sw.running ? "bg-[#E8B4CB]" : "bg-[#9FD3C7]"
          }`}
        >
          {sw.running ? <Pause size={22} /> : <Play size={22} />}
        </button>
      </div>

      <ol aria-label="Laps" className="mt-6 w-full space-y-2">
        {rows.map((r) => (
          <li key={r.n} className="flex items-center justify-between rounded-[14px] border border-white/10 bg-white/[0.03] px-4 py-2 font-vt text-[17px] text-[#D3C2EE] tabular-nums">
            <span>Lap {r.n}</span>
            <span>{formatStopwatch(r.split)}</span>
            <span className="text-[#A992D2]">{formatStopwatch(r.total)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Timer() {
  const [timer, setTimer] = useState<StoredTimer>(loadTimer);
  const [now, setNow] = useState(() => Date.now());
  // A timer that already finished before this visit has chimed, so it stays quiet on reopen.
  const [chimed, setChimed] = useState(() => {
    const t = loadTimer();
    return t.endAt === null && t.remainingMs === 0;
  });

  const running = timer.endAt !== null;
  const remaining = running ? Math.max(0, (timer.endAt ?? now) - now) : timer.remainingMs;
  const done = running ? remaining === 0 : timer.remainingMs === 0;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [running]);

  // Stop the countdown the moment it reaches zero, and save that state.
  useEffect(() => {
    if (running && remaining === 0) {
      const next: StoredTimer = { totalMs: timer.totalMs, endAt: null, remainingMs: 0 };
      setTimer(next);
      saveTimer(next);
    }
  }, [running, remaining, timer.totalMs]);

  // Chime once when the timer finishes while the app is open.
  useEffect(() => {
    if (!done || chimed) return;
    setChimed(true);
    sound.starChime(1);
    const second = window.setTimeout(() => sound.starChime(3), 650);
    return () => window.clearTimeout(second);
  }, [done, chimed]);

  const commit = (next: StoredTimer) => {
    setTimer(next);
    saveTimer(next);
  };

  const start = () => {
    sound.tap();
    const base = timer.remainingMs > 0 ? timer.remainingMs : timer.totalMs;
    const t = Date.now();
    setNow(t);
    setChimed(false);
    commit({ totalMs: timer.totalMs, endAt: t + base, remainingMs: base });
  };
  const pause = () => {
    sound.tap();
    commit({ totalMs: timer.totalMs, endAt: null, remainingMs: remaining });
  };
  const reset = () => {
    sound.tap();
    setChimed(false);
    commit({ totalMs: timer.totalMs, endAt: null, remainingMs: timer.totalMs });
  };
  const setMinutes = (minutes: number) => {
    sound.tap();
    const clamped = Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, minutes));
    setChimed(false);
    commit({ totalMs: clamped * 60000, endAt: null, remainingMs: clamped * 60000 });
  };

  const totalMinutes = Math.round(timer.totalMs / 60000);
  const fraction = timer.totalMs > 0 ? remaining / timer.totalMs : 0;
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const editable = !running && timer.remainingMs === timer.totalMs;

  return (
    <section aria-label="Timer" className="flex flex-col items-center">
      <div className="relative mt-2 grid h-[220px] w-[220px] place-items-center">
        <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="100" cy="100" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
          <circle
            cx="100"
            cy="100"
            r={radius}
            fill="none"
            stroke="#E8B4CB"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - fraction)}
            style={{ transition: running ? "none" : "stroke-dashoffset 300ms ease" }}
          />
        </svg>
        <div className="text-center">
          <p className="font-vt text-[46px] leading-none text-[#F6EEDC] tabular-nums" data-testid="timer-time" aria-live="off">
            {formatCountdown(remaining)}
          </p>
          <p className="mt-1 font-vt text-[14px] text-[#A992D2]">
            {done ? "time's up" : running ? "running" : timer.remainingMs < timer.totalMs ? "paused" : `${totalMinutes} min`}
          </p>
        </div>
      </div>

      {editable && (
        <div className="mt-4 flex items-center gap-4" role="group" aria-label="Timer length">
          <button
            type="button"
            onClick={() => setMinutes(totalMinutes - 1)}
            disabled={totalMinutes <= MIN_MINUTES}
            aria-label="One minute less"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-[#D3C2EE] transition active:scale-95 disabled:opacity-40"
          >
            <Minus size={18} />
          </button>
          <span className="w-24 text-center font-vt text-[20px] text-[#F6EEDC]">{totalMinutes} min</span>
          <button
            type="button"
            onClick={() => setMinutes(totalMinutes + 1)}
            disabled={totalMinutes >= MAX_MINUTES}
            aria-label="One minute more"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-[#D3C2EE] transition active:scale-95 disabled:opacity-40"
          >
            <Plus size={18} />
          </button>
        </div>
      )}

      {editable && (
        <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label="Presets">
          {PRESET_MINUTES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMinutes(m)}
              aria-pressed={totalMinutes === m}
              className={`rounded-full px-3 py-1 font-vt text-[15px] transition active:scale-95 ${
                totalMinutes === m ? "bg-[#E8B4CB] text-[#24153B]" : "border border-white/15 text-[#D3C2EE]"
              }`}
            >
              {m} min
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 flex justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          disabled={!running && timer.remainingMs === timer.totalMs}
          aria-label="Reset timer"
          className="grid h-14 w-14 place-items-center rounded-full border border-white/15 text-[#D3C2EE] transition active:scale-95 disabled:opacity-40"
        >
          <RotateCcw size={20} />
        </button>
        {running ? (
          <button
            type="button"
            onClick={pause}
            aria-label="Pause timer"
            className="grid h-14 w-14 place-items-center rounded-full bg-[#E8B4CB] text-[#24153B] transition active:scale-95"
          >
            <Pause size={22} />
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            disabled={timer.remainingMs === 0 && !done}
            aria-label={timer.remainingMs < timer.totalMs && timer.remainingMs > 0 ? "Resume timer" : "Start timer"}
            className="grid h-14 w-14 place-items-center rounded-full bg-[#9FD3C7] text-[#24153B] transition active:scale-95 disabled:opacity-40"
          >
            <Play size={22} />
          </button>
        )}
      </div>
    </section>
  );
}
