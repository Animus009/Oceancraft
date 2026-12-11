import {
  clearAllCustomSounds,
  deleteCustomSound,
  loadAllCustomSounds,
  saveCustomSound,
  type StoredCustomSound,
} from './storage';
import type { GameMode, GameSettings, ScreenState, WeatherType } from './types';

export type SoundSlotKey =
  | 'ocean_ambience'
  | 'rain_ambience'
  | 'music'
  | 'seagull'
  | 'footstep_wood'
  | 'footstep_sand'
  | 'footstep_water'
  | 'heavy_land'
  | 'splash'
  | 'tree_chop'
  | 'tree_fall'
  | 'chest_open'
  | 'hook_throw'
  | 'pickup'
  | 'build'
  | 'craft'
  | 'eat_drink'
  | 'swing'
  | 'gunshot'
  | 'reload'
  | 'cannon'
  | 'hit'
  | 'damage'
  | 'thunder'
  | 'boss_roar'
  | 'pirate_horn';

export interface SoundSlotMeta {
  key: SoundSlotKey;
  label: string;
  category: 'Ambience & Music' | 'Movement & World' | 'Tools & Loot' | 'Combat & Encounters';
  loop?: boolean;
  keywords: string[];
  bundledFile: string;
}

export const SOUND_SLOTS: SoundSlotMeta[] = [
  { key: 'ocean_ambience', label: 'Ocean Waves & Breeze', category: 'Ambience & Music', loop: true, bundledFile: 'ocean_waves.mp3', keywords: ['ocean', 'wave', 'waves', 'sea', 'surf', 'ambience', 'ambient', 'water_loop', 'breeze', 'wind'] },
  { key: 'rain_ambience', label: 'Rain & Storm Ambience', category: 'Ambience & Music', loop: true, bundledFile: 'rain_and_thunderstorm.mp3', keywords: ['rain', 'drizzle', 'storm_loop', 'downpour', 'shower'] },
  { key: 'music', label: 'Voyage Background Music', category: 'Ambience & Music', loop: true, bundledFile: 'peaceful_ocean_exploration_music.mp3', keywords: ['music', 'bgm', 'theme', 'soundtrack', 'song', 'voyage', 'pirate_music', 'ost'] },
  { key: 'seagull', label: 'Seagull & Tropical Birds', category: 'Ambience & Music', bundledFile: 'seagulls_and_tropical_birds.mp3', keywords: ['seagull', 'gull', 'bird', 'birds'] },

  { key: 'footstep_wood', label: 'Footstep (Walk / Deck)', category: 'Movement & World', bundledFile: 'walking.mp3', keywords: ['footstep_wood', 'wood_step', 'deck_step', 'plank_step', 'step_wood', 'footstep', 'walk', 'step'] },
  { key: 'footstep_sand', label: 'Footstep (Sprint / Sand)', category: 'Movement & World', bundledFile: 'running_footsteps.mp3', keywords: ['footstep_sand', 'sand_step', 'step_sand', 'sand', 'beach', 'grass', 'dirt', 'running'] },
  { key: 'footstep_water', label: 'Footstep (Wading / Swim)', category: 'Movement & World', bundledFile: 'swimming_and_diving.mp3', keywords: ['footstep_water', 'water_step', 'wade', 'wading', 'swim', 'swimming'] },
  { key: 'heavy_land', label: 'Jumping / Landing', category: 'Movement & World', bundledFile: 'jumping.mp3', keywords: ['land', 'landing', 'thud', 'fall_hit', 'jump_land', 'jumping'] },
  { key: 'splash', label: 'Water Splash / Dive', category: 'Movement & World', bundledFile: 'swimming_and_diving.mp3', keywords: ['splash', 'dive', 'plunge', 'water_splash'] },
  { key: 'thunder', label: 'Storm Thunderclap', category: 'Movement & World', bundledFile: 'rain_and_thunderstorm.mp3', keywords: ['thunder', 'lightning', 'storm', 'boom_sky'] },

  { key: 'tree_chop', label: 'Axe Wood Chop / Break', category: 'Tools & Loot', bundledFile: 'breaking_structures.mp3', keywords: ['chop', 'axe', 'woodcut', 'tree_hit', 'cut', 'lumber'] },
  { key: 'tree_fall', label: 'Falling Tree / Structure Break', category: 'Tools & Loot', bundledFile: 'breaking_structures.mp3', keywords: ['tree_fall', 'timber', 'fall_tree', 'crash', 'creak_fall'] },
  { key: 'chest_open', label: 'Treasure Chest Open', category: 'Tools & Loot', bundledFile: 'chest_opening_and_closing.mp3', keywords: ['chest', 'treasure', 'loot', 'coins', 'gold', 'unlock'] },
  { key: 'hook_throw', label: 'Grappling Hook Throw', category: 'Tools & Loot', bundledFile: 'grappling_hook_throwing.mp3', keywords: ['hook', 'grapple', 'rope', 'throw', 'cast', 'reel'] },
  { key: 'pickup', label: 'Collect / Rare Discovery', category: 'Tools & Loot', bundledFile: 'rare_item_discovery.mp3', keywords: ['pickup', 'collect', 'grab', 'item', 'salvage', 'chime'] },
  { key: 'build', label: 'Hammering & Building', category: 'Tools & Loot', bundledFile: 'hammering_and_building.mp3', keywords: ['build', 'hammer', 'place', 'plank', 'nail', 'construct'] },
  { key: 'craft', label: 'Crafting / Workbench', category: 'Tools & Loot', bundledFile: 'crafting_sound.mp3', keywords: ['craft', 'anvil', 'forge', 'quest', 'success', 'upgrade'] },
  { key: 'eat_drink', label: 'Eat / Fish Catch', category: 'Tools & Loot', bundledFile: 'fish_biting_and_catching.mp3', keywords: ['eat', 'drink', 'gulp', 'bite', 'food', 'water_drink', 'crunch', 'heal'] },

  { key: 'swing', label: 'Sword Swing & Hit', category: 'Combat & Encounters', bundledFile: 'sword_swinging_and_hitting.mp3', keywords: ['swing', 'slash', 'whoosh', 'sword', 'melee', 'spear'] },
  { key: 'gunshot', label: 'Flintlock / Rifle Shot', category: 'Combat & Encounters', bundledFile: 'canon_it.mp3', keywords: ['gun', 'gunshot', 'shoot', 'shot', 'pistol', 'rifle', 'musket', 'blunderbuss', 'fire'] },
  { key: 'reload', label: 'Weapon Reload / Repair', category: 'Combat & Encounters', bundledFile: 'repairing_structures.mp3', keywords: ['reload', 'cock', 'chamber', 'click', 'ammo'] },
  { key: 'cannon', label: 'Deck Cannon Blast', category: 'Combat & Encounters', bundledFile: 'canon_it.mp3', keywords: ['cannon', 'explosion', 'blast', 'boom', 'artillery', 'harpoon'] },
  { key: 'hit', label: 'Attack Hit Impact', category: 'Combat & Encounters', bundledFile: 'sword_swinging_and_hitting.mp3', keywords: ['hit', 'impact', 'strike', 'punch', 'slap', 'stab'] },
  { key: 'damage', label: 'Player Taking Damage', category: 'Combat & Encounters', bundledFile: 'player_taking_damage.mp3', keywords: ['damage', 'hurt', 'pain', 'oof', 'grunt', 'injured'] },
  { key: 'boss_roar', label: 'Boss Introduction Roar', category: 'Combat & Encounters', bundledFile: 'boss_introduction_roar.mp3', keywords: ['boss', 'roar', 'kraken', 'monster', 'growl', 'leviathan', 'shark'] },
  { key: 'pirate_horn', label: 'Pirate Warning Horn', category: 'Combat & Encounters', bundledFile: 'pirate_warning_horn.mp3', keywords: ['pirate', 'horn', 'warhorn', 'raid', 'trumpet', 'alarm', 'bell'] },
];

