import { useState, type ReactNode } from "react";
import { ArrowLeft, Bell, BellOff, KeyRound, Moon, Sparkles, Volume2, VolumeX } from "lucide-react";
import type { PhoneSettings } from "../types";
import { sound } from "../sound";
import { PixelSettingsIcon } from "../components/PixelArt";
import { PasscodeEntry } from "../components/PasscodeEntry";
import { setPasscode, verifyPasscode } from "../security/passcode";

type PasscodeStep = "current" | "new" | "confirm";

interface SettingsAppProps {
  onBack: () => void;
  settings: PhoneSettings;
  onToggleSound: () => void;
  onUpdate: (patch: Partial<PhoneSettings>) => void;
}

/**
 * Settings: the same in-phone switches as Quick Settings, in one quiet list. It cannot change
 * device brightness or system settings, and says so.
 */
export function SettingsApp({ onBack, settings, onToggleSound, onUpdate }: SettingsAppProps) {
  // Changing the passcode: confirm the current one, enter a new one, then enter it again.
  const [passcodeFlow, setPasscodeFlow] = useState<{ step: PasscodeStep; next?: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const rows: Array<{
    id: string;
    label: string;
    on: boolean;
    detail: string;
    icon: ReactNode;
    toggle: () => void;
  }> = [
    {
      id: "sound",
      label: "Sound",
      on: settings.soundEnabled,
      detail: settings.soundEnabled ? "on" : "off",
      icon: settings.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />,
      toggle: onToggleSound,
    },
    {
      id: "startup",
      label: "Startup animation",
      on: settings.startupAnimation,
      detail: settings.startupAnimation ? "cinematic" : "skip",
      icon: <Sparkles size={16} />,
      toggle: () => onUpdate({ startupAnimation: !settings.startupAnimation }),
    },
    {
      id: "dnd",
      label: "Do not disturb",
      on: settings.doNotDisturb,
      detail: settings.doNotDisturb ? "quiet" : "off",
      icon: settings.doNotDisturb ? <BellOff size={16} /> : <Bell size={16} />,
      toggle: () => onUpdate({ doNotDisturb: !settings.doNotDisturb }),
    },
    {
      id: "motion",
      label: "Less motion",
      on: settings.reduceMotion,
      detail: settings.reduceMotion ? "fades only" : "full",
      icon: <Moon size={16} />,
      toggle: () => onUpdate({ reduceMotion: !settings.reduceMotion }),
    },
  ];

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-[#0E0A18] text-white">
      <header className="flex items-center gap-2 px-4 pb-2 pt-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home Screen"
          className="flex items-center gap-1 rounded-full px-2 py-1 font-vt text-[17px] text-[#D3C2EE] transition active:scale-95"
        >
          <ArrowLeft size={17} /> Home
        </button>
      </header>
      <div className="flex items-center gap-3 px-5">
        <PixelSettingsIcon size={30} />
        <div>
          <p className="font-pixel text-[9px] tracking-[0.2em] text-[#D3C2EE]/80">SETTINGS</p>
          <h1 className="mt-1 font-vt text-[26px] leading-none text-[#F6EEDC]">This Phone</h1>
        </div>
      </div>

      <ul aria-label="Settings" className="no-scrollbar mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-6">
        {rows.map((row) => (
          <li key={row.id}>
            <button
              type="button"
              role="switch"
              aria-checked={row.on}
              aria-label={row.label}
              onClick={() => {
                sound.tap();
                row.toggle();
              }}
              className="flex w-full items-center gap-3 rounded-[18px] border border-white/10 bg-white/[0.035] px-4 py-3 text-left transition active:scale-[0.985]"
            >
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${row.on ? "bg-[#9FD3C7]/20 text-[#CFEDE6]" : "bg-white/5 text-[#A992D2]"}`}>
                {row.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-vt text-[18px] leading-tight text-[#F6EEDC]">{row.label}</span>
                <span className="block font-vt text-[14px] text-[#A992D2]">{row.detail}</span>
              </span>
              <span
                aria-hidden="true"
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${row.on ? "bg-[#9FD3C7]/70" : "bg-white/15"}`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#FFF8EC] shadow transition-transform ${row.on ? "translate-x-[22px]" : "translate-x-0.5"}`}
                />
              </span>
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => {
              sound.tap();
              setNotice(null);
              setPasscodeFlow({ step: "current" });
            }}
            className="flex w-full items-center gap-3 rounded-[18px] border border-white/10 bg-white/[0.035] px-4 py-3 text-left transition active:scale-[0.985]"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/5 text-[#A992D2]">
              <KeyRound size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-vt text-[18px] leading-tight text-[#F6EEDC]">Change passcode</span>
              <span className="block font-vt text-[14px] text-[#A992D2]">{notice ?? "six digits, for this phone's lock"}</span>
            </span>
          </button>
        </li>
      </ul>

      {passcodeFlow && (
        <div className="absolute inset-0 z-20 flex flex-col bg-[#0E0A18]">
          {passcodeFlow.step === "current" && (
            <PasscodeEntry
              key="current"
              title="Current passcode"
              subtitle="Confirm it is you"
              verify={async (code) => ((await verifyPasscode(code)) ? null : "Incorrect passcode")}
              onSuccess={() => setPasscodeFlow({ step: "new" })}
              onCancel={() => setPasscodeFlow(null)}
            />
          )}
          {passcodeFlow.step === "new" && (
            <PasscodeEntry
              key="new"
              title="New passcode"
              subtitle="Six digits"
              verify={async (code) => ((await verifyPasscode(code)) ? "Choose a different passcode" : null)}
              onSuccess={(code) => setPasscodeFlow({ step: "confirm", next: code })}
              onCancel={() => setPasscodeFlow(null)}
            />
          )}
          {passcodeFlow.step === "confirm" && (
            <PasscodeEntry
              key="confirm"
              title="Enter it again"
              subtitle="Confirm the new passcode"
              verify={async (code) => {
                if (code !== passcodeFlow.next) return "Passcodes do not match";
                try {
                  await setPasscode(code);
                  return null;
                } catch {
                  return "Could not save on this device";
                }
              }}
              onSuccess={() => {
                setPasscodeFlow(null);
                setNotice("passcode changed");
                sound.tap();
              }}
              onCancel={() => setPasscodeFlow(null)}
            />
          )}
        </div>
      )}

      <p className="px-5 pb-4 font-vt text-[13px] leading-snug text-[#A992D2]/80">
        These switches only change this little world. Device brightness and system sounds are not changed here.
      </p>
    </div>
  );
}
