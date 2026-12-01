import { Download, Smartphone, X } from "lucide-react";
import { sound } from "../sound";

interface DownloadSheetProps {
  onClose: () => void;
}

/**
 * "Add to Home Screen" help, shown only to iPhone and iPad browsers.
 * iOS does not install files the way Android does, so the working route here is the
 * Home Screen web app (PWA): it opens full screen and keeps working offline.
 * Native iOS builds are signed in Xcode and distributed through TestFlight / the App Store.
 */
export function DownloadSheet({ onClose }: DownloadSheetProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="get-app-title"
      onClick={onClose}
      className="anim-photo-in absolute inset-0 z-40 flex items-end bg-[#0B0814]/70 p-3 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel w-full rounded-3xl p-4 text-left shadow-[0_-10px_40px_rgba(0,0,0,0.5)]"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id="get-app-title" className="font-hand text-[26px] leading-none text-[#FFF8EC]">
            take us with you
          </h2>
          <button
            type="button"
            onClick={() => {
              sound.tap();
              onClose();
            }}
            aria-label="Close add to home screen help"
            className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white"
          >
            <X size={15} />
          </button>
        </div>

        <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="flex items-center gap-1.5 font-vt text-[17px] leading-none text-[#E7DCEC]">
            <Smartphone size={14} /> iPhone &amp; iPad
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-[12px] leading-relaxed text-[#C6B3D8]">
            <li>Open this page in Safari.</li>
            <li>Tap the Share button (square with an arrow).</li>
            <li>
              Choose <span className="text-[#FBF7FE]">Add to Home Screen</span>, then Add.
            </li>
          </ol>
          <p className="mt-2 text-[11px] leading-relaxed text-[#A992D2]">
            Pocket Garden then opens full screen from your Home Screen, like an app, and keeps working offline.
          </p>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#C6B3D8]">
            <Download size={11} className="text-[#E8B4CB]" />
            <span>Apple installs apps from the App Store or TestFlight. This Home Screen option is the direct way to add Pocket Garden.</span>
          </p>
        </section>
      </div>
    </div>
  );
}
