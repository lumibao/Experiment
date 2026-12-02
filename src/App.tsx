import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { AppId, LettersState, PhoneSettings, TrackDefinition } from "./types";
import {
  getAllMemories,
  loadLettersState,
  loadPhoneSettings,
  saveLettersState,
  savePhoneSettings,
} from "./storage";
import { sound } from "./sound";
import { transitionSwap } from "./motion";
import { useMusicPlayer } from "./hooks/useMusicPlayer";
import { detectPlatform, type Platform } from "./platform";
import { DeviceGate } from "./components/DeviceGate";
import { Wallpaper } from "./components/Wallpaper";
import { StatusBar } from "./components/StatusBar";
import { LockScreen } from "./components/LockScreen";
import { HomeScreen } from "./components/HomeScreen";
import { PixelStar, PixelTulip } from "./components/PixelArt";
import { MemoriesApp } from "./apps/MemoriesApp";
import { LettersApp } from "./apps/LettersApp";
import { MusicApp } from "./apps/MusicApp";
import { MysteryGardenApp } from "./apps/MysteryGardenApp";
import { CalendarApp } from "./calendar/CalendarApp";
import { YouTubeApp } from "./youtube/YouTubeApp";
import { PixelCameraApp } from "./camera/PixelCameraApp";
import { PixelArcadeApp } from "./arcade/ArcadeApp";
import { AdventureApp } from "./adventure/AdventureApp";

/**
 * Device gate. Native app shells and iPhone/iPad browsers get the phone.
 * Android and desktop browsers see a gate instead (APK download on Android).
 * The gate is device-based only: it is not a security boundary.
 * It is skipped in `vite dev` so the app can be developed on a computer.
 */
export default function App() {
  const [platform] = useState<Platform>(() => detectPlatform());
  if (!import.meta.env.DEV && platform !== "native" && platform !== "ios") {
    return <DeviceGate platform={platform} />;
  }
  return <PhoneApp />;
}

