import { useEffect } from "react";
import { SENDER } from "./script";

interface BannerProps {
  message: { key: number; text: string };
  onOpen: () => void;
  onDismiss: () => void;
}

/** A subtle banner at the top of the screen. It slides in, then leaves on its own. */
export function IncomingBanner({ message, onOpen, onDismiss }: BannerProps) {
  useEffect(() => {
    const t = window.setTimeout(onDismiss, 4500);
    return () => window.clearTimeout(t);
  }, [message.key, onDismiss]);

  return (
    <button
      key={message.key}
      type="button"
      onClick={onOpen}
      aria-label={`New message from ${SENDER.name}`}
      className="incoming-banner absolute left-2 right-2 top-2 z-40 flex items-center gap-2.5 rounded-[16px] border border-white/15 bg-[#1B1231]/95 px-3 py-2.5 text-left shadow-[0_10px_28px_rgba(0,0,0,0.45)] backdrop-blur-md"
    >
      <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center bg-[#8A64B8] font-pixel text-[12px] text-white">H</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-[12px] font-semibold text-[#FBF7FE]">{SENDER.name}</span>
          <span className="text-[10px] text-[#A992D2]">now</span>
        </span>
        <span className="line-clamp-2 block text-[12px] leading-snug text-[#D3C2EE]">{message.text}</span>
      </span>
    </button>
  );
}