export type MusicTrackKey =
  | 'main_menu'
  | 'exploration'
  | 'combat'
  | 'pirate'
  | 'boss'
  | 'legendary_boss'
  | 'tdm'
  | 'victory';

const MUSIC_TRACK_FILES: Record<MusicTrackKey, string> = {
  main_menu: './sounds/main_menu_music.mp3',
  exploration: './sounds/peaceful_ocean_exploration_music.mp3',
  combat: './sounds/normal_combat_music.mp3',
  pirate: './sounds/pirate_battle_music.mp3',
  boss: './sounds/boss_battle_music.mp3',
  legendary_boss: './sounds/legendary_boss_music.mp3',
  tdm: './sounds/tdm_battle_music.mp3',
  victory: './sounds/victory_music.mp3',
};

type AmbienceTrackKey =
  | 'ocean_waves'
  | 'wind_ambience'
  | 'raft_splash'
  | 'rain_storm'
  | 'underwater'
  | 'wildlife'
  | 'seagulls'
  | 'pirate_approach';

const AMBIENCE_TRACK_FILES: Record<AmbienceTrackKey, string> = {
  ocean_waves: './sounds/ocean_waves.mp3',
  wind_ambience: './sounds/wind_ambience.mp3',
  raft_splash: './sounds/water_splashing_against_the_raft.mp3',
  rain_storm: './sounds/rain_and_thunderstorm.mp3',
  underwater: './sounds/underwater_ambience.mp3',
  wildlife: './sounds/wildlife_ambience.mp3',
  seagulls: './sounds/seagulls_and_tropical_birds.mp3',
  pirate_approach: './sounds/pirate_ship_approaching.mp3',
};

// All bundled one-shot / sliced MP3 sound effects from /public/sounds/
export type BundledSfxKey =
  | 'boss_attack'
  | 'boss_defeat'
  | 'boss_introduction_roar'
  | 'boss_reward_drop'
  | 'boss_taking_damage'
  | 'breaking_structures'
  | 'button_click'
  | 'canon_it'
  | 'chest_opening_and_closing'
  | 'crafting_sound'
  | 'crew_dialogue_and_reactions'
  | 'door_opening_and_closing'
  | 'engine_starting_and_running'
  | 'fish_biting_and_catching'
  | 'grappling_hook_throwing'
  | 'hammering_and_building'
  | 'jumping'
  | 'level_up'
  | 'npc_warning_sounds'
  | 'pirate_shouting'
  | 'pirate_warning_horn'
  | 'player_death'
  | 'player_joining'
  | 'player_taking_damage'
  | 'quest_completed'
  | 'rain_and_thunderstorm'
  | 'rare_item_discovery'
  | 'repairing_structures'
  | 'rope_pulling'
  | 'running_footsteps'
  | 'sea_creature_growls'
  | 'seagulls_and_tropical_birds'
  | 'swimming_and_diving'
  | 'sword_swinging_and_hitting'
  | 'underwater_bubbles'
  | 'walking';

// Priority small/frequent SFX decoded immediately on first user unlock for zero-latency playback
const PRIORITY_SFX: BundledSfxKey[] = [
  'button_click',
  'jumping',
  'hammering_and_building',
  'sword_swinging_and_hitting',
  'canon_it',
  'crafting_sound',
  'running_footsteps',
  'walking',
  'player_taking_damage',
  'player_death',
  'boss_introduction_roar',
  'boss_attack',
  'boss_taking_damage',
  'boss_defeat',
  'boss_reward_drop',
  'chest_opening_and_closing',
  'breaking_structures',
  'repairing_structures',
  'grappling_hook_throwing',
  'rope_pulling',
  'swimming_and_diving',
  'fish_biting_and_catching',
  'quest_completed',
  'level_up',
  'rare_item_discovery',
  'pirate_warning_horn',
  'pirate_shouting',
  'npc_warning_sounds',
  'crew_dialogue_and_reactions',
  'door_opening_and_closing',
  'engine_starting_and_running',
  'player_joining',
  'underwater_bubbles',
  'rain_and_thunderstorm',
  'seagulls_and_tropical_birds',
];

export interface AmbienceStateInput {
  screen: ScreenState;
  mode: GameMode;
  weather: WeatherType;
  underwater: boolean;
  onIsland: boolean;
  raftSpeed: number;
  hasPirateRaid: boolean;
  hasActiveBoss: boolean;
  bossIsLegendary: boolean;
  inCombat: boolean;
}

export function matchAudioFilenameToSlot(fileName: string): SoundSlotKey | null {
  const base = fileName
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9]+/g, '_');

  for (const slot of SOUND_SLOTS) {
    if (base === slot.key) return slot.key;
  }

  let bestSlot: SoundSlotKey | null = null;
  let bestScore = 0;
  for (const slot of SOUND_SLOTS) {
    for (const kw of slot.keywords) {
      if (base.includes(kw)) {
        const score = kw.length + (base === kw ? 10 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestSlot = slot.key;
        }
      }
    }
  }
  return bestSlot;
}

