import { Volume2, VolumeX, Wifi } from "lucide-react";
import { useNow } from "../hooks/useNow";

interface StatusBarProps {
  showClock: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isPlayingMusic: boolean;
}

/** Top strip of the phone: time, sound toggle, music indicator, signal, Wi-Fi, battery. */
export function StatusBar({ showClock, soundEnabled, onToggleSound, isPlayingMusic }: StatusBarProps) {
  const now = useNow(15_000);
  const time = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <div className="relative z-40 flex h-7 shrink-0 items-center justify-between bg-[#0D0817]/35 px-4 text-[#F3EAF0] backdrop-blur-sm">
      <span
        className={`font-vt text-[17px] leading-none tabular-nums transition-opacity duration-300 ${
          showClock ? "opacity-100" : "opacity-0"
        }`}
        aria-hidden={!showClock}
      >
        {time}
      </span>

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

        {/* battery */}
        <span className="flex items-center" aria-hidden="true">
          <span className="relative flex h-[9px] w-[18px] items-center rounded-[3px] border border-[#F3EAF0]/80 p-[1.5px]">
            <span className="block h-full w-[78%] rounded-[1px] bg-[#B7E3A8]" />
          </span>
          <span className="ml-[1px] h-[4px] w-[2px] rounded-r-sm bg-[#F3EAF0]/80" />
        </span>
      </div>
    </div>
  );
}
