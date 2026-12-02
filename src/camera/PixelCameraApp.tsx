import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, RefreshCw, RotateCcw, Timer, Zap, ZapOff, Image as ImageIcon } from "lucide-react";
import { importGalleryFiles } from "../gallery/media";
import { sound } from "../sound";
import { renderCameraEffect, type CameraMode } from "./pixelEffect";

interface PixelCameraAppProps {
  onBack: () => void;
  onOpenGallery: () => void;
}

type Facing = "environment" | "user";
type Status = "starting" | "live" | "denied" | "unavailable" | "error";

interface Review {
  mode: CameraMode;
  filteredUrl: string;
  filteredBlob: Blob;
  originalBlob: Blob | null;
  originalUrl: string | null;
}

const MODES: Array<{ id: CameraMode; label: string }> = [
  { id: "8bit", label: "8-BIT" },
  { id: "16bit", label: "16-BIT" },
  { id: "clean", label: "CLEAN" },
];

const PREVIEW_FPS: Record<CameraMode, number> = { "8bit": 24, "16bit": 15, clean: 24 };

function cameraErrorStatus(err: unknown): Status {
  const name = (err as { name?: string })?.name ?? "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "unavailable";
  return "error";
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't save the picture."))), "image/jpeg", 0.92);
  });
}

