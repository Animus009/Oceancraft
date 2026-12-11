import React, { useMemo, useRef, useState } from 'react';
import { Check, FolderUp, Music, Play, RotateCcw, Trash2, Upload, Volume2 } from 'lucide-react';
import { SOUND_SLOTS, type SoundSlotKey, type SoundSlotMeta } from '../game/audio';

export interface CustomSoundApi {
  customSoundNames: Record<string, string>;
  onUploadSound: (key: SoundSlotKey, file: File) => Promise<{ ok: boolean; error?: string }>;
  onUploadSoundBatch: (files: FileList | File[]) => Promise<{
    matched: Array<{ fileName: string; slotKey: SoundSlotKey; label: string }>;
    unmatched: string[];
    failed: string[];
  }>;
  onRemoveSound: (key: SoundSlotKey) => Promise<void>;
  onClearSounds: () => Promise<void>;
  onPreviewSound: (key: SoundSlotKey) => void;
}

const CATEGORIES: Array<'All' | SoundSlotMeta['category']> = [
  'All',
  'Ambience & Music',
  'Movement & World',
  'Tools & Loot',
  'Combat & Encounters',
];

export function SoundManagerSection({
  customSoundNames,
  onUploadSound,
  onUploadSoundBatch,
  onRemoveSound,
  onClearSounds,
  onPreviewSound,
}: CustomSoundApi) {
  const [category, setCategory] = useState<'All' | SoundSlotMeta['category']>('All');
  const [dragging, setDragging] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unmatchedFiles, setUnmatchedFiles] = useState<File[]>([]);
  const [pendingSlotByFile, setPendingSlotByFile] = useState<Record<string, SoundSlotKey>>({});
  const batchInputRef = useRef<HTMLInputElement | null>(null);

  const customCount = Object.keys(customSoundNames).length;

  const visibleSlots = useMemo(() => {
    if (category === 'All') return SOUND_SLOTS;
    return SOUND_SLOTS.filter((s) => s.category === category);
  }, [category]);

  const handleBatchFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(
      (f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(f.name),
    );
    if (files.length === 0) {
      setErrorMsg('Please choose audio files (.mp3, .wav, .ogg, .m4a).');
      return;
    }
    setErrorMsg(null);
    const res = await onUploadSoundBatch(files);
    const parts: string[] = [];
    if (res.matched.length > 0) {
      parts.push(`Loaded ${res.matched.length} sound${res.matched.length === 1 ? '' : 's'} automatically.`);
    }
    if (res.unmatched.length > 0) {
      const leftover = files.filter((f) => res.unmatched.includes(f.name));
      setUnmatchedFiles((prev) => {
        const existingNames = new Set(prev.map((p) => p.name));
        return [...prev, ...leftover.filter((f) => !existingNames.has(f.name))];
      });
      parts.push(`${res.unmatched.length} file${res.unmatched.length === 1 ? '' : 's'} ready to assign below.`);
    }
    if (res.failed.length > 0) {
      setErrorMsg(`Could not decode: ${res.failed.join(', ')}`);
    }
    setStatusMsg(parts.join(' ') || null);
  };

  const handleSingleUpload = async (key: SoundSlotKey, file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    const res = await onUploadSound(key, file);
    if (!res.ok) {
      setErrorMsg(res.error || `Failed to load ${file.name}`);
      return;
    }
    const meta = SOUND_SLOTS.find((s) => s.key === key);
    setStatusMsg(`Assigned "${file.name}" to ${meta?.label || key}.`);
    onPreviewSound(key);
  };

  const handleAssignUnmatched = async (file: File) => {
    const targetSlot = pendingSlotByFile[file.name] || 'ocean_ambience';
    const res = await onUploadSound(targetSlot, file);
    if (!res.ok) {
      setErrorMsg(res.error || `Failed to load ${file.name}`);
      return;
    }
    setUnmatchedFiles((prev) => prev.filter((f) => f.name !== file.name));
    const meta = SOUND_SLOTS.find((s) => s.key === targetSlot);
    setStatusMsg(`Assigned "${file.name}" to ${meta?.label || targetSlot}.`);
    onPreviewSound(targetSlot);
  };

  return (
    <div className="space-y-3 pt-3 border-t border-white/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-[#f4c063]" />
          <div>
            <div className="text-sm font-bold text-[#f6efe2]">Custom Sound Studio (MP3 / WAV / OGG)</div>
            <div className="text-[11px] text-[#9cb8cc]">
              Upload all your MP3 files at once or pick per-action sounds. Saved locally in your browser.
            </div>
          </div>
        </div>
        {customCount > 0 && (
          <button
            onClick={async () => {
              await onClearSounds();
              setStatusMsg('Restored all sounds to built-in realistic audio.');
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#3a1a1c] hover:bg-[#4f2326] text-[#ffd6d6] text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset All ({customCount})
          </button>
        )}
      </div>

      {/* Batch upload & drag-and-drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) {
            handleBatchFiles(e.dataTransfer.files);
          }
        }}
        className={`rounded-xl border-2 border-dashed p-3.5 transition-colors ${
          dragging
            ? 'border-[#ffd166] bg-[#173a57]'
            : 'border-[#d4a359]/40 bg-[#0b2337]/90 hover:border-[#d4a359]/75'
        }`}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="text-xs text-[#d6e8f2] space-y-0.5">
            <div className="font-semibold text-[#f8f0dc]">Drop all your MP3 files here or click Batch Upload</div>
            <div className="text-[11px] text-[#9cb8cc]">
              Filenames like <span className="text-[#ffd166]">ocean.mp3</span>,{' '}
              <span className="text-[#ffd166]">rain.mp3</span>, <span className="text-[#ffd166]">chop.mp3</span>,{' '}
              <span className="text-[#ffd166]">footstep.mp3</span>, <span className="text-[#ffd166]">gunshot.mp3</span>,{' '}
              <span className="text-[#ffd166]">cannon.mp3</span> auto-map instantly.
            </div>
          </div>
          <input
            ref={batchInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) handleBatchFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            onClick={() => batchInputRef.current?.click()}
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold text-xs cursor-pointer"
          >
            <FolderUp className="w-4 h-4" />
            Upload MP3 Files
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#113128] border border-[#52b788]/45 text-xs text-[#b7f0d3]">
          <Check className="w-4 h-4 shrink-0 text-[#52b788]" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="px-3 py-2 rounded-lg bg-[#3b1a1c] border border-[#e76f51]/50 text-xs text-[#ffd2c7]">
          {errorMsg}
        </div>
      )}

      {/* Unmatched file manual quick-assigner */}
      {unmatchedFiles.length > 0 && (
        <div className="rounded-lg bg-[#0d273d] border border-[#ffd166]/40 p-3 space-y-2">
          <div className="text-xs font-bold text-[#ffd166]">
            Assign {unmatchedFiles.length} Unmatched Audio File{unmatchedFiles.length === 1 ? '' : 's'}
          </div>
          {unmatchedFiles.map((file) => (
            <div key={file.name} className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#f6efe2] truncate max-w-[180px]" title={file.name}>
                {file.name}
              </span>
              <select
                value={pendingSlotByFile[file.name] || 'ocean_ambience'}
                onChange={(e) =>
                  setPendingSlotByFile((prev) => ({
                    ...prev,
                    [file.name]: e.target.value as SoundSlotKey,
                  }))
                }
                className="flex-1 min-w-[150px] px-2 py-1 rounded bg-[#071826] border border-white/15 text-xs text-white"
              >
                {SOUND_SLOTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button
                onClick={() => handleAssignUnmatched(file)}
                className="px-2.5 py-1 rounded bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold cursor-pointer"
              >
                Assign
              </button>
              <button
                onClick={() => setUnmatchedFiles((prev) => prev.filter((f) => f.name !== file.name))}
                className="p-1 rounded hover:bg-white/10 text-[#9cb8cc] cursor-pointer"
                title="Dismiss"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
              category === cat ? 'bg-[#d49b42] text-[#111c26]' : 'bg-[#0e2a42] text-[#b7cde0] hover:bg-[#143754]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Sound Slots Grid */}
      <div className="max-h-[260px] overflow-y-auto space-y-1.5 pr-1">
        {visibleSlots.map((slot) => {
          const uploadedName = customSoundNames[slot.key];
          return (
            <div
              key={slot.key}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                uploadedName
                  ? 'bg-[#102d3b] border-[#d4a359]/50'
                  : 'bg-[#0b2133] border-white/10'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[#f5efe2] truncate flex items-center gap-1.5">
                  <Volume2 className={`w-3.5 h-3.5 shrink-0 ${uploadedName ? 'text-[#ffd166]' : 'text-[#7ea4bf]'}`} />
                  <span className="truncate">{slot.label}</span>
                  {slot.loop && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#081a29] text-[#8bc3dc]">Loop</span>
                  )}
                </div>
                <div className="text-[11px] truncate mt-0.5 text-[#9cb8cc]">
                  {uploadedName ? (
                    <span className="text-[#ffd166]">Custom: {uploadedName}</span>
                  ) : (
                    <span>Built-in Realistic Audio</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => onPreviewSound(slot.key)}
                  className="p-1.5 rounded bg-[#143754] hover:bg-[#1b4a70] text-[#dcebf7] cursor-pointer"
                  title="Preview Sound"
                >
                  <Play className="w-3.5 h-3.5" />
                </button>
                <label className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#153a54] hover:bg-[#1d4f73] text-[#f5efe2] font-semibold cursor-pointer">
                  <Upload className="w-3 h-3" />
                  <span>MP3</span>
                  <input
                    type="file"
                    accept="audio/*,.mp3,.wav,.ogg,.m4a"
                    className="hidden"
                    onChange={(e) => {
                      handleSingleUpload(slot.key, e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                {uploadedName && (
                  <button
                    onClick={async () => {
                      await onRemoveSound(slot.key);
                      setStatusMsg(`Reset ${slot.label} to built-in realistic audio.`);
                    }}
                    className="p-1.5 rounded bg-[#3a1a1c] hover:bg-[#522427] text-[#ffd6d6] cursor-pointer"
                    title="Reset to Built-in"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
