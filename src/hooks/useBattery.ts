import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Device } from "@capacitor/device";

/**
 * Real battery state only. `supported` is false when the platform gives no
 * battery value (iOS Safari and home-screen web apps, most desktops). In that
 * case the UI must not show a percentage, and nothing is simulated.
 */
export interface BatteryState {
  supported: boolean;
  /** 0-100, or null when unknown. */
  percent: number | null;
  charging: boolean | null;
}

const UNSUPPORTED: BatteryState = { supported: false, percent: null, charging: null };

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (type: "levelchange" | "chargingchange", fn: () => void) => void;
  removeEventListener: (type: "levelchange" | "chargingchange", fn: () => void) => void;
}

export function useBattery(): BatteryState {
  const [state, setState] = useState<BatteryState>(UNSUPPORTED);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    let manager: BatteryManagerLike | null = null;

    const update = () => {
      if (!manager || cancelled) return;
      setState({
        supported: true,
        percent: Math.round(manager.level * 100),
        charging: manager.charging,
      });
    };

    if (Capacitor.isNativePlatform()) {
      // Native shells read the OS battery through the Device plugin. Poll gently.
      const readNative = async () => {
        try {
          const info = await Device.getBatteryInfo();
          if (cancelled) return;
          if (typeof info.batteryLevel === "number" && info.batteryLevel >= 0) {
            setState({
              supported: true,
              percent: Math.round(info.batteryLevel * 100),
              charging: typeof info.isCharging === "boolean" ? info.isCharging : null,
            });
          } else {
            setState(UNSUPPORTED);
          }
        } catch {
          if (!cancelled) setState(UNSUPPORTED);
        }
      };
      void readNative();
      timer = window.setInterval(readNative, 60_000);
    } else {
      // Web: the Battery Status API, where the browser offers it.
      const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
      if (typeof nav.getBattery !== "function") {
        setState(UNSUPPORTED);
      } else {
        nav
          .getBattery()
          .then((bm) => {
            if (cancelled) return;
            manager = bm;
            update();
            bm.addEventListener("levelchange", update);
            bm.addEventListener("chargingchange", update);
          })
          .catch(() => {
            if (!cancelled) setState(UNSUPPORTED);
          });
      }
    }

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (manager) {
        manager.removeEventListener("levelchange", update);
        manager.removeEventListener("chargingchange", update);
      }
    };
  }, []);

  return state;
}
