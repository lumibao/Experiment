import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX, X } from "lucide-react";

interface VideoPlayerProps {
  src: string;
  title: string;
  onClose: () => void;
  /** Lets the parent know the player is closing, so it can restore its own controls. */
  onRequestClose?: () => void;
}

const CONTROLS_HIDE_MS = 2600;
const OPEN_MS = 1100;

/** Pixel squares for the opening curtain. Each cell fades out in order of its distance from the centre. */
function buildCurtain(cols: number, rows: number) {
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;
  const cells: Array<{ key: string; delay: number }> = [];
  let maxDist = 0;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d = Math.hypot(x - cx, (y - cy) * 1.6);
      maxDist = Math.max(maxDist, d);
      cells.push({ key: `${x}-${y}`, delay: d });
    }
  }
  return cells.map((c) => ({ key: c.key, delay: (c.delay / maxDist) * 0.5 }));
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function VideoPlayer({ src, title, onClose, onRequestClose }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<number | null>(null);
  const [opened, setOpened] = useState(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [controlsOn, setControlsOn] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const curtain = useMemo(() => buildCurtain(10, 16), []);

  // The opening curtain lifts after a moment, whether or not the video has finished loading.
  useEffect(() => {
    const t = window.setTimeout(() => setOpened(true), OPEN_MS);
    return () => window.clearTimeout(t);
  }, []);

  // Controls hide while playing, and come back on tap or pause.
  const showControls = (keepAlive = false) => {
    setControlsOn(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    if (!keepAlive) {
      hideTimer.current = window.setTimeout(() => {
        if (videoRef.current && !videoRef.current.paused) setControlsOn(false);
      }, CONTROLS_HIDE_MS);
    }
  };

  useEffect(() => {
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, []);

  // Keyboard: space to play/pause, arrows to seek, Escape to close.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const v = videoRef.current;
      if (!v) return;
      if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowRight") {
        skip(10);
      } else if (e.key === "ArrowLeft") {
        skip(-10);
      } else if (e.key === "Escape") {
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => {
    const v = videoRef.current;
    if (v) {
      v.pause();
    }
    onRequestClose?.();
    onClose();
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v || error) return;
    if (ended) {
      v.currentTime = 0;
      setEnded(false);
    }
    if (v.paused) {
      v.play().catch(() => setError("This video couldn't start. Tap play again."));
      showControls();
    } else {
      v.pause();
      showControls(true);
    }
  };

  const skip = (seconds: number) => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.duration)) return;
    v.currentTime = Math.min(Math.max(0, v.currentTime + seconds), v.duration);
    showControls();
  };

  const seekTo = (t: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = t;
    setCurrent(t);
    showControls(true);
  };

  const changeVolume = (value: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = value;
    v.muted = value === 0;
    setVolume(value);
    setMuted(value === 0);
    showControls();
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    showControls();
  };

  const goFullscreen = () => {
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!v) return;
    try {
      if (v.requestFullscreen) {
        v.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
      } else if (v.webkitEnterFullscreen) {
        // iPhone Safari plays fullscreen in its own player.
        v.webkitEnterFullscreen();
      } else {
        setError("Full screen isn't available in this browser.");
      }
    } catch {
      setError("Full screen isn't available in this browser.");
    }
  };

  const replay = () => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    setEnded(false);
    v.play().catch(() => setError("Tap play to watch again."));
  };

  const progressPct = duration > 0 ? (current / duration) * 100 : 0;

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-[#05030A]" role="dialog" aria-modal="true" aria-label={`Video: ${title}`}>
      {/* Top bar */}
      <div className="relative z-10 flex shrink-0 items-center justify-between px-3 pb-2 pt-3">
        <span className="font-pixel text-[7px] tracking-widest text-[#E8B4CB]">VIDEO</span>
        <button
          type="button"
          onClick={close}
          aria-label="Close video"
          className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-[#FBF7FE] transition hover:bg-white/20 active:scale-90"
        >
          <X size={18} />
        </button>
      </div>

      {/* Video stage with a pixel frame */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3" onClick={() => showControls()}>
        <div className="relative w-full overflow-hidden bg-black" style={{ boxShadow: "0 0 0 3px #1B1230, 0 0 0 6px #5D418A, 0 0 0 7px #E8B4CB66" }}>
          <video
            ref={videoRef}
            src={src}
            playsInline
            preload="auto"
            className="block max-h-[70dvh] w-full bg-black object-contain"
            onLoadedMetadata={(e) => {
              setDuration(e.currentTarget.duration || 0);
              setVolume(e.currentTarget.volume);
            }}
            onCanPlay={() => setReady(true)}
            onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
            onPlay={() => {
              setPlaying(true);
              setEnded(false);
              showControls();
            }}
            onPause={() => {
              setPlaying(false);
              showControls(true);
            }}
            onEnded={() => {
              setEnded(true);
              setPlaying(false);
              showControls(true);
            }}
            onError={() =>
              setError("This video can't play on this device. Try a MP4 copy, or open it in another player.")
            }
          />

          {/* Pixel loader while the video buffers */}
          {!ready && !error && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/60" aria-live="polite">
              <div className="grid grid-cols-3 gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <span
                    key={i}
                    className="anim-pixel-blink block h-2.5 w-2.5 bg-[#E8B4CB]"
                    style={{ animationDelay: `${(i * 0.09).toFixed(2)}s` }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Big centre control (play, pause, replay) */}
          {!error && ready && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (ended) replay();
                else togglePlay();
              }}
              aria-label={ended ? "Replay video" : playing ? "Pause video" : "Play video"}
              className={`absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-[#E8B4CB]/50 bg-[#120A22]/70 text-[#FBF7FE] backdrop-blur transition duration-300 active:scale-90 ${
                controlsOn || !playing || ended ? "opacity-100" : "opacity-0"
              }`}
            >
              {ended ? <RotateCcw size={26} /> : playing ? <Pause size={26} /> : <Play size={26} className="ml-1 anim-pixel-play" />}
            </button>
          )}

          {/* Pixel curtain that dissolves when the video opens */}
          {!opened && (
            <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: "repeat(10, 1fr)", gridTemplateRows: "repeat(16, 1fr)" }}>
              {curtain.map((cell) => (
                <span
                  key={cell.key}
                  className="anim-pixel-dissolve bg-[#120A22]"
                  style={{ animationDelay: `${cell.delay.toFixed(3)}s` }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div role="alert" className="mx-4 mt-3 rounded-xl border border-[#E8B4CB]/40 bg-[#3B1E38]/85 px-3 py-2 text-[12px] leading-snug text-[#FCEBF4]">
          {error}
        </div>
      )}

      {/* Controls */}
      <div
        className={`relative z-10 shrink-0 space-y-3 px-4 pb-4 pt-3 transition-opacity duration-300 ${
          controlsOn || !playing ? "opacity-100" : "opacity-0"
        }`}
        onPointerDown={() => showControls(!playing)}
      >
        {/* Progress */}
        <div>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(current, duration || 0)}
            disabled={!duration || !!error}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="Video progress"
            className="pg-slider w-full disabled:opacity-40"
            style={{ background: `linear-gradient(90deg, #E8B4CB ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%)` }}
          />
          <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[#C6B3D8]">
            <span>{formatTime(current)}</span>
            <span>{duration ? formatTime(duration) : "--:--"}</span>
          </div>
        </div>

        {/* Transport */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => skip(-10)}
              disabled={!duration || !!error}
              aria-label="Back 10 seconds"
              className="grid h-10 w-10 place-items-center rounded-full bg-white/8 text-[#FBF7FE] transition hover:bg-white/15 active:scale-90 disabled:opacity-40"
            >
              <SkipBack size={17} />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              disabled={!ready || !!error}
              aria-label={ended ? "Replay video" : playing ? "Pause" : "Play"}
              className="grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-[#A992D2] via-[#C98AA6] to-[#7289B8] text-[#140B24] shadow-[0_6px_20px_rgba(201,138,166,0.4)] transition active:scale-90 disabled:opacity-40"
            >
              {ended ? <RotateCcw size={20} /> : playing ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => skip(10)}
              disabled={!duration || !!error}
              aria-label="Forward 10 seconds"
              className="grid h-10 w-10 place-items-center rounded-full bg-white/8 text-[#FBF7FE] transition hover:bg-white/15 active:scale-90 disabled:opacity-40"
            >
              <SkipForward size={17} />
            </button>
          </div>

          <button
            type="button"
            onClick={goFullscreen}
            disabled={!ready || !!error}
            aria-label="Full screen"
            className="grid h-10 w-10 place-items-center rounded-full bg-white/8 text-[#FBF7FE] transition hover:bg-white/15 active:scale-90 disabled:opacity-40"
          >
            <Maximize size={16} />
          </button>
        </div>

        {/* Volume */}
        <div className="flex items-center gap-2.5 rounded-2xl bg-white/5 px-3 py-2">
          <button
            type="button"
            onClick={toggleMute}
            disabled={!!error}
            aria-label={muted ? "Unmute" : "Mute"}
            className="text-[#D3C2EE] hover:text-white disabled:opacity-40"
          >
            {muted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={muted ? 0 : volume}
            onChange={(e) => changeVolume(Number(e.target.value))}
            disabled={!!error}
            aria-label="Video volume"
            className="pg-slider flex-1 disabled:opacity-40"
          />
        </div>
      </div>
    </div>
  );
}
