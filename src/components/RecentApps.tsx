import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { X } from "lucide-react";
import { LAUNCH_SPECS, rectOf, type OpenableApp, type Rect } from "../launch/specs";
import type { AppId } from "../types";

interface RecentAppsProps {
  apps: OpenableApp[];
  current: AppId;
  onPick: (app: OpenableApp, origin: Rect) => void;
  onClose: (app: OpenableApp) => void;
  onHome: () => void;
  onDismiss: () => void;
}

/**
 * Card switcher for recently opened apps. Cards are real buttons, scroll horizontally with
 * snapping, and scale by their distance from the centre while the user swipes. A card shows the
 * app's name and accent, not a live picture of the app.
 */
export function RecentApps({ apps, current, onPick, onClose, onHome, onDismiss }: RecentAppsProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const updateScale = () => {
    const track = trackRef.current;
    if (!track) return;
    const mid = track.getBoundingClientRect().left + track.clientWidth / 2;
    track.querySelectorAll<HTMLElement>("[data-card]").forEach((card) => {
      const r = card.getBoundingClientRect();
      const d = Math.min(1, Math.abs(r.left + r.width / 2 - mid) / r.width);
      card.style.transform = `scale(${1 - d * 0.12})`;
    });
  };

  useLayoutEffect(() => {
    updateScale();
  }, [apps.length]);

  return (
    <div
      role="dialog"
      aria-label="Recent apps"
      className="recents-backdrop absolute inset-0 z-30 flex flex-col"
    >
      <div className="flex items-center justify-between px-5 pb-2 pt-10">
        <p className="font-pixel text-[9px] tracking-[0.18em] text-[#E8B4CB]">RECENT APPS</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onHome}
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[12px] text-[#FBF7FE] transition active:scale-95"
          >
            Home
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[12px] text-[#FBF7FE] transition active:scale-95"
          >
            Close
          </button>
        </div>
      </div>

      {apps.length === 0 ? (
        <div className="grid flex-1 place-items-center px-8 text-center">
          <p className="font-vt text-[20px] leading-tight text-[#D3C2EE]">
            No open apps yet. Open something from the Home Screen and it will wait here.
          </p>
        </div>
      ) : (
        <div
          ref={trackRef}
          onScroll={updateScale}
          className="no-scrollbar flex flex-1 snap-x snap-mandatory items-center gap-4 overflow-x-auto px-[14%] py-6"
        >
          {apps.map((app, i) => {
            const spec = LAUNCH_SPECS[app];
            const isCurrent = app === current;
            return (
              <div
                key={app}
                data-card
                className="relative flex h-[62%] w-[72%] shrink-0 snap-center flex-col transition-transform duration-150"
              >
                <div
                  className="recent-card flex h-full flex-col overflow-hidden rounded-[22px] border border-white/15 bg-[#17112A]/90 shadow-[0_18px_40px_rgba(4,2,12,0.6)]"
                  style={{ "--i": i } as CSSProperties}
                >
                  <div className="h-2 w-full shrink-0" style={{ background: spec.accent }} />
                  <button
                    type="button"
                    onClick={() => {
                      const el = trackRef.current?.querySelectorAll<HTMLElement>("[data-card]")[i];
                      onPick(app, el ? rectOf(el) : { x: 0, y: 0, w: 0, h: 0 });
                    }}
                    aria-label={`Switch to ${spec.label}`}
                    className="flex flex-1 flex-col items-start justify-end gap-2 p-5 text-left transition active:scale-[0.98]"
                  >
                    {isCurrent && (
                      <span className="rounded-full bg-[#E8B4CB]/20 px-2 py-0.5 font-vt text-[13px] text-[#F3E6C8]">
                        open now
                      </span>
                    )}
                    <span className="font-hand text-[30px] leading-none text-[#FFF8EC]">{spec.label}</span>
                    <span className="font-vt text-[15px] text-[#A992D2]">tap to switch</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onClose(app)}
                  aria-label={`Close ${spec.label}`}
                  className="absolute right-2 top-3 grid h-8 w-8 place-items-center rounded-full bg-black/40 text-[#FBF7FE] transition active:scale-90"
                >
                  <X size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
