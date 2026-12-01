import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";
import { PixelStar, PixelTulip } from "./PixelArt";
import { APK_FILE, type Platform } from "../platform";

interface DeviceGateProps {
  platform: Exclude<Platform, "native" | "ios">;
}

/**
 * Shown in a browser on Android or on a desktop computer.
 * Android gets the real APK download; everyone else is asked to open it on iPhone or iPad.
 */
export function DeviceGate({ platform }: DeviceGateProps) {
  const [apk, setApk] = useState<"checking" | "ready" | "missing">("checking");
  const apkUrl = `${import.meta.env.BASE_URL}${APK_FILE}`;

  useEffect(() => {
    if (platform !== "android") return;
    let cancelled = false;
    fetch(apkUrl, { method: "HEAD", cache: "no-store" })
      .then((res) => !cancelled && setApk(res.ok ? "ready" : "missing"))
      .catch(() => !cancelled && setApk("missing"));
    return () => {
      cancelled = true;
    };
  }, [apkUrl, platform]);

  return (
    <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#0B0814] px-6 py-10">
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(circle at 50% 22%, rgba(114,80,168,0.38) 0%, rgba(28,19,52,0.92) 50%, #090612 100%)",
        }}
      />
      <span className="anim-twinkle absolute left-[12%] top-[14%]" aria-hidden="true">
        <PixelStar size={16} color="#D3C2EE" />
      </span>
      <span className="anim-sway absolute bottom-[14%] left-[10%]" aria-hidden="true">
        <PixelTulip size={26} petal="#9D7ECA" highlight="#E8B4CB" />
      </span>
      <span className="anim-twinkle absolute right-[12%] top-[20%]" aria-hidden="true" style={{ animationDelay: "1.2s" }}>
        <PixelStar size={18} color="#E8B4CB" />
      </span>

      <section className="glass-panel relative z-10 w-full max-w-[380px] rounded-[28px] p-6 text-center">
        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl border border-[#D3C2EE]/25 bg-[#25193F]">
          <PixelTulip size={36} petal="#C6A6F2" highlight="#F2C6DC" />
        </div>
        <h1 className="font-hand text-[32px] leading-tight text-[#FBF7FE]">
          {platform === "android" ? "this one lives on your phone" : "made for iPhone & iPad"}
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-[#E7DCEC]">
          {platform === "android"
            ? "Pocket Garden is a little app for Android. Download it and open it from your phone's file list."
            : "This little world was made to be opened on an iPhone or iPad, like a real app on your home screen."}
        </p>

        {platform === "android" && (
          <div className="mt-5">
            {apk === "ready" && (
              <a
                href={apkUrl}
                download="pocket-garden.apk"
                className="flex items-center justify-center gap-2 rounded-2xl border border-[#E8B4CB]/45 bg-gradient-to-r from-[#5D418A] to-[#8C64AE] px-5 py-3 text-[14px] font-semibold text-white shadow-[0_6px_20px_rgba(140,100,174,0.38)] transition active:scale-95"
              >
                <Download size={16} /> Download APK
              </a>
            )}
            {apk === "checking" && <p className="text-[12px] text-[#A992D2]">checking for the Android file…</p>}
            {apk === "missing" && (
              <p className="rounded-xl bg-black/25 px-3 py-2 text-[12px] text-[#F2C6DC]">
                The Android file isn't on the site yet. Check back after the next update.
              </p>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-[#A992D2]">
              If Android asks, allow installs from this browser. The app opens full screen, with no browser bar.
            </p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 text-[12px] text-[#C6B3D8]">
          <Smartphone size={14} className="text-[#E8B4CB]" />
          <span>Open this page on an iPhone or iPad to see the full experience.</span>
        </div>
      </section>
    </main>
  );
}
