import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { Download, Lock, Pause, Play, SkipForward } from "lucide-react";
import { anniversaryInfo, formatDuration } from "../calendar/anniversary";
import { useNow } from "../hooks/useNow";
import type { AppId, NowPlayingSummary } from "../types";
import { sound } from "../sound";
import { HOLD_NOTE, HOME_GREETING, HOME_GREETING_SUB, STAR_NOTE } from "../content";
import { PixelCalendarIcon, PixelArcadeIcon, PixelCalculatorIcon, PixelClockIcon, PixelCircleIcon, PixelPixelgramIcon, PixelBirdIcon, PixelUniverseIcon, PixelCameraIcon, PixelDocumentsIcon, PixelLettersIcon, PixelMemoriesIcon, PixelMessagesIcon, PixelMusicIcon, PixelSettingsIcon, PixelStar, PixelTulip, PixelYouTubeIcon } from "./PixelArt";
import { DownloadSheet } from "./DownloadSheet";
import { detectPlatform } from "../platform";
import { registerTile, rectOf, type Rect } from "../launch/specs";

type OpenableApp = Exclude<AppId, "home">;

interface HomeScreenProps {
  onOpenApp: (id: OpenableApp, origin?: Rect) => void;
  onLockPhone: () => void;
  memoriesCount: number;
  secretLetterUnlocked: boolean;
  nowPlaying: NowPlayingSummary;
}

const TILES: Array<{ id: OpenableApp; label: string; sub: string; tilt: string; lift: string }> = [
  { id: "memories", label: "Memories", sub: "the pictures", tilt: "-2deg", lift: "4px" },
  { id: "calendar", label: "Calendar", sub: "our days", tilt: "1.4deg", lift: "2px" },
  { id: "youtube", label: "YouTube", sub: "the little short", tilt: "-1deg", lift: "-3px" },
  { id: "camera", label: "Camera", sub: "pixel photos", tilt: "1.5deg", lift: "3px" },
  { id: "arcade", label: "Arcade", sub: "four little games", tilt: "-1.4deg", lift: "-2px" },
  { id: "adventure", label: "Adventure", sub: "the starbound trip", tilt: "1deg", lift: "4px" },
  { id: "letters", label: "Letters", sub: "for you", tilt: "1.6deg", lift: "-4px" },
  { id: "messages", label: "Messages", sub: "little notes", tilt: "-1.6deg", lift: "3px" },
  { id: "documents", label: "Documents", sub: "our little archive", tilt: "-1.2deg", lift: "2px" },
  { id: "music", label: "Our Songs", sub: "side A", tilt: "1.2deg", lift: "-2px" },
  { id: "mystery", label: "Mystery", sub: "the garden", tilt: "-1.8deg", lift: "6px" },
  { id: "settings", label: "Settings", sub: "the small knobs", tilt: "1.1deg", lift: "-1px" },
  { id: "calculator", label: "Calculator", sub: "for the sums", tilt: "-1.3deg", lift: "2px" },
  { id: "clock", label: "Clock", sub: "tick, tock", tilt: "1.5deg", lift: "-3px" },
  { id: "circle", label: "Our Circle", sub: "our little feed", tilt: "1deg", lift: "-1px" },
  { id: "pixelgram", label: "Pixelgram", sub: "pixel photos", tilt: "-0.6deg", lift: "1px" },
  { id: "littlebird", label: "Little Bird", sub: "short thoughts", tilt: "0.7deg", lift: "-1px" },
  { id: "universe", label: "Our Little Universe", sub: "a small world for you", tilt: "-1.1deg", lift: "2px" },
];

/* Where the wandering tulip rests, as % of the little garden strip. */
const TULIP_SPOTS = [
  { x: 8, y: 60 },
  { x: 46, y: 18 },
  { x: 30, y: 72 },
  { x: 70, y: 60 },
];

