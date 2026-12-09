import { useCallback, useEffect, useRef, useState } from "react";
import { advanceMtu, loadMtuState, reply, replayMtu, saveMtuState, startMtu, type Delivered, type MtuState } from "./store";
import { sound } from "../sound";

/**
 * Runs the message sequence while the phone is on, wherever she is in the phone. Each delivered
 * message is saved before it is announced, so a refresh never repeats or drops one.
 */
export function useMessagesToYou(enabled: boolean) {
  const [state, setState] = useState<MtuState>(() => loadMtuState());
  const [arrival, setArrival] = useState<{ key: number; message: Delivered } | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const keyRef = useRef(0);

  const commit = useCallback((next: MtuState, arrived: Delivered[]) => {
    stateRef.current = next;
    setState(next);
    saveMtuState(next);
    const last = arrived[arrived.length - 1];
    if (last) {
      keyRef.current += 1;
      setArrival({ key: keyRef.current, message: last });
      sound.notify();
    }
  }, []);

  // Start the sequence the first time she is in the phone (once enabled), then tick.
  useEffect(() => {
    if (!enabled) return;
    if (stateRef.current.startedAt === null) {
      const started = startMtu(stateRef.current, Date.now());
      commit(started.state, started.arrived);
    }
    const timer = window.setInterval(() => {
      const result = advanceMtu(stateRef.current, Date.now());
      if (result.arrived.length) commit(result.state, result.arrived);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [enabled, commit]);

  const sendReply = useCallback(
    (text: string, conv: number | null, suggested: boolean) => {
      sound.tap();
      const next = reply(stateRef.current, text, Date.now(), conv, suggested);
      commit(next, []);
    },
    [commit]
  );

  const replay = useCallback(() => {
    sound.tap();
    commit(replayMtu(stateRef.current, Date.now()), []);
  }, [commit]);

  const dismissArrival = useCallback(() => setArrival(null), []);

  return { state, arrival, sendReply, replay, dismissArrival };
}
