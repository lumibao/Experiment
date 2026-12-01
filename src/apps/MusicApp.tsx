import { useRef, useState } from "react";
import {
  ChevronLeft,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Upload,
  ImagePlus,
  Trash2,
  Loader2,
  Check,
  Pencil,
  AlertCircle,
  X,
  Music,
} from "lucide-react";
import { PLAYLIST, TrackDefinition } from "../types";
import { AlbumArtPlaceholder } from "../components/PixelArt";
import { sound } from "../sound";
import { useMusicPlayer } from "../hooks/useMusicPlayer";

type MusicController = ReturnType<typeof useMusicPlayer>;

interface MusicAppProps {
  onBack: () => void;
  player: MusicController;
  trackNotes: Record<TrackDefinition["id"], string>;
  onUpdateTrackNote: (trackId: TrackDefinition["id"], note: string) => void;
}

export function MusicApp({ onBack, player, trackNotes, onUpdateTrackNote }: MusicAppProps) {
  const uploadTargetTrackRef = useRef<TrackDefinition["id"]>(player.currentTrack.id);
  const [editingNote, setEditingNote] = useState(false);
  const [draftNote, setDraftNote] = useState("");

  const audioInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const { currentTrack, currentMedia } = player;
  const currentNote = trackNotes[currentTrack.id] ?? currentTrack.defaultNote;

  const triggerAudioUpload = (trackId: TrackDefinition["id"]) => {
    uploadTargetTrackRef.current = trackId;
    audioInputRef.current?.click();
  };

  const handleAudioChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const ok = await player.uploadAudioForTrack(uploadTargetTrackRef.current, file);
    if (ok) sound.unlock();
  };

  const handleCoverChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await player.uploadCoverForTrack(currentTrack.id, file);
    sound.tap();
  };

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
      {/* Hidden File Inputs */}
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg"
        onChange={handleAudioChosen}
        className="hidden"
        aria-label="Upload audio file for song"
      />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        onChange={handleCoverChosen}
        className="hidden"
        aria-label="Upload album artwork image"
      />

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

        <button
          type="button"
          onClick={() => triggerAudioUpload(currentTrack.id)}
          aria-label={`Upload audio file for ${currentTrack.title}`}
          className="flex items-center gap-1 rounded-xl border border-[#E8B4CB]/35 bg-[#2F1E4E]/80 px-2.5 py-1.5 text-[11px] font-semibold text-[#FBF7FE] transition hover:bg-[#412B6B] active:scale-95"
        >
          <Upload size={12} className="text-[#E8B4CB]" />
          <span>Audio</span>
        </button>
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
        {/* Album Artwork Card */}
        <div className="relative mx-auto aspect-square w-full max-w-[210px] overflow-hidden rounded-[26px] border border-white/20 shadow-[0_18px_42px_rgba(4,2,12,0.62)]">
          {currentMedia.coverUrl ? (
            <img
              src={currentMedia.coverUrl}
              alt={`${currentTrack.title} album artwork`}
              className="h-full w-full object-cover"
            />
          ) : (
            <AlbumArtPlaceholder variant={currentTrack.artStyle} isPlaying={player.isPlaying} />
          )}

          {/* Optional Cover Upload / Remove overlay buttons */}
          <div className="absolute right-2 top-2 flex gap-1">
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              aria-label="Upload custom album artwork"
              title="Upload album artwork"
              className="grid h-7 w-7 place-items-center rounded-full bg-[#120A22]/75 text-[#E8B4CB] backdrop-blur-md transition hover:bg-[#2A1A47]"
            >
              <ImagePlus size={13} />
            </button>
            {currentMedia.coverUrl && (
              <button
                type="button"
                onClick={() => player.removeCoverForTrack(currentTrack.id)}
                aria-label="Reset album artwork"
                title="Reset artwork"
                className="grid h-7 w-7 place-items-center rounded-full bg-[#120A22]/75 text-[#D3C2EE] backdrop-blur-md hover:bg-[#5E2440]"
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>

          {/* Live subtle pixel visualizer overlay when playing */}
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

        {/* Song Info & Personal Note */}
        <div className="mt-4 text-center">
          <h3 className="text-[20px] font-bold tracking-tight text-[#FBF7FE]">
            {currentTrack.title}
          </h3>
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
              <span className="font-hand text-[18px] leading-snug text-[#E8B4CB]/95">
                “{currentNote}”
              </span>
              <Pencil size={10} className="shrink-0 text-[#C6B3D8]/50 group-hover:text-white" />
            </button>
          )}
        </div>

        {/* Upload Callout if current track has no local audio uploaded yet */}
        {!currentMedia.audioUrl ? (
          <div className="glass-soft mt-3 flex items-center justify-between gap-2 rounded-2xl border-dashed border-[#E8B4CB]/35 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[11.5px] font-semibold text-[#FBF7FE]">No audio file attached yet</p>
              <p className="text-[10.5px] text-[#C6B3D8]/85">
                Upload your MP3 / M4A for {currentTrack.title}
              </p>
            </div>
            <button
              type="button"
              onClick={() => triggerAudioUpload(currentTrack.id)}
              disabled={player.uploadingTrackId === currentTrack.id}
              className="flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-[#6B4B9E] to-[#B07CB5] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:brightness-110 active:scale-95"
            >
              {player.uploadingTrackId === currentTrack.id ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Upload size={12} />
              )}
              <span>Upload</span>
            </button>
          </div>
        ) : (
          <div className="mt-2.5 flex items-center justify-center gap-2 text-[10.5px] text-[#C6B3D8]/85">
            <span className="inline-flex max-w-[195px] items-center gap-1 truncate rounded-full bg-white/8 px-2.5 py-0.5">
              <Music size={10} className="shrink-0 text-[#E8B4CB]" />
              <span className="truncate">{currentMedia.fileName}</span>
            </span>
            <button
              type="button"
              onClick={() => player.removeAudioForTrack(currentTrack.id)}
              aria-label={`Remove audio file for ${currentTrack.title}`}
              title="Remove uploaded audio"
              className="rounded-full p-1 text-[#C6B3D8]/70 hover:bg-white/10 hover:text-[#E8B4CB]"
            >
              <Trash2 size={11} />
            </button>
          </div>
        )}

        {/* Progress Bar */}
        <div className="mt-4">
          <input
            type="range"
            min={0}
            max={player.duration > 0 ? player.duration : 100}
            step={0.1}
            value={player.duration > 0 ? player.currentTime : 0}
            disabled={!currentMedia.audioUrl || player.duration === 0}
            onChange={(e) => player.seek(Number(e.target.value))}
            aria-label="Song playback progress"
            className="pg-slider w-full disabled:opacity-45"
          />
          <div className="mt-1 flex justify-between text-[10.5px] tabular-nums text-[#C6B3D8]/85">
            <span>{formatSeconds(player.currentTime)}</span>
            <span>{player.duration > 0 ? formatSeconds(player.duration) : "--:--"}</span>
          </div>
        </div>

        {/* Playback Controls */}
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
            onClick={() => player.togglePlay()}
            aria-label={player.isPlaying ? "Pause" : "Play"}
            className="grid h-14 w-14 place-items-center rounded-full border border-[#F3E6C8]/40 bg-gradient-to-br from-[#A992D2] via-[#C98AA6] to-[#7289B8] text-[#140B24] shadow-[0_8px_28px_rgba(201,138,166,0.45)] transition hover:brightness-110 active:scale-92"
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

        {/* Volume Slider */}
        <div className="mt-4 flex items-center gap-2.5 rounded-2xl bg-white/5 px-3 py-2">
          <button
            type="button"
            onClick={player.toggleMute}
            aria-label={player.muted ? "Unmute music" : "Mute music"}
            className="text-[#D3C2EE] hover:text-white"
          >
            {player.muted || player.volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={player.muted ? 0 : player.volume}
            onChange={(e) => player.setVolume(Number(e.target.value))}
            aria-label="Music volume"
            className="pg-slider flex-1"
          />
          <span className="w-8 text-right text-[10.5px] tabular-nums text-[#C6B3D8]">
            {Math.round((player.muted ? 0 : player.volume) * 100)}%
          </span>
        </div>

        {/* Playlist (All 3 required tracks with individual upload controls) */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="font-pixel text-[7.5px] tracking-widest text-[#C6B3D8]">PLAYLIST</span>
            <span className="font-vt text-[14px] text-[#E8B4CB]">saved locally via IndexedDB</span>
          </div>

          <div className="space-y-2">
            {PLAYLIST.map((track, idx) => {
              const isSelected = idx === player.currentIndex;
              const media = player.mediaMap[track.id];
              const isUploading = player.uploadingTrackId === track.id;

              return (
                <div
                  key={track.id}
                  className={`flex items-center gap-2.5 rounded-2xl border p-2.5 transition ${
                    isSelected
                      ? "border-[#E8B4CB]/45 bg-[#2F204E]/75 shadow-[0_6px_20px_rgba(0,0,0,0.28)]"
                      : "border-white/10 bg-[#150E26]/65 hover:border-white/20"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      sound.tap();
                      player.selectTrack(idx, Boolean(media.audioUrl));
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[11px] font-bold text-white"
                      style={{
                        background: `linear-gradient(135deg, ${track.accentFrom}, ${track.accentTo})`,
                      }}
                    >
                      {isSelected && player.isPlaying ? "♪" : `0${idx + 1}`}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-[#FBF7FE]">
                        {track.title}
                      </span>
                      <span className="block truncate text-[11px] text-[#C6B3D8]/85">
                        {track.artist}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerAudioUpload(track.id)}
                    disabled={isUploading}
                    aria-label={
                      media.audioUrl
                        ? `Replace audio for ${track.title}`
                        : `Upload audio for ${track.title}`
                    }
                    className={`flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-[10.5px] font-medium transition active:scale-95 ${
                      media.audioUrl
                        ? "border border-[#A992D2]/35 bg-[#2A1D47] text-[#D3C2EE] hover:bg-[#3A2961]"
                        : "border border-[#E8B4CB]/40 bg-[#4A2E69] text-white hover:bg-[#5E3A85]"
                    }`}
                  >
                    {isUploading ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <Upload size={11} />
                    )}
                    <span>{media.audioUrl ? "Replace" : "Upload"}</span>
                  </button>
                </div>
              );
            })}
          </div>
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
