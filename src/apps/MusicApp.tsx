import { useState } from "react";
import {
  ChevronLeft,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Check,
  Pencil,
  AlertCircle,
  X,
  ExternalLink,
} from "lucide-react";
import { PLAYLIST, TrackDefinition } from "../types";
import { AlbumArtPlaceholder } from "../components/PixelArt";
import { sound } from "../sound";
import type { MusicPlayer } from "../hooks/useMusicPlayer";

interface MusicAppProps {
  onBack: () => void;
  player: MusicPlayer;
  trackNotes: Record<TrackDefinition["id"], string>;
  onUpdateTrackNote: (trackId: TrackDefinition["id"], note: string) => void;
}

export function MusicApp({ onBack, player, trackNotes, onUpdateTrackNote }: MusicAppProps) {
  const [editingNote, setEditingNote] = useState(false);
  const [draftNote, setDraftNote] = useState("");

  const { currentTrack } = player;
  const currentNote = trackNotes[currentTrack.id] ?? currentTrack.defaultNote;
  const muted = player.volume === 0;
  const progressMax = player.duration > 0 ? player.duration : 1;

  const startEditNote = () => {
    setDraftNote(currentNote);
    setEditingNote(true);
    sound.tap();
  };

  const saveNote = () => {
    onUpdateTrackNote(currentTrack.id, draftNote.trim() || currentTrack.defaultNote);
    setEditingNote(false);
    sound.tap();
  };

  return (
    <div
      className="anim-app-open relative flex h-full min-h-0 flex-col transition-colors duration-500"
      style={{
        background: `linear-gradient(180deg, ${currentTrack.accentFrom} 0%, #160F29 48%, #0B0814 100%)`,
      }}
    >
      {/* Header */}
      <header className="glass-soft flex shrink-0 items-center justify-between border-x-0 border-t-0 px-3 py-2.5">
        <button
          type="button"
          onClick={() => {
            sound.tap();
            onBack();
          }}
          aria-label="Back to Home Screen"
          className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-medium text-[#D3C2EE] transition hover:bg-white/10 active:scale-95"
        >
          <ChevronLeft size={16} />
          <span>Home</span>
        </button>

        <div className="text-center">
          <h2 className="font-pixel text-[9px] tracking-wider text-[#FBF7FE]">OUR SONGS</h2>
          <p className="font-vt text-[14px] leading-none text-[#E8B4CB]">
            track {player.currentIndex + 1} of {PLAYLIST.length}
          </p>
        </div>

        <a
          href={currentTrack.sourceUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open ${currentTrack.title} by ${currentTrack.artist} on YouTube`}
          className="flex items-center gap-1 rounded-xl border border-[#E8B4CB]/35 bg-[#2F1E4E]/80 px-2.5 py-1.5 text-[11px] font-semibold text-[#FBF7FE] transition hover:bg-[#412B6B] active:scale-95"
        >
          <ExternalLink size={12} className="text-[#E8B4CB]" />
          <span>YouTube</span>
        </a>
      </header>

      {/* Error Banner */}
      {player.error && (
        <div className="mx-3 mt-2 flex items-center gap-2 rounded-xl border border-[#E8B4CB]/40 bg-[#3B1E38]/85 px-3 py-2 text-[11px] text-[#FCEBF4]">
          <AlertCircle size={14} className="shrink-0 text-[#E8B4CB]" />
          <span className="flex-1 leading-snug">{player.error}</span>
          <button type="button" onClick={player.clearError} aria-label="Dismiss message">
            <X size={13} />
          </button>
        </div>
      )}

      {/* Scrollable Body */}
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-3">
        {/* Artwork */}
        <div className="relative mx-auto aspect-square w-full max-w-[210px] overflow-hidden rounded-[26px] border border-white/20 shadow-[0_18px_42px_rgba(4,2,12,0.62)]">
          <AlbumArtPlaceholder variant={currentTrack.artStyle} isPlaying={player.isPlaying} />
          {player.isPlaying && (
            <div className="absolute bottom-2.5 left-1/2 flex h-5 -translate-x-1/2 items-end gap-1 rounded-full bg-[#0E091A]/70 px-3 py-1 backdrop-blur-md">
              {[0, 1, 2, 3, 4, 5].map((bar) => (
                <span
                  key={bar}
                  className="anim-eq h-full w-[3px] rounded-full bg-gradient-to-t from-[#A992D2] to-[#E8B4CB]"
                  style={{ animationDelay: `${bar * 0.1}s` }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Title, artist, personal note */}
        <div className="mt-4 text-center">
          <h3 className="text-[20px] font-bold tracking-tight text-[#FBF7FE]">{currentTrack.title}</h3>
          <p className="text-[12.5px] font-medium text-[#D3C2EE]/90">{currentTrack.artist}</p>

          {editingNote ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveNote();
              }}
              className="mt-2 flex items-center gap-1.5 rounded-xl border border-[#E8B4CB]/40 bg-[#140D26]/80 px-2.5 py-1.5"
            >
              <input
                type="text"
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                maxLength={110}
                autoFocus
                aria-label="Your note for this song"
                className="min-w-0 flex-1 bg-transparent font-hand text-[18px] text-[#FBF7FE] outline-none"
              />
              <button type="submit" aria-label="Save note" className="text-[#E8B4CB]">
                <Check size={14} />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={startEditNote}
              className="group mx-auto mt-1.5 inline-flex max-w-full items-center gap-1 rounded-xl px-2 py-0.5 text-center transition hover:bg-white/5"
              title="Tap to edit song note"
            >
              <span className="font-hand text-[18px] leading-snug text-[#E8B4CB]/95">“{currentNote}”</span>
              <Pencil size={10} className="shrink-0 text-[#C6B3D8]/50 group-hover:text-white" />
            </button>
          )}
        </div>

        {/* Progress */}
        <div className="mt-4">
          <input
            type="range"
            min={0}
            max={progressMax}
            step={0.1}
            value={Math.min(player.currentTime, progressMax)}
            disabled={player.duration === 0}
            onChange={(e) => player.seek(Number(e.target.value))}
            aria-label="Song playback progress"
            className="pg-slider w-full disabled:opacity-45"
          />
          <div className="mt-1 flex justify-between text-[10.5px] tabular-nums text-[#C6B3D8]/85">
            <span>{formatSeconds(player.currentTime)}</span>
            <span>{player.duration > 0 ? formatSeconds(player.duration) : "--:--"}</span>
          </div>
        </div>

        {/* Transport */}
        <div className="mt-2 flex items-center justify-center gap-5">
          <button
            type="button"
            onClick={() => {
              sound.tap();
              player.prevTrack();
            }}
            aria-label="Previous song"
            className="grid h-11 w-11 place-items-center rounded-full bg-white/8 text-[#FBF7FE] transition hover:bg-white/15 active:scale-90"
          >
            <SkipBack size={20} />
          </button>

          <button
            type="button"
            onClick={() => {
              sound.tap();
              player.togglePlay();
            }}
            disabled={!player.ready}
            aria-label={player.isPlaying ? "Pause" : "Play"}
            className="grid h-14 w-14 place-items-center rounded-full border border-[#F3E6C8]/40 bg-gradient-to-br from-[#A992D2] via-[#C98AA6] to-[#7289B8] text-[#140B24] shadow-[0_8px_28px_rgba(201,138,166,0.45)] transition hover:brightness-110 active:scale-95 disabled:opacity-50"
          >
            {player.isPlaying ? <Pause size={24} /> : <Play size={24} className="ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              sound.tap();
              player.nextTrack();
            }}
            aria-label="Next song"
            className="grid h-11 w-11 place-items-center rounded-full bg-white/8 text-[#FBF7FE] transition hover:bg-white/15 active:scale-90"
          >
            <SkipForward size={20} />
          </button>
        </div>
        {!player.ready && !player.error && (
          <p className="mt-2 text-center text-[10.5px] text-[#C6B3D8]/80">connecting to the song…</p>
        )}

        {/* Volume */}
        <div className="mt-4 flex items-center gap-2.5 rounded-2xl bg-white/5 px-3 py-2">
          {muted ? <VolumeX size={15} className="text-[#D3C2EE]" /> : <Volume2 size={15} className="text-[#D3C2EE]" />}
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={player.volume}
            onChange={(e) => player.setVolume(Number(e.target.value))}
            aria-label="Music volume"
            className="pg-slider flex-1"
          />
          <span className="w-8 text-right text-[10.5px] tabular-nums text-[#C6B3D8]">
            {Math.round(player.volume * 100)}%
          </span>
        </div>

        {/* Playlist: the three songs, each opens its official YouTube video */}
        <div className="mt-5">
          <div className="mb-2 px-1">
            <span className="font-pixel text-[7.5px] tracking-widest text-[#C6B3D8]">PLAYLIST</span>
          </div>

          <div className="space-y-2">
            {PLAYLIST.map((track, idx) => {
              const isSelected = idx === player.currentIndex;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => {
                    sound.tap();
                    player.selectTrack(idx);
                  }}
                  aria-current={isSelected ? "true" : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-2xl border p-2.5 text-left transition ${
                    isSelected
                      ? "border-[#E8B4CB]/45 bg-[#2F204E]/75 shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
                      : "border-white/10 bg-[#150E26]/65 hover:border-white/20"
                  }`}
                >
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[11px] font-bold text-white"
                    style={{ background: `linear-gradient(135deg, ${track.accentFrom}, ${track.accentTo})` }}
                  >
                    {isSelected && player.isPlaying ? "♪" : `0${idx + 1}`}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-semibold text-[#FBF7FE]">{track.title}</span>
                    <span className="block truncate text-[11px] text-[#C6B3D8]/85">{track.artist}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 px-1 text-center text-[10px] leading-relaxed text-[#A992D2]/80">
            Plays from each artist's official YouTube video. Nothing is downloaded or stored.
          </p>
        </div>
      </div>
    </div>
  );
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
