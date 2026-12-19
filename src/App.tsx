import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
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
import { setMotionMode } from "./motion";
import { useAppLaunch } from "./launch/useAppLaunch";
import { LaunchVeil } from "./launch/LaunchVeil";
import { LAUNCH_SPECS } from "./launch/specs";
import { useSwipe } from "./hooks/useSwipe";
import { RecentApps } from "./components/RecentApps";
import { PowerOn, type BootTask } from "./boot/PowerOn";
import { QuickSettings, QuickSettingsPull } from "./components/QuickSettings";
import { DocumentsApp } from "./documents/DocumentsApp";
import { LOCK_NOTIFICATION } from "./content";
import { MessagesApp } from "./messages/MessagesApp";
import { SettingsApp } from "./settings/SettingsApp";
import { CalculatorApp } from "./calculator/CalculatorApp";
import { ClockApp } from "./clock/ClockApp";
import { CircleApp } from "./social/circle/CircleApp";
import { PixelgramApp } from "./social/pixelgram/PixelgramApp";
import { LittleBirdApp } from "./social/littlebird/LittleBirdApp";
import { UniverseApp } from "./universe/UniverseApp";
import { useMessagesToYou } from "./messagesToYou/useMessagesToYou";
import { IncomingBanner } from "./messagesToYou/IncomingBanner";
import { SECRET_DOCUMENT } from "./messagesToYou/script";
import { unlockSecretDocument } from "./documents/documents";
import { useMusicPlayer } from "./hooks/useMusicPlayer";
import { detectPlatform, type Platform } from "./platform";
import { DeviceGate } from "./components/DeviceGate";
import { Wallpaper } from "./components/Wallpaper";
import { StatusBar } from "./components/StatusBar";
import { LockScreen } from "./components/LockScreen";
import { PasscodeEntry } from "./components/PasscodeEntry";
import { verifyPasscode } from "./security/passcode";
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
  // "The messages that lead to you": runs while the phone is unlocked. Progress is saved.
  const mtu = useMessagesToYou(!locked);
  const [messageComposing, setMessageComposing] = useState(false);
  const [messageThreadOpen, setMessageThreadOpen] = useState(false);
  // Set only by the secret link, so Documents opens that letter straight away.
  const [documentsOpenId, setDocumentsOpenId] = useState<string | null>(null);

  // The link unlocks the letter (saved), then moves to Documents with a crossfade.
  const openSecretLetter = () => {
    unlockSecretDocument(SECRET_DOCUMENT.id);
    setDocumentsOpenId(SECRET_DOCUMENT.id);
    navigate("documents");
  };
  // After a swipe on the lock screen, the passcode pad is shown until the right code is entered.
  const [passcodeOpen, setPasscodeOpen] = useState(false);
  // Every screen change goes through the launch controller, so apps open and close with animation.
  const {
    activeApp,
    launch,
    recents,
    recentsOpen,
    navigate,
    closeApp,
    setRecentsOpen,
    openRecents,
    goHome,
    resetScreen,
    removeRecent,
    switchFromRecents,
    dragLayer,
    snapBack,
    stageRef,
    homeRef,
    layerRef,
  } = useAppLaunch();
  // The app whose body is on screen: the one opening or closing, or the active one.
  const displayApp: AppId = launch ? launch.app : activeApp;
  const [memoriesCount, setMemoriesCount] = useState(0);
  const [lettersState, setLettersState] = useState<LettersState>(() => loadLettersState());
  const [settings, setSettings] = useState<PhoneSettings>(() => loadPhoneSettings());
  const [volumeHud, setVolumeHud] = useState<number | null>(null);
  // "booting" plays the cinematic start, "on" is normal use, "off" is the shut-down black screen.
  const [power, setPower] = useState<"booting" | "on" | "off">(() => (settings.startupAnimation ? "booting" : "on"));
  const [qsOpen, setQsOpen] = useState(false);
  const [qsDrag, setQsDrag] = useState<number | null>(null);

  const hudTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const music = useMusicPlayer();

  // Sync sound engine with persisted mute preference
  useEffect(() => {
    sound.setEnabled(settings.soundEnabled && !settings.doNotDisturb);
  }, [settings.soundEnabled, settings.doNotDisturb]);

  useEffect(() => {
    setMotionMode(settings.reduceMotion ? "reduced" : "system");
  }, [settings.reduceMotion]);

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
    sound.setEnabled(nextVal && !settings.doNotDisturb);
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

  // Start-up, restart, and shut-down. Saved data is untouched by any of these.
  const startBoot = () => {
    setQsOpen(false);
    setQsDrag(null);
    resetScreen();
    setLocked(true);
    setPower(settings.startupAnimation ? "booting" : "on");
  };

  const shutDown = () => {
    sound.powerOff();
    setQsOpen(false);
    setQsDrag(null);
    setPower("off");
  };

  const bootTasks: BootTask[] = [
    { label: "Checking fonts", run: () => (document.fonts ? document.fonts.ready : Promise.resolve()) },
    { label: "Opening your memories", run: () => getAllMemories() },
    { label: "Reading your letters", run: async () => loadLettersState() },
  ];

  // Every way of waking the phone goes through the passcode first.
  const requestUnlock = () => {
    if (!locked) return;
    sound.tap();
    setPasscodeOpen(true);
  };

  const completeUnlock = () => {
    sound.unlock();
    setPasscodeOpen(false);
    setLocked(false);
  };

  // Locking again always starts from the lock screen, never from the passcode pad.
  useEffect(() => {
    if (locked) setPasscodeOpen(false);
  }, [locked]);

  const handlePowerButton = () => {
    if (power === "off") {
      startBoot();
      return;
    }
    if (locked) {
      requestUnlock();
    } else {
      sound.lock();
      setLocked(true);
    }
  };

  const handleHomeBar = () => {
    if (power !== "on") return;
    if (locked) {
      requestUnlock();
      return;
    }
    if (activeApp !== "home") {
      sound.tap();
      navigate("home");
    }
  };

  // Home bar: a short tap goes home, a swipe up closes the app with the window following the finger,
  // and a press held still opens the recent-apps cards.
  const holdTimer = useRef<number | null>(null);
  const holdFired = useRef(false);
  const movedRef = useRef(false);
  const clearHold = () => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  };
  const homeBarSwipe = useSwipe({
    directions: ["up"],
    commitDistance: 96,
    flickVelocity: 0.5,
    ignore: () => false,
    onMove: (progress) => {
      clearHold();
      if (progress > 4) movedRef.current = true;
      if (progress > 0 && !locked && power === "on") dragLayer(progress);
    },
    onCommit: () => {
      clearHold();
      if (!locked && power === "on" && activeApp !== "home") {
        sound.tap();
        closeApp();
      }
    },
    onCancel: () => {
      clearHold();
      snapBack();
    },
    // Taps are handled by the button's onClick, which also serves keyboard and assistive tech.
    onTap: () => clearHold(),
  });
  const homeBarPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    holdFired.current = false;
    movedRef.current = false;
    clearHold();
    if (!locked && power === "on") {
      holdTimer.current = window.setTimeout(() => {
        holdTimer.current = null;
        holdFired.current = true;
        sound.tap();
        openRecents();
      }, 450);
    }
    // Capture the pointer so the drag keeps reporting even when the finger leaves the thin bar.
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Capture is best-effort; the drag still works where capture is unavailable.
    }
    homeBarSwipe.onPointerDown(e);
  };

  // Android back and the browser back button close an open app instead of leaving the site.
  // The app's own history.back() (closing an app) also fires popstate later. That echo must not
  // close whatever app is open by then, so it is ignored once.
  const ignoreNextPop = useRef(false);
  useEffect(() => {
    const onPop = () => {
      if (ignoreNextPop.current) {
        ignoreNextPop.current = false;
        return;
      }
      closeApp();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    const h = window.history;
    if (activeApp === "home") {
      if (h.state?.pgApp) {
        ignoreNextPop.current = true;
        h.back();
      }
      return;
    }
    if (h.state?.pgApp) h.replaceState({ pgApp: activeApp }, "");
    else h.pushState({ pgApp: activeApp }, "");
  }, [activeApp]);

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

  // Each open app's body. Keeping the mapping here lets the launch layer render any app.
  const renderApp = (app: AppId) => {
    if (app === "memories") {
      return <MemoriesApp onBack={() => navigate("home")} onCountChange={setMemoriesCount} />;
    }
    if (app === "letters") {
      return <LettersApp onBack={() => navigate("home")} lettersState={lettersState} onUpdateLetters={updateLetters} />;
    }
    if (app === "music") {
      return (
        <MusicApp
          onBack={() => navigate("home")}
          player={music}
          trackNotes={settings.trackNotes}
          onUpdateTrackNote={updateTrackNote}
        />
      );
    }
    if (app === "documents") {
      return <DocumentsApp onBack={() => navigate("home")} letter={lettersState.main} openDocId={documentsOpenId} />;
    }
    if (app === "messages") {
      return (
        <MessagesApp
          onBack={() => navigate("home")}
          onOpenLetters={() => navigate("letters")}
          mtu={mtu.state}
          onReply={mtu.sendReply}
          onReplay={mtu.replay}
          onOpenSecret={openSecretLetter}
          onComposing={setMessageComposing}
          onThreadOpen={setMessageThreadOpen}
          lockGreeting={settings.lockGreeting}
          letterNoticeCleared={settings.letterNoticeCleared}
        />
      );
    }
    if (app === "settings") {
      return (
        <SettingsApp
          onBack={() => navigate("home")}
          settings={settings}
          onToggleSound={toggleSound}
          onUpdate={updateSettings}
        />
      );
    }
    if (app === "calculator") return <CalculatorApp onBack={() => navigate("home")} />;
    if (app === "clock") return <ClockApp onBack={() => navigate("home")} />;
    if (app === "circle") return <CircleApp onBack={() => navigate("home")} />;
    if (app === "pixelgram") return <PixelgramApp onBack={() => navigate("home")} />;
    if (app === "littlebird") return <LittleBirdApp onBack={() => navigate("home")} />;
    if (app === "universe") return <UniverseApp onBack={() => navigate("home")} onOpenApp={(id) => navigate(id)} />;
    if (app === "calendar") return <CalendarApp onBack={() => navigate("home")} />;
    if (app === "youtube") return <YouTubeApp onBack={() => navigate("home")} />;
    if (app === "arcade") return <PixelArcadeApp onBack={() => navigate("home")} />;
    if (app === "adventure") return <AdventureApp onBack={() => navigate("home")} />;
    if (app === "camera") {
      return <PixelCameraApp onBack={() => navigate("home")} onOpenGallery={() => navigate("memories")} />;
    }
    return <MysteryGardenApp onBack={() => navigate("home")} />;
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
            {power !== "off" && (locked || activeApp === "home" || launch !== null) && (
              <Wallpaper dimmed={!locked && activeApp === "home"} />
            )}

            {/* Persistent Smartphone Status Bar */}
            {power === "on" && (
              <StatusBar
                showClock={!locked}
                soundEnabled={settings.soundEnabled}
                onToggleSound={toggleSound}
                isPlayingMusic={music.isPlaying}
              />
            )}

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
            {power === "off" ? (
              <button
                type="button"
                onClick={startBoot}
                aria-label="Power on Pocket Garden"
                className="relative z-10 flex flex-1 flex-col items-center justify-center gap-4 bg-[#050309]"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[#D3C2EE] shadow-[0_0_18px_6px_rgba(169,146,210,0.55)]" style={{ animation: "powerDot 900ms ease-out both" }} />
                <span className="font-vt text-[15px] tracking-wide text-[#A992D2]/80">tap to power on</span>
              </button>
            ) : (
            <div
              key={locked ? "lock" : "unlocked"}
              inert={power === "booting"}
              className={`app-screen relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden ${locked ? "app-open-lock" : "app-open-home"}`}
            >
              {locked && passcodeOpen ? (
                <PasscodeEntry
                  title="Enter passcode"
                  subtitle="Unlock this phone"
                  verify={async (code) => ((await verifyPasscode(code)) ? null : "Incorrect passcode")}
                  onSuccess={completeUnlock}
                  onCancel={() => setPasscodeOpen(false)}
                />
              ) : locked ? (
                <LockScreen
                  greeting={settings.lockGreeting}
                  onUpdateGreeting={(lockGreeting) => updateSettings({ lockGreeting })}
                  onUnlock={requestUnlock}
                  nowPlaying={nowPlayingSummary}
                />
              ) : (
                <div ref={stageRef} className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                  {/* Home Screen stays underneath while an app opens or closes, so the app appears to grow out of its icon. */}
                  {(activeApp === "home" || launch !== null) && (
                    <div
                      ref={homeRef}
                      inert={launch?.kind === "open"}
                      className="absolute inset-0 flex min-h-0 flex-col"
                    >
                      <HomeScreen
                        onOpenApp={(id, origin) => navigate(id, origin)}
                        onLockPhone={() => setLocked(true)}
                        memoriesCount={memoriesCount}
                        secretLetterUnlocked={lettersState.secretUnlocked}
                        nowPlaying={nowPlayingSummary}
                      />
                    </div>
                  )}

                  {displayApp !== "home" && (
                    <div
                      key={displayApp}
                      ref={layerRef}
                      inert={launch?.kind === "close"}
                      className="absolute inset-0 z-10 flex min-h-0 flex-col overflow-hidden bg-[#0B0814]"
                    >
                      {renderApp(displayApp)}
                      {launch?.kind === "open" && launch.app === displayApp && (
                        <LaunchVeil
                          kind={LAUNCH_SPECS[launch.app].veil}
                          duration={LAUNCH_SPECS[launch.app].duration}
                          accent={LAUNCH_SPECS[launch.app].accent}
                        />
                      )}
                    </div>
                  )}

                  {recentsOpen && (
                    <RecentApps
                      apps={recents}
                      current={activeApp}
                      onPick={(app, origin) => switchFromRecents(app, origin)}
                      onClose={removeRecent}
                      onHome={goHome}
                      onDismiss={() => setRecentsOpen(false)}
                    />
                  )}
                </div>
              )}
            </div>
            )}

            {/* Incoming message banner: quiet, and held back while she is typing a reply */}
            {power === "on" && !locked && mtu.arrival && !(activeApp === "messages" && (messageComposing || messageThreadOpen)) && (
              <IncomingBanner
                key={mtu.arrival.key}
                message={{ key: mtu.arrival.key, text: mtu.arrival.message.text }}
                onOpen={() => {
                  mtu.dismissArrival();
                  navigate("messages");
                }}
                onDismiss={mtu.dismissArrival}
              />
            )}

            {/* Quick Settings: pull down from the top edge when unlocked */}
            {power === "on" && !locked && (
              <>
                <QuickSettingsPull onDrag={setQsDrag} onOpen={() => setQsOpen(true)} />
                <QuickSettings
                  open={qsOpen}
                  drag={qsDrag}
                  onDrag={setQsDrag}
                  onClose={() => setQsOpen(false)}
                  soundOn={settings.soundEnabled}
                  onToggleSound={toggleSound}
                  startupAnimation={settings.startupAnimation}
                  onToggleStartup={() => updateSettings({ startupAnimation: !settings.startupAnimation })}
                  doNotDisturb={settings.doNotDisturb}
                  onToggleDnd={() => updateSettings({ doNotDisturb: !settings.doNotDisturb })}
                  reduceMotion={settings.reduceMotion}
                  onToggleReduceMotion={() => updateSettings({ reduceMotion: !settings.reduceMotion })}
                  letterNotice={settings.letterNoticeCleared ? null : LOCK_NOTIFICATION}
                  onClearLetterNotice={() => updateSettings({ letterNoticeCleared: true })}
                  onOpenApp={(id) => {
                    setQsOpen(false);
                    setQsDrag(null);
                    navigate(id);
                  }}
                  onRestart={startBoot}
                  onShutDown={shutDown}
                />
              </>
            )}

            {/* Cinematic power-on: shown on load and on Restart, never when switching apps */}
            {power === "booting" && (
              <PowerOn
                greeting={settings.lockGreeting}
                soundOn={settings.soundEnabled && !settings.doNotDisturb}
                tasks={bootTasks}
                onDone={() => setPower("on")}
              />
            )}

            {/* Realistic Bottom Smartphone Home Gesture Bar */}
            {power === "on" && (
            <div className="relative z-40 flex h-6 shrink-0 items-center justify-center bg-transparent pb-1">
              <button
                type="button"
                onPointerDown={homeBarPointerDown}
                onPointerMove={homeBarSwipe.onPointerMove}
                onPointerUp={(e) => {
                  clearHold();
                  homeBarSwipe.onPointerUp(e);
                }}
                onPointerCancel={(e) => {
                  clearHold();
                  homeBarSwipe.onPointerCancel(e);
                }}
                onClick={() => {
                  // A drag or a completed hold is not a tap.
                  if (holdFired.current || movedRef.current) return;
                  handleHomeBar();
                }}
                aria-label={locked ? "Unlock phone" : "Return to Home Screen. Hold for recent apps"}
                title={locked ? "Unlock" : "Home. Hold for recent apps"}
                className="group flex h-5 w-36 touch-none items-center justify-center focus:outline-none"
              >
                <span className="block h-[4px] w-28 rounded-full bg-[#F5EFFC]/55 transition-all duration-200 group-hover:w-32 group-hover:bg-[#E8B4CB] group-active:scale-95" />
              </button>
            </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