export class OceanAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  private initialized = false;
  private muted = false;
  private externalMuted = false;
  private weather: WeatherType = 'clear';
  private underwater = false;
  private combatIntensity = 0;
  private volumes = { master: 0.8, sfx: 0.9, music: 0.48, ambience: 0.65 };

  private isEffectivelyMuted(): boolean {
    return this.muted || this.externalMuted;
  }

  // Bundled MP3 WebAudio buffers (lazy-loaded & cached from /public/sounds/*.mp3)
  private bundledBuffers = new Map<BundledSfxKey, AudioBuffer>();
  private bundledLoading = new Set<BundledSfxKey>();
  private activeSfxCooldown = new Map<string, number>();

  // Streaming HTMLAudioElements for large music & looping ambience MP3s (zero PCM RAM bloat!)
  private musicElements = new Map<MusicTrackKey, HTMLAudioElement>();
  private currentMusicKey: MusicTrackKey | null = null;
  private victoryMusicUntil = 0;
  private ambienceElements = new Map<AmbienceTrackKey, HTMLAudioElement>();
  private ambienceTargets: Record<AmbienceTrackKey, number> = {
    ocean_waves: 0.55,
    wind_ambience: 0.18,
    raft_splash: 0,
    rain_storm: 0,
    underwater: 0,
    wildlife: 0,
    seagulls: 0.18,
    pirate_approach: 0,
  };
  private seaCreatureGrowlEl: HTMLAudioElement | null = null;
  private mixTimer: number | null = null;
  private bubbleTimer: number | null = null;

  // Custom user-uploaded audio buffers (MP3 / WAV / OGG / M4A via Sound Studio)
  private customRaw = new Map<SoundSlotKey, StoredCustomSound>();
  private customBuffers = new Map<SoundSlotKey, AudioBuffer>();
  private customLoopNodes = new Map<'ocean_ambience' | 'rain_ambience' | 'music', { src: AudioBufferSourceNode; gain: GainNode }>();
  private previewSource: AudioBufferSourceNode | null = null;
  private gestureHandler: () => void;

  constructor() {
    this.gestureHandler = () => {
      this.unlock();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.gestureHandler, { passive: true, capture: true });
      window.addEventListener('keydown', this.gestureHandler, { passive: true, capture: true });
      window.addEventListener('touchstart', this.gestureHandler, { passive: true, capture: true });
    }
  }

  public async loadCustomSoundsFromStorage(): Promise<Record<string, string>> {
    const stored = await loadAllCustomSounds();
    for (const item of stored) {
      const key = item.key as SoundSlotKey;
      this.customRaw.set(key, item);
    }
    if (this.initialized && this.ctx) {
      await this.decodeAllPendingCustomSounds();
    }
    return this.getCustomSoundNames();
  }

  public getCustomSoundNames(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of this.customRaw.entries()) {
      out[k] = v.fileName;
    }
    return out;
  }

  private async decodeAllPendingCustomSounds() {
    if (!this.ctx) return;
    for (const [key, stored] of this.customRaw.entries()) {
      if (this.customBuffers.has(key)) continue;
      try {
        const decoded = await this.ctx.decodeAudioData(stored.data.slice(0));
        this.customBuffers.set(key, decoded);
      } catch {
        // Ignore undecodable files
      }
    }
    this.syncCustomLoops();
  }

  public async setCustomSound(key: SoundSlotKey, file: File): Promise<{ ok: boolean; error?: string }> {
    try {
      const data = await file.arrayBuffer();
      this.unlock();
      if (this.ctx) {
        const decoded = await this.ctx.decodeAudioData(data.slice(0));
        this.customBuffers.set(key, decoded);
      }
      this.customRaw.set(key, {
        key,
        fileName: file.name,
        mimeType: file.type || 'audio/mpeg',
        data,
        updatedAt: Date.now(),
      });
      await saveCustomSound(key, file.name, file.type || 'audio/mpeg', data);
      if (key === 'ocean_ambience' || key === 'rain_ambience' || key === 'music') {
        this.syncCustomLoops();
      }
      return { ok: true };
    } catch {
      return { ok: false, error: `Could not decode "${file.name}". Please upload a valid MP3, WAV, OGG, or M4A file.` };
    }
  }

  public async setCustomSoundBatch(files: FileList | File[]): Promise<{
    matched: Array<{ fileName: string; slotKey: SoundSlotKey; label: string }>;
    unmatched: string[];
    failed: string[];
  }> {
    const arr = Array.from(files);
    const matched: Array<{ fileName: string; slotKey: SoundSlotKey; label: string }> = [];
    const unmatched: string[] = [];
    const failed: string[] = [];

    for (const file of arr) {
      const slotKey = matchAudioFilenameToSlot(file.name);
      if (!slotKey) {
        unmatched.push(file.name);
        continue;
      }
      const res = await this.setCustomSound(slotKey, file);
      if (res.ok) {
        const meta = SOUND_SLOTS.find((s) => s.key === slotKey);
        matched.push({ fileName: file.name, slotKey, label: meta?.label || slotKey });
      } else {
        failed.push(file.name);
      }
    }
    return { matched, unmatched, failed };
  }

  public async removeCustomSound(key: SoundSlotKey): Promise<void> {
    this.customRaw.delete(key);
    this.customBuffers.delete(key);
    await deleteCustomSound(key);
    if (key === 'ocean_ambience' || key === 'rain_ambience' || key === 'music') {
      this.stopCustomLoop(key);
      this.syncCustomLoops();
    }
  }

  public async clearCustomSounds(): Promise<void> {
    this.customRaw.clear();
    this.customBuffers.clear();
    this.stopCustomLoop('ocean_ambience');
    this.stopCustomLoop('rain_ambience');
    this.stopCustomLoop('music');
    await clearAllCustomSounds();
    this.syncCustomLoops();
  }

  public unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.kickStreamingPlayback();
      return;
    }
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
    } catch {
      return;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -10;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 3.5;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.14;

    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.ambienceGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();

    this.sfxGain.connect(this.masterGain);
    this.ambienceGain.connect(this.masterGain);
    this.musicGain.connect(this.masterGain);
    this.masterGain.connect(this.compressor);
    this.compressor.connect(this.ctx.destination);

    // Fallback noise buffers while MP3s finish fetching on first second
    const len = this.ctx.sampleRate * 2;
    this.whiteNoiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    this.pinkNoiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const whiteData = this.whiteNoiseBuffer.getChannelData(0);
    const pinkData = this.pinkNoiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      whiteData[i] = white;
      b0 = 0.997 * b0 + white * 0.055;
      b1 = 0.985 * b1 + white * 0.065;
      b2 = 0.95 * b2 + white * 0.095;
      pinkData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2) * 1.45 + white * 0.22));
    }

    this.initialized = true;
    this.applyVolumes();
    this.startStreamMixLoop();
    this.preloadBundledSfxBatch();
    this.decodeAllPendingCustomSounds().catch(() => {});
    this.setMusicTrack(this.currentMusicKey ?? 'main_menu');
    this.kickStreamingPlayback();
  }

  private ensureReady(): boolean {
    if (!this.initialized) {
      this.unlock();
    }
    if (!this.ctx || this.isEffectivelyMuted()) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  // ==================== BUNDLED /public/sounds/*.mp3 LOADER & SLICER ====================

  private preloadBundledSfxBatch() {
    // Load priority SFX in staggered batches so we don't saturate network on first frame
    PRIORITY_SFX.forEach((key, idx) => {
      window.setTimeout(() => {
        this.loadBundledSfx(key).catch(() => {});
      }, idx * 45);
    });
  }

  private async loadBundledSfx(key: BundledSfxKey): Promise<AudioBuffer | null> {
    const cached = this.bundledBuffers.get(key);
    if (cached) return cached;
    if (this.bundledLoading.has(key) || !this.ctx) return null;
    this.bundledLoading.add(key);
    try {
      const res = await fetch(`./sounds/${key}.mp3`);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      if (!this.ctx) return null;
      const decoded = await this.ctx.decodeAudioData(arr);
      this.bundledBuffers.set(key, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      this.bundledLoading.delete(key);
    }
  }

  /**
   * Plays a bundled MP3 sound effect cleanly, optionally slicing a crisp window
   * from longer multi-variation SFX files with smooth attack/release fades so
   * footsteps, sword swings, and hammer hits never overlap noisily!
   */
  private playBundledSfx(
    key: BundledSfxKey,
    opts?: {
      gain?: number;
      maxDuration?: number;
      randomSlice?: boolean;
      pitchJitter?: number;
      playbackRate?: number;
      cooldownMs?: number;
      targetBus?: 'sfx' | 'ambience';
    },
  ): boolean {
    if (!this.ensureReady() || !this.ctx) return false;

    const cooldownMs = opts?.cooldownMs ?? 0;
    if (cooldownMs > 0) {
      const nowMs = performance.now();
      const prev = this.activeSfxCooldown.get(key) ?? 0;
      if (nowMs - prev < cooldownMs) return true;
      this.activeSfxCooldown.set(key, nowMs);
    }

    const buf = this.bundledBuffers.get(key);
    if (!buf) {
      // Trigger async decode for next call and let instant fallback sound play right now
      this.loadBundledSfx(key).catch(() => {});
      return false;
    }

    const bus = opts?.targetBus === 'ambience' ? this.ambienceGain : this.sfxGain;
    if (!bus) return false;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const rate =
      (opts?.playbackRate ?? 1.0) +
      (opts?.pitchJitter ? (Math.random() * 2 - 1) * opts.pitchJitter : 0);
    src.playbackRate.value = Math.max(0.5, Math.min(2.0, rate));

    const maxDur = opts?.maxDuration && opts.maxDuration < buf.duration ? opts.maxDuration : buf.duration;
    let offset = 0;
    if (opts?.randomSlice && buf.duration > maxDur + 0.35) {
      // Keep inside active interior so we avoid trailing silence
      const maxStart = Math.max(0, buf.duration - maxDur - 0.25);
      offset = Math.random() * maxStart;
    }

    const g = this.ctx.createGain();
    const peak = opts?.gain ?? 0.9;
    const now = this.ctx.currentTime;
    const realDur = maxDur / src.playbackRate.value;
    const fadeIn = offset > 0.02 ? 0.02 : 0.004;
    const fadeOut = Math.min(0.18, realDur * 0.28);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + fadeIn);
    if (realDur > fadeIn + fadeOut) {
      g.gain.setValueAtTime(peak, now + realDur - fadeOut);
    }
    g.gain.exponentialRampToValueAtTime(0.001, now + realDur);

    src.connect(g);
    g.connect(bus);
    src.start(now, offset, maxDur + 0.02);
    return true;
  }

  // ==================== STREAMING MUSIC & DYNAMIC AMBIENCE MIXER ====================

  private getOrCreateMusicEl(key: MusicTrackKey): HTMLAudioElement {
    let el = this.musicElements.get(key);
    if (!el) {
      el = new Audio(MUSIC_TRACK_FILES[key]);
      el.loop = key !== 'victory';
      el.preload = 'none';
      el.volume = 0;
      this.musicElements.set(key, el);
    }
    return el;
  }

  private getOrCreateAmbienceEl(key: AmbienceTrackKey): HTMLAudioElement {
    let el = this.ambienceElements.get(key);
    if (!el) {
      el = new Audio(AMBIENCE_TRACK_FILES[key]);
      el.loop = true;
      el.preload = 'none';
      el.volume = 0;
      this.ambienceElements.set(key, el);
    }
    return el;
  }

  public setMusicTrack(key: MusicTrackKey) {
    if (this.currentMusicKey === key) return;
    this.currentMusicKey = key;
    if (this.initialized) {
      this.kickStreamingPlayback();
    }
  }

  private kickStreamingPlayback() {
    if (this.isEffectivelyMuted()) return;
    // Kick active music track (unless custom Music override is uploaded in Sound Studio)
    if (this.currentMusicKey && !this.customBuffers.has('music') && this.volumes.master * this.volumes.music > 0.01) {
      const el = this.getOrCreateMusicEl(this.currentMusicKey);
      if (el.paused) {
        el.play().catch(() => {});
      }
    }
    // Kick any ambience loop whose target > 0.02
    const ambScale = this.volumes.master * this.volumes.ambience;
    if (ambScale > 0.01) {
      (Object.keys(this.ambienceTargets) as AmbienceTrackKey[]).forEach((k) => {
        if (k === 'ocean_waves' && this.customBuffers.has('ocean_ambience')) return;
        if (k === 'rain_storm' && this.customBuffers.has('rain_ambience')) return;
        if (this.ambienceTargets[k] > 0.02) {
          const el = this.getOrCreateAmbienceEl(k);
          if (el.paused) {
            el.play().catch(() => {});
          }
        }
      });
    }
  }

  public updateAmbienceState(state: AmbienceStateInput) {
    this.weather = state.weather;
    this.underwater = state.underwater;

    // 1. Choose dynamic music track
    let targetMusic: MusicTrackKey = 'exploration';
    if (state.screen === 'menu') {
      targetMusic = 'main_menu';
    } else if (performance.now() < this.victoryMusicUntil) {
      targetMusic = 'victory';
    } else if (state.mode === 'tdm') {
      targetMusic = 'tdm';
    } else if (state.hasActiveBoss) {
      targetMusic = state.bossIsLegendary ? 'legendary_boss' : 'boss';
    } else if (state.hasPirateRaid) {
      targetMusic = 'pirate';
    } else if (state.inCombat || this.combatIntensity > 0.45) {
      targetMusic = 'combat';
    } else {
      targetMusic = 'exploration';
    }
    this.setMusicTrack(targetMusic);

    // 2. Compute smooth target volumes for all 8 environmental ambience layers
    const isStorm = state.weather === 'storm';
    const isRain = state.weather === 'rain';
    const isWindy = state.weather === 'windy';
    const isSnow = state.weather === 'snow';
    const isFog = state.weather === 'fog';
    if (state.screen === 'menu') {
      this.ambienceTargets = {
        ocean_waves: 0.38,
        wind_ambience: 0.14,
        raft_splash: 0.08,
        rain_storm: 0,
        underwater: 0,
        wildlife: 0,
        seagulls: 0.14,
        pirate_approach: 0,
      };
    } else if (state.underwater) {
      this.ambienceTargets = {
        ocean_waves: 0.06,
        wind_ambience: 0,
        raft_splash: 0,
        rain_storm: 0,
        underwater: 0.65,
        wildlife: 0,
        seagulls: 0,
        pirate_approach: 0,
      };
    } else {
      const speedNorm = Math.min(1, Math.max(0, state.raftSpeed / 7.5));
      this.ambienceTargets = {
        ocean_waves: state.onIsland
          ? 0.22
          : isStorm
            ? 0.68
            : isWindy
              ? 0.58
              : isSnow || isFog
                ? 0.34
                : 0.45,
        wind_ambience: isWindy
          ? 0.66
          : isStorm
            ? 0.58
            : isSnow
              ? 0.48
              : isRain
                ? 0.34
                : isFog
                  ? 0.18
                  : 0.16 + speedNorm * 0.2,
        raft_splash: state.onIsland ? 0 : speedNorm > 0.08 ? 0.14 + speedNorm * 0.42 : 0.06,
        rain_storm: isStorm ? 0.65 : isRain ? 0.4 : 0,
        underwater: 0,
        wildlife: state.onIsland && !isStorm && !isSnow ? 0.44 : 0,
        seagulls:
          !isStorm && !isSnow && !isFog && !state.hasActiveBoss && !state.hasPirateRaid
            ? state.onIsland
              ? 0.28
              : 0.14
            : 0,
        pirate_approach: state.hasPirateRaid ? 0.34 : 0,
      };
    }
  }

  private startStreamMixLoop() {
    if (this.mixTimer) window.clearInterval(this.mixTimer);
    this.mixTimer = window.setInterval(() => {
      const master = this.isEffectivelyMuted() ? 0 : this.volumes.master;
      const musicVol = master * this.volumes.music * 0.55;
      const ambVol = master * this.volumes.ambience * 0.72;
      const hasCustomMusic = this.customBuffers.has('music');

      // Crossfade music tracks smoothly
      for (const [k, el] of this.musicElements.entries()) {
        const target = !hasCustomMusic && k === this.currentMusicKey ? musicVol : 0;
        const next = el.volume + (target - el.volume) * 0.18;
        if (target > 0.01 && el.paused && this.initialized) {
          el.play().catch(() => {});
        }
        el.volume = Math.max(0, Math.min(1, next));
        if (target === 0 && el.volume < 0.01 && !el.paused) {
          el.volume = 0;
          el.pause();
        }
      }

      // Crossfade environmental ambience layers smoothly
      for (const [k, el] of this.ambienceElements.entries()) {
        const blockedByCustom =
          (k === 'ocean_waves' && this.customBuffers.has('ocean_ambience')) ||
          (k === 'rain_storm' && this.customBuffers.has('rain_ambience'));
        const target = blockedByCustom ? 0 : this.ambienceTargets[k] * ambVol;
        const next = el.volume + (target - el.volume) * 0.18;
        if (target > 0.01 && el.paused && this.initialized) {
          el.play().catch(() => {});
        }
        el.volume = Math.max(0, Math.min(1, next));
        if (target === 0 && el.volume < 0.008 && !el.paused) {
          el.volume = 0;
          el.pause();
        }
      }
    }, 140);

    // Periodic underwater bubble SFX while diving
    if (this.bubbleTimer) window.clearInterval(this.bubbleTimer);
    this.bubbleTimer = window.setInterval(() => {
      if (!this.initialized || this.isEffectivelyMuted() || !this.underwater) return;
      if (Math.random() < 0.72) {
        this.playBundledSfx('underwater_bubbles', {
          gain: 0.52,
          maxDuration: 2.2,
          randomSlice: true,
          targetBus: 'ambience',
        });
      }
    }, 3400);
  }

  private stopCustomLoop(key: 'ocean_ambience' | 'rain_ambience' | 'music') {
    const existing = this.customLoopNodes.get(key);
    if (existing) {
      try {
        existing.src.stop();
        existing.src.disconnect();
        existing.gain.disconnect();
      } catch {
        // Ignore
      }
      this.customLoopNodes.delete(key);
    }
  }

  private syncCustomLoops() {
    if (!this.ctx || !this.ambienceGain || !this.musicGain) return;

    const oceanBuf = this.customBuffers.get('ocean_ambience');
    if (oceanBuf) {
      this.stopCustomLoop('ocean_ambience');
      const src = this.ctx.createBufferSource();
      src.buffer = oceanBuf;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0.65;
      src.connect(g);
      g.connect(this.ambienceGain);
      src.start();
      this.customLoopNodes.set('ocean_ambience', { src, gain: g });
    } else {
      this.stopCustomLoop('ocean_ambience');
    }

    const rainBuf = this.customBuffers.get('rain_ambience');
    const rainLevel = this.weather === 'storm' ? 0.55 : this.weather === 'rain' ? 0.34 : 0.0001;
    if (rainBuf) {
      this.stopCustomLoop('rain_ambience');
      const src = this.ctx.createBufferSource();
      src.buffer = rainBuf;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = rainLevel;
      src.connect(g);
      g.connect(this.ambienceGain);
      src.start();
      this.customLoopNodes.set('rain_ambience', { src, gain: g });
    } else {
      this.stopCustomLoop('rain_ambience');
    }

    const musicBuf = this.customBuffers.get('music');
    if (musicBuf) {
      this.stopCustomLoop('music');
      const src = this.ctx.createBufferSource();
      src.buffer = musicBuf;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0.55;
      src.connect(g);
      g.connect(this.musicGain);
      src.start();
      this.customLoopNodes.set('music', { src, gain: g });
    } else {
      this.stopCustomLoop('music');
    }
  }

  public setExternalMute(muted: boolean) {
    if (this.externalMuted === muted) return;
    this.externalMuted = muted;
    this.applyVolumes();
    if (this.isEffectivelyMuted()) {
      for (const el of this.musicElements.values()) {
        el.volume = 0;
        if (!el.paused) el.pause();
      }
      for (const el of this.ambienceElements.values()) {
        el.volume = 0;
        if (!el.paused) el.pause();
      }
      if (this.seaCreatureGrowlEl && !this.seaCreatureGrowlEl.paused) {
        this.seaCreatureGrowlEl.pause();
      }
      if (this.previewSource) {
        try {
          this.previewSource.stop();
        } catch {
          // Ignore
        }
        this.previewSource = null;
      }
    } else if (this.initialized) {
      this.kickStreamingPlayback();
    }
  }

  public applySettings(settings: GameSettings) {
    this.muted = Boolean(settings.muted);
    this.volumes = {
      master: Number.isFinite(settings.masterVolume) ? settings.masterVolume : 0.8,
      sfx: Number.isFinite(settings.sfxVolume) ? settings.sfxVolume : 0.9,
      music: Number.isFinite(settings.musicVolume) ? settings.musicVolume : 0.48,
      ambience: Number.isFinite(settings.ambienceVolume) ? settings.ambienceVolume : 0.65,
    };
    this.applyVolumes();
    if (this.isEffectivelyMuted()) {
      for (const el of this.musicElements.values()) {
        el.volume = 0;
        if (!el.paused) el.pause();
      }
      for (const el of this.ambienceElements.values()) {
        el.volume = 0;
        if (!el.paused) el.pause();
      }
    } else if (this.initialized) {
      this.kickStreamingPlayback();
    }
  }

  private applyVolumes() {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambienceGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this.isEffectivelyMuted() ? 0 : this.volumes.master, now);
    this.sfxGain.gain.setValueAtTime(this.volumes.sfx * 1.45, now);
    this.ambienceGain.gain.setValueAtTime(this.volumes.ambience * 0.95, now);
    this.musicGain.gain.setValueAtTime(this.volumes.music * 0.85, now);
  }

  public setUnderwater(underwater: boolean) {
    this.underwater = underwater;
  }

  public setWeather(weather: WeatherType) {
    this.weather = weather;
    const customRain = this.customLoopNodes.get('rain_ambience');
    if (customRain && this.ctx) {
      const target = weather === 'storm' ? 0.55 : weather === 'rain' ? 0.34 : 0.0001;
      customRain.gain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
    }
  }

  public setCombatIntensity(intensity: number) {
    this.combatIntensity = Math.max(0, Math.min(1, intensity));
  }

  private playCustomBuffer(
    key: SoundSlotKey,
    gainScale = 1,
    pitchJitter = 0,
    targetBus: 'sfx' | 'ambience' | 'music' = 'sfx',
  ): boolean {
    if (!this.ensureReady() || !this.ctx) return false;
    const buf = this.customBuffers.get(key);
    if (!buf) return false;
    const bus = targetBus === 'ambience' ? this.ambienceGain : targetBus === 'music' ? this.musicGain : this.sfxGain;
    if (!bus) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    if (pitchJitter > 0) {
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitchJitter;
    }
    const g = this.ctx.createGain();
    g.gain.value = gainScale;
    src.connect(g);
    g.connect(bus);
    src.start();
    return true;
  }

  public previewSound(key: SoundSlotKey) {
    if (this.isEffectivelyMuted()) return;
    this.unlock();
    if (this.previewSource) {
      try {
        this.previewSource.stop();
      } catch {
        // Ignore
      }
      this.previewSource = null;
    }
    if (this.ctx && this.sfxGain && this.customBuffers.has(key)) {
      const buf = this.customBuffers.get(key)!;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.value = 0.85;
      src.connect(g);
      g.connect(this.sfxGain);
      src.start();
      if (buf.duration > 4.5) {
        g.gain.setValueAtTime(0.85, this.ctx.currentTime + 3.8);
        g.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 4.5);
        src.stop(this.ctx.currentTime + 4.55);
      }
      this.previewSource = src;
      return;
    }

    switch (key) {
      case 'ocean_ambience': {
        const el = new Audio('./sounds/ocean_waves.mp3');
        el.volume = 0.65;
        el.play().catch(() => {});
        window.setTimeout(() => el.pause(), 3200);
        break;
      }
      case 'rain_ambience':
        this.playThunder();
        break;
      case 'music': {
        const el = new Audio('./sounds/peaceful_ocean_exploration_music.mp3');
        el.volume = 0.55;
        el.play().catch(() => {});
        window.setTimeout(() => el.pause(), 3600);
        break;
      }
      case 'seagull':
        this.playSeagull(0.85);
        break;
      case 'footstep_wood':
        this.playFootstep('wood', false);
        break;
      case 'footstep_sand':
        this.playFootstep('sand', true);
        break;
      case 'footstep_water':
        this.playFootstep('water', false);
        break;
      case 'heavy_land':
        this.playJump();
        break;
      case 'splash':
        this.playSplash();
        break;
      case 'tree_chop':
        this.playTreeChop();
        break;
      case 'tree_fall':
        this.playTreeFall();
        break;
      case 'chest_open':
        this.playChestOpen();
        break;
      case 'hook_throw':
        this.playHookThrow();
        break;
      case 'pickup':
        this.playPickup();
        break;
      case 'build':
        this.playBuild();
        break;
      case 'craft':
        this.playCraft();
        break;
      case 'eat_drink':
        this.playFishCatch();
        break;
      case 'swing':
        this.playSwing();
        break;
      case 'gunshot':
        this.playGunshot();
        break;
      case 'reload':
        this.playReload();
        break;
      case 'cannon':
        this.playCannon();
        break;
      case 'hit':
        this.playHit();
        break;
      case 'damage':
        this.playDamage();
        break;
      case 'thunder':
        this.playThunder();
        break;
      case 'boss_roar':
        this.playBossRoar();
        break;
      case 'pirate_horn':
        this.playPirateHorn();
        break;
    }
  }

  // ==================== INSTANT FALLBACK SYNTH (used only if an MP3 is still fetching) ====================

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
  ) {
    if (!this.ensureReady() || !this.ctx || !this.sfxGain) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + duration);
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(Math.min(1.0, gainPeak), start + Math.min(0.01, duration * 0.25));
    g.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  private playNoiseBurst(
    duration: number,
    filterFreq: number,
    gainPeak: number,
    filterType: BiquadFilterType = 'bandpass',
    delay = 0,
    usePink = false,
  ) {
    if (!this.ensureReady() || !this.ctx || !this.sfxGain) return;
    const buf = usePink ? this.pinkNoiseBuffer : this.whiteNoiseBuffer;
    if (!buf) return;
    const start = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, start);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(1.0, gainPeak), start);
    g.gain.exponentialRampToValueAtTime(0.001, start + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(start, Math.random() * 0.8, duration + 0.02);
  }

  // ==================== ALL 50 GAMEPLAY SOUND EFFECT METHODS ====================

  public playUiClick() {
    if (this.playBundledSfx('button_click', { gain: 0.72, pitchJitter: 0.04, cooldownMs: 45 })) return;
    this.playTone(540, 380, 0.05, 'triangle', 0.22);
  }

  public playJump() {
    if (this.playBundledSfx('jumping', { gain: 0.8, maxDuration: 1.0, pitchJitter: 0.06, cooldownMs: 180 })) return;
    this.playTone(170, 340, 0.14, 'sine', 0.24);
  }

  public playDoor() {
    if (this.playBundledSfx('door_opening_and_closing', { gain: 0.75, maxDuration: 1.5, randomSlice: true, cooldownMs: 450 })) return;
    this.playTone(190, 260, 0.18, 'sawtooth', 0.18);
  }

  public playSailToggle() {
    if (this.playBundledSfx('rope_pulling', { gain: 0.82, maxDuration: 1.4, randomSlice: true, cooldownMs: 250 })) return;
    this.playNoiseBurst(0.24, 720, 0.45, 'lowpass', 0, true);
  }

  public playRopePull() {
    if (this.playBundledSfx('rope_pulling', { gain: 0.78, maxDuration: 1.3, randomSlice: true, cooldownMs: 250 })) return;
    this.playNoiseBurst(0.18, 860, 0.35, 'bandpass');
  }

  public playEngineHelm() {
    if (this.playBundledSfx('engine_starting_and_running', { gain: 0.78, maxDuration: 2.4, randomSlice: false, cooldownMs: 600 })) return;
    this.playTone(95, 160, 0.4, 'sawtooth', 0.26);
  }

  public playAnchor() {
    if (this.playBundledSfx('rope_pulling', { gain: 0.88, maxDuration: 1.6, playbackRate: 0.82, cooldownMs: 300 })) return;
    this.playTone(115, 38, 0.38, 'sawtooth', 0.42);
  }

  public playRepair() {
    if (this.playBundledSfx('repairing_structures', { gain: 0.85, maxDuration: 1.6, pitchJitter: 0.06, cooldownMs: 140 })) return;
    this.playBuild();
  }

  public playDemolish() {
    if (this.playBundledSfx('breaking_structures', { gain: 0.88, maxDuration: 1.4, randomSlice: true, pitchJitter: 0.07, cooldownMs: 140 })) return;
    this.playNoiseBurst(0.18, 920, 0.48, 'bandpass');
  }

  public playSeagull(volumeScale = 0.65) {
    if (this.playCustomBuffer('seagull', volumeScale, 0.08, 'ambience')) return;
    if (this.playBundledSfx('seagulls_and_tropical_birds', { gain: volumeScale, maxDuration: 2.8, randomSlice: true, targetBus: 'ambience' })) return;
  }

  public playHookThrow() {
    if (this.playCustomBuffer('hook_throw', 0.95, 0.06)) return;
    if (this.playBundledSfx('grappling_hook_throwing', { gain: 0.85, maxDuration: 1.4, randomSlice: true, pitchJitter: 0.06 })) return;
    this.playNoiseBurst(0.22, 1100, 0.44, 'bandpass');
  }

  public playSplash() {
    if (this.playCustomBuffer('splash', 1.0, 0.08)) return;
    if (this.playBundledSfx('swimming_and_diving', { gain: 0.85, maxDuration: 1.5, randomSlice: true, pitchJitter: 0.07, cooldownMs: 220 })) return;
    this.playNoiseBurst(0.4, 760, 0.52, 'lowpass', 0, true);
  }

  public playFishCatch() {
    if (this.playBundledSfx('fish_biting_and_catching', { gain: 0.88, maxDuration: 2.1, randomSlice: true, pitchJitter: 0.05 })) return;
    this.playSplash();
  }

  public playTreeChop() {
    if (this.playCustomBuffer('tree_chop', 1.0, 0.09)) return;
    if (this.playBundledSfx('breaking_structures', { gain: 0.86, maxDuration: 0.85, randomSlice: true, pitchJitter: 0.1, cooldownMs: 120 })) return;
    this.playTone(150, 62, 0.11, 'triangle', 0.46);
  }

  public playTreeFall() {
    if (this.playCustomBuffer('tree_fall', 1.0, 0.05)) return;
    if (this.playBundledSfx('breaking_structures', { gain: 0.98, maxDuration: 2.2, playbackRate: 0.86, randomSlice: true })) return;
    this.playNoiseBurst(0.5, 520, 0.56, 'lowpass', 0.1, true);
  }

  public playChestOpen() {
    if (this.playCustomBuffer('chest_open', 1.0, 0.04)) return;
    if (this.playBundledSfx('chest_opening_and_closing', { gain: 0.9, maxDuration: 2.2, randomSlice: false })) return;
    this.playTone(880, 1175, 0.16, 'triangle', 0.3);
  }

  public playRareDiscovery() {
    if (this.playBundledSfx('rare_item_discovery', { gain: 0.92, maxDuration: 3.4 })) return;
    this.playPickup();
  }

  public playPickup() {
    if (this.playCustomBuffer('pickup', 0.95, 0.05)) return;
    if (this.playBundledSfx('rare_item_discovery', { gain: 0.65, maxDuration: 0.85, playbackRate: 1.25, pitchJitter: 0.06, cooldownMs: 90 })) return;
    this.playTone(540, 810, 0.11, 'triangle', 0.3);
  }

  public playBuild() {
    if (this.playCustomBuffer('build', 1.0, 0.08)) return;
    if (this.playBundledSfx('hammering_and_building', { gain: 0.92, maxDuration: 1.15, randomSlice: true, pitchJitter: 0.08, cooldownMs: 110 })) return;
    this.playTone(175, 72, 0.13, 'square', 0.34);
  }

  public playCraft() {
    if (this.playCustomBuffer('craft', 1.0, 0.04)) return;
    if (this.playBundledSfx('crafting_sound', { gain: 0.9, maxDuration: 2.0, pitchJitter: 0.04 })) return;
    this.playTone(440, 660, 0.1, 'triangle', 0.3);
  }

  public playQuestComplete() {
    if (this.playBundledSfx('quest_completed', { gain: 0.95, maxDuration: 2.2 })) return;
    this.playCraft();
  }

  public playLevelUp() {
    if (this.playBundledSfx('level_up', { gain: 0.95, maxDuration: 1.8 })) return;
    this.playCraft();
  }

  public playCrewReaction() {
    if (this.playBundledSfx('crew_dialogue_and_reactions', { gain: 0.84, maxDuration: 2.1, randomSlice: true, pitchJitter: 0.05, cooldownMs: 350 })) return;
    this.playPickup();
  }

  public playNpcWarning() {
    if (this.playBundledSfx('npc_warning_sounds', { gain: 0.88, maxDuration: 1.2, cooldownMs: 800 })) return;
    this.playTone(620, 440, 0.25, 'triangle', 0.32);
  }

  public playPlayerJoin() {
    if (this.playBundledSfx('player_joining', { gain: 0.86, maxDuration: 2.0 })) return;
    this.playPickup();
  }

  public playPirateShout() {
    if (this.playBundledSfx('pirate_shouting', { gain: 0.82, maxDuration: 1.8, randomSlice: true, pitchJitter: 0.08, cooldownMs: 900 })) return;
  }

  public playSwing() {
    if (this.playCustomBuffer('swing', 0.95, 0.08)) return;
    if (this.playBundledSfx('sword_swinging_and_hitting', { gain: 0.85, maxDuration: 0.75, randomSlice: true, pitchJitter: 0.1, cooldownMs: 110 })) return;
    this.playNoiseBurst(0.16, 1450, 0.44, 'bandpass');
  }

  public playWeaponSpecial(weaponId: string) {
    if (this.playBundledSfx('sword_swinging_and_hitting', {
      gain: 0.98,
      maxDuration: 1.05,
      playbackRate: weaponId === 'worldbreaker_hammer' ? 0.72 : weaponId === 'void_scythe' ? 0.85 : 1.08,
      randomSlice: true,
    })) {
      return;
    }
    this.playSwing();
  }

  public playGunshot() {
    if (this.playCustomBuffer('gunshot', 1.0, 0.05)) return;
    if (this.playBundledSfx('canon_it', { gain: 0.82, maxDuration: 0.85, playbackRate: 1.38, pitchJitter: 0.07 })) return;
    this.playNoiseBurst(0.22, 900, 0.65, 'lowpass');
  }

  public playReload() {
    if (this.playCustomBuffer('reload', 1.0, 0.04)) return;
    if (this.playBundledSfx('repairing_structures', { gain: 0.72, maxDuration: 0.9, playbackRate: 1.25 })) return;
    this.playTone(640, 880, 0.08, 'triangle', 0.24);
  }

  public playCannon() {
    if (this.playCustomBuffer('cannon', 1.0, 0.04)) return;
    if (this.playBundledSfx('canon_it', { gain: 1.0, maxDuration: 1.9, playbackRate: 0.94, pitchJitter: 0.04 })) return;
    this.playNoiseBurst(0.68, 240, 0.85, 'lowpass', 0, true);
  }

  public playHit() {
    if (this.playCustomBuffer('hit', 1.0, 0.08)) return;
    if (this.playBundledSfx('sword_swinging_and_hitting', { gain: 0.9, maxDuration: 0.65, randomSlice: true, pitchJitter: 0.12, cooldownMs: 80 })) return;
    this.playTone(250, 88, 0.1, 'sawtooth', 0.42);
  }

  public playBossHit() {
    if (this.playBundledSfx('boss_taking_damage', { gain: 0.9, maxDuration: 1.2, randomSlice: true, pitchJitter: 0.08, cooldownMs: 160 })) return;
    this.playHit();
  }

  public playBossRewardDrop() {
    if (this.playBundledSfx('boss_reward_drop', { gain: 0.96, maxDuration: 4.2 })) return;
    this.playRareDiscovery();
  }

  public playSharkBite() {
    // Stream a brief growl clip from sea_creature_growls.mp3 (5 MB file) without decoding entire file to RAM
    if (!this.isEffectivelyMuted() && this.initialized) {
      try {
        if (!this.seaCreatureGrowlEl) {
          this.seaCreatureGrowlEl = new Audio('./sounds/sea_creature_growls.mp3');
          this.seaCreatureGrowlEl.preload = 'none';
        }
        const el = this.seaCreatureGrowlEl;
        el.volume = Math.min(1, this.volumes.master * this.volumes.sfx * 0.85);
        if (el.readyState >= 1 && el.duration > 6) {
          el.currentTime = Math.random() * (el.duration - 4);
        }
        el.play().catch(() => {});
        window.setTimeout(() => {
          el.pause();
        }, 1800);
        return;
      } catch {
        // Fallback below
      }
    }
    this.playTone(165, 58, 0.2, 'sawtooth', 0.48);
  }

  public playDamage() {
    if (this.playCustomBuffer('damage', 1.0, 0.06)) return;
    if (this.playBundledSfx('player_taking_damage', { gain: 0.92, maxDuration: 1.15, randomSlice: true, pitchJitter: 0.07, cooldownMs: 220 })) return;
    this.playTone(150, 52, 0.25, 'sawtooth', 0.48);
  }

  public playPlayerDeath() {
    if (this.playBundledSfx('player_death', { gain: 0.98, maxDuration: 1.1 })) return;
    this.playTone(185, 62, 0.85, 'sawtooth', 0.46);
  }

  public playVictoryFanfare() {
    this.victoryMusicUntil = performance.now() + 14000;
    this.setMusicTrack('victory');
    const el = this.getOrCreateMusicEl('victory');
    el.currentTime = 0;
    this.kickStreamingPlayback();
  }

  public playEatDrink() {
    if (this.playCustomBuffer('eat_drink', 1.0, 0.06)) return;
    this.playTone(340, 490, 0.11, 'sine', 0.3);
    this.playTone(440, 600, 0.13, 'sine', 0.28, 0.1);
  }

  public playFootstep(surface: 'wood' | 'sand' | 'water', sprinting = false) {
    const slotKey: SoundSlotKey =
      surface === 'wood' ? 'footstep_wood' : surface === 'sand' ? 'footstep_sand' : 'footstep_water';
    if (this.playCustomBuffer(slotKey, 0.85, 0.11)) return;
    if (surface === 'water') {
      if (this.playBundledSfx('swimming_and_diving', { gain: 0.55, maxDuration: 0.55, randomSlice: true, pitchJitter: 0.1, cooldownMs: 220 })) return;
    } else if (sprinting) {
      if (this.playBundledSfx('running_footsteps', { gain: 0.62, maxDuration: 0.42, randomSlice: true, pitchJitter: 0.09, cooldownMs: 180 })) return;
    } else {
      if (this.playBundledSfx('walking', { gain: 0.56, maxDuration: 0.48, randomSlice: true, pitchJitter: 0.09, cooldownMs: 240 })) return;
    }
    if (!this.ensureReady()) return;
    this.playTone(122, 65, 0.07, 'triangle', 0.2);
  }

  public playHeavyLand() {
    if (this.playCustomBuffer('heavy_land', 1.0, 0.06)) return;
    if (this.playBundledSfx('jumping', { gain: 0.85, maxDuration: 0.8, playbackRate: 0.78 })) return;
    this.playTone(120, 38, 0.22, 'sine', 0.48);
  }

  public playThunder() {
    if (this.playCustomBuffer('thunder', 1.0, 0.06)) return;
    if (this.playBundledSfx('rain_and_thunderstorm', { gain: 0.95, maxDuration: 4.5, cooldownMs: 2500 })) return;
    this.playNoiseBurst(1.6, 175, 0.65, 'lowpass', 0.04, true);
  }

  public playBossRoar() {
    if (this.playCustomBuffer('boss_roar', 1.0, 0.04)) return;
    if (this.playBundledSfx('boss_introduction_roar', { gain: 0.98, maxDuration: 3.6 })) return;
    this.playTone(120, 42, 0.95, 'sawtooth', 0.55);
  }

  public playBossCue(
    basePitch: number,
    _timbre: 'deep' | 'metallic' | 'ethereal' | 'feral' | 'volcanic' | 'royal',
    kind: 'intro' | 'attack' | 'special' | 'enrage' | 'death',
  ) {
    // Subtle pitch scaling per boss (0.82–1.18) so every boss sounds distinct while using the real MP3!
    const pitchFactor = Math.max(0.82, Math.min(1.18, 0.8 + (basePitch / 220) * 0.36));

    if (kind === 'intro') {
      if (this.playCustomBuffer('boss_roar', 1.0, 0.05)) return;
      if (this.playBundledSfx('boss_introduction_roar', { gain: 0.98, maxDuration: 3.8, playbackRate: pitchFactor })) return;
    } else if (kind === 'enrage') {
      if (this.playCustomBuffer('boss_roar', 1.0, 0.05)) return;
      if (this.playBundledSfx('boss_introduction_roar', { gain: 1.0, maxDuration: 3.4, playbackRate: pitchFactor * 1.08, randomSlice: true })) return;
    } else if (kind === 'attack' || kind === 'special') {
      if (this.playBundledSfx('boss_attack', { gain: kind === 'special' ? 0.98 : 0.86, maxDuration: kind === 'special' ? 2.1 : 1.4, playbackRate: pitchFactor, randomSlice: true, cooldownMs: 260 })) return;
    } else {
      if (this.playBundledSfx('boss_defeat', { gain: 1.0, maxDuration: 2.7, playbackRate: pitchFactor })) return;
    }
    this.playTone(basePitch, basePitch * 0.5, 0.6, 'sawtooth', 0.36);
  }

  public playPirateHorn() {
    if (this.playCustomBuffer('pirate_horn', 1.0, 0.03)) return;
    if (this.playBundledSfx('pirate_warning_horn', { gain: 0.96, maxDuration: 4.0 })) return;
    this.playTone(185, 178, 0.75, 'sawtooth', 0.44);
  }

  public dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.gestureHandler, true);
      window.removeEventListener('keydown', this.gestureHandler, true);
      window.removeEventListener('touchstart', this.gestureHandler, true);
    }
    if (this.mixTimer) window.clearInterval(this.mixTimer);
    if (this.bubbleTimer) window.clearInterval(this.bubbleTimer);
    for (const el of this.musicElements.values()) {
      el.pause();
      el.src = '';
    }
    this.musicElements.clear();
    for (const el of this.ambienceElements.values()) {
      el.pause();
      el.src = '';
    }
    this.ambienceElements.clear();
    if (this.seaCreatureGrowlEl) {
      this.seaCreatureGrowlEl.pause();
      this.seaCreatureGrowlEl.src = '';
    }
    this.stopCustomLoop('ocean_ambience');
    this.stopCustomLoop('rain_ambience');
    this.stopCustomLoop('music');
    if (this.ctx) {
      this.ctx.close().catch(() => {});
    }
  }
}
