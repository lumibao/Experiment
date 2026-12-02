import { ChevronLeft, ExternalLink } from "lucide-react";
import { PixelYouTubeIcon } from "../components/PixelArt";
import { sound } from "../sound";

/** The Short is played with YouTube's official embed player. Nothing is downloaded or re-hosted. */
const SHORT_ID = "b8iwbbLHA7I";
const SHORT_URL = `https://www.youtube.com/shorts/${SHORT_ID}`;
const EMBED_URL = `https://www.youtube.com/embed/${SHORT_ID}?playsinline=1&rel=0`;
const CHANNEL_NAME = "LumibaoPH";
const CHANNEL_URL = "https://www.youtube.com/@lumibaoBG";
const SHORT_TITLE = "December 2, 2026";

interface YouTubeAppProps {
  onBack: () => void;
}

export function YouTubeApp({ onBack }: YouTubeAppProps) {
  return (
    <div className="anim-app-open flex h-full min-h-0 flex-col bg-gradient-to-b from-[#140D25] via-[#201638] to-[#0E0A1B]">
      <header className="glass-soft flex shrink-0 items-center justify-between border-x-0 border-t-0 px-3 py-2.5">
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
        <div className="flex items-center gap-2">
          <PixelYouTubeIcon size={20} />
          <h2 className="font-pixel text-[9px] tracking-wider text-[#FBF7FE]">YOUTUBE</h2>
        </div>
        <span className="w-[58px]" aria-hidden="true" />
      </header>

      <div className="no-scrollbar flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto overscroll-contain p-4">
        {/* Official YouTube player in a phone-shaped frame. Width follows the screen height so the whole Short fits. */}
        <div
          className="anim-fade-soft relative mx-auto overflow-hidden rounded-[18px] border-2 border-[#E8B4CB]/50 bg-black shadow-[0_0_0_3px_#08060F,0_0_0_5px_#6E55A0,0_18px_40px_rgba(0,0,0,0.55)]"
          style={{ width: "min(300px, calc(62dvh * 9 / 16))", aspectRatio: "9 / 16" }}
        >
          <iframe
            src={EMBED_URL}
            title={`YouTube Short: ${SHORT_TITLE}`}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>

        <div className="glass-panel w-full max-w-[340px] rounded-2xl p-3.5 text-center">
          <p className="font-hand text-[22px] leading-tight text-[#FBF7FE]">{SHORT_TITLE}</p>
          <p className="mt-0.5 text-[11.5px] text-[#C6B3D8]/85">by {CHANNEL_NAME} on YouTube</p>
          <div className="mt-3 grid grid-cols-1 gap-2">
            <a
              href={SHORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#6E55A0] to-[#5D418A] px-4 py-2 text-[12.5px] font-semibold text-white transition active:scale-95"
            >
              <ExternalLink size={13} /> Watch on YouTube
            </a>
            <a
              href={CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 px-4 py-2 text-[12.5px] font-semibold text-[#FBF7FE] transition active:scale-95"
            >
              <ExternalLink size={13} /> Open {CHANNEL_NAME}'s channel
            </a>
          </div>
          <p className="mt-2.5 text-[10.5px] text-[#8E80A8]">Plays with YouTube's official player.</p>
        </div>
      </div>
    </div>
  );
}
