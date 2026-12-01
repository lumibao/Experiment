import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ImagePlus, Loader2, RotateCcw, Sparkles, AlertCircle, X } from "lucide-react";
import {
  DEFAULT_FLOWER_URL,
  MYSTERY_MAIN_MESSAGE,
  MYSTERY_SECRET_MESSAGE,
} from "../types";
import { deleteMysteryFlower, getMysteryFlower, saveMysteryFlower } from "../storage";
import { PixelHeart, PixelStar, PixelTulip } from "../components/PixelArt";
import { sound } from "../sound";

interface MysteryGardenAppProps {
  onBack: () => void;
}

const GARDEN_PARTICLES = [
  { x: 10, y: 22, delay: 0.2, dur: 7.2, color: "#E8B4CB" },
  { x: 86, y: 18, delay: 1.5, dur: 8.1, color: "#D3C2EE" },
  { x: 18, y: 58, delay: 2.8, dur: 6.9, color: "#9CB2DE" },
  { x: 82, y: 52, delay: 0.9, dur: 7.8, color: "#E8B4CB" },
  { x: 48, y: 14, delay: 3.4, dur: 8.5, color: "#F3E6C8" },
  { x: 28, y: 82, delay: 1.9, dur: 7.5, color: "#A992D2" },
  { x: 74, y: 84, delay: 2.3, dur: 8.8, color: "#E8B4CB" },
];

