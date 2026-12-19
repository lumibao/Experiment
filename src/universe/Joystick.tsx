import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Vec } from "./movement";

/** Touch-first virtual joystick. Reports a direction in the -1..1 range; the scene does the rest. */
export function Joystick({ onChange, size = 112 }: { onChange: (v: Vec) => void; size?: number }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<Vec>({ x: 0, y: 0 });
  const travel = size * 0.36;

  const read = (e: ReactPointerEvent) => {
    const base = baseRef.current;
    if (!base) return;
    const r = base.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > travel) {
      dx = (dx / m) * travel;
      dy = (dy / m) * travel;
    }
    setKnob({ x: dx, y: dy });
    onChange({ x: dx / travel, y: dy / travel });
  };

  const release = () => {
    pointerRef.current = null;
    setKnob({ x: 0, y: 0 });
    onChange({ x: 0, y: 0 });
  };

  return (
    <div
      ref={baseRef}
      role="group"
      aria-label="Move. Drag the joystick, or use the arrow keys."
      onPointerDown={(e) => {
        pointerRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        read(e);
      }}
      onPointerMove={(e) => {
        if (pointerRef.current === e.pointerId) read(e);
      }}
      onPointerUp={(e) => {
        if (pointerRef.current === e.pointerId) release();
      }}
      onPointerCancel={release}
      onLostPointerCapture={release}
      className="relative shrink-0 touch-none select-none rounded-full border-2 border-[#C9A8F0]/35 bg-[#1A1230]/70 shadow-[inset_0_0_18px_rgba(201,168,240,0.18)]"
      style={{ width: size, height: size }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute grid place-items-center rounded-full border-2 border-[#F3E6C8]/70 bg-gradient-to-br from-[#8A64B8] to-[#4B2E7A] shadow-[0_0_14px_rgba(243,230,200,0.35)]"
        style={{ width: size * 0.42, height: size * 0.42, left: "50%", top: "50%", transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}
