import { useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { sound } from "../sound";

/** Where the Android build is published on the website (copied in by the Pages workflow). */
export const APK_FILE = "downloads/pocket-garden.apk";

interface DownloadSheetProps {
  onClose: () => void;
}

/**
 * "Get the app" sheet.
 * - Android: a real APK download (checked before showing the button).
 * - iPhone / iPad: iOS can't install a file like an APK without Apple signing, so this
 *   shows the built-in way: Safari → Share → Add to Home Screen. It runs full screen and offline.
 */
export function DownloadSheet({ onClose }: DownloadSheetProps) {
  const [apk, setApk] = useState<"checking" | "ready" | "missing">("checking");
  const apkUrl = `${import.meta.env.BASE_URL}${APK_FILE}`;

  useEffect(() => {
    let cancelled = false;
    fetch(apkUrl, { method: "HEAD", cache: "no-store" })
      .then((res) => {
        if (!cancelled) setApk(res.ok ? "ready" : "missing");
      })
      .catch(() => {
        if (!cancelled) setApk("missing");
      });
    return () => {
      cancelled = true;
    };
  }, [apkUrl]);

  const stop = (e: ReactMouseEvent) => e.stopPropagation();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="get-app-title"
      onClick={(e) => {
        stop(e);
        onClose();
      }}
      className="anim-photo-in absolute inset-0 z-40 flex items-end bg-[#0B0814]/70 p-3 backdrop-blur-sm"
    >
      <div
        onClick={stop}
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
            aria-label="Close get the app"
            className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white"
          >
            <X size={15} />
          </button>
        </div>

        {/* Android */}
        <section className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="font-vt text-[17px] leading-none text-[#E7DCEC]">Android</p>
          <p className="mt-1 text-[12px] leading-relaxed text-[#C6B3D8]">
            Download the app file, open it, and allow installs from this browser if your phone asks.
          </p>
          {apk === "ready" && (
            <a
              href={apkUrl}
              download="pocket-garden.apk"
              onClick={() => sound.unlock()}
              className="mt-3 flex items-center justify-center gap-2 rounded-2xl border border-[#E8B4CB]/45 bg-gradient-to-r from-[#5D418A] to-[#8C64AE] px-4 py-2.5 text-[13px] font-semibold text-white shadow-[0_6px_20px_rgba(140,100,174,0.38)] transition active:scale-95"
            >
              <Download size={15} /> Download APK
            </a>
          )}
          {apk === "checking" && <p className="mt-3 text-[12px] text-[#A992D2]">checking for the file…</p>}
          {apk === "missing" && (
            <p className="mt-3 rounded-xl bg-black/25 px-3 py-2 text-[12px] text-[#F2C6DC]">
              The Android file isn't on this site yet. It appears after the next successful build.
            </p>
          )}
        </section>

        {/* iPhone / iPad */}
        <section className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="flex items-center gap-1.5 font-vt text-[17px] leading-none text-[#E7DCEC]">
            <Smartphone size={14} /> iPhone &amp; iPad
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-[12px] leading-relaxed text-[#C6B3D8]">
            <li>Open this page in Safari.</li>
            <li>Tap the Share button (square with an arrow).</li>
            <li>Choose <span className="text-[#FBF7FE]">Add to Home Screen</span>.</li>
          </ol>
          <p className="mt-2 text-[11px] leading-relaxed text-[#A992D2]">
            It opens full screen like an app and keeps working offline. iOS doesn't allow installing a raw app file
            outside the App Store or TestFlight.
          </p>
        </section>
      </div>
    </div>
  );
}
