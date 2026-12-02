import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { PixelHeart, PixelStar } from "../components/PixelArt";
import { useNow } from "../hooks/useNow";
import { sound } from "../sound";
import {
  MONTH_NAMES,
  anniversaryDate,
  anniversaryInfo,
  daysBetween,
  formatCalendarDate,
  formatDuration,
  monthGrid,
  type CalendarDate,
} from "./anniversary";

interface CalendarAppProps {
  onBack: () => void;
}

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function isAnniversaryDay(c: CalendarDate) {
  return c.m === anniversaryDate.m && c.d === anniversaryDate.d && c.y >= anniversaryDate.y;
}

export function CalendarApp({ onBack }: CalendarAppProps) {
  const now = useNow(60_000);
  const info = useMemo(() => anniversaryInfo(now), [now]);
  const today = info.today;

  const [view, setView] = useState({ y: today.y, m: today.m });
  const [selected, setSelected] = useState<CalendarDate>(today);
  const [pulseKey, setPulseKey] = useState(0);

  const cells = useMemo(() => monthGrid(view.y, view.m), [view.y, view.m]);

  const monthLabel = `${MONTH_NAMES[view.m - 1]} ${view.y}`;

  const shift = (delta: number) => {
    sound.tap();
    setView((v) => {
      const total = v.y * 12 + (v.m - 1) + delta;
      return { y: Math.floor(total / 12), m: (total % 12) + 1 };
    });
  };

  const choose = (c: CalendarDate) => {
    sound.tap();
    setSelected(c);
    setPulseKey((k) => k + 1);
  };

  // What the selected date means, computed from the anniversary.
  const selDays = daysBetween(anniversaryDate, selected);
  const selText =
    selDays === 0
      ? "Our anniversary"
      : selDays > 0
        ? `${selDays.toLocaleString()} ${selDays === 1 ? "day" : "days"} since February 25, 2024`
        : `${Math.abs(selDays).toLocaleString()} ${Math.abs(selDays) === 1 ? "day" : "days"} until our anniversary`;

  const isSelectedToday = selected.y === today.y && selected.m === today.m && selected.d === today.d;

  return (
    <div className="anim-app-open relative flex h-full min-h-0 flex-col overflow-hidden bg-gradient-to-b from-[#150E26] via-[#1A1232] to-[#0B0814]">
      {/* Header */}
      <header className="glass-soft flex shrink-0 items-center justify-between border-x-0 border-t-0 px-3 py-2.5">
        <button
          type="button"
          onClick={() => {
            sound.tap();
            onBack();
          }}
          aria-label="Back to Home Screen"
          className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-medium text-[#D3C2EE] transition hover:bg-white/10 active:scale-95"
        >
          <ChevronLeft size={16} />
          <span>Home</span>
        </button>
        <h2 className="font-pixel text-[9px] tracking-wider text-[#FBF7FE]">CALENDAR</h2>
        <button
          type="button"
          onClick={() => {
            sound.tap();
            setView({ y: today.y, m: today.m });
            choose(today);
          }}
          disabled={isSelectedToday && view.y === today.y && view.m === today.m}
          aria-label="Jump to today"
          className="rounded-xl px-2 py-1.5 font-vt text-[17px] leading-none text-[#E8B4CB] transition hover:bg-white/10 active:scale-95 disabled:opacity-40"
        >
          Today
        </button>
      </header>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 pt-4">
        {/* Anniversary summary */}
        <section aria-label="Our anniversary" className="glass-panel relative overflow-hidden rounded-3xl p-4">
          <div className="flex items-center gap-2">
            <PixelHeart size={13} color="#E8B4CB" />
            <span className="font-pixel text-[7px] tracking-widest text-[#F3E6C8]">OUR ANNIVERSARY</span>
          </div>
          <p className="mt-2 font-hand text-[24px] leading-tight text-[#FFF8FD]">{formatCalendarDate(anniversaryDate)}</p>

          {info.totalDays >= 0 ? (
            <dl className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
              <div className="rounded-2xl bg-white/5 p-2.5">
                <dt className="text-[#C6B3D8]">Total days</dt>
                <dd className="font-vt text-[22px] leading-none text-[#FBF7FE] tabular-nums">{info.totalDays.toLocaleString()}</dd>
              </div>
              <div className="rounded-2xl bg-white/5 p-2.5">
                <dt className="text-[#C6B3D8]">Together</dt>
                <dd className="mt-1 text-[13px] leading-snug text-[#FBF7FE]">{formatDuration(info.since)}</dd>
              </div>
              <div className="col-span-2 rounded-2xl bg-white/5 p-2.5">
                <dt className="text-[#C6B3D8]">
                  {info.isToday ? "Today is our day" : `Next anniversary: ${formatCalendarDate(info.nextDate)}`}
                </dt>
                <dd className="mt-1 text-[13px] text-[#FBF7FE]">
                  {info.isToday
                    ? "Happy anniversary."
                    : `${info.daysToNext.toLocaleString()} days · ${formatDuration(info.untilNext)} to go`}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-[12px] text-[#C6B3D8]">
              Counting starts on {formatCalendarDate(anniversaryDate)}.
            </p>
          )}
        </section>

        {/* Month navigation */}
        <div className="mt-5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => shift(-1)}
            aria-label="Previous month"
            className="grid h-9 w-9 place-items-center rounded-full bg-white/8 text-[#FBF7FE] transition hover:bg-white/15 active:scale-90"
          >
            <ChevronLeft size={18} />
          </button>
          <h3 className="font-hand text-[22px] leading-none text-[#FFF8FD]" aria-live="polite">
            {monthLabel}
          </h3>
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label="Next month"
            className="grid h-9 w-9 place-items-center rounded-full bg-white/8 text-[#FBF7FE] transition hover:bg-white/15 active:scale-90"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        {/* Monthly grid */}
        <div className="mt-3 rounded-3xl border border-white/10 bg-[#120B20]/70 p-2.5 shadow-[0_10px_30px_rgba(4,2,12,0.45)]">
          <div className="grid grid-cols-7 pb-1.5 text-center font-pixel text-[7px] text-[#C6B3D8]">
            {WEEKDAYS.map((w, i) => (
              <span key={i} aria-hidden="true">
                {w}
              </span>
            ))}
          </div>
          <div key={`${view.y}-${view.m}`} className="anim-fade-soft grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              if (day === null) return <span key={`pad-${i}`} aria-hidden="true" />;
              const c: CalendarDate = { y: view.y, m: view.m, d: day };
              const isToday = c.y === today.y && c.m === today.m && c.d === today.d;
              const isSel = c.y === selected.y && c.m === selected.m && c.d === selected.d;
              const isAnn = isAnniversaryDay(c);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => choose(c)}
                  aria-label={`${formatCalendarDate(c)}${isToday ? ", today" : ""}${isAnn ? ", our anniversary" : ""}`}
                  aria-pressed={isSel}
                  className={`relative grid aspect-square place-items-center rounded-xl text-[13px] tabular-nums transition duration-200 active:scale-90 ${
                    isSel
                      ? "bg-gradient-to-br from-[#6E55A0] to-[#5D418A] text-white shadow-[0_0_0_1.5px_#E8B4CB]"
                      : "text-[#EDE4F7] hover:bg-white/8"
                  } ${isToday && !isSel ? "ring-1 ring-[#F3E6C8]/70" : ""}`}
                >
                  {isSel && <span key={pulseKey} className="anim-select-pulse absolute inset-0 rounded-xl" aria-hidden="true" />}
                  <span className="relative">{day}</span>
                  {isAnn && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2" aria-hidden="true">
                      <PixelStar size={6} color="#E8B4CB" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected-date detail */}
        <div key={pulseKey} className="anim-fade-soft mt-4 flex items-center gap-3 rounded-2xl border border-[#D3C2EE]/18 bg-white/5 px-4 py-3">
          <Heart size={14} className={selDays === 0 ? "text-[#E8B4CB]" : "text-[#A992D2]"} fill={selDays === 0 ? "#E8B4CB" : "none"} />
          <div className="min-w-0">
            <p className="text-[12px] text-[#C6B3D8]">{formatCalendarDate(selected)}</p>
            <p className="text-[13px] text-[#FBF7FE]">{selText}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

