import { useEffect, useRef, useState } from "react";
import { PLAYLIST, TrackDefinition } from "../types";
import {
  deleteAudioTrack,
  deleteCover,
  getAllAudioTracks,
  getAllCovers,
  saveAudioTrack,
  saveCover,
} from "../storage";

/*
 * The music engine for "Our Songs".
 *
 * - Songs you upload are stored in IndexedDB and played through one
 *   <audio> element (so iOS/Android keep playback unlocked after the first tap).
 * - A song with no file yet plays a gentle built-in placeholder melody
 *   (Web Audio, no copyrighted audio is bundled or downloaded).
 * - Playback is only ever started by a user gesture, never on page load.
 */

type TrackId = TrackDefinition["id"];

export interface TrackMedia {
  audioUrl: string | null;
  fileName: string | null;
  coverUrl: string | null;
}

/**
 * How long each placeholder melody runs (until you upload the real song).
 * Matches the lengths used in pocket-garden.html: Buko 38 s, About You 36 s, Palagi 40 s.
 */
const PLACEHOLDER_SECONDS: Record<TrackId, number> = { buko: 38, "about-you": 36, palagi: 40 };
const TICK_MS = 250;
const NOTE_SECONDS = 0.5;
const VOLUME_KEY = "pocket_garden_music_volume_v1";
const DEFAULT_VOLUME = 0.7;
const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|caf|webm)$/i;

/* Gentle pentatonic-ish phrases for each placeholder song. */
const SCALES: Record<TrackId, number[]> = {
  buko: [293.66, 349.23, 392, 440, 523.25, 440, 392, 349.23],
  "about-you": [220, 261.63, 329.63, 392, 329.63, 261.63, 293.66, 246.94],
  palagi: [349.23, 392, 440, 523.25, 587.33, 523.25, 440, 392],
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function loadSavedVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw === null) return DEFAULT_VOLUME;
    const n = Number(raw);
    return Number.isFinite(n) ? clamp01(n) : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}

function saveVolume(value: number) {
  try {
    localStorage.setItem(VOLUME_KEY, String(value));
  } catch {
    /* private mode — volume just won't persist */
  }
}

function emptyMediaMap(): Record<TrackId, TrackMedia> {
  return Object.fromEntries(
    PLAYLIST.map((t) => [t.id, { audioUrl: null, fileName: null, coverUrl: null }])
  ) as Record<TrackId, TrackMedia>;
}

const isTrackId = (id: string): id is TrackId => PLAYLIST.some((t) => t.id === id);

