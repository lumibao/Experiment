import type { CSSProperties } from "react";
import type { VeilKind } from "./specs";

interface LaunchVeilProps {
  kind: VeilKind;
  duration: number;
  accent: string;
}

const cssVars = (vars: Record<string, string>) => vars as CSSProperties;

/**
 * A short cover drawn over an app while its window grows out of the icon.
 * Each kind is a different shape, so the apps don't all open the same way.
 * Purely decorative: aria-hidden and pointer-events: none.
 */
export function LaunchVeil({ kind, duration, accent }: LaunchVeilProps) {
  return (
    <div aria-hidden="true" className={`launch-veil veil-${kind}`} style={cssVars({ "--dur": `${duration}ms`, "--accent": accent })}>
      {kind === "grid" && (
        <div className="veil-grid">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className="veil-cell" style={cssVars({ "--d": `${i * 45}ms` })} />
          ))}
        </div>
      )}

      {kind === "paper" && (
        <div className="veil-sheet">
          <span className="veil-sheet-line" />
          <span className="veil-sheet-line" />
          <span className="veil-sheet-line short" />
          <span className="veil-sheet-line" />
          <span className="veil-sheet-line short" />
        </div>
      )}

      {kind === "vinyl" && (
        <div className="veil-vinyl">
          <span className="veil-vinyl-label" />
        </div>
      )}

      {kind === "calendar" && (
        <div className="veil-calendar">
          {Array.from({ length: 35 }, (_, i) => (
            <span key={i} className="veil-date" style={cssVars({ "--d": `${(i % 7) * 40 + Math.floor(i / 7) * 40}ms` })} />
          ))}
        </div>
      )}

      {kind === "bloom" && (
        <div className="veil-bloom">
          {Array.from({ length: 14 }, (_, i) => (
            <span
              key={i}
              className="veil-mote"
              style={cssVars({
                "--x": `${(i * 37) % 100}%`,
                "--d": `${(i * 83) % 380}ms`,
                "--s": `${6 + ((i * 7) % 10)}px`,
              })}
            />
          ))}
          <span className="veil-glow" />
        </div>
      )}

      {kind === "pixel" && (
        <div className="veil-pixel">
          {Array.from({ length: 180 }, (_, i) => {
            const row = Math.floor(i / 10);
            const col = i % 10;
            return <span key={i} style={cssVars({ "--d": `${(row + col) * 11}ms` })} />;
          })}
          <p className="veil-loading font-pixel">LOADING</p>
        </div>
      )}

      {kind === "bubble" && (
        <div className="veil-bubble">
          <span className="veil-bubble-shape">
            <span className="veil-bubble-dot" style={cssVars({ "--d": "180ms" })} />
            <span className="veil-bubble-dot" style={cssVars({ "--d": "260ms" })} />
            <span className="veil-bubble-dot" style={cssVars({ "--d": "340ms" })} />
          </span>
        </div>
      )}

      {kind === "sheet" && (
        <div className="veil-sheet-rows">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="veil-row" style={cssVars({ "--d": `${i * 35}ms` })} />
          ))}
        </div>
      )}

      {kind === "iris" && <div className="veil-iris" />}

      {kind === "play" && (
        <div className="veil-play">
          <span />
        </div>
      )}
    </div>
  );
}
