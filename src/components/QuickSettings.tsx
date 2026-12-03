import { Bell, BellOff, ChevronUp, Moon, Power, RotateCw, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { useSwipe } from "../hooks/useSwipe";
import type { AppId } from "../types";
import { sound } from "../sound";

/** A thin strip at the top edge. Pulling it down moves the panel with the finger. */
export function QuickSettingsPull({ onDrag, onOpen }: { onDrag: (offset: number | null) => void; onOpen: () => void }) {
  const swipe = useSwipe({
    directions: ["down"],
    lockDistance: 6,
    commitDistance: 56,
    onMove: (p) => onDrag(p),
    onCommit: () => {
      onDrag(null);
      sound.tap();
      onOpen();
    },
    onCancel: () => onDrag(null),
    ignore: () => false,
  });
  return (
    <div
      {...swipe}
      aria-hidden
      className="absolute inset-x-[24%] top-0 z-[46] h-[16px] touch-none"
    />
  );
}

interface QuickSettingsProps {
  open: boolean;
  /** Finger offset while dragging, in px. null when the finger is up. */
  drag: number | null;
  onDrag: (offset: number | null) => void;
  onClose: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  startupAnimation: boolean;
  onToggleStartup: () => void;
  doNotDisturb: boolean;
  onToggleDnd: () => void;
  reduceMotion: boolean;
  onToggleReduceMotion: () => void;
  /** Shown while the letter notice has not been cleared. */
  letterNotice: string | null;
  onClearLetterNotice: () => void;
  onOpenApp: (id: AppId) => void;
  onRestart: () => void;
  onShutDown: () => void;
}

/**
 * Quick Settings and Notification Center in one panel. Only in-app things are here:
 * this page cannot change device brightness or system settings, and says so.
 */
export function QuickSettings(props: QuickSettingsProps) {
  const { open, drag, onDrag, onClose } = props;
  const swipe = useSwipe({
    directions: ["up"],
    lockDistance: 6,
    commitDistance: 48,
    flickVelocity: 0.5,
    onMove: (p) => onDrag(-p),
    onCommit: () => {
      onDrag(null);
      onClose();
    },
    onCancel: () => onDrag(null),
    ignore: (el) => !!el.closest("button, input, [data-no-swipe]"),
  });

  const visible = open || drag !== null;
  const transform = open
    ? `translate3d(0, ${drag !== null ? Math.min(0, drag) : 0}px, 0)`
    : `translate3d(0, calc(-100% + ${drag !== null ? Math.max(0, drag) : 0}px), 0)`;

  const run = (fn: () => void) => () => {
    sound.tap();
    fn();
  };

  return (
    <div
      {...swipe}
      role="region"
      aria-label="Quick settings and notifications"
      aria-hidden={!visible}
      inert={!visible}
      className="absolute inset-x-0 top-0 z-[50] flex max-h-[88%] flex-col overflow-hidden rounded-b-[26px] border-b border-white/10 px-4 pb-4 pt-9 text-white shadow-[0_18px_40px_rgba(4,2,12,0.7)]"
      style={{
        background: "linear-gradient(180deg, #1A1330 0%, #120D1F 100%)",
        transform,
        visibility: visible ? "visible" : "hidden",
        transition: drag === null ? "transform 360ms cubic-bezier(.2,.8,.2,1), visibility 360ms" : "none",
        touchAction: "pan-y",
      }}
    >
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="grid grid-cols-2 gap-2">
          <Toggle
            label="Sound"
            detail={props.soundOn ? "on" : "off"}
            pressed={props.soundOn}
            icon={props.soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            onClick={props.onToggleSound}
          />
          <Toggle
            label="Startup"
            detail={props.startupAnimation ? "cinematic" : "skip"}
            pressed={props.startupAnimation}
            icon={<Sparkles size={16} />}
            onClick={props.onToggleStartup}
          />
          <Toggle
            label="Do not disturb"
            detail={props.doNotDisturb ? "quiet" : "off"}
            pressed={props.doNotDisturb}
            icon={props.doNotDisturb ? <BellOff size={16} /> : <Bell size={16} />}
            onClick={props.onToggleDnd}
          />
          <Toggle
            label="Less motion"
            detail={props.reduceMotion ? "fades only" : "full"}
            pressed={props.reduceMotion}
            icon={<Moon size={16} />}
            onClick={props.onToggleReduceMotion}
          />
        </div>

        <section className="mt-4" aria-label="Notifications">
          <h2 className="font-vt text-[14px] tracking-wide text-[#A992D2]">Notifications</h2>
          {props.doNotDisturb ? (
            <p className="mt-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3 font-vt text-[15px] text-[#C6B3D8]">
              Do not disturb is on. Notifications are kept here, not shown.
            </p>
          ) : props.letterNotice ? (
            <div className="mt-2 rounded-2xl border border-[#E8B4CB]/25 bg-[#E8B4CB]/[0.07] p-3">
              <p className="font-vt text-[16px] leading-snug text-[#F6EEDC]">{props.letterNotice}</p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={run(() => props.onOpenApp("letters"))}
                  className="rounded-full bg-[#E8B4CB]/20 px-3 py-1 font-vt text-[14px] text-[#F6EEDC] transition active:scale-95"
                >
                  Open Letters
                </button>
                <button
                  type="button"
                  onClick={run(props.onClearLetterNotice)}
                  className="rounded-full border border-white/15 px-3 py-1 font-vt text-[14px] text-[#D3C2EE] transition active:scale-95"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-2 font-vt text-[15px] text-[#A992D2]/80">No notifications.</p>
          )}
        </section>

        <section className="mt-4" aria-label="Shortcuts">
          <h2 className="font-vt text-[14px] tracking-wide text-[#A992D2]">Shortcuts</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Shortcut label="Documents" onClick={run(() => props.onOpenApp("documents"))} />
            <Shortcut label="Letters" onClick={run(() => props.onOpenApp("letters"))} />
            <Shortcut label="Our Songs" onClick={run(() => props.onOpenApp("music"))} />
          </div>
        </section>

        <section className="mt-4 grid grid-cols-2 gap-2" aria-label="Power">
          <button
            type="button"
            onClick={run(props.onRestart)}
            className="flex items-center justify-center gap-2 rounded-2xl border border-white/12 bg-white/[0.04] py-3 font-vt text-[16px] text-[#F6EEDC] transition active:scale-95"
          >
            <RotateCw size={15} /> Restart
          </button>
          <button
            type="button"
            onClick={run(props.onShutDown)}
            className="flex items-center justify-center gap-2 rounded-2xl border border-white/12 bg-white/[0.04] py-3 font-vt text-[16px] text-[#F6EEDC] transition active:scale-95"
          >
            <Power size={15} /> Shut down
          </button>
        </section>

        <p className="mt-4 font-vt text-[12.5px] leading-snug text-[#A992D2]/70">
          Brightness and device settings can&apos;t be changed from a web page, so they aren&apos;t here.
        </p>
      </div>

      <button
        type="button"
        onClick={run(onClose)}
        aria-label="Close quick settings"
        className="mt-3 flex items-center justify-center gap-1.5 self-center rounded-full px-4 py-1 font-vt text-[13px] tracking-wide text-[#A992D2] transition active:scale-95"
      >
        <ChevronUp size={14} className="anim-swipe-hint" /> swipe up or tap to close <X size={12} className="opacity-60" />
      </button>
    </div>
  );
}

function Toggle({
  label,
  detail,
  pressed,
  icon,
  onClick,
}: {
  label: string;
  detail: string;
  pressed: boolean;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => {
        sound.tap();
        onClick();
      }}
      className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition active:scale-95 ${
        pressed ? "border-[#E8B4CB]/40 bg-[#E8B4CB]/[0.12]" : "border-white/10 bg-white/[0.03]"
      }`}
    >
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${pressed ? "bg-[#E8B4CB]/25 text-[#F6EEDC]" : "bg-white/10 text-[#C6B3D8]"}`}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block font-vt text-[15px] leading-tight text-[#F6EEDC]">{label}</span>
        <span className="block font-vt text-[13px] text-[#A992D2]/85">{detail}</span>
      </span>
    </button>
  );
}

function Shortcut({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl border border-white/10 bg-white/[0.03] py-2.5 font-vt text-[15px] text-[#D3C2EE] transition active:scale-95"
    >
      {label}
    </button>
  );
}