function PhoneApp() {
  const [locked, setLocked] = useState(true);
  const [activeApp, setActiveApp] = useState<AppId>("home");
  // Every screen change goes through here so opening and closing apps can animate.
  const navigate = (id: AppId) => transitionSwap(() => setActiveApp(id));
  const [memoriesCount, setMemoriesCount] = useState(0);
  const [lettersState, setLettersState] = useState<LettersState>(() => loadLettersState());
  const [settings, setSettings] = useState<PhoneSettings>(() => loadPhoneSettings());
  const [volumeHud, setVolumeHud] = useState<number | null>(null);

  const hudTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const music = useMusicPlayer();

  // Sync sound engine with persisted mute preference
  useEffect(() => {
    sound.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  // Preload memories count from IndexedDB so Home Screen badge is accurate immediately
  useEffect(() => {
    getAllMemories()
      .then((records) => setMemoriesCount(records.length))
      .catch(() => {});
  }, []);

  const updateSettings = (patch: Partial<PhoneSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      savePhoneSettings(next);
      return next;
    });
  };

  const updateLetters = (next: LettersState) => {
    setLettersState(next);
    saveLettersState(next);
  };

  const updateTrackNote = (trackId: TrackDefinition["id"], note: string) => {
    setSettings((prev) => {
      const next: PhoneSettings = {
        ...prev,
        trackNotes: { ...prev.trackNotes, [trackId]: note },
      };
      savePhoneSettings(next);
      return next;
    });
  };

  const toggleSound = () => {
    const nextVal = !settings.soundEnabled;
    updateSettings({ soundEnabled: nextVal });
    sound.setEnabled(nextVal);
    if (nextVal) sound.tap();
  };

  const adjustHardwareVolume = (delta: number) => {
    const next = Math.max(0, Math.min(1, Number((music.volume + delta).toFixed(2))));
    music.setVolume(next);
    sound.tap();
    setVolumeHud(Math.round(next * 100));
    if (hudTimerRef.current) clearTimeout(hudTimerRef.current);
    hudTimerRef.current = setTimeout(() => setVolumeHud(null), 1300);
  };

  const handlePowerButton = () => {
    if (locked) {
      sound.unlock();
      setLocked(false);
    } else {
      sound.lock();
      setLocked(true);
    }
  };

  const handleHomeBar = () => {
    if (locked) {
      sound.unlock();
      setLocked(false);
      return;
    }
    if (activeApp !== "home") {
      sound.tap();
      navigate("home");
    }
  };

  // Keyboard Escape navigates back to Home on desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Escape closes an open dialog (photo viewer, Add to Home Screen help) first, not the whole app.
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === "Escape" && !locked && activeApp !== "home") {
        navigate("home");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [locked, activeApp]);

  const nowPlayingSummary = {
    title: music.currentTrack.title,
    artist: music.currentTrack.artist,
    isPlaying: music.isPlaying,
    onTogglePlay: () => {
      music.togglePlay();
    },
    onNext: () => {
      sound.tap();
      music.nextTrack();
    },
  };

  return (
    <main
      className="pg-root relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#08060F] sm:px-4 sm:py-5"
      style={{
        backgroundImage:
          "radial-gradient(circle at 20% 20%, rgba(110, 133, 183, 0.16) 0%, transparent 45%), radial-gradient(circle at 80% 75%, rgba(169, 146, 210, 0.18) 0%, transparent 48%), radial-gradient(rgba(211, 194, 238, 0.12) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 100% 100%, 24px 24px",
      }}
    >
      {/* Subtle Desktop Ambient Details (hidden on narrow mobile screens so phone owns the screen) */}
      <div className="pointer-events-none hidden lg:block" aria-hidden="true">
        <div className="absolute left-8 top-8">
          <p className="font-pixel text-[9px] tracking-[0.2em] text-[#E8B4CB]/80">POCKET GARDEN</p>
          <p className="font-hand mt-1 text-[24px] text-[#C6B3D8]/75">
            a little world i kept for you
          </p>
        </div>

        <span className="anim-twinkle absolute left-[14%] bottom-[18%]">
          <PixelStar size={16} color="#D3C2EE" />
        </span>
        <span className="anim-sway absolute left-[10%] bottom-[12%]">
          <PixelTulip size={22} petal="#9D7ECA" highlight="#E8B4CB" />
        </span>
        <span className="anim-twinkle absolute right-[13%] top-[16%]" style={{ animationDelay: "1.2s" }}>
          <PixelStar size={18} color="#E8B4CB" />
        </span>
        <p className="font-vt absolute bottom-8 right-8 text-[17px] text-[#A992D2]/60">
          three songs · one little garden ♡
        </p>
      </div>

      {/* ================= REALISTIC VIRTUAL SMARTPHONE SHELL ================= */}
      <section
        aria-label="Pocket Garden virtual smartphone"
        className="relative flex h-full w-full max-w-[430px] items-center justify-center sm:h-[min(90dvh,804px)] sm:w-[392px]"
      >
        {/* Side Hardware Buttons (Desktop & larger viewports, fully functional!) */}
        <button
          type="button"
          onClick={() => adjustHardwareVolume(0.1)}
          aria-label="Volume up"
          title="Volume up"
          className="absolute -left-[4px] top-[156px] z-10 hidden h-12 w-[4px] rounded-l-md bg-gradient-to-b from-[#49386B] to-[#231936] transition active:translate-x-[1px] sm:block"
        />
        <button
          type="button"
          onClick={() => adjustHardwareVolume(-0.1)}
          aria-label="Volume down"
          title="Volume down"
          className="absolute -left-[4px] top-[214px] z-10 hidden h-12 w-[4px] rounded-l-md bg-gradient-to-b from-[#49386B] to-[#231936] transition active:translate-x-[1px] sm:block"
        />
        <button
          type="button"
          onClick={handlePowerButton}
          aria-label={locked ? "Wake and unlock phone" : "Lock phone screen"}
          title={locked ? "Unlock phone" : "Lock phone"}
          className="absolute -right-[4px] top-[186px] z-10 hidden h-16 w-[4px] rounded-r-md bg-gradient-to-b from-[#55407A] to-[#251A3B] transition active:-translate-x-[1px] sm:block"
        />

        {/* Metallic Dark-Purple / Obsidian Smartphone Chassis */}
        <div
          className="relative flex h-full w-full flex-col bg-gradient-to-b from-[#2B2042] via-[#171126] to-[#110C1D] p-[5px] sm:rounded-[48px] sm:p-[10px]"
          style={{
            boxShadow:
              "0 30px 70px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(211, 194, 238, 0.16), inset 0 1px 1px rgba(255, 255, 255, 0.22)",
          }}
        >
          {/* Top Earpiece Speaker Slit */}
          <div
            className="pointer-events-none mx-auto mb-[4px] mt-[2px] hidden h-[4px] w-14 rounded-full bg-[#09060F] ring-1 ring-white/10 sm:block"
            aria-hidden="true"
          />

          {/* Inner Glass Smartphone Display */}
          <div className="phone-screen-sheen relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] bg-[#0B0814] ring-1 ring-white/10 sm:rounded-[38px]">
            {/* Dreamy Pixel-Art Twilight Wallpaper (under Lock & Home screens) */}
            {(locked || activeApp === "home") && <Wallpaper dimmed={!locked && activeApp === "home"} />}

            {/* Persistent Smartphone Status Bar */}
            <StatusBar
              showClock={!locked}
              soundEnabled={settings.soundEnabled}
              onToggleSound={toggleSound}
              isPlayingMusic={music.isPlaying}
            />

            {/* Hardware Volume HUD Overlay */}
            {volumeHud !== null && (
              <div
                role="status"
                className="glass-panel anim-fade-soft absolute left-1/2 top-12 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-white"
              >
                <Volume2 size={13} className="text-[#E8B4CB]" />
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#A992D2] to-[#E8B4CB]"
                    style={{ width: `${volumeHud}%` }}
                  />
                </div>
                <span className="tabular-nums text-[#D3C2EE]">{volumeHud}%</span>
              </div>
            )}

            {/* Screen Body (Lock Screen, Home Screen, or Active App) */}
            <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
              {locked ? (
                <LockScreen
                  greeting={settings.lockGreeting}
                  onUpdateGreeting={(lockGreeting) => updateSettings({ lockGreeting })}
                  onUnlock={() => setLocked(false)}
                  nowPlaying={nowPlayingSummary}
                />
              ) : activeApp === "home" ? (
                <HomeScreen
                  onOpenApp={(id) => navigate(id)}
                  onLockPhone={() => setLocked(true)}
                  memoriesCount={memoriesCount}
                  secretLetterUnlocked={lettersState.secretUnlocked}
                  nowPlaying={nowPlayingSummary}
                />
              ) : activeApp === "memories" ? (
                <MemoriesApp
                  onBack={() => navigate("home")}
                  onCountChange={setMemoriesCount}
                />
              ) : activeApp === "letters" ? (
                <LettersApp
                  onBack={() => navigate("home")}
                  lettersState={lettersState}
                  onUpdateLetters={updateLetters}
                />
              ) : activeApp === "music" ? (
                <MusicApp
                  onBack={() => navigate("home")}
                  player={music}
                  trackNotes={settings.trackNotes}
                  onUpdateTrackNote={updateTrackNote}
                />
              ) : activeApp === "calendar" ? (
                <CalendarApp onBack={() => navigate("home")} />
              ) : activeApp === "youtube" ? (
                <YouTubeApp onBack={() => navigate("home")} />
              ) : activeApp === "arcade" ? (
                <PixelArcadeApp onBack={() => navigate("home")} />
              ) : activeApp === "adventure" ? (
                <AdventureApp onBack={() => navigate("home")} />
              ) : activeApp === "camera" ? (
                <PixelCameraApp onBack={() => navigate("home")} onOpenGallery={() => navigate("memories")} />
              ) : (
                <MysteryGardenApp onBack={() => navigate("home")} />
              )}
            </div>

            {/* Realistic Bottom Smartphone Home Gesture Bar */}
            <div className="relative z-40 flex h-6 shrink-0 items-center justify-center bg-transparent pb-1">
              <button
                type="button"
                onClick={handleHomeBar}
                aria-label={locked ? "Unlock phone" : "Return to Home Screen"}
                title={locked ? "Unlock" : "Home"}
                className="group flex h-5 w-36 items-center justify-center focus:outline-none"
              >
                <span className="block h-[4px] w-28 rounded-full bg-[#F5EFFC]/55 transition-all duration-200 group-hover:w-32 group-hover:bg-[#E8B4CB] group-active:scale-95" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
