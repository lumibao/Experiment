import { useEffect, useState } from "react";
import { Volume2, VolumeX, Wifi, Zap } from "lucide-react";
import { useBattery } from "../hooks/useBattery";

interface StatusBarProps {
  showClock: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isPlayingMusic: boolean;
}

/** Local time that refreshes exactly at each minute boundary. */
function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      setNow(new Date());
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 25);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, []);
  return now;
}

/** Top strip of the phone: time, sound toggle, music indicator, signal, Wi-Fi, battery. */
export function StatusBar({ showClock, soundEnabled, onToggleSound, isPlayingMusic }: StatusBarProps) {
  const now = useMinuteClock();
  const time = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });
  const dateLabel = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  const battery = useBattery();

  const pct = battery.percent ?? 0;
  const low = battery.supported && battery.percent !== null && pct <= 20 && !battery.charging;
  const fillColor = low ? "#E8B4CB" : battery.charging ? "#F3E6C8" : "#B7E3A8";

  return (
    <div className="relative z-40 flex h-7 shrink-0 items-center justify-between bg-[#0D0817]/35 px-4 text-[#F3EAF0] backdrop-blur-sm">
      <time
        dateTime={now.toISOString()}
        title={dateLabel}
        aria-label={`${time}, ${dateLabel}`}
        className={`font-vt text-[17px] leading-none tabular-nums transition-opacity duration-300 ${
          showClock ? "opacity-100" : "opacity-0"
        }`}
        aria-hidden={!showClock}
      >
        {time}
      </time>

      <div className="flex items-center gap-1.5">
        {isPlayingMusic && (
          <span className="flex h-3 items-end gap-[2px]" aria-label="Music playing" role="img">
            {[0, 1, 2].map((bar) => (
              <i
                key={bar}
                className="anim-eq block h-full w-[2px] rounded-sm bg-[#E8B4CB]"
                style={{ animationDelay: `${bar * 0.15}s` }}
              />
            ))}
          </span>
        )}

        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? "Turn sound effects off" : "Turn sound effects on"}
          title={soundEnabled ? "Sound on" : "Sound off"}
          className="grid h-5 w-5 place-items-center rounded text-[#F3EAF0]/85 transition hover:bg-white/10 active:scale-90"
        >
          {soundEnabled ? <Volume2 size={12} /> : <VolumeX size={12} className="text-[#E8B4CB]" />}
        </button>

        {/* signal bars */}
        <span className="flex h-2.5 items-end gap-[1.5px]" aria-hidden="true">
          {[3, 5, 7, 9].map((h, i) => (
            <span
              key={h}
              className={`w-[2.5px] rounded-[1px] ${i < 3 ? "bg-[#F3EAF0]" : "bg-[#F3EAF0]/30"}`}
              style={{ height: h }}
            />
          ))}
        </span>

        <Wifi size={12} aria-hidden="true" />

        {/* battery: real API values only; no percentage when the platform gives none */}
        <span
          className="flex items-center gap-1"
          role="img"
          aria-label={
            battery.supported && battery.percent !== null
              ? `Battery ${battery.percent} percent${battery.charging ? ", charging" : ""}${low ? ", low" : ""}`
              : "Battery"
          }
        >
          {battery.supported && battery.percent !== null && (
            <span className={`font-vt text-[15px] leading-none tabular-nums ${low ? "text-[#E8B4CB]" : "text-[#F3EAF0]/90"}`}>
              {battery.percent}%
            </span>
          )}
          <span className="flex items-center" aria-hidden="true">
            <span
              className={`relative flex h-[9px] w-[18px] items-center rounded-[3px] border p-[1.5px] ${
                low ? "anim-pixel-blink border-[#E8B4CB]" : "border-[#F3EAF0]/80"
              }`}
            >
              {battery.supported && battery.percent !== null && (
                <span
                  className="block h-full rounded-[1px] transition-[width] duration-500"
                  style={{ width: `${Math.max(4, Math.min(100, pct))}%`, background: fillColor }}
                />
              )}
              {battery.charging && (
                <span className="pointer-events-none absolute inset-0 grid place-items-center">
                  <Zap size={8} fill="#F3E6C8" stroke="#24153B" strokeWidth={2} />
                </span>
              )}
            </span>
            <span className="ml-[1px] h-[4px] w-[2px] rounded-r-sm bg-[#F3EAF0]/80" />
          </span>
        </span>
      </div>
    </div>
  );
}