export function MysteryGardenApp({ onBack }: MysteryGardenAppProps) {
  const [flowerUrl, setFlowerUrl] = useState<string>(DEFAULT_FLOWER_URL);
  const [isCustomFlower, setIsCustomFlower] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [secretRevealed, setSecretRevealed] = useState(false);
  const [bloomPulse, setBloomPulse] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const secretCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const stored = await getMysteryFlower();
        if (cancelled) return;
        if (stored) {
          const url = URL.createObjectURL(stored.blob);
          objectUrlRef.current = url;
          setFlowerUrl(url);
          setIsCustomFlower(true);
        } else {
          setFlowerUrl(DEFAULT_FLOWER_URL);
          setIsCustomFlower(false);
        }
      } catch {
        setFlowerUrl(DEFAULT_FLOWER_URL);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const handleFlowerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file (JPG, PNG, or WEBP) for your flower.");
      return;
    }

    setUploading(true);
    setError(null);
    try {
      await saveMysteryFlower(file);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(file);
      objectUrlRef.current = nextUrl;
      setFlowerUrl(nextUrl);
      setIsCustomFlower(true);
      sound.unlock();
    } catch {
      setError("Could not save your flower image locally. Please try a smaller image.");
    } finally {
      setUploading(false);
    }
  };

  const resetDefaultFlower = async () => {
    try {
      await deleteMysteryFlower();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setFlowerUrl(DEFAULT_FLOWER_URL);
      setIsCustomFlower(false);
      sound.tap();
    } catch {
      setError("Could not reset flower image.");
    }
  };

  const handleFlowerClick = () => {
    sound.flowerBloom();
    setBloomPulse((p) => p + 1);
    if (!secretRevealed) {
      setSecretRevealed(true);
      setTimeout(() => {
        secretCardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 140);
    }
  };

  return (
    <div
      className="anim-app-open relative flex h-full min-h-0 flex-col overflow-hidden"
      style={{
        background:
          "radial-gradient(circle at 50% 24%, rgba(114, 80, 168, 0.36) 0%, rgba(28, 19, 52, 0.92) 48%, #090612 100%)",
      }}
    >
      {/* Hidden Upload Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFlowerUpload}
        className="hidden"
        aria-label="Upload your own flower image"
      />

      {/* Ambient Subtle Pixel Particles & Soft Twilight Lighting */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute left-1/2 top-[16%] h-64 w-64 -translate-x-1/2 rounded-full blur-3xl transition-opacity duration-700"
          style={{
            background:
              "radial-gradient(circle, rgba(169,146,210,0.42) 0%, rgba(232,180,203,0.2) 48%, transparent 74%)",
            opacity: secretRevealed ? 0.95 : 0.52,
          }}
        />
        <div
          className="absolute -left-10 bottom-[22%] h-44 w-44 rounded-full blur-3xl opacity-35"
          style={{ background: "radial-gradient(circle, #6E85B7 0%, transparent 72%)" }}
        />

        {GARDEN_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="anim-particle absolute h-1 w-1"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              backgroundColor: p.color,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.dur}s`,
              boxShadow: `0 0 8px ${p.color}`,
            }}
          />
        ))}

        <span className="anim-twinkle absolute left-[12%] top-[16%]">
          <PixelStar size={11} color="#D3C2EE" />
        </span>
        <span className="anim-twinkle absolute right-[13%] top-[21%]" style={{ animationDelay: "1.1s" }}>
          <PixelStar size={12} color="#E8B4CB" />
        </span>
        <span className="anim-twinkle absolute right-[10%] bottom-[16%]" style={{ animationDelay: "2s" }}>
          <PixelStar size={10} color="#9CB2DE" />
        </span>
      </div>

      {/* App Header */}
      <header className="glass-soft relative z-20 flex shrink-0 items-center justify-between border-x-0 border-t-0 px-3 py-2.5">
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

        <div className="text-center">
          <h2 className="font-pixel text-[8.5px] tracking-wider text-[#FBF7FE]">MYSTERY GARDEN</h2>
          <p className="font-vt text-[14px] leading-none text-[#E8B4CB]">
            {secretRevealed ? "✦ secret bloomed" : "a quiet purple bloom"}
          </p>
        </div>

        <div className="flex items-center gap-1">
          {isCustomFlower && (
            <button
              type="button"
              onClick={resetDefaultFlower}
              aria-label="Reset to default purple tulip image"
              title="Use default tulip"
              className="grid h-8 w-8 place-items-center rounded-xl bg-white/8 text-[#C6B3D8] transition hover:bg-white/15"
            >
              <RotateCcw size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            aria-label="Upload your own flower photo"
            className="flex items-center gap-1 rounded-xl border border-[#E8B4CB]/35 bg-[#332252]/90 px-2.5 py-1.5 text-[11px] font-semibold text-[#FBF7FE] transition hover:bg-[#462F70] active:scale-95"
          >
            {uploading ? (
              <Loader2 size={12} className="animate-spin text-[#E8B4CB]" />
            ) : (
              <ImagePlus size={13} className="text-[#E8B4CB]" />
            )}
            <span>Flower</span>
          </button>
        </div>
      </header>

      {/* Error Banner */}
      {error && (
        <div className="relative z-20 mx-3 mt-2 flex items-center gap-2 rounded-xl border border-[#E8B4CB]/40 bg-[#3B1E38]/90 px-3 py-2 text-[11px] text-[#FCEBF4]">
          <AlertCircle size={14} className="shrink-0 text-[#E8B4CB]" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
            <X size={13} />
          </button>
        </div>
      )}

      {/* Scrollable Garden Experience */}
      <div className="no-scrollbar relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-4">
        {/* 1. Still Clickable Purple Flower Stage — COMPLETELY UNOBSTRUCTED */}
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={handleFlowerClick}
            aria-label={
              secretRevealed
                ? "Purple tulip — tap to shimmer the secret glow again"
                : "Purple tulip — tap to reveal the secret message"
            }
            className="group relative flex flex-col items-center focus:outline-none"
          >
            {/* Delicate nocturnal frame preserving natural image proportions */}
            <div
              className={`relative overflow-hidden rounded-[26px] border p-1.5 transition-all duration-700 ${
                secretRevealed
                  ? "anim-flower-halo border-[#E8B4CB]/60 bg-[#261842]/75"
                  : "border-[#D3C2EE]/28 bg-[#18102C]/65 shadow-[0_14px_38px_rgba(4,2,12,0.65)] group-hover:border-[#E8B4CB]/50"
              }`}
            >
              {loading ? (
                <div className="grid h-56 w-52 place-items-center">
                  <Loader2 size={22} className="animate-spin text-[#E8B4CB]" />
                </div>
              ) : (
                <img
                  src={flowerUrl}
                  alt="Purple tulips kept inside Pocket Garden"
                  className="block max-h-[265px] w-auto max-w-[265px] rounded-[20px] object-contain transition-transform duration-500 group-active:scale-[0.98]"
                />
              )}

              {/* Tiny decorative pixel accents at frame corners (never overlapping center flower) */}
              <span className="pointer-events-none absolute left-2.5 top-2.5 opacity-85">
                <PixelStar size={11} color="#F3E6C8" />
              </span>
              <span className="pointer-events-none absolute bottom-2.5 right-2.5 opacity-85">
                <PixelTulip size={12} petal="#C6A6F2" highlight="#F2C6DC" />
              </span>
            </div>

            {/* Sparkle pulse when flower is tapped */}
            {bloomPulse > 0 && (
              <span
                key={bloomPulse}
                className="anim-burst pointer-events-none absolute left-1/2 top-1/2 z-20"
                aria-hidden="true"
              >
                <PixelStar size={24} color="#FFF3CE" />
              </span>
            )}

            {/* Gentle tap prompt underneath flower */}
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#D3C2EE]/20 bg-[#1B1231]/70 px-3.5 py-1 font-vt text-[16px] tracking-wide text-[#E8B4CB] backdrop-blur-md transition group-hover:border-[#E8B4CB]/50">
              <Sparkles size={12} className="text-[#E8B4CB]" />
              <span>
                {secretRevealed
                  ? "the flower holds a secret for you ♡"
                  : "tap the purple flower gently"}
              </span>
            </span>
          </button>
        </div>

        {/* 2. Main Message — placed cleanly in the left-middle / lower-middle area, never covering the flower */}
        <section
          aria-label="Message from the garden"
          className="mt-5 mr-4 rounded-2xl rounded-tl-md border border-[#D3C2EE]/22 border-l-[3px] border-l-[#E8B4CB] bg-[#160F29]/72 p-4 backdrop-blur-md shadow-[0_10px_28px_rgba(6,3,16,0.45)]"
        >
          <p className="font-hand text-[21px] leading-[1.36] text-[#F7F1FA]">
            “{MYSTERY_MAIN_MESSAGE}”
          </p>
        </section>

        {/* 3. Secret Message — Smooth fade-in + small glowing effect once flower is clicked */}
        {secretRevealed && (
          <section
            ref={secretCardRef}
            aria-live="polite"
            aria-label="Revealed secret message"
            className="anim-fade-soft anim-secret-glow relative mt-4 ml-2 overflow-hidden rounded-3xl border border-[#E8B4CB]/55 bg-gradient-to-br from-[#2B1B4A]/88 via-[#21153B]/90 to-[#1A2142]/88 p-4 backdrop-blur-lg"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-pixel text-[7px] tracking-widest text-[#F3E6C8]">
                <PixelStar size={11} color="#F3E6C8" />
                SECRET MESSAGE
              </span>
              <PixelHeart size={13} color="#E8B4CB" />
            </div>

            <p className="font-hand text-[22px] leading-[1.35] text-[#FFF8FD] drop-shadow-[0_1px_8px_rgba(232,180,203,0.3)]">
              {MYSTERY_SECRET_MESSAGE}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