/** Soft placeholder melody built from oscillators. */
class PlaceholderSynth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private volume = DEFAULT_VOLUME;

  setVolume(value: number) {
    this.volume = value;
    if (this.ctx && this.master && this.timer !== null) {
      this.master.gain.setTargetAtTime(value * 0.3, this.ctx.currentTime, 0.05);
    }
  }

  /** Starts the melody at `from` seconds; calls onTick every tick and onEnd when the placeholder runs out. */
  start(trackId: TrackId, from: number, onTick: (t: number) => void, onEnd: () => void) {
    this.stop();
    const hasAudio = this.ensureContext();
    const scale = SCALES[trackId];
    let elapsed = from;
    let lastNote = -1;

    if (hasAudio && this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume * 0.3, this.ctx.currentTime, 0.05);
    }

    this.timer = setInterval(() => {
      elapsed += TICK_MS / 1000;
      const noteIndex = Math.floor(elapsed / NOTE_SECONDS);
      if (noteIndex !== lastNote) {
        lastNote = noteIndex;
        if (hasAudio) this.note(scale[noteIndex % scale.length], noteIndex % 4 === 0);
      }
      if (elapsed >= PLACEHOLDER_SECONDS[trackId]) {
        onEnd();
        return;
      }
      onTick(elapsed);
    }, TICK_MS);
  }

  stop() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  dispose() {
    this.stop();
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.master = null;
  }

  private ensureContext(): boolean {
    try {
      if (!this.ctx) {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return false;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => undefined);
      return true;
    } catch {
      return false;
    }
  }

  private note(freq: number, bass: boolean) {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const t = ctx.currentTime + 0.02;
    this.pluck(ctx, master, freq, "triangle", t, 0.9, 0.35);
    if (bass) this.pluck(ctx, master, freq / 2, "sine", t, 1.9, 0.5);
  }

  private pluck(
    ctx: AudioContext,
    master: GainNode,
    freq: number,
    type: OscillatorType,
    t: number,
    dur: number,
    peak: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

export function useMusicPlayer() {
  const [audio] = useState(() => {
    const el = new Audio();
    el.preload = "metadata";
    return el;
  });
  const [synth] = useState(() => new PlaceholderSynth());

  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState<number>(loadSavedVolume);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadingTrackId, setUploadingTrackId] = useState<TrackId | null>(null);
  const [mediaMap, setMediaMap] = useState<Record<TrackId, TrackMedia>>(emptyMediaMap);

  // Synchronous mirrors so event callbacks never read stale state.
  const indexRef = useRef(0);
  const playingRef = useRef(false);
  const mediaRef = useRef<Record<TrackId, TrackMedia>>(mediaMap);
  const loadedUrlRef = useRef<string | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const objectUrlsRef = useRef(new Set<string>());
  const handlersRef = useRef<{ onTrackEnded: () => void }>({ onTrackEnded: () => undefined });

  const makeObjectUrl = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    objectUrlsRef.current.add(url);
    return url;
  };

  const releaseObjectUrl = (url: string | null) => {
    if (url && objectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      objectUrlsRef.current.delete(url);
    }
  };

  const patchMedia = (trackId: TrackId, patch: Partial<TrackMedia>) => {
    mediaRef.current = {
      ...mediaRef.current,
      [trackId]: { ...mediaRef.current[trackId], ...patch },
    };
    setMediaMap(mediaRef.current);
  };

  /** Points the player at a track without starting it. */
  const loadTrack = (idx: number) => {
    const track = PLAYLIST[idx];
    const url = mediaRef.current[track.id].audioUrl;
    indexRef.current = idx;
    setIndex(idx);
    setCurrentTime(0);
    pendingSeekRef.current = null;

    if (url) {
      if (loadedUrlRef.current !== url) {
        audio.src = url;
        audio.load();
        loadedUrlRef.current = url;
      }
      setDuration(audio.readyState >= 1 && Number.isFinite(audio.duration) ? audio.duration : 0);
    } else {
      audio.pause();
      if (loadedUrlRef.current !== null) {
        audio.removeAttribute("src");
        audio.load();
        loadedUrlRef.current = null;
      }
      setDuration(PLACEHOLDER_SECONDS[PLAYLIST[idx].id]);
    }
  };

  const startPlaceholder = (idx: number, from: number) => {
    synth.start(
      PLAYLIST[idx].id,
      from,
      (t) => setCurrentTime(t),
      () => handlersRef.current.onTrackEnded()
    );
  };

  /** Must be called from a user gesture (or from a track that is already playing). */
  const playAt = (idx: number, position = 0) => {
    loadTrack(idx);
    const track = PLAYLIST[idx];
    playingRef.current = true;
    setIsPlaying(true);
    setError(null);

    if (mediaRef.current[track.id].audioUrl) {
      synth.stop();
      if (position > 0) {
        setCurrentTime(position);
        if (audio.readyState >= 1) audio.currentTime = position;
        else pendingSeekRef.current = position;
      }
      audio.play().catch((err: unknown) => {
        // AbortError = interrupted by switching songs; that is not a real failure.
        if (err instanceof DOMException && err.name === "AbortError") return;
        playingRef.current = false;
        setIsPlaying(false);
        setError("This song wouldn't play. Try uploading it again as an MP3 or M4A file.");
      });
    } else {
      audio.pause();
      startPlaceholder(idx, position);
      setCurrentTime(position);
    }
  };

  const pauseAll = () => {
    playingRef.current = false;
    setIsPlaying(false);
    audio.pause();
    synth.stop();
  };

  const togglePlay = () => {
    if (playingRef.current) {
      pauseAll();
      return;
    }
    playAt(indexRef.current, currentTime);
  };

  const selectTrack = (idx: number, hasAudio: boolean) => {
    if (idx === indexRef.current) return;
    // A song with a real file starts right away; placeholders keep playing only if music was already on.
    if (hasAudio || playingRef.current) {
      playAt(idx, 0);
    } else {
      pauseAll();
      loadTrack(idx);
    }
  };

  const stepTrack = (dir: 1 | -1) => {
    const next = (indexRef.current + dir + PLAYLIST.length) % PLAYLIST.length;
    if (playingRef.current) playAt(next, 0);
    else loadTrack(next);
  };

  const seek = (t: number) => {
    const idx = indexRef.current;
    const limit = duration > 0 ? duration : Infinity;
    const clamped = Math.min(Math.max(0, t), limit);
    setCurrentTime(clamped);
    if (mediaRef.current[PLAYLIST[idx].id].audioUrl) {
      if (audio.readyState >= 1) audio.currentTime = clamped;
      else pendingSeekRef.current = clamped;
    } else if (playingRef.current) {
      startPlaceholder(idx, clamped);
    }
  };

  const nextTrack = () => stepTrack(1);
  const prevTrack = () => {
    // Like a real player: "previous" restarts a song that has already played a while.
    if (currentTime > 3) {
      seek(0);
      return;
    }
    stepTrack(-1);
  };

  const setVolume = (value: number) => {
    const next = clamp01(value);
    setVolumeState(next);
    saveVolume(next);
    if (next > 0) setMuted(false);
  };

  const toggleMute = () => setMuted((m) => !m);

  // The ended/placeholder-finished handler always uses the latest playAt.
  handlersRef.current = {
    onTrackEnded: () => playAt((indexRef.current + 1) % PLAYLIST.length, 0),
  };

  /* ---------- keep audio + synth volume in sync ---------- */
  useEffect(() => {
    const v = muted ? 0 : volume;
    audio.volume = v;
    synth.setVolume(v);
  }, [audio, synth, muted, volume]);

  /* ---------- audio element events ---------- */
  useEffect(() => {
    const onLoadedMetadata = () => {
      if (pendingSeekRef.current !== null) {
        audio.currentTime = pendingSeekRef.current;
        pendingSeekRef.current = null;
      }
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    const onTimeUpdate = () => {
      if (loadedUrlRef.current) setCurrentTime(audio.currentTime);
    };
    const onPause = () => {
      // Paused by the OS / headphones (not by us, and not because the song ended).
      if (audio.paused && !audio.ended && playingRef.current) {
        playingRef.current = false;
        setIsPlaying(false);
      }
    };
    const onEnded = () => handlersRef.current.onTrackEnded();
    const onError = () => {
      if (!loadedUrlRef.current) return;
      playingRef.current = false;
      setIsPlaying(false);
      setError("This song file couldn't be opened. Try uploading it again as an MP3 or M4A.");
    };

    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, [audio]);

  /* ---------- load saved songs + artwork from IndexedDB ---------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [audios, covers] = await Promise.all([getAllAudioTracks(), getAllCovers()]);
        if (cancelled) return;
        const next = emptyMediaMap();
        audios.forEach((rec) => {
          if (!isTrackId(rec.trackId)) return;
          next[rec.trackId] = { ...next[rec.trackId], audioUrl: makeObjectUrl(rec.blob), fileName: rec.fileName };
        });
        covers.forEach((rec) => {
          if (!isTrackId(rec.trackId)) return;
          next[rec.trackId] = { ...next[rec.trackId], coverUrl: makeObjectUrl(rec.blob) };
        });
        mediaRef.current = next;
        setMediaMap(next);
        loadTrack(indexRef.current);
      } catch {
        if (!cancelled) {
          setError("Couldn't open your saved songs on this phone. The placeholder melodies still play.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- cleanup on unmount ---------- */
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      audio.pause();
      synth.dispose();
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, [audio, synth]);

  /* ---------- uploads & removals ---------- */
  const uploadAudioForTrack = async (trackId: TrackId, file: File): Promise<boolean> => {
    if (!file.type.startsWith("audio/") && !AUDIO_EXT.test(file.name)) {
      setError("That doesn't look like a song file. Try an MP3, M4A, WAV, or OGG.");
      return false;
    }
    setUploadingTrackId(trackId);
    setError(null);
    try {
      await saveAudioTrack({
        trackId,
        fileName: file.name,
        blob: file,
        mimeType: file.type || "audio/mpeg",
        updatedAt: Date.now(),
      });
      const previous = mediaRef.current[trackId].audioUrl;
      patchMedia(trackId, { audioUrl: makeObjectUrl(file), fileName: file.name });
      releaseObjectUrl(previous);
      if (PLAYLIST[indexRef.current].id === trackId) {
        if (playingRef.current) playAt(indexRef.current, 0);
        else loadTrack(indexRef.current);
      }
      return true;
    } catch {
      setError("Couldn't save this song on your phone. It may be too large, or storage may be full.");
      return false;
    } finally {
      setUploadingTrackId(null);
    }
  };

  const uploadCoverForTrack = async (trackId: TrackId, file: File): Promise<void> => {
    if (!file.type.startsWith("image/")) {
      setError("Album artwork needs to be an image (JPG, PNG, or WEBP).");
      return;
    }
    try {
      await saveCover({ trackId, blob: file, mimeType: file.type, updatedAt: Date.now() });
      const previous = mediaRef.current[trackId].coverUrl;
      patchMedia(trackId, { coverUrl: makeObjectUrl(file) });
      releaseObjectUrl(previous);
    } catch {
      setError("Couldn't save that artwork. Try a smaller image.");
    }
  };

  const removeCoverForTrack = async (trackId: TrackId): Promise<void> => {
    try {
      await deleteCover(trackId);
      const previous = mediaRef.current[trackId].coverUrl;
      patchMedia(trackId, { coverUrl: null });
      releaseObjectUrl(previous);
    } catch {
      setError("Couldn't remove the artwork.");
    }
  };

  const removeAudioForTrack = async (trackId: TrackId): Promise<void> => {
    try {
      await deleteAudioTrack(trackId);
    } catch {
      setError("Couldn't remove that song file.");
      return;
    }
    const previous = mediaRef.current[trackId].audioUrl;
    patchMedia(trackId, { audioUrl: null, fileName: null });
    releaseObjectUrl(previous);
    if (PLAYLIST[indexRef.current].id === trackId) {
      if (playingRef.current) playAt(indexRef.current, 0);
      else loadTrack(indexRef.current);
    }
  };

  const currentTrack = PLAYLIST[index];

  return {
    tracks: PLAYLIST,
    currentIndex: index,
    currentTrack,
    currentMedia: mediaMap[currentTrack.id],
    mediaMap,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    error,
    uploadingTrackId,
    clearError: () => setError(null),
    togglePlay,
    selectTrack,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    uploadAudioForTrack,
    uploadCoverForTrack,
    removeAudioForTrack,
    removeCoverForTrack,
  };
}