export function HomeScreen({ onOpenApp, onLockPhone, memoriesCount, secretLetterUnlocked, nowPlaying }: HomeScreenProps) {
  const [toast, setToast] = useState<string | null>(null);
  const [bursts, setBursts] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const [spot, setSpot] = useState(0);
  const [showGetApp, setShowGetApp] = useState(false);
  // The "Add to Home Screen" help is only for iPhone and iPad browsers. The native app never shows it.
  const [showInstallHelp] = useState(() => detectPlatform() === "ios");
  const toastTimer = useRef<number | null>(null);
  const holdTimer = useRef<number | null>(null);
  const burstId = useRef(0);

  // The little tulip wanders to a new quiet spot every few seconds.
  useEffect(() => {
    const id = window.setInterval(() => setSpot((s) => (s + 1) % TULIP_SPOTS.length), 7000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      if (holdTimer.current) window.clearTimeout(holdTimer.current);
    },
    []
  );

  const showNote = (message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4200);
  };

  // origin is the icon's on-screen box, so the app grows out of the icon that was tapped.
  const openApp = (id: OpenableApp, origin?: Rect) => {
    sound.appOpen();
    onOpenApp(id, origin);
  };

  // Tapping the wallpaper releases a little floating tulip.
  const handleSurfaceTap = (e: ReactMouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const id = ++burstId.current;
    setBursts((prev) => [...prev.slice(-5), { id, x: e.clientX - rect.left, y: e.clientY - rect.top }]);
    sound.tap();
    window.setTimeout(() => setBursts((prev) => prev.filter((b) => b.id !== id)), 1500);
  };

  const startHold = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      sound.flowerBloom();
      showNote(HOLD_NOTE);
    }, 750);
  };
  const cancelHold = () => {
    if (holdTimer.current) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden" onClick={handleSurfaceTap}>
      <div className="no-scrollbar relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pb-2 pt-3">
        {/* Greeting */}
        <div className="glass-panel rounded-2xl px-4 py-3 text-center">
          <p
            className="font-hand text-[25px] leading-none text-[#FFF8EC]"
            style={{ textShadow: "2px 2px 0 rgba(13,8,23,0.6)" }}
          >
            {HOME_GREETING}
          </p>
          <p className="mt-1 font-vt text-[16px] leading-none text-[#E7DCEC]">{HOME_GREETING_SUB}</p>
        </div>

        {/* Together-since widget (computed from the anniversary; opens the Calendar) */}
        <TogetherWidget onOpen={() => openApp("calendar")} />

        {/* App grid */}
        <nav aria-label="Phone applications" className="mt-6 grid grid-cols-2 justify-items-center gap-x-4 gap-y-6">
          {TILES.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={(e) => {
                const icon = e.currentTarget.querySelector(".glass-icon-tile");
                openApp(tile.id, icon ? rectOf(icon) : undefined);
              }}
              aria-label={`Open ${tile.label}`}
              className="group flex w-[118px] flex-col items-center transition active:scale-95"
              style={{ transform: `translateY(${tile.lift})` }}
            >
              <span className="relative">
                <span
                  ref={(el) => registerTile(tile.id, el)}
                  className="glass-icon-tile grid h-[74px] w-[74px] place-items-center rounded-[22px] transition group-hover:border-[#E8B4C8]/50"
                  style={{ transform: `rotate(${tile.tilt})` }}
                >
                  {tile.id === "memories" && <PixelMemoriesIcon size={44} />}
                  {tile.id === "letters" && <PixelLettersIcon size={44} />}
                  {tile.id === "documents" && <PixelDocumentsIcon size={44} />}
                  {tile.id === "music" && <PixelMusicIcon size={42} />}
                  {tile.id === "mystery" && <PixelTulip size={40} petal="#C6A6F2" highlight="#F2C6DC" />}
                  {tile.id === "calendar" && <PixelCalendarIcon size={42} />}
                  {tile.id === "youtube" && <PixelYouTubeIcon size={42} />}
                  {tile.id === "camera" && <PixelCameraIcon size={42} />}
                  {tile.id === "arcade" && <PixelArcadeIcon size={42} />}
                  {tile.id === "adventure" && <PixelStar size={40} />}
                  {tile.id === "messages" && <PixelMessagesIcon size={42} />}
                  {tile.id === "settings" && <PixelSettingsIcon size={42} />}
                  {tile.id === "calculator" && <PixelCalculatorIcon size={42} />}
                  {tile.id === "clock" && <PixelClockIcon size={42} />}
                  {tile.id === "circle" && <PixelCircleIcon size={42} />}
                  {tile.id === "pixelgram" && <PixelPixelgramIcon size={42} />}
                  {tile.id === "littlebird" && <PixelBirdIcon size={42} />}
                  {tile.id === "universe" && <PixelUniverseIcon size={42} />}
                </span>
                {tile.id === "memories" && memoriesCount > 0 && (
                  <span className="absolute -right-2 -top-2 grid h-5 min-w-[20px] place-items-center rounded-full bg-[#F3E6C8] px-1 font-vt text-[14px] leading-none text-[#24153B]">
                    {memoriesCount}
                  </span>
                )}
                {tile.id === "letters" && secretLetterUnlocked && (
                  <span className="absolute -right-2 -top-2 anim-twinkle">
                    <PixelStar size={14} color="#F3E6C8" />
                  </span>
                )}
              </span>
              <span className="mt-2 font-pixel text-[7.5px] leading-none tracking-wide text-white [text-shadow:1px_1px_0_#0D0817]">
                {tile.label}
              </span>
              <span className="mt-1 font-hand text-[16px] leading-none text-[#FFF3D6] [text-shadow:1px_1px_0_rgba(13,8,23,0.85)]">
                {tile.sub}
              </span>
            </button>
          ))}
        </nav>

        {/* Add to Home Screen help (iPhone and iPad browsers only) */}
        {showInstallHelp && (
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={() => {
                sound.tap();
                setShowGetApp(true);
              }}
              className="glass-panel flex items-center gap-2 rounded-2xl px-4 py-2 text-[12px] font-semibold text-[#FBF7FE] transition hover:border-[#E8B4CB]/40 active:scale-95"
            >
              <Download size={14} className="text-[#F3E6C8]" /> Add to Home Screen
            </button>
          </div>
        )}

        {/* Garden strip: the loose star and the wandering tulip live here */}
        <div className="relative mt-auto h-[112px] w-full shrink-0">
          <button
            type="button"
            onClick={() => {
              sound.starChime(1);
              showNote(STAR_NOTE);
            }}
            aria-label="A loose star — tap for a secret note"
            className="anim-twinkle absolute right-[8%] top-[6%] grid h-9 w-9 place-items-center"
          >
            <PixelStar size={22} color="#E8B4C8" />
          </button>

          <button
            type="button"
            aria-label="A tiny wandering tulip — press and hold it"
            onPointerDown={startHold}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            className="absolute z-20 -translate-x-1/2 -translate-y-1/2 p-2 transition-[left,top] duration-[1200ms] ease-in-out"
            style={{ left: `${TULIP_SPOTS[spot].x}%`, top: `${TULIP_SPOTS[spot].y}%` }}
          >
            <PixelTulip size={20} petal="#E8B4C8" highlight="#F3E6C8" />
          </button>

          <p className="absolute inset-x-0 bottom-0 text-center font-hand text-[18px] leading-none text-[#FFF3D6]/85 [text-shadow:1px_1px_0_rgba(13,8,23,0.8)]">
            four little rooms. start anywhere.
          </p>
        </div>
      </div>

      {showGetApp && <DownloadSheet onClose={() => setShowGetApp(false)} />}

      {/* Floating tulips from wallpaper taps */}
      {bursts.map((b) => (
        <span
          key={b.id}
          className="anim-burst pointer-events-none absolute z-30"
          style={{ left: b.x, top: b.y }}
          aria-hidden="true"
        >
          <PixelTulip size={16} petal="#E8B4C8" highlight="#F3E6C8" />
        </span>
      ))}

      {/* Little paper note for the discoveries */}
      {toast && (
        <div
          role="status"
          onClick={() => setToast(null)}
          className="anim-letter-rise absolute inset-x-4 bottom-[74px] z-30 -rotate-1 cursor-pointer rounded-[4px] border-[3px] border-[#0D0817] bg-[#F6EEDC] px-3 py-2 text-center shadow-[0_4px_0_#0D0817]"
        >
          <p className="font-hand text-[20px] leading-tight text-[#57416F]">{toast}</p>
        </div>
      )}

      {/* Mini player */}
      <div className="relative z-20 mx-3 mb-2 flex shrink-0 items-center gap-1.5 rounded-2xl border border-[#D3C2EE]/20 bg-[#140D26]/75 p-2 backdrop-blur-md">
        <button
          type="button"
          onClick={() => openApp("music")}
          aria-label={`Open Our Songs. Now: ${nowPlaying.title}`}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#A992D2] to-[#C98AA6]">
            <PixelMusicIcon size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12.5px] font-semibold text-[#FBF7FE]">{nowPlaying.title}</span>
            <span className="block truncate text-[10.5px] text-[#C6B3D8]">
              {nowPlaying.isPlaying ? "now playing · " : ""}
              {nowPlaying.artist}
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={nowPlaying.onTogglePlay}
          aria-label={nowPlaying.isPlaying ? "Pause song" : "Play song"}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 active:scale-90"
        >
          {nowPlaying.isPlaying ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
        </button>
        <button
          type="button"
          onClick={nowPlaying.onNext}
          aria-label="Next song"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#E7DCEC] transition hover:bg-white/10 active:scale-90"
        >
          <SkipForward size={15} />
        </button>
        <button
          type="button"
          onClick={onLockPhone}
          aria-label="Lock phone"
          title="Lock"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#E7DCEC] transition hover:bg-white/10 active:scale-90"
        >
          <Lock size={14} />
        </button>
      </div>
    </div>
  );
}

/** Compact "together since" card. Every value is calculated from the anniversary date. */
function TogetherWidget({ onOpen }: { onOpen: () => void }) {
  const now = useNow(60_000);
  const info = anniversaryInfo(now);
  const duration = info.totalDays >= 0 ? formatDuration(info.since) : "starts February 25, 2024";
  return (
    <button
      type="button"
      onClick={() => {
        sound.tap();
        onOpen();
      }}
      aria-label={`Together since February 25, 2024. ${duration}. Open calendar`}
      className="glass-panel group mt-3 block w-full rounded-2xl px-4 py-3 text-left transition active:scale-[0.98]"
    >
      <span className="block font-pixel text-[7px] tracking-widest text-[#F3E6C8]">TOGETHER SINCE</span>
      <span className="mt-1.5 block font-hand text-[22px] leading-none text-[#FFF8FD]">February 25, 2024</span>
      <span className="mt-1 block font-vt text-[17px] leading-none text-[#E8B4CB]">{duration}</span>
    </button>
  );
}