export function PixelCameraApp({ onBack, onOpenGallery }: PixelCameraAppProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastDrawRef = useRef(0);
  const savedRef = useRef(false);
  const liveRef = useRef(false);
  const reviewRef = useRef<Review | null>(null);
  const facingRef = useRef<Facing>("environment");

  const [status, setStatus] = useState<Status>("starting");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [facing, setFacing] = useState<Facing>("environment");
  const [mode, setMode] = useState<CameraMode>("8bit");
  const [timerSec, setTimerSec] = useState<0 | 3 | 5>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  const [keepOriginal, setKeepOriginal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const stopStream = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    liveRef.current = false;
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const startCamera = useCallback(
    async (nextFacing: Facing) => {
      stopStream();
      setStatus("starting");
      setErrorText(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("unavailable");
        setErrorText("This browser can't open the camera. Try Safari on iPhone 14.3 or later, or a current Chrome on Android.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.srcObject = stream;
        await video.play().catch(() => undefined);
        const track = stream.getVideoTracks()[0];
        const caps = (track?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
        setTorchSupported(!!caps.torch);
        liveRef.current = true;
        setStatus("live");
      } catch (err) {
        setStatus(cameraErrorStatus(err));
        setErrorText(
          cameraErrorStatus(err) === "denied"
            ? "Camera access is off for Pocket Garden."
            : cameraErrorStatus(err) === "unavailable"
              ? "No camera was found on this device."
              : "The camera couldn't start. Try again."
        );
      }
    },
    [stopStream]
  );

  // Open the camera on entry; stop when leaving or when the app goes to the background.
  useEffect(() => {
    void startCamera("environment");
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        stopStream();
      } else if (!reviewRef.current) {
        void startCamera(facingRef.current);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live preview loop with the chosen pixel effect.
  useEffect(() => {
    if (status !== "live") return;
    let running = true;
    const interval = 1000 / PREVIEW_FPS[mode];
    const tick = (now: number) => {
      if (!running) return;
      rafRef.current = requestAnimationFrame(tick);
      const video = videoRef.current;
      const canvas = previewRef.current;
      if (!video || !canvas || video.readyState < 2 || now - lastDrawRef.current < interval) return;
      lastDrawRef.current = now;
      renderCameraEffect(
        {
          source: video,
          sourceWidth: video.videoWidth,
          sourceHeight: video.videoHeight,
          mirror: facing === "user",
        },
        mode,
        canvas,
        mode === "clean" ? 1280 : 640
      );
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      running = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [status, mode, facing]);

  reviewRef.current = review;
  facingRef.current = facing;

  // Revoke preview URLs when the review changes or the app closes.
  useEffect(() => {
    return () => {
      if (review) {
        URL.revokeObjectURL(review.filteredUrl);
        if (review.originalUrl) URL.revokeObjectURL(review.originalUrl);
      }
    };
  }, [review]);

  const takePicture = async () => {
    const video = videoRef.current;
    if (!video || !liveRef.current || video.videoWidth === 0 || busy) return;
    setBusy(true);
    sound.tap();
    try {
      const mirror = facing === "user";
      // Full-resolution original (capped to keep files reasonable).
      const origW = Math.min(video.videoWidth, 1600);
      const origH = Math.round((origW / video.videoWidth) * video.videoHeight);
      const origCanvas = document.createElement("canvas");
      origCanvas.width = origW;
      origCanvas.height = origH;
      const octx = origCanvas.getContext("2d");
      if (!octx) throw new Error("This browser can't process the picture.");
      octx.save();
      if (mirror) {
        octx.translate(origW, 0);
        octx.scale(-1, 1);
      }
      octx.drawImage(video, 0, 0, origW, origH);
      octx.restore();
      const originalBlob = await canvasToBlob(origCanvas);

      // Pixel version of the same frame.
      const filteredCanvas = document.createElement("canvas");
      renderCameraEffect(
        { source: video, sourceWidth: video.videoWidth, sourceHeight: video.videoHeight, mirror },
        mode,
        filteredCanvas,
        mode === "clean" ? 1280 : 640
      );
      const filteredBlob = await canvasToBlob(filteredCanvas);

      stopStream();
      setStatus("starting");
      savedRef.current = false;
      setSaved(false);
      setSaveMessage(null);
      setReview({
        mode,
        filteredBlob,
        filteredUrl: URL.createObjectURL(filteredBlob),
        originalBlob,
        originalUrl: URL.createObjectURL(originalBlob),
      });
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : "The picture couldn't be taken. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const startCountdown = () => {
    if (timerSec === 0) {
      void takePicture();
      return;
    }
    let left = timerSec;
    setCountdown(left);
    const id = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        window.clearInterval(id);
        setCountdown(null);
        void takePicture();
      } else {
        setCountdown(left);
      }
    }, 1000);
  };

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn } as MediaTrackConstraintSet] });
      setTorchOn(!torchOn);
    } catch {
      setTorchSupported(false);
      setErrorText("The flash isn't available on this camera.");
    }
  };

  const switchCamera = () => {
    const next: Facing = facing === "environment" ? "user" : "environment";
    setFacing(next);
    void startCamera(next);
  };

  const retake = () => {
    if (review) {
      URL.revokeObjectURL(review.filteredUrl);
      if (review.originalUrl) URL.revokeObjectURL(review.originalUrl);
    }
    setReview(null);
    setErrorText(null);
    void startCamera(facing);
  };

  const save = async () => {
    if (!review || savedRef.current || saving) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const stamp = Date.now();
      const files = [
        new File([review.filteredBlob], `pixel-camera-${stamp}-${review.mode}.jpg`, { type: "image/jpeg", lastModified: stamp }),
      ];
      if (keepOriginal && review.originalBlob) {
        files.push(new File([review.originalBlob], `pixel-camera-${stamp}-original.jpg`, { type: "image/jpeg", lastModified: stamp }));
      }
      const summary = await importGalleryFiles(files);
      if (summary.added > 0) {
        savedRef.current = true;
        setSaved(true);
        sound.envelopeOpen();
        setSaveMessage(
          summary.failed.length > 0
            ? `Saved ${summary.added}. ${summary.failed[0].reason}`
            : "Saved to your Gallery."
        );
      } else if (summary.failed.length > 0) {
        setSaveMessage(summary.failed[0].reason);
      } else {
        setSaveMessage("This picture is already saved.");
      }
    } catch {
      setSaveMessage("Couldn't save. Your phone may be out of storage. Free some space and try again.");
    } finally {
      setSaving(false);
    }
  };

  const cameraPermissionHelp = (
    <div role="alert" className="mx-6 rounded-2xl border border-[#E8B4CB]/40 bg-[#2B1830]/90 p-4 text-left text-[12.5px] leading-relaxed text-[#FCEBF4]">
      <p className="font-hand text-[21px] leading-tight text-[#FFF8FD]">Camera access is off.</p>
      <p className="mt-2">
        <strong>Android:</strong> Settings → Apps → Pocket Garden → Permissions → Camera → Allow.
      </p>
      <p className="mt-1.5">
        <strong>iPhone:</strong> Settings → Safari (or Pocket Garden) → Camera → Allow, then reopen Pocket Garden.
      </p>
      <button
        type="button"
        onClick={() => void startCamera(facing)}
        className="mt-3 w-full rounded-xl bg-gradient-to-r from-[#6E55A0] to-[#5D418A] py-2 text-[13px] font-semibold text-white transition active:scale-95"
      >
        Try again
      </button>
    </div>
  );

  return (
    <div className="anim-app-open relative flex h-full min-h-0 flex-col overflow-hidden bg-[#05030A]">
      {/* Header */}
      <header className="relative z-20 flex shrink-0 items-center justify-between px-2.5 pb-1.5 pt-2.5">
        <button
          type="button"
          onClick={() => {
            stopStream();
            sound.tap();
            onBack();
          }}
          aria-label="Back to Home Screen"
          className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-medium text-[#D3C2EE] transition hover:bg-white/10 active:scale-95"
        >
          <ChevronLeft size={16} />
          <span>Home</span>
        </button>
        <h2 className="font-pixel text-[8px] tracking-wider text-[#FBF7FE]">PIXEL CAMERA</h2>
        <div className="flex items-center gap-1.5">
          {!review && torchSupported && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-label={torchOn ? "Turn flash off" : "Turn flash on"}
              aria-pressed={torchOn}
              className={`grid h-9 w-9 place-items-center rounded-full transition active:scale-90 ${torchOn ? "bg-[#F3E6C8] text-[#24153B]" : "bg-white/10 text-[#FBF7FE]"}`}
            >
              {torchOn ? <Zap size={16} /> : <ZapOff size={16} />}
            </button>
          )}
          {!review && (
            <button
              type="button"
              onClick={() => setTimerSec((t) => (t === 0 ? 3 : t === 3 ? 5 : 0))}
              aria-label={`Timer: ${timerSec === 0 ? "off" : `${timerSec} seconds`}. Change timer`}
              className="flex h-9 items-center gap-1 rounded-full bg-white/10 px-2.5 text-[#FBF7FE] transition active:scale-90"
            >
              <Timer size={14} />
              <span className="font-vt text-[16px] leading-none">{timerSec === 0 ? "off" : `${timerSec}s`}</span>
            </button>
          )}
        </div>
      </header>

      {/* Preview or review */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-3">
        {!review ? (
          <>
            <video ref={videoRef} playsInline muted autoPlay className="pointer-events-none absolute h-px w-px opacity-0" aria-hidden="true" />
            <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[22px] bg-black ring-1 ring-[#E8B4CB]/30">
              <canvas
                ref={previewRef}
                role="img"
                aria-label="Live camera preview with the pixel effect"
                className={`max-h-full max-w-full object-contain ${status === "live" ? "opacity-100" : "opacity-0"} transition-opacity duration-300`}
                style={{ imageRendering: "pixelated" }}
              />
              {status !== "live" && (
                <div className="absolute inset-0 grid place-items-center p-2">
                  {status === "starting" && <p className="font-vt text-[20px] text-[#D3C2EE] animate-pulse">starting the camera…</p>}
                  {status === "denied" && cameraPermissionHelp}
                  {(status === "unavailable" || status === "error") && (
                    <div role="alert" className="max-w-[300px] rounded-2xl border border-[#E8B4CB]/40 bg-[#2B1830]/90 p-4 text-center text-[12.5px] text-[#FCEBF4]">
                      <p>{errorText}</p>
                      <button
                        type="button"
                        onClick={() => void startCamera(facing)}
                        className="mt-3 rounded-xl bg-white/10 px-4 py-2 text-[13px] text-white transition active:scale-95"
                      >
                        Try again
                      </button>
                    </div>
                  )}
                </div>
              )}
              {countdown !== null && (
                <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/35">
                  <span key={countdown} className="anim-burst font-pixel text-[54px] text-[#F3E6C8] [text-shadow:3px_3px_0_#24153B]">
                    {countdown}
                  </span>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[22px] bg-black ring-1 ring-[#E8B4CB]/30">
            <img src={review.filteredUrl} alt="Your pixel photo" className="max-h-full max-w-full object-contain" style={{ imageRendering: "pixelated" }} />
          </div>
        )}
      </div>

      {/* Messages */}
      {errorText && status === "live" && (
        <p role="alert" className="mx-4 mt-2 rounded-xl bg-[#3B1E38]/85 px-3 py-1.5 text-center text-[12px] text-[#FCEBF4]">
          {errorText}
        </p>
      )}
      {saveMessage && (
        <p role="status" className="mx-4 mt-2 text-center text-[12.5px] text-[#F3E6C8]">
          {saveMessage}
        </p>
      )}

      {/* Controls */}
      {!review ? (
        <div className="relative z-20 shrink-0 space-y-3 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3">
          <div role="radiogroup" aria-label="Filter" className="flex justify-center gap-2">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={mode === m.id}
                onClick={() => {
                  sound.tap();
                  setMode(m.id);
                }}
                className={`rounded-full px-3.5 py-1.5 font-pixel text-[8px] tracking-wider transition active:scale-95 ${
                  mode === m.id ? "bg-gradient-to-r from-[#A992D2] to-[#E8B4CB] text-[#24153B]" : "bg-white/10 text-[#D3C2EE]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-around">
            <button
              type="button"
              onClick={switchCamera}
              disabled={status !== "live" && status !== "starting"}
              aria-label="Switch front and rear camera"
              className="grid h-12 w-12 place-items-center rounded-full bg-white/10 text-[#FBF7FE] transition active:scale-90 disabled:opacity-40"
            >
              <RefreshCw size={18} />
            </button>
            <button
              type="button"
              onClick={startCountdown}
              disabled={status !== "live" || busy || countdown !== null}
              aria-label="Take picture"
              className="grid h-[72px] w-[72px] place-items-center rounded-full border-[4px] border-[#F3E6C8] bg-gradient-to-br from-[#E8B4CB] to-[#A992D2] shadow-[0_0_24px_rgba(232,180,203,0.45)] transition active:scale-90 disabled:opacity-40"
            >
              <span className="block h-[52px] w-[52px] rounded-full border-2 border-[#24153B]/30" />
            </button>
            <button
              type="button"
              onClick={onOpenGallery}
              aria-label="Open Gallery"
              className="grid h-12 w-12 place-items-center rounded-full bg-white/5 text-[#D3C2EE] transition active:scale-90"
            >
              <ImageIcon size={18} />
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-20 shrink-0 space-y-3 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3">
          <label className="flex items-center justify-center gap-2 text-[12.5px] text-[#D3C2EE]">
            <input
              type="checkbox"
              checked={keepOriginal}
              onChange={(e) => setKeepOriginal(e.target.checked)}
              disabled={!review.originalBlob || saved}
              className="h-4 w-4 accent-[#E8B4CB]"
            />
            Keep the original picture too
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={retake}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 py-3 text-[13px] font-semibold text-[#FBF7FE] transition active:scale-95"
            >
              <RotateCcw size={15} />
              Retake
            </button>
            {saved ? (
              <button
                type="button"
                onClick={onOpenGallery}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#6E55A0] to-[#5D418A] py-3 text-[13px] font-semibold text-white transition active:scale-95"
              >
                <ImageIcon size={15} />
                Open Gallery
              </button>
            ) : (
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#A992D2] to-[#E8B4CB] py-3 text-[13px] font-semibold text-[#24153B] transition active:scale-95 disabled:opacity-60"
              >
                <Check size={15} />
                {saving ? "Saving…" : "Save"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Countdown ticks use this hidden status for screen readers */}
      <span className="sr-only" aria-live="assertive">
        {countdown !== null ? `${countdown}` : ""}
      </span>
    </div>
  );
}
