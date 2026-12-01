import { useCallback, useEffect, useRef, useState } from "react";
import { PLAYLIST, type TrackDefinition } from "../types";

/*
 * Plays the three songs through their official YouTube videos (YouTube IFrame Player API).
 * Pocket Garden does not download, store, or re-host any audio.
 *
 * One player lives for the whole session (in a tiny hidden frame appended to <body>),
 * so music keeps playing while you move between Home and the apps.
 */

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  loadVideoById(id: string): void;
  cueVideoById(id: string): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    options: {
      width?: string;
      height?: string;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    }
  ) => YTPlayer;
  PlayerState: { ENDED: number; PLAYING: number; PAUSED: number };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const VOLUME_KEY = "pocket_garden_music_volume_v2";
const POLL_MS = 400;
const RESTART_THRESHOLD_S = 3;

let apiPromise: Promise<void> | null = null;

/** Loads the official YouTube player script once. */
function loadYouTubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<void>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve();
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      apiPromise = null;
      reject(new Error("youtube-api-unavailable"));
    };
    document.head.appendChild(script);
  });
  return apiPromise;
}

function loadVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    const value = raw === null ? 0.7 : Number(raw);
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.7;
  } catch {
    return 0.7;
  }
}

/** Plain-language message for YouTube's error codes. */
export function playbackErrorMessage(code: number): string {
  if (code === 100) return "This video is no longer on YouTube. Open the song on YouTube to check.";
  if (code === 101 || code === 150 || code === 153)
    return "This song can't play inside Pocket Garden on this device. Open it on YouTube below.";
  if (code === 5) return "This device couldn't start the player. Tap play to try again, or open it on YouTube.";
  return "This song couldn't play right now. Open it on YouTube below.";
}

export interface MusicPlayer {
  playlist: TrackDefinition[];
  currentIndex: number;
  currentTrack: TrackDefinition;
  isPlaying: boolean;
  ready: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  error: string | null;
  clearError: () => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  selectTrack: (index: number) => void;
  seek: (seconds: number) => void;
  setVolume: (value: number) => void;
}

export function useMusicPlayer(): MusicPlayer {
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState<number>(() => loadVolume());
  const [error, setError] = useState<string | null>(null);

  const playerRef = useRef<YTPlayer | null>(null);
  const indexRef = useRef(0);
  const playingRef = useRef(false);
  const volumeRef = useRef(volume);
  const pollRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const startPolling = () => {
    if (pollRef.current !== null) return;
    pollRef.current = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      setCurrentTime(p.getCurrentTime() || 0);
      const d = p.getDuration() || 0;
      if (d > 0) setDuration(d);
    }, POLL_MS);
  };

  /** Switch to another song. Starts it when `play` is true; otherwise just cues it. */
  const goTo = useCallback((target: number, play: boolean) => {
    const n = ((target % PLAYLIST.length) + PLAYLIST.length) % PLAYLIST.length;
    indexRef.current = n;
    setIndex(n);
    setCurrentTime(0);
    setDuration(0);
    setError(null);
    const p = playerRef.current;
    if (!p) return;
    const id = PLAYLIST[n].youtubeId;
    if (play) p.loadVideoById(id);
    else p.cueVideoById(id);
  }, []);

  // Create the one player for the whole session.
  useEffect(() => {
    let destroyed = false;
    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    Object.assign(host.style, {
      position: "fixed",
      right: "0",
      bottom: "0",
      width: "2px",
      height: "2px",
      opacity: "0.01",
      overflow: "hidden",
      pointerEvents: "none",
    });
    document.body.appendChild(host);

    loadYouTubeApi()
      .then(() => {
        if (destroyed || !window.YT) return;
        const mount = document.createElement("div");
        host.appendChild(mount);
        playerRef.current = new window.YT.Player(mount, {
          width: "2",
          height: "2",
          videoId: PLAYLIST[indexRef.current].youtubeId,
          playerVars: {
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              if (destroyed) return;
              setReady(true);
              playerRef.current?.setVolume(Math.round(volumeRef.current * 100));
            },
            onStateChange: (e) => {
              if (destroyed || !window.YT) return;
              const S = window.YT.PlayerState;
              if (e.data === S.PLAYING) {
                playingRef.current = true;
                setIsPlaying(true);
                setError(null);
                startPolling();
              } else if (e.data === S.PAUSED) {
                playingRef.current = false;
                setIsPlaying(false);
                stopPolling();
              } else if (e.data === S.ENDED) {
                // Move on to the next song and keep going.
                playingRef.current = true;
                stopPolling();
                goTo(indexRef.current + 1, true);
              }
            },
            onError: (e) => {
              if (destroyed) return;
              playingRef.current = false;
              setIsPlaying(false);
              stopPolling();
              setError(playbackErrorMessage(e.data));
            },
          },
        });
      })
      .catch(() => {
        if (!destroyed) setError("Music needs an internet connection. Check your signal and try again.");
      });

    return () => {
      destroyed = true;
      stopPolling();
      playerRef.current?.destroy();
      playerRef.current = null;
      host.remove();
    };
    // The player is created once; goTo and the refs are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePlay = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    if (playingRef.current) p.pauseVideo();
    else p.playVideo();
  }, []);

  const nextTrack = useCallback(() => {
    goTo(indexRef.current + 1, playingRef.current);
  }, [goTo]);

  const prevTrack = useCallback(() => {
    const p = playerRef.current;
    if (p && (p.getCurrentTime() || 0) > RESTART_THRESHOLD_S) {
      p.seekTo(0, true);
      setCurrentTime(0);
      return;
    }
    goTo(indexRef.current - 1, playingRef.current);
  }, [goTo]);

  const selectTrack = useCallback(
    (i: number) => {
      if (i === indexRef.current) return;
      goTo(i, playingRef.current);
    },
    [goTo]
  );

  const seek = useCallback((seconds: number) => {
    const p = playerRef.current;
    if (!p) return;
    p.seekTo(seconds, true);
    setCurrentTime(seconds);
  }, []);

  const setVolume = useCallback((value: number) => {
    const v = Math.min(1, Math.max(0, value));
    volumeRef.current = v;
    setVolumeState(v);
    try {
      localStorage.setItem(VOLUME_KEY, String(v));
    } catch {
      /* private mode: volume just won't be remembered */
    }
    playerRef.current?.setVolume(Math.round(v * 100));
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    playlist: PLAYLIST,
    currentIndex: index,
    currentTrack: PLAYLIST[index],
    isPlaying,
    ready,
    currentTime,
    duration,
    volume,
    error,
    clearError,
    togglePlay,
    nextTrack,
    prevTrack,
    selectTrack,
    seek,
    setVolume,
  };
}
