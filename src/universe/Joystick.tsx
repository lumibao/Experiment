import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { Vec } from "./movement";

/*
 * Touch-first virtual joystick, drawn as a square pixel frame. The knob moves by writing
 * its transform directly, so dragging does not re-render React on every pointer move.
 */
export function Joystick({ onChange, size = 112 }: { onChange: (v: Vec) => void; size?: number }) {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLSpanElement>(null);
  const pointerRef = useRef<number | null>(null);
  const travel = size * 0.36;

  const place = (x: number, y: number) => {
    if (knobRef.current) knobRef.current.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
  };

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
    place(dx, dy);
    onChange({ x: dx / travel, y: dy / travel });
  };

  const release = () => {
    pointerRef.current = null;
    place(0, 0);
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
      className="uni-frame relative shrink-0 touch-none select-none bg-[#1A1230]/80"
      style={{ width: size, height: size }}
    >
      <span
        ref={knobRef}
        aria-hidden="true"
        className="uni-knob pointer-events-none absolute block"
        style={{ width: size * 0.36, height: size * 0.36, left: "50%", top: "50%", transform: "translate(-50%, -50%)" }}
      />
    </div>
  );
}
