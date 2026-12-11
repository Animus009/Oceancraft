import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Compass,
  Copy,
  Crosshair,
  Crown,
  Eye,
  Gift,
  Hammer,
  Home,
  Layers,
  MapPin,
  Navigation,
  Palette,
  Palmtree,
  Plus,
  Radar,
  Radio,
  RotateCw,
  Search,
  Send,
  Shield,
  Skull,
  Sparkles,
  Star,
  Swords,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  BASE_ELEMENTS,
  BASE_ELEMENT_CATEGORIES,
  type BaseElementCategory,
} from '../game/baseElements';
import {
  BOSS_CATEGORIES,
  BOSS_RANKS,
  BOSS_REGISTRY,
  FEATURED_BOSS_IDS,
  RANK_COLORS,
  getBossById,
  type BossCategoryId,
  type BossRank,
} from '../game/bosses';
import {
  CUSTOM_ISLAND_EXPAND_COST,
  CUSTOM_ISLAND_FOUND_COST,
  CUSTOM_ISLAND_STRUCTURE_COSTS,
} from '../game/customIslands';
import { BUILD_PIECES, CRAFTING_RECIPES, CREW_JOB_LABELS, ITEMS, RAFT_THEMES } from '../game/data';
import { RAFT_PROPS, RAFT_PROP_CATEGORIES, type RaftPropCategory } from '../game/raftProps';
import type {
  BuildPieceType,
  ChatMessage,
  CrewCommand,
  CrewJob,
  CustomIslandStructureType,
  GameSettings,
  HudSnapshot,
  IslandBiome,
  RadarTrackedTarget,
  RaftThemeId,
} from '../game/types';
import { BossPortrait } from './BossPortrait';
import { ItemIcon } from './ItemIcon';
import { SoundManagerSection, type CustomSoundApi } from './SoundManagerSection';

export type ActivePanel =
  | 'inventory'
  | 'map'
  | 'build'
  | 'crew'
  | 'bosses'
  | 'chat'
  | 'radar'
  | 'island'
  | null;

interface GameModalsProps {
  panel: ActivePanel;
  paused: boolean;
  hud: HudSnapshot;
  chatMessages: ChatMessage[];
  disableChat?: boolean;
  canWatchRewardedAd?: boolean;
  onWatchRewardedAd?: () => void;
  rewardNotice?: string | null;
  onClosePanel: () => void;
  onResume: () => void;
  onSave: () => void;
  onReturnMenu: () => void;
  onCraft: (recipeId: string) => void;
  onEquipToHotbar: (invIdx: number, hotbarIdx: number) => void;
  onConsume: (source: 'hotbar' | 'inventory', idx: number) => void;
  onSelectBuild: (piece: BuildPieceType) => void;
  onSelectRaftProp: (propId: string) => void;
  onSelectBaseElement: (elementId: string) => void;
  onRotateBuild: () => void;
  onSetRaftTheme: (theme: RaftThemeId) => void;
  onFoundCustomIsland: (name: string, biome: IslandBiome) => void;
  onExpandCustomIsland: (id: string) => void;
  onUpdateCustomIsland: (
    id: string,
    patch: { name?: string; biome?: IslandBiome; peakHeight?: number; isHome?: boolean },
  ) => void;
  onAddCustomIslandStructure: (id: string, structure: CustomIslandStructureType) => void;
  onRemoveCustomIsland: (id: string) => void;
  onSailToCustomIsland: (id: string) => void;
  onSetRouteHome: (id?: string) => void;
  onClearHomeRoute: () => void;
  onToggleHomeAutopilot: () => void;
  onTrackRadarTarget: (target: Omit<RadarTrackedTarget, 'distanceM' | 'bearingDeg'> | null) => void;
  onRunRadarDeepScan: () => void;
  onRecruitRescue: () => void;
  onSetCrewJob: (crewId: string, job: CrewJob) => void;
  onSetCrewCommand: (crewId: string, cmd: CrewCommand) => void;
  onDismissCrew: (crewId: string) => void;
  onTrackBoss: (bossId: number) => void;
  onSpawnBoss: (bossId: number) => void;
  onTriggerPirateRaid: () => void;
  onSendChat: (text: string, channel: 'global' | 'team') => void;
  onUpdateHostConfig: (cfg: { locked?: boolean; allowBuild?: boolean; allowPvp?: boolean }) => void;
  onApplyTDMLoadout: (l: 'corsair' | 'sharpshooter' | 'breacher') => void;
  onRematchTDM: () => void;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  soundApi: CustomSoundApi;
}

const ALL_JOBS = Object.keys(CREW_JOB_LABELS) as CrewJob[];
const BUILD_CATEGORIES = ['All', 'Structure', 'Defense', 'Survival', 'Decor'] as const;
const CUSTOM_BIOMES: Array<{ id: IslandBiome; label: string; swatch: string }> = [
  { id: 'tropical', label: 'Tropical', swatch: '#5ea844' },
  { id: 'forest', label: 'Emerald Forest', swatch: '#2f7a44' },
  { id: 'volcanic', label: 'Volcanic', swatch: '#c94a29' },
  { id: 'frozen', label: 'Frozen Glacier', swatch: '#98d8f0' },
  { id: 'desert', label: 'Golden Sands', swatch: '#dfb972' },
  { id: 'ancient', label: 'Ancient Ruins', swatch: '#5f8f7b' },
];
const ALL_CUSTOM_STRUCTURES: CustomIslandStructureType[] = [
  'dock',
  'house',
  'tavern',
  'watchtower',
  'temple',
  'palms',
  'campfire_plaza',
];

function bearingCompassLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export function GameModals(props: GameModalsProps) {
  const { panel, paused, hud, onClosePanel, settings, onUpdateSettings, soundApi } = props;
  const [pauseAudioOpen, setPauseAudioOpen] = useState(false);
  const [invTab, setInvTab] = useState<'bag' | 'craft' | 'quests'>('bag');
  const [craftFilter, setCraftFilter] = useState<string>('All');
  const [buildSection, setBuildSection] = useState<'pieces' | 'elements' | 'props' | 'island'>('pieces');
  const [buildCategory, setBuildCategory] = useState<(typeof BUILD_CATEGORIES)[number]>('All');
  const [elemSearch, setElemSearch] = useState('');
  const [elemCategory, setElemCategory] = useState<BaseElementCategory | 'All'>('All');
  const [elemPage, setElemPage] = useState(0);
  const [propSearch, setPropSearch] = useState('');
  const [propCategory, setPropCategory] = useState<RaftPropCategory | 'All'>('All');
  const [propPage, setPropPage] = useState(0);
  const [newIslandName, setNewIslandName] = useState('');
  const [newIslandBiome, setNewIslandBiome] = useState<IslandBiome>('tropical');
  const [radarFilter, setRadarFilter] = useState<'bosses' | 'monuments' | 'islands' | 'custom'>('bosses');
  const [radarSearch, setRadarSearch] = useState('');
  const [selectedInvIdx, setSelectedInvIdx] = useState<number | null>(null);

  // Boss encyclopedia state
  const [bossSearch, setBossSearch] = useState('');
  const [bossCategory, setBossCategory] = useState<BossCategoryId | 'all'>('all');
  const [bossRank, setBossRank] = useState<BossRank | 'all'>('all');
  const [bossStatus, setBossStatus] = useState<'all' | 'discovered' | 'undiscovered' | 'defeated'>('all');
  const [bossPage, setBossPage] = useState(0);
  const [inspectBossId, setInspectBossId] = useState<number | null>(null);

  // Chat state
  const [chatText, setChatText] = useState('');
  const [chatChannel, setChatChannel] = useState<'global' | 'team'>('global');
  const [copiedCode, setCopiedCode] = useState(false);

  const resourceCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of [...hud.hotbar, ...hud.inventory]) {
      if (s) map[s.itemId] = (map[s.itemId] || 0) + s.count;
    }
    return map;
  }, [hud.hotbar, hud.inventory]);

  const featuredBosses = useMemo(
    () => FEATURED_BOSS_IDS.map((id) => getBossById(id)).filter((b): b is NonNullable<typeof b> => Boolean(b)),
    [],
  );

  const inspectedBoss = useMemo(
    () => (inspectBossId !== null ? getBossById(inspectBossId) ?? null : null),
    [inspectBossId],
  );

  const filteredBosses = useMemo(() => {
    const q = bossSearch.trim().toLowerCase();
    return BOSS_REGISTRY.filter((b) => {
      if (bossCategory !== 'all' && b.category !== bossCategory) return false;
      if (bossRank !== 'all' && b.rank !== bossRank) return false;
      const isDefeated = hud.defeatedBossIds.includes(b.id);
      const isDiscovered = isDefeated || hud.discoveredBossIds.includes(b.id) || Boolean(b.blueprint.featured);
      if (bossStatus === 'defeated' && !isDefeated) return false;
      if (bossStatus === 'discovered' && !isDiscovered) return false;
      if (bossStatus === 'undiscovered' && isDiscovered) return false;
      if (
        q &&
        !b.name.toLowerCase().includes(q) &&
        !b.title.toLowerCase().includes(q) &&
        !b.categoryLabel.toLowerCase().includes(q) &&
        !b.blueprint.arenaName.toLowerCase().includes(q) &&
        !b.rewardWeaponName.toLowerCase().includes(q) &&
        String(b.id) !== q
      ) {
        return false;
      }
      return true;
    });
  }, [bossSearch, bossCategory, bossRank, bossStatus, hud.defeatedBossIds, hud.discoveredBossIds]);

  const filteredProps = useMemo(() => {
    const q = propSearch.trim().toLowerCase();
    return RAFT_PROPS.filter((p) => {
      if (propCategory !== 'All' && p.category !== propCategory) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q) &&
        String(p.index) !== q
      ) {
        return false;
      }
      return true;
    });
  }, [propSearch, propCategory]);

  const filteredBaseElements = useMemo(() => {
    const q = elemSearch.trim().toLowerCase();
    return BASE_ELEMENTS.filter((el) => {
      if (elemCategory !== 'All' && el.category !== elemCategory) return false;
      if (
        q &&
        !el.name.toLowerCase().includes(q) &&
        !el.category.toLowerCase().includes(q) &&
        !el.description.toLowerCase().includes(q) &&
        String(el.index) !== q
      ) {
        return false;
      }
      return true;
    });
  }, [elemSearch, elemCategory]);

  const homeIsland = useMemo(
    () =>
      hud.customIslands.find((ci) => ci.id === hud.homeIslandId || ci.isHome) ??
      hud.customIslands[0] ??
      null,
    [hud.customIslands, hud.homeIslandId],
  );

  const radarEffectiveRange =
    hud.mode === 'sandbox' ? Math.max(hud.radarRangeMeters, 20000) : hud.radarRangeMeters;

  const radarBossContacts = useMemo(() => {
    const q = radarSearch.trim().toLowerCase();
    const list = BOSS_REGISTRY.filter((b) => !hud.defeatedBossIds.includes(b.id))
      .map((b) => {
        const dx = b.worldX - hud.playerX;
        const dz = b.worldZ - hud.playerZ;
        const dist = Math.round(Math.hypot(dx, dz));
        const bearingDeg = Math.round((((Math.atan2(dx, -dz) * 180) / Math.PI) % 360 + 360) % 360);
        const discovered = hud.discoveredBossIds.includes(b.id) || Boolean(b.blueprint.featured);
        return { boss: b, dist, bearingDeg, discovered };
      })
      .filter(({ boss, dist }) => {
        if (radarEffectiveRange > 0 && dist > radarEffectiveRange && !hud.discoveredBossIds.includes(boss.id)) {
          return false;
        }
        if (
          q &&
          !boss.name.toLowerCase().includes(q) &&
          !boss.rank.toLowerCase().includes(q) &&
          !boss.categoryLabel.toLowerCase().includes(q) &&
          String(boss.id) !== q
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.dist - b.dist);
    return list.slice(0, 80);
  }, [radarSearch, hud.playerX, hud.playerZ, hud.defeatedBossIds, hud.discoveredBossIds, radarEffectiveRange]);

  useEffect(() => {
    if (panel === 'island') {
      setBuildSection('island');
    }
  }, [panel]);

  const activeBuildView: 'pieces' | 'elements' | 'props' | 'island' = buildSection;

  // TDM Match Over Modal takes priority
  if (hud.mode === 'tdm' && hud.tdm?.matchOver) {
    const winnerLabel =
      hud.tdm.winner === 'blue' ? 'Azure Fleet Victory' : hud.tdm.winner === 'red' ? 'Crimson Corsairs Victory' : 'Draw';
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04101b]/80 p-4">
        <div className="w-full max-w-md bg-[#081c2d] border-2 border-[#d4a359]/60 rounded-xl p-6 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#ffd166]">{winnerLabel}</h2>
          <div className="flex justify-center gap-8 font-mono-num text-xl font-bold">
            <span className="text-[#64c4e8]">Azure {hud.tdm.blueScore}</span>
            <span className="text-[#ef7a6f]">Crimson {hud.tdm.redScore}</span>
          </div>
          <div className="text-xs text-[#b8cee0] font-mono-num">
            Your Record: {hud.tdm.playerKills} Eliminations · {hud.tdm.playerDeaths} Deaths
          </div>
          <div className="flex gap-3 pt-2">
            <button
              onClick={props.onRematchTDM}
              className="flex-1 py-2.5 rounded-lg bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold text-sm cursor-pointer"
            >
              Play Rematch
            </button>
            <button
              onClick={props.onReturnMenu}
              className="flex-1 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold text-sm cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // PAUSE MODAL
  if (paused) {
    if (pauseAudioOpen) {
      return (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04101b]/80 p-4">
          <div className="w-full max-w-2xl max-h-[86vh] flex flex-col bg-[#081c2d] border border-[#d4a359]/50 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Volume2 className="w-5 h-5 text-[#f4c063]" />
                <h2 className="font-display text-lg font-bold text-[#f6efe2]">Audio & Custom Sounds (MP3)</h2>
              </div>
              <button
                onClick={() => setPauseAudioOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#f5efe2] cursor-pointer"
              >
                Back to Pause
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="flex justify-between text-xs text-[#9cb8cc] mb-1">
                    <span>Master</span>
                    <span className="font-mono-num">{Math.round(settings.masterVolume * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.masterVolume}
                    onChange={(e) => onUpdateSettings({ ...settings, masterVolume: Number(e.target.value) })}
                    className="w-full accent-[#d49b42]"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs text-[#9cb8cc] mb-1">
                    <span>SFX</span>
                    <span className="font-mono-num">{Math.round(settings.sfxVolume * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.sfxVolume}
                    onChange={(e) => onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })}
                    className="w-full accent-[#d49b42]"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs text-[#9cb8cc] mb-1">
                    <span>Ambience</span>
                    <span className="font-mono-num">{Math.round(settings.ambienceVolume * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.ambienceVolume}
                    onChange={(e) => onUpdateSettings({ ...settings, ambienceVolume: Number(e.target.value) })}
                    className="w-full accent-[#d49b42]"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs text-[#9cb8cc] mb-1">
                    <span>Music</span>
                    <span className="font-mono-num">{Math.round(settings.musicVolume * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.musicVolume}
                    onChange={(e) => onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) })}
                    className="w-full accent-[#d49b42]"
                  />
                </div>
              </div>
              <SoundManagerSection {...soundApi} />
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04101b]/75 p-4">
        <div className="w-full max-w-sm bg-[#081c2d] border border-[#d4a359]/50 rounded-xl p-6 space-y-4">
          <div className="text-center">
            <h2 className="font-display text-2xl font-bold text-[#f6efe2]">Voyage Paused</h2>
            <p className="text-xs text-[#9cb8cc] mt-1">
              {hud.mode === 'tdm'
                ? '5v5 Team Deathmatch'
                : `Day ${hud.day} · ${hud.raftTileCount} Raft Structures · ${hud.loadedChunks} Streamed Chunks`}
            </p>
          </div>

          {hud.mode === 'tdm' && hud.tdm && (
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="text-xs text-[#9cb8cc]">Switch Combat Loadout</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['corsair', 'sharpshooter', 'breacher'] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => props.onApplyTDMLoadout(l)}
                    className={`py-2 rounded text-xs font-semibold capitalize cursor-pointer ${
                      hud.tdm?.loadout === l ? 'bg-[#d49b42] text-[#111c26]' : 'bg-[#0e2a42] text-[#d6e8f2]'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              onClick={() => {
                setPauseAudioOpen(false);
                props.onResume();
              }}
              className="w-full py-2.5 rounded-lg bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold text-sm cursor-pointer"
            >
              Resume Voyage
            </button>
            <button
              onClick={() => setPauseAudioOpen(true)}
              className="w-full py-2.5 rounded-lg bg-[#102d45] hover:bg-[#173e5e] text-[#ffd166] border border-[#d4a359]/45 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              Audio & Custom Sounds (MP3)
            </button>
            {props.canWatchRewardedAd && props.onWatchRewardedAd && hud.mode !== 'tdm' && (
              <button
                onClick={props.onWatchRewardedAd}
                className="w-full py-2.5 rounded-lg bg-[#124536] hover:bg-[#185c48] text-[#d8f3dc] border border-[#52b788]/50 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Gift className="w-4 h-4 text-[#80ed99]" />
                Watch Ad: +150g & Full Heal
              </button>
            )}
            {props.rewardNotice && (
              <div className="text-[11px] text-center text-[#ffd166] bg-[#102d45]/80 border border-[#d4a359]/35 rounded-lg px-3 py-1.5">
                {props.rewardNotice}
              </div>
            )}
            {hud.mode !== 'tdm' && (
              <button
                onClick={props.onSave}
                className="w-full py-2.5 rounded-lg bg-[#102d45] hover:bg-[#173e5e] text-[#f5efe2] border border-[#d4a359]/35 font-semibold text-sm cursor-pointer"
              >
                Save Progress
              </button>
            )}
            <button
              onClick={() => {
                setPauseAudioOpen(false);
                props.onReturnMenu();
              }}
              className="w-full py-2.5 rounded-lg bg-[#3a1a1c] hover:bg-[#4e2225] text-[#ffd6d6] font-semibold text-sm cursor-pointer"
            >
              Return to Main Menu
            </button>
          </div>
          <div className="pt-2 border-t border-white/10 text-center text-[10px] font-semibold tracking-[0.15em] uppercase text-[#e6b86a]/85">
            MADE BY ANIKET MUKHERJEE | GAME DEVELOPER
          </div>
        </div>
      </div>
    );
  }

  if (!panel) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04101b]/72 p-3 sm:p-6">
      {/* INVENTORY, CRAFTING & QUESTS */}
      {panel === 'inventory' && (
        <div className="w-full max-w-4xl max-h-[86vh] flex flex-col bg-[#091c2d] border border-[#d4a359]/45 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-lg font-bold text-[#f6efe2]">Satchel & Workbench</h2>
              <div className="flex gap-1 p-1 bg-[#0e283e] rounded-lg">
                {(['bag', 'craft', 'quests'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setInvTab(t)}
                    className={`px-3 py-1 rounded text-xs font-semibold capitalize cursor-pointer ${
                      invTab === t ? 'bg-[#d49b42] text-[#111c26]' : 'text-[#b7cde0]'
                    }`}
                  >
                    {t === 'bag' ? 'Inventory' : t === 'craft' ? 'Crafting' : 'Quests'}
                  </button>
                ))}
              </div>
            </div>
            <button onClick={onClosePanel} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 overflow-y-auto flex-1">
            {invTab === 'bag' && (
              <div className="space-y-4">
                <div className="text-xs text-[#9cb8cc]">
                  Click an item in your satchel to consume food/water, or select an item then click a Hotbar slot below to equip it.
                </div>
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
                  {hud.inventory.map((slot, idx) => {
                    const def = slot ? ITEMS[slot.itemId] : null;
                    const isSel = selectedInvIdx === idx;
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          if (def?.category === 'consumable') {
                            props.onConsume('inventory', idx);
                          } else {
                            setSelectedInvIdx(isSel ? null : idx);
                          }
                        }}
                        className={`relative h-16 rounded-lg flex flex-col items-center justify-center p-1 transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-[#6b4423] border-2 border-[#ffd166]'
                            : 'bg-[#122d44] border border-white/10 hover:border-[#d4a359]/50'
                        }`}
                      >
                        {def && (
                          <>
                            <ItemIcon iconKey={def.iconKey} className="w-7 h-7" />
                            <span className="text-[10px] text-[#dbe9f5] truncate max-w-full px-1">{def.name.split(' ')[0]}</span>
                            {slot && slot.count > 1 && (
                              <span className="absolute top-1 right-1.5 text-[10px] font-mono-num font-bold text-[#ffd166]">
                                {slot.count}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-white/10">
                  <div className="text-xs text-[#e6b86a] font-semibold mb-2">
                    Hotbar {selectedInvIdx !== null ? '— Click any slot below to swap equipped item' : ''}
                  </div>
                  <div className="grid grid-cols-9 gap-1.5">
                    {hud.hotbar.map((slot, hIdx) => {
                      const def = slot ? ITEMS[slot.itemId] : null;
                      return (
                        <button
                          key={hIdx}
                          onClick={() => {
                            if (selectedInvIdx !== null) {
                              props.onEquipToHotbar(selectedInvIdx, hIdx);
                              setSelectedInvIdx(null);
                            } else if (def?.category === 'consumable' || def?.id === 'repair_kit') {
                              props.onConsume('hotbar', hIdx);
                            }
                          }}
                          className="relative h-14 rounded-lg bg-[#2a1b10] border border-[#8c5d33] hover:border-[#ffd166] flex items-center justify-center cursor-pointer"
                        >
                          <span className="absolute top-0.5 left-1 text-[9px] font-mono-num text-[#c7ab87]">{hIdx + 1}</span>
                          {def && <ItemIcon iconKey={def.iconKey} className="w-7 h-7" />}
                          {slot && slot.count > 1 && (
                            <span className="absolute bottom-0.5 right-1 text-[10px] font-mono-num font-bold text-[#ffd166]">
                              {slot.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {invTab === 'craft' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {['All', 'Tools', 'Weapons', 'Survival', 'Upgrades', 'Ammo'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCraftFilter(cat)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        craftFilter === cat ? 'bg-[#d49b42] text-[#111c26]' : 'bg-[#102b42] text-[#b7cde0]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {CRAFTING_RECIPES.filter((r) => craftFilter === 'All' || r.category === craftFilter).map((rec) => {
                    const outDef = ITEMS[rec.outputId];
                    const canCraft =
                      hud.mode === 'sandbox' ||
                      Object.entries(rec.cost).every(([id, need]) => (resourceCounts[id] || 0) >= need);
                    return (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0f2940] border border-white/10"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-lg bg-[#081a29] border border-[#d4a359]/35 flex items-center justify-center shrink-0">
                            {outDef && <ItemIcon iconKey={outDef.iconKey} className="w-7 h-7" />}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#f5efe2] truncate">
                              {rec.name}
                              {rec.requiresBench && hud.mode !== 'sandbox' && (
                                <span className="ml-1.5 text-[11px] font-normal text-[#e8b45a]">· Crafting Bench</span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#9cb8cc] truncate">{rec.description}</div>
                            <div className="text-[11px] font-mono-num text-[#d4b178] mt-0.5">
                              {Object.entries(rec.cost)
                                .map(([id, n]) => `${ITEMS[id]?.name.split(' ')[0] ?? id}: ${hud.mode === 'sandbox' ? '∞' : resourceCounts[id] || 0}/${n}`)
                                .join(' · ')}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => props.onCraft(rec.id)}
                          disabled={!canCraft}
                          className={`px-3.5 py-2 rounded-lg text-xs font-bold shrink-0 ${
                            canCraft
                              ? 'bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] cursor-pointer'
                              : 'bg-white/10 text-white/35 cursor-not-allowed'
                          }`}
                        >
                          Craft
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {invTab === 'quests' && (
              <div className="space-y-2.5">
                {hud.quests.map((q) => (
                  <div
                    key={q.id}
                    className={`p-3.5 rounded-lg border flex items-center justify-between gap-4 ${
                      q.completed ? 'bg-[#102f2b] border-[#38d9a9]/40' : 'bg-[#0f2940] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#f5efe2] flex items-center gap-2">
                        {q.completed && <Check className="w-4 h-4 text-[#52b788]" />}
                        {q.title}
                        <span className="text-xs font-normal text-[#9cb8cc]">· {q.category}</span>
                      </div>
                      <div className="text-xs text-[#b7cde0] mt-0.5">{q.description}</div>
                      <div className="text-[11px] text-[#f4c063] mt-1">Reward: {q.rewardText}</div>
                    </div>
                    <div className="font-mono-num text-sm font-bold text-[#72efdd] shrink-0">
                      {q.progress}/{q.target}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* RAFT BUILD PICKER, 500 PROPS CATALOG & MY CUSTOM ISLAND BUILDER */}
      {(panel === 'build' || panel === 'island') && (
        <div className="w-full max-w-5xl max-h-[89vh] flex flex-col bg-[#091c2d] border border-[#d4a359]/45 rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-white/10">
            <div className="flex items-center gap-3">
              {activeBuildView === 'island' ? (
                <Palmtree className="w-5 h-5 text-[#80ed99]" />
              ) : activeBuildView === 'elements' ? (
                <Layers className="w-5 h-5 text-[#ffd166]" />
              ) : activeBuildView === 'props' ? (
                <Sparkles className="w-5 h-5 text-[#72efdd]" />
              ) : (
                <Hammer className="w-5 h-5 text-[#e6b86a]" />
              )}
              <div>
                <h2 className="font-display text-lg font-bold text-[#f6efe2]">
                  {activeBuildView === 'island'
                    ? 'My Islands, Base Builder & Home Route'
                    : activeBuildView === 'elements'
                      ? '200 Base & Raft Building Elements'
                      : activeBuildView === 'props'
                        ? '500 Raft & Island Props Catalog'
                        : 'Raft Construction & Hull Paint'}
                </h2>
                <div className="text-[11px] text-[#9cb8cc]">
                  {activeBuildView === 'island'
                    ? 'Raise twin-peak tropical islands, snap multi-story bases onto them, and set your Sea Route Home'
                    : 'Left-Click green preview on Raft OR Custom Island · Right-Click to salvage · R Rotate'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeBuildView !== 'island' && (
                <button
                  onClick={props.onRotateBuild}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#122e47] hover:bg-[#1a3f60] text-xs text-[#f4c063] cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Rotate ({hud.buildRotation * 90}°)
                </button>
              )}
              <button onClick={onClosePanel} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Primary Segmented Switcher: Raft Pieces | 200 Base Elements | 500 Props | My Islands */}
          <div className="px-5 py-2.5 bg-[#071624] border-b border-white/10 flex flex-wrap items-center gap-2">
            <button
              onClick={() => setBuildSection('pieces')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeBuildView === 'pieces'
                  ? 'bg-[#d49b42] text-[#111c26]'
                  : 'bg-[#0f2940] text-[#c7dced] hover:bg-[#173957]'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" />
              Raft Pieces ({BUILD_PIECES.filter((b) => b.type !== 'raft_prop' && b.type !== 'base_element').length})
            </button>
            <button
              onClick={() => setBuildSection('elements')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeBuildView === 'elements'
                  ? 'bg-[#ffd166] text-[#111c26]'
                  : 'bg-[#0f2940] text-[#c7dced] hover:bg-[#173957]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              200 Base Elements
            </button>
            <button
              onClick={() => setBuildSection('props')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeBuildView === 'props'
                  ? 'bg-[#72efdd] text-[#091c2d]'
                  : 'bg-[#0f2940] text-[#c7dced] hover:bg-[#173957]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              500 Raft Props
            </button>
            <button
              onClick={() => setBuildSection('island')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeBuildView === 'island'
                  ? 'bg-[#80ed99] text-[#091c2d]'
                  : 'bg-[#0f2940] text-[#c7dced] hover:bg-[#173957]'
              }`}
            >
              <Palmtree className="w-3.5 h-3.5" />
              My Islands ({hud.customIslands.length})
            </button>
          </div>

          {/* VIEW 1: CORE RAFT CONSTRUCTION PIECES & HULL PAINT */}
          {activeBuildView === 'pieces' && (
            <>
              <div className="px-5 py-3 bg-[#0c2338] border-b border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#f5efe2]">
                    <Palette className="w-4 h-4 text-[#ffd166]" />
                    Raft Wood Finish & Sail Colors
                  </div>
                  <span className="text-[11px] text-[#9cb8cc]">Repaints planks, trim, banners & striped sails live</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {RAFT_THEMES.map((theme) => {
                    const active = hud.raftTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        onClick={() => props.onSetRaftTheme(theme.id)}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#3d2914] border-[#ffd166] text-[#fff6df]'
                            : 'bg-[#091c2d] border-white/10 hover:border-[#d4a359]/55 text-[#c7dced]'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-md border border-white/30 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${theme.swatchHex} 55%, ${theme.sailStripeHex} 55%)`,
                          }}
                        />
                        <span className="text-[11px] font-semibold truncate">{theme.name.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="px-5 pt-3 flex flex-wrap items-center gap-1.5">
                {BUILD_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setBuildCategory(cat)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      buildCategory === cat
                        ? 'bg-[#d49b42] text-[#111c26]'
                        : 'bg-[#102b42] text-[#b7cde0] hover:bg-[#173b5a]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="p-5 pt-3 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {BUILD_PIECES.filter(
                  (bp) =>
                    bp.type !== 'raft_prop' &&
                    bp.type !== 'base_element' &&
                    (buildCategory === 'All' || bp.category === buildCategory),
                ).map((bp) => {
                  const selected = hud.selectedBuildPiece === bp.type;
                  const canAfford =
                    hud.mode === 'sandbox' ||
                    Object.entries(bp.cost).every(([id, n]) => (resourceCounts[id] || 0) >= n);
                  return (
                    <button
                      key={bp.type}
                      onClick={() => {
                        props.onSelectBuild(bp.type);
                        onClosePanel();
                      }}
                      className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#3d2914] border-[#ffd166]'
                          : bp.type === 'radar_computer' || bp.type === 'radar_antenna'
                            ? 'bg-[#0e2d3f] border-[#72efdd]/45 hover:border-[#72efdd]'
                            : 'bg-[#0f2940] border-white/10 hover:border-[#d4a359]/55'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-[#f5efe2] truncate">{bp.name}</div>
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#e6b86a]/85 shrink-0">
                          {bp.category}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#9cb8cc] mt-0.5 leading-snug">{bp.description}</div>
                      <div className={`text-[11px] font-mono-num mt-2 ${canAfford ? 'text-[#80ed99]' : 'text-[#ef7a6f]'}`}>
                        {Object.entries(bp.cost)
                          .map(([id, n]) => `${ITEMS[id]?.name ?? id} ${n}`)
                          .join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* VIEW 1B: 200 DISTINCT BASE & RAFT BUILDING ELEMENTS */}
          {activeBuildView === 'elements' && (
            <>
              <div className="px-5 py-3 bg-[#0c2338] border-b border-white/10 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-[#8eaabf] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={elemSearch}
                      onChange={(e) => {
                        setElemSearch(e.target.value);
                        setElemPage(0);
                      }}
                      placeholder="Search 200 elements (e.g. castle wall, dome roof, drawbridge, lighthouse, turret, solar)..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#071928] border border-white/15 text-xs text-white focus:outline-none focus:border-[#ffd166]"
                    />
                  </div>
                  <div className="text-xs font-mono-num text-[#ffd166]">
                    {filteredBaseElements.length} / {BASE_ELEMENTS.length} elements
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => {
                      setElemCategory('All');
                      setElemPage(0);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      elemCategory === 'All'
                        ? 'bg-[#ffd166] text-[#111c26]'
                        : 'bg-[#102b42] text-[#b7cde0] hover:bg-[#173b5a]'
                    }`}
                  >
                    All (200)
                  </button>
                  {BASE_ELEMENT_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => {
                        setElemCategory(cat);
                        setElemPage(0);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        elemCategory === cat
                          ? 'bg-[#ffd166] text-[#111c26]'
                          : 'bg-[#102b42] text-[#b7cde0] hover:bg-[#173b5a]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5 pt-3 flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {filteredBaseElements.slice(elemPage * 24, (elemPage + 1) * 24).map((el) => {
                  const selected =
                    hud.selectedBuildPiece === 'base_element' && hud.selectedBaseElementId === el.id;
                  const canAfford =
                    hud.mode === 'sandbox' ||
                    Object.entries(el.cost).every(([id, n]) => (resourceCounts[id] || 0) >= n);
                  return (
                    <button
                      key={el.id}
                      onClick={() => {
                        props.onSelectBaseElement(el.id);
                        onClosePanel();
                      }}
                      className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#3d2914] border-[#ffd166]'
                          : 'bg-[#0f2940] border-white/10 hover:border-[#ffd166]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-5 h-5 rounded-md border border-white/30 shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${el.accentHex} 55%, ${el.trimHex} 55%)`,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#f5efe2] truncate">{el.name}</div>
                            <div className="text-[10px] text-[#e6b86a] font-mono-num">
                              #{String(el.index).padStart(3, '0')} · {el.category}
                              {el.emitsLight ? ' · Lit' : ''}
                            </div>
                          </div>
                        </div>
                        <span className="text-[9px] font-semibold text-[#80ed99] shrink-0">
                          Island & Raft
                        </span>
                      </div>
                      <div className="text-[11px] text-[#a9c4d8] mt-1.5 leading-snug line-clamp-2">
                        {el.description}
                      </div>
                      <div className={`text-[10px] font-mono-num mt-2 ${canAfford ? 'text-[#80ed99]' : 'text-[#ef7a6f]'}`}>
                        {hud.mode === 'sandbox'
                          ? 'Free (Sandbox)'
                          : Object.entries(el.cost)
                              .map(([id, n]) => `${ITEMS[id]?.name.split(' ')[0] ?? id} ${n}`)
                              .join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>

              {filteredBaseElements.length > 24 && (
                <div className="px-5 py-2.5 bg-[#071624] border-t border-white/10 flex items-center justify-between text-xs">
                  <button
                    disabled={elemPage === 0}
                    onClick={() => setElemPage((p) => Math.max(0, p - 1))}
                    className="px-3 py-1.5 rounded-lg bg-[#102b42] hover:bg-[#184061] disabled:opacity-40 text-[#eef5fa] font-semibold cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="font-mono-num text-[#9cb8cc]">
                    Page {elemPage + 1} / {Math.ceil(filteredBaseElements.length / 24)}
                  </span>
                  <button
                    disabled={(elemPage + 1) * 24 >= filteredBaseElements.length}
                    onClick={() => setElemPage((p) => p + 1)}
                    className="px-3 py-1.5 rounded-lg bg-[#102b42] hover:bg-[#184061] disabled:opacity-40 text-[#eef5fa] font-semibold cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}

          {/* VIEW 2: 500 DISTINCT RAFT & ISLAND PROPS CATALOG */}
          {activeBuildView === 'props' && (
            <>
              <div className="px-5 py-3 bg-[#0c2338] border-b border-white/10 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-[#8eaabf] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={propSearch}
                      onChange={(e) => {
                        setPropSearch(e.target.value);
                        setPropPage(0);
                      }}
                      placeholder="Search 500 props (e.g. lantern, throne, palm, bar, telescope, #42)..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#071928] border border-white/15 text-xs text-white focus:outline-none focus:border-[#72efdd]"
                    />
                  </div>
                  <div className="text-xs font-mono-num text-[#9cb8cc]">
                    {filteredProps.length} / {RAFT_PROPS.length} props
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => {
                      setPropCategory('All');
                      setPropPage(0);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      propCategory === 'All'
                        ? 'bg-[#72efdd] text-[#091c2d]'
                        : 'bg-[#102b42] text-[#b7cde0] hover:bg-[#173b5a]'
                    }`}
                  >
                    All (500)
                  </button>
                  {RAFT_PROP_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => {
                        setPropCategory(cat);
                        setPropPage(0);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        propCategory === cat
                          ? 'bg-[#72efdd] text-[#091c2d]'
                          : 'bg-[#102b42] text-[#b7cde0] hover:bg-[#173b5a]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-5 pt-3 flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {filteredProps.slice(propPage * 24, (propPage + 1) * 24).map((prop) => {
                  const selected =
                    hud.selectedBuildPiece === 'raft_prop' && hud.selectedPropId === prop.id;
                  const canAfford =
                    hud.mode === 'sandbox' ||
                    Object.entries(prop.cost).every(([id, n]) => (resourceCounts[id] || 0) >= n);
                  return (
                    <button
                      key={prop.id}
                      onClick={() => {
                        props.onSelectRaftProp(prop.id);
                        onClosePanel();
                      }}
                      className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#123845] border-[#72efdd]'
                          : 'bg-[#0f2940] border-white/10 hover:border-[#72efdd]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-5 h-5 rounded-md border border-white/30 shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${prop.accentHex} 55%, ${prop.secondaryHex} 55%)`,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#f5efe2] truncate">{prop.name}</div>
                            <div className="text-[10px] text-[#8eaabf] font-mono-num">
                              #{String(prop.index).padStart(3, '0')} · {prop.category}
                              {prop.emitsLight ? ' · Glow' : ''}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="text-[11px] text-[#a9c4d8] mt-1.5 leading-snug line-clamp-2">
                        {prop.description}
                      </div>
                      <div className={`text-[10px] font-mono-num mt-2 ${canAfford ? 'text-[#80ed99]' : 'text-[#ef7a6f]'}`}>
                        {hud.mode === 'sandbox'
                          ? 'Free (Sandbox)'
                          : Object.entries(prop.cost)
                              .map(([id, n]) => `${ITEMS[id]?.name.split(' ')[0] ?? id} ${n}`)
                              .join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>

              {filteredProps.length > 24 && (
                <div className="px-5 py-2.5 bg-[#071624] border-t border-white/10 flex items-center justify-between text-xs">
                  <button
                    disabled={propPage === 0}
                    onClick={() => setPropPage((p) => Math.max(0, p - 1))}
                    className="px-3 py-1.5 rounded-lg bg-[#102b42] hover:bg-[#184061] disabled:opacity-40 text-[#eef5fa] font-semibold cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="font-mono-num text-[#9cb8cc]">
                    Page {propPage + 1} / {Math.ceil(filteredProps.length / 24)}
                  </span>
                  <button
                    disabled={(propPage + 1) * 24 >= filteredProps.length}
                    onClick={() => setPropPage((p) => p + 1)}
                    className="px-3 py-1.5 rounded-lg bg-[#102b42] hover:bg-[#184061] disabled:opacity-40 text-[#eef5fa] font-semibold cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}

          {/* VIEW 3: PLAYER CUSTOM ISLAND BUILDER, BASE GUIDE & ROUTE HOME */}
          {activeBuildView === 'island' && (
            <div className="p-5 overflow-y-auto space-y-4">
              {/* Step-by-Step Guide: How to Make an Island, Build a Base & Sail Home */}
              <div className="p-3.5 rounded-xl bg-[#071a2b] border border-[#ffd166]/35 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-[#0d273d]/80 space-y-0.5">
                  <div className="font-bold text-[#80ed99]">1. Raise Your Island</div>
                  <div className="text-[11px] text-[#b7cde0]">
                    Name your island below, pick a biome (Tropical creates the twin-peak mountain cove), and click <strong>Found Island Ahead</strong>.
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0d273d]/80 space-y-0.5">
                  <div className="font-bold text-[#ffd166]">2. Build Your Island Base</div>
                  <div className="text-[11px] text-[#b7cde0]">
                    Step ashore, equip Build Hammer (<strong className="font-mono-num">1</strong>), pick any of the <strong>200 Base Elements</strong> or <strong>500 Props</strong>, and Left-Click the green preview to snap multi-story walls, roofs, towers & stations!
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0d273d]/80 space-y-0.5">
                  <div className="font-bold text-[#72efdd]">3. Set Route Home (H)</div>
                  <div className="text-[11px] text-[#b7cde0]">
                    Click <strong>Set Route Home</strong> (or press <strong className="font-mono-num">H</strong> anytime at sea) to light up 3D sea-route buoys, map lines, and optional <strong>Autopilot</strong> straight to your Home dock!
                  </div>
                </div>
              </div>

              {/* Active Home Route Control Bar */}
              {homeIsland && (
                <div className="p-3.5 rounded-xl bg-[#112a3e] border border-[#ffd166]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <Home className="w-4 h-4 text-[#ffd166] shrink-0" />
                    <div>
                      <div className="font-bold text-[#f6efe2]">
                        Home Island: {homeIsland.name}
                        {hud.homeRouteActive && (
                          <span className="ml-2 text-[10px] font-mono-num text-[#72efdd]">
                            · {hud.homeAutopilot ? 'AUTOPILOT SAILING HOME' : 'SEA ROUTE ACTIVE'}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#9cb8cc] font-mono-num">
                        {Math.round(Math.hypot(homeIsland.x - hud.raftX, homeIsland.z - hud.raftZ))}m from raft · Press H anytime for quick Route Home
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        props.onSetRouteHome(homeIsland.id);
                        onClosePanel();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#ffd166] hover:bg-[#ffe08a] text-[#111c26] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Set Route Home
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        props.onToggleHomeAutopilot();
                        onClosePanel();
                      }}
                      className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                        hud.homeAutopilot
                          ? 'bg-[#ef5b5b] hover:bg-[#f47575] text-white'
                          : 'bg-[#72efdd] hover:bg-[#95f6e8] text-[#091c2d]'
                      }`}
                    >
                      <Compass className="w-3.5 h-3.5" />
                      {hud.homeAutopilot ? 'Stop Autopilot' : 'Sail Home (Autopilot)'}
                    </button>
                    {hud.homeRouteActive && (
                      <button
                        type="button"
                        onClick={props.onClearHomeRoute}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#eef5fa] cursor-pointer"
                      >
                        Clear Route
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Found a New Custom Island Card */}
              <div className="p-4 rounded-xl bg-[#0d273d] border border-[#80ed99]/35 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#f6efe2]">
                      Raise Your Own Twin-Peak Island in Open Water
                    </h3>
                    <p className="text-xs text-[#9cb8cc]">
                      Spawns a dramatic craggy twin-peak island with a golden sandy beach cove, boat dock, footpath, coastal boulders, lush jungle canopy, and flat meadow ready for your multi-story base.
                    </p>
                  </div>
                  <div className="text-[11px] font-mono-num text-[#80ed99]">
                    {hud.mode === 'sandbox'
                      ? 'Free in Sandbox'
                      : Object.entries(CUSTOM_ISLAND_FOUND_COST)
                          .map(([id, n]) => `${ITEMS[id]?.name ?? id} ${n}`)
                          .join(' · ')}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end">
                  <div className="space-y-2">
                    <input
                      value={newIslandName}
                      onChange={(e) => setNewIslandName(e.target.value)}
                      placeholder="Name your island (e.g. Emerald Haven, Captain's Sanctuary)..."
                      maxLength={32}
                      className="w-full px-3 py-2 rounded-lg bg-[#071928] border border-white/15 text-xs text-white focus:outline-none focus:border-[#80ed99]"
                    />
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {CUSTOM_BIOMES.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setNewIslandBiome(b.id)}
                          className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer ${
                            newIslandBiome === b.id
                              ? 'bg-[#173f33] border-[#80ed99] text-[#ecfff0]'
                              : 'bg-[#081c2d] border-white/10 text-[#b7cde0] hover:border-white/30'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-sm shrink-0 border border-white/30"
                            style={{ backgroundColor: b.swatch }}
                          />
                          <span className="truncate">{b.label.split(' ')[0]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      props.onFoundCustomIsland(newIslandName, newIslandBiome);
                      setNewIslandName('');
                    }}
                    className="px-4 py-2.5 rounded-lg bg-[#80ed99] hover:bg-[#99f5ae] text-[#091c2d] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Found Island Ahead
                  </button>
                </div>
              </div>

              {/* Founded Islands List */}
              {hud.customIslands.length === 0 ? (
                <div className="text-center py-8 bg-[#0b2033] border border-white/10 rounded-xl space-y-1.5">
                  <div className="text-sm font-semibold text-[#f5efe2]">No Custom Islands Founded Yet</div>
                  <div className="text-xs text-[#9cb8cc] max-w-md mx-auto">
                    Fish up Coral Sand or craft it from Stone + Plastic, then raise your own personal island anywhere across the ocean!
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {hud.customIslands.map((ci) => {
                    const dist = Math.round(Math.hypot(ci.x - hud.playerX, ci.z - hud.playerZ));
                    return (
                      <div
                        key={ci.id}
                        className="p-4 rounded-xl bg-[#0e263b] border border-white/12 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => props.onUpdateCustomIsland(ci.id, { isHome: true })}
                              title="Set as Home Island"
                              className={`p-1.5 rounded-lg cursor-pointer ${
                                ci.isHome
                                  ? 'bg-[#d49b42]/25 text-[#ffd166]'
                                  : 'bg-white/5 text-[#8eaabf] hover:text-[#ffd166]'
                              }`}
                            >
                              <Star className={`w-4 h-4 ${ci.isHome ? 'fill-current' : ''}`} />
                            </button>
                            <div>
                              <div className="font-display text-base font-bold text-[#f6efe2] flex items-center gap-2">
                                {ci.name}
                                {ci.isHome && (
                                  <span className="text-[10px] font-sans uppercase tracking-wide text-[#ffd166]">
                                    Home
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono-num text-[#9cb8cc]">
                                X {Math.round(ci.x)} · Z {Math.round(ci.z)} · {dist}m away · Radius {ci.radius}m ·{' '}
                                {(ci.baseBlocks?.length ?? 0)} base pieces · {ci.props.length} props
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                props.onSetRouteHome(ci.id);
                                onClosePanel();
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#ffd166] hover:bg-[#ffe08a] text-[#111c26] font-bold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              Route Home
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                props.onSailToCustomIsland(ci.id);
                                onClosePanel();
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#16425b] hover:bg-[#1e5778] text-[#90e0ef] font-semibold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Compass className="w-3.5 h-3.5" />
                              {hud.mode === 'sandbox' ? 'Anchor Near' : 'Track'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setBuildSection('elements')}
                              className="px-3 py-1.5 rounded-lg bg-[#3d2914] hover:bg-[#52371b] border border-[#ffd166]/45 text-[#ffd166] font-semibold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Layers className="w-3.5 h-3.5" />
                              Build Base (200)
                            </button>
                            <button
                              type="button"
                              onClick={() => setBuildSection('props')}
                              className="px-3 py-1.5 rounded-lg bg-[#123845] hover:bg-[#194c5e] text-[#72efdd] font-semibold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              500 Props
                            </button>
                            {ci.radius < 40 && (
                              <button
                                type="button"
                                onClick={() => props.onExpandCustomIsland(ci.id)}
                                title={Object.entries(CUSTOM_ISLAND_EXPAND_COST)
                                  .map(([id, n]) => `${ITEMS[id]?.name ?? id} ${n}`)
                                  .join(', ')}
                                className="px-3 py-1.5 rounded-lg bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold text-xs cursor-pointer"
                              >
                                Expand → {ci.radius < 30 ? '30m' : '40m'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => props.onRemoveCustomIsland(ci.id)}
                              title="Reclaim Island"
                              className="p-1.5 rounded-lg bg-[#3c1922] hover:bg-[#55222f] text-[#ff9b9b] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Live Biome & Elevation Controls */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-white/10 text-xs">
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-semibold text-[#b7cde0]">Island Biome</div>
                            <div className="flex flex-wrap gap-1">
                              {CUSTOM_BIOMES.map((b) => (
                                <button
                                  key={b.id}
                                  type="button"
                                  onClick={() => props.onUpdateCustomIsland(ci.id, { biome: b.id })}
                                  className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                                    ci.biome === b.id
                                      ? 'bg-[#80ed99] text-[#091c2d]'
                                      : 'bg-[#091c2d] text-[#b7cde0] hover:bg-white/10'
                                  }`}
                                >
                                  {b.label.split(' ')[0]}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="text-[11px] font-semibold text-[#b7cde0]">Terrain Elevation</div>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { label: 'Flat Beach', h: 3.5 },
                                { label: 'Rolling Hills', h: 5.5 },
                                { label: 'High Peak', h: 8.5 },
                              ].map((opt) => (
                                <button
                                  key={opt.label}
                                  type="button"
                                  onClick={() => props.onUpdateCustomIsland(ci.id, { peakHeight: opt.h })}
                                  className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                                    Math.abs(ci.peakHeight - opt.h) < 0.8
                                      ? 'bg-[#d49b42] text-[#111c26]'
                                      : 'bg-[#091c2d] text-[#b7cde0] hover:bg-white/10'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Buildable 3D Landmarks */}
                        <div className="pt-2 border-t border-white/10 space-y-1.5">
                          <div className="text-[11px] font-semibold text-[#b7cde0]">
                            Add Walkable 3D Structures & Flora
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                            {ALL_CUSTOM_STRUCTURES.map((st) => {
                              const spec = CUSTOM_ISLAND_STRUCTURE_COSTS[st];
                              const alreadyBuilt = st !== 'palms' && ci.structures.includes(st);
                              const canAfford =
                                hud.mode === 'sandbox' ||
                                Object.entries(spec.cost).every(([id, n]) => (resourceCounts[id] || 0) >= n);
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={alreadyBuilt}
                                  onClick={() => props.onAddCustomIslandStructure(ci.id, st)}
                                  className={`text-left p-2.5 rounded-lg border transition-colors ${
                                    alreadyBuilt
                                      ? 'bg-[#12332a] border-[#80ed99]/40 text-[#9bf0b0] cursor-default'
                                      : 'bg-[#091c2d] border-white/10 hover:border-[#80ed99]/60 cursor-pointer'
                                  }`}
                                >
                                  <div className="text-xs font-bold text-[#f5efe2] flex items-center justify-between gap-1">
                                    <span className="truncate">{spec.name.replace(/ \(.*\)/, '')}</span>
                                    {alreadyBuilt && <Check className="w-3.5 h-3.5 text-[#80ed99] shrink-0" />}
                                  </div>
                                  <div
                                    className={`text-[10px] font-mono-num mt-1 ${
                                      alreadyBuilt
                                        ? 'text-[#80ed99]'
                                        : canAfford
                                          ? 'text-[#90e0ef]'
                                          : 'text-[#ef7a6f]'
                                    }`}
                                  >
                                    {alreadyBuilt
                                      ? 'Built'
                                      : hud.mode === 'sandbox'
                                        ? 'Free'
                                        : Object.entries(spec.cost)
                                            .map(([id, n]) => `${ITEMS[id]?.name.split(' ')[0] ?? id} ${n}`)
                                            .join(' · ')}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* NAUTICAL EXPLORATION MAP */}
      {panel === 'map' && (
        <div className="w-full max-w-3xl max-h-[86vh] flex flex-col bg-[#091c2d] border border-[#d4a359]/45 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <Compass className="w-5 h-5 text-[#64c4e8]" />
              <h2 className="font-display text-lg font-bold text-[#f6efe2]">Archipelago Nautical Chart</h2>
            </div>
            <button onClick={onClosePanel} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-[1fr_250px] gap-4 overflow-y-auto">
            {/* 2D Nautical SVG Chart centered on Raft */}
            <div className="aspect-square w-full max-w-[440px] mx-auto bg-[#07263d] border-2 border-[#d4a359]/50 rounded-xl relative overflow-hidden">
              <svg viewBox="-220 -220 440 440" className="w-full h-full">
                {/* Range rings */}
                {[60, 120, 180].map((r) => (
                  <circle key={r} cx="0" cy="0" r={r} fill="none" stroke="rgba(144,224,239,0.16)" strokeDasharray="4 4" />
                ))}
                <line x1="-220" y1="0" x2="220" y2="0" stroke="rgba(144,224,239,0.12)" />
                <line x1="0" y1="-220" x2="0" y2="220" stroke="rgba(144,224,239,0.12)" />
                <text x="-5" y="-202" fill="#e6b86a" fontSize="13" fontWeight="bold">N</text>
                <text x="-4" y="212" fill="#9cb8cc" fontSize="12">S</text>
                <text x="204" y="4" fill="#9cb8cc" fontSize="12">E</text>
                <text x="-214" y="4" fill="#9cb8cc" fontSize="12">W</text>

                {/* POIs (Islands, Monuments, Survivors, Bosses) */}
                {hud.pois.map((poi) => {
                  const dx = (poi.x - hud.raftX) * 0.72;
                  const dz = (poi.z - hud.raftZ) * 0.72;
                  if (Math.abs(dx) > 205 || Math.abs(dz) > 205) return null;
                  if (poi.type === 'monument') {
                    const col = poi.conquered ? '#64748b' : '#c084fc';
                    return (
                      <g key={poi.id} transform={`translate(${dx}, ${dz})`}>
                        <polygon
                          points="0,-10 9,0 0,10 -9,0"
                          fill={col}
                          stroke="#fff3d1"
                          strokeWidth={poi.conquered ? 0.8 : 1.6}
                          opacity={poi.discovered ? 0.95 : 0.65}
                        />
                        <text y="-13" textAnchor="middle" fill={poi.conquered ? '#94a3b8' : '#f3e8ff'} fontSize="8.5" fontWeight="bold">
                          {poi.name.slice(0, 18)}{poi.conquered ? ' ✓' : ''}
                        </text>
                      </g>
                    );
                  }
                  const fill =
                    poi.type === 'boss'
                      ? '#ef5b5b'
                      : poi.type === 'survivor'
                        ? '#ffd166'
                        : poi.type === 'pirate_camp'
                          ? '#f4a261'
                          : '#52b788';
                  return (
                    <g key={poi.id} transform={`translate(${dx}, ${dz})`}>
                      <circle r={poi.type === 'boss' ? 7 : 9} fill={fill} opacity={poi.discovered ? 0.92 : 0.45} />
                      <text y="-11" textAnchor="middle" fill="#f5efe2" fontSize="9">
                        {poi.name.slice(0, 16)}
                      </text>
                    </g>
                  );
                })}

                {/* Golden Dashed Sea Route Home Line on Nautical Chart */}
                {hud.homeRouteActive && homeIsland && (() => {
                  const rawX = (homeIsland.x - hud.raftX) * 0.72;
                  const rawZ = (homeIsland.z + homeIsland.radius + 11 - hud.raftZ) * 0.72;
                  const mag = Math.hypot(rawX, rawZ);
                  const tx = mag > 195 ? (rawX / mag) * 195 : rawX;
                  const tz = mag > 195 ? (rawZ / mag) * 195 : rawZ;
                  return (
                    <g>
                      <line
                        x1="0"
                        y1="0"
                        x2={tx}
                        y2={tz}
                        stroke="#ffd166"
                        strokeWidth="2.4"
                        strokeDasharray="6 5"
                      />
                      <circle cx={tx} cy={tz} r="6.5" fill="#ffd166" stroke="#091c2d" strokeWidth="1.5" />
                      <text x={tx} y={tz - 10} textAnchor="middle" fill="#ffd166" fontSize="9.5" fontWeight="bold">
                        ★ HOME
                      </text>
                    </g>
                  );
                })()}

                {/* Raft marker at center */}
                <rect x="-5" y="-5" width="10" height="10" fill="#d49b42" stroke="#fff3d1" strokeWidth="1.5" />
                {/* Player heading arrow */}
                <g
                  transform={`translate(${(hud.playerX - hud.raftX) * 0.72}, ${(hud.playerZ - hud.raftZ) * 0.72}) rotate(${hud.headingDeg})`}
                >
                  <polygon points="0,-9 5,6 0,3 -5,6" fill="#ffffff" />
                </g>
              </svg>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-[#0d273d] border border-white/10 space-y-1 font-mono-num">
                <div className="text-[#e6b86a] font-sans font-semibold">Telemetry</div>
                <div>Raft: X {hud.raftX} · Z {hud.raftZ}</div>
                <div>Player: X {hud.playerX} · Z {hud.playerZ}</div>
                <div>Speed: {hud.raftSpeed} knots</div>
                <div>Streamed Chunks: {hud.loadedChunks}</div>
              </div>
              {hud.nearestMonuments && hud.nearestMonuments.length > 0 && (
                <div className="p-3 rounded-lg bg-[#16122c] border border-[#c084fc]/35 space-y-1.5">
                  <div className="text-[#d8b4fe] font-semibold">Nearest Monuments (15–16 km grid)</div>
                  {hud.nearestMonuments.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className={m.conquered ? 'text-[#94a3b8] line-through truncate' : 'text-[#f3e8ff] truncate'}>
                        {m.name}
                      </span>
                      <span className="font-mono-num text-[#c084fc] shrink-0">
                        {m.distanceM >= 1000 ? `${(m.distanceM / 1000).toFixed(1)} km` : `${m.distanceM} m`} {m.bearing}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-1.5">
                <div className="font-semibold text-[#e6b86a]">Chart Legend</div>
                <div className="text-[#80ed99]">Green — Procedural Island</div>
                <div className="text-[#ffd166]">Gold Dashed Line — Sea Route Home</div>
                <div className="text-[#d8b4fe]">Violet Diamond — Colossal Ocean Monument</div>
                <div className="text-[#ef7a6f]">Red — Tracked Ocean Boss</div>
                <div className="text-white">White Arrow — Your Heading</div>
              </div>
              {homeIsland && (
                <div className="grid grid-cols-1 gap-1.5">
                  <button
                    onClick={() => {
                      props.onSetRouteHome(homeIsland.id);
                      onClosePanel();
                    }}
                    className="w-full py-2 rounded-lg bg-[#ffd166] hover:bg-[#ffe08a] text-[#111c26] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Set Route to {homeIsland.name}
                  </button>
                  <button
                    onClick={() => {
                      props.onToggleHomeAutopilot();
                      onClosePanel();
                    }}
                    className={`w-full py-2 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      hud.homeAutopilot
                        ? 'bg-[#ef5b5b] text-white'
                        : 'bg-[#123845] hover:bg-[#194c5e] text-[#72efdd]'
                    }`}
                  >
                    <Home className="w-3.5 h-3.5" />
                    {hud.homeAutopilot ? 'Disengage Home Autopilot' : 'Sail Home (Autopilot)'}
                  </button>
                </div>
              )}
              <button
                onClick={() => {
                  props.onTriggerPirateRaid();
                  onClosePanel();
                }}
                className="w-full py-2.5 rounded-lg bg-[#4a1a1a] hover:bg-[#612222] border border-[#ef6351]/50 text-[#ffd6d6] font-semibold cursor-pointer"
              >
                Signal Pirate Encounter Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREW MANAGEMENT MODAL */}
      {panel === 'crew' && (
        <div className="w-full max-w-4xl max-h-[85vh] flex flex-col bg-[#091c2d] border border-[#d4a359]/45 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-[#80ed99]" />
              <h2 className="font-display text-lg font-bold text-[#f6efe2]">Raft Crew Roster ({hud.crew.length}/10)</h2>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="text-xs font-mono-num font-bold text-[#ffd166] bg-[#0e283e] border border-[#d4a359]/35 px-2.5 py-1.5 rounded-lg">
                Treasury: {hud.coins}g
              </div>
              <button
                onClick={props.onRecruitRescue}
                disabled={hud.crew.length >= 10 || hud.coins < 75 + hud.crew.length * 25}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                  hud.crew.length < 10 && hud.coins >= 75 + hud.crew.length * 25
                    ? 'bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] cursor-pointer'
                    : 'bg-white/10 text-white/40 cursor-not-allowed'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Hire Sailor ({75 + hud.crew.length * 25}g)
              </button>
              <button onClick={onClosePanel} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="px-5 py-2.5 bg-[#0c2338] border-b border-white/10 text-[11px] text-[#b7cde0] flex flex-wrap items-center justify-between gap-2">
            <span>
              Recruit sailors directly above or find waving survivors on islands for <strong className="text-[#ffd166]">65g</strong>.
            </span>
            <span className="text-[#72efdd] font-semibold">
              Every crew member walks to their station, equips tools, and animates their job live on deck.
            </span>
          </div>

          <div className="p-5 overflow-y-auto space-y-3">
            {hud.crew.length === 0 ? (
              <div className="text-center py-10 space-y-2">
                <div className="text-base font-semibold text-[#f5efe2]">No crew members aboard yet</div>
                <p className="text-xs text-[#9cb8cc] max-w-md mx-auto">
                  Hunt island wildlife, loot island houses, temples, sunken chests, and defeat ocean bosses for gold, then hire sailors to gather, cook, fish, repair, and guard your raft.
                </p>
              </div>
            ) : (
              hud.crew.map((cm) => (
                <div
                  key={cm.id}
                  className="p-4 rounded-lg bg-[#0f2940] border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-lg border-2 border-[#d4a359]/60 flex items-center justify-center font-display font-bold text-lg text-white shrink-0"
                      style={{ backgroundColor: cm.outfitColor }}
                    >
                      {cm.name[0]}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#f5efe2]">
                        {cm.name} <span className="text-xs font-normal text-[#9cb8cc]">· {cm.title}</span>
                      </div>
                      <div className="text-[11px] text-[#72efdd]">{cm.lastAction}</div>
                      <div className="text-[11px] text-[#9cb8cc] font-mono-num">
                        HP {cm.hp}/{cm.maxHp} · Morale {cm.morale}%
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={cm.job}
                      onChange={(e) => props.onSetCrewJob(cm.id, e.target.value as CrewJob)}
                      className="px-2.5 py-1.5 rounded bg-[#081a29] border border-[#d4a359]/40 text-xs text-[#f5efe2]"
                    >
                      {ALL_JOBS.map((j) => (
                        <option key={j} value={j}>
                          Job: {CREW_JOB_LABELS[j].label}
                        </option>
                      ))}
                    </select>

                    <div className="flex gap-1 bg-[#081a29] p-1 rounded">
                      {(['work', 'follow', 'stay', 'defend'] as CrewCommand[]).map((cmd) => (
                        <button
                          key={cmd}
                          onClick={() => props.onSetCrewCommand(cm.id, cmd)}
                          className={`px-2 py-1 rounded text-[11px] capitalize cursor-pointer ${
                            cm.command === cmd ? 'bg-[#d49b42] text-[#111c26] font-bold' : 'text-[#b7cde0]'
                          }`}
                        >
                          {cmd}
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={() => props.onDismissCrew(cm.id)}
                      className="px-2.5 py-1.5 rounded bg-[#4a1a1a] hover:bg-[#612222] text-[11px] text-[#ffd6d6] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 500 BOSS ENCYCLOPEDIA — BROBLOX EDITION */}
      {panel === 'bosses' && (
        <div className="w-full max-w-6xl max-h-[90vh] flex flex-col bg-[#091c2d] border border-[#d4a359]/45 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
            <div className="flex items-center gap-3">
              {inspectedBoss ? (
                <button
                  onClick={() => setInspectBossId(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[#f6efe2] cursor-pointer"
                  aria-label="Back to Boss Encyclopedia"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : (
                <Skull className="w-5 h-5 text-[#ef7a6f]" />
              )}
              <div>
                <h2 className="font-display text-lg font-bold text-[#f6efe2]">
                  {inspectedBoss
                    ? `Boss Dossier · #${inspectedBoss.id} ${inspectedBoss.name}`
                    : 'BROBLOX Edition · 500 Unique Bosses Encyclopedia'}
                </h2>
                <div className="flex items-center gap-3 text-[11px] text-[#9cb8cc] font-mono-num">
                  <span>Defeated {hud.defeatedBossIds.length}/500</span>
                  <span>·</span>
                  <span>
                    Discovered{' '}
                    {
                      new Set([
                        ...FEATURED_BOSS_IDS,
                        ...hud.discoveredBossIds,
                        ...hud.defeatedBossIds,
                      ]).size
                    }
                    /500
                  </span>
                  <span>·</span>
                  <span>20 Categories × 25 Bosses</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => {
                setInspectBossId(null);
                onClosePanel();
              }}
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {inspectedBoss ? (
            (() => {
              const b = inspectedBoss;
              const bp = b.blueprint;
              const defeated = hud.defeatedBossIds.includes(b.id);
              const discovered = defeated || hud.discoveredBossIds.includes(b.id) || Boolean(bp.featured);
              const rankColor = RANK_COLORS[b.rank];
              const formatSlug = (s: string) =>
                s
                  .split('_')
                  .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                  .join(' ');
              return (
                <div className="p-5 overflow-y-auto flex-1 space-y-5">
                  <div className="flex flex-col md:flex-row gap-5 bg-[#071522] border border-white/10 rounded-xl p-5">
                    <div className="flex flex-col items-center gap-2 shrink-0">
                      <BossPortrait boss={b} discovered={discovered} size="lg" />
                      <span
                        className="text-xs font-bold uppercase tracking-wider"
                        style={{ color: rankColor }}
                      >
                        {b.rank} Boss
                      </span>
                      <span className="text-[11px] font-mono-num text-[#ffd166]">
                        Lv.{b.level} · Tier {b.tier}
                      </span>
                    </div>

                    <div className="flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-display text-2xl font-bold text-[#f8f0dc]">
                              #{b.id} {discovered ? b.name : `Uncharted ${b.categoryLabel} Boss`}
                            </h3>
                            {defeated && <Check className="w-5 h-5 text-[#52b788]" />}
                          </div>
                          <div className="text-xs text-[#9cb8cc]">
                            {discovered ? b.title : 'Encounter or summon to reveal full identity'} · {b.categoryLabel} · Arena:{' '}
                            <span className="text-[#dce9f5]">{bp.arenaName}</span>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              props.onTrackBoss(b.id);
                              setInspectBossId(null);
                              onClosePanel();
                            }}
                            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#143754] hover:bg-[#1b4a70] text-xs font-semibold text-[#dce9f5] cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            Track on Map
                          </button>
                          <button
                            onClick={() => {
                              props.onSpawnBoss(b.id);
                              setInspectBossId(null);
                              onClosePanel();
                            }}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#9e2a2b] hover:bg-[#b83233] text-xs font-bold text-white cursor-pointer"
                          >
                            <Swords className="w-3.5 h-3.5" />
                            {hud.mode === 'survival' && !discovered && !bp.featured ? 'Summon (1 Core)' : 'Summon & Fight'}
                          </button>
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed text-[#c9dce9]">{bp.lore}</p>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs font-mono-num">
                        <div className="bg-[#0c2235] rounded-lg p-2.5 border border-white/10">
                          <div className="text-[10px] uppercase text-[#8eaabf]">Health</div>
                          <div className="text-base font-bold text-[#f6efe2]">{b.maxHp.toLocaleString()}</div>
                        </div>
                        <div className="bg-[#0c2235] rounded-lg p-2.5 border border-white/10">
                          <div className="text-[10px] uppercase text-[#8eaabf]">Base Attack</div>
                          <div className="text-base font-bold text-[#ef7a6f]">{b.damage}</div>
                        </div>
                        <div className="bg-[#0c2235] rounded-lg p-2.5 border border-white/10">
                          <div className="text-[10px] uppercase text-[#8eaabf]">Combat Phases</div>
                          <div className="text-base font-bold text-[#ffd166]">{b.phases} Phases</div>
                        </div>
                        <div className="bg-[#0c2235] rounded-lg p-2.5 border border-white/10">
                          <div className="text-[10px] uppercase text-[#8eaabf]">Weakness</div>
                          <div className="text-base font-bold text-[#90e0ef] capitalize">{b.weakness}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-[#071522] border border-white/10 rounded-xl p-4 space-y-3">
                      <h4 className="font-display text-sm font-bold text-[#f4c063]">
                        BROBLOX Model, Texture & Material Spec
                      </h4>
                      <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
                        <div>
                          <span className="text-[#8eaabf]">Chassis:</span>{' '}
                          <span className="text-[#e8f1f8]">{formatSlug(bp.chassis)}</span>
                        </div>
                        <div>
                          <span className="text-[#8eaabf]">Headgear:</span>{' '}
                          <span className="text-[#e8f1f8]">{formatSlug(bp.headgear)}</span>
                        </div>
                        <div>
                          <span className="text-[#8eaabf]">Armor:</span>{' '}
                          <span className="text-[#e8f1f8]">{formatSlug(bp.armorStyle)}</span>
                        </div>
                        <div>
                          <span className="text-[#8eaabf]">Surface Texture:</span>{' '}
                          <span className="text-[#e8f1f8]">{formatSlug(bp.skinPattern)}</span>
                        </div>
                        <div>
                          <span className="text-[#8eaabf]">Weapon Rig:</span>{' '}
                          <span className="text-[#e8f1f8]">{formatSlug(bp.weaponType)}</span>
                        </div>
                        <div>
                          <span className="text-[#8eaabf]">Back Accessory:</span>{' '}
                          <span className="text-[#e8f1f8]">{formatSlug(bp.backAccessory)}</span>
                        </div>
                        <div>
                          <span className="text-[#8eaabf]">Personality:</span>{' '}
                          <span className="text-[#e8f1f8]">{bp.personality}</span>
                        </div>
                        <div>
                          <span className="text-[#8eaabf]">Shader Effect:</span>{' '}
                          <span className="text-[#e8f1f8] capitalize">{bp.materials.animatedEffect}</span>
                        </div>
                      </div>
                      <div className="pt-1 flex items-center gap-2 text-[11px] text-[#8eaabf]">
                        <span>Palette:</span>
                        {[
                          bp.palette.primary,
                          bp.palette.armor,
                          bp.palette.secondary,
                          bp.palette.cloth,
                          bp.palette.emissive,
                        ].map((hex, i) => (
                          <span
                            key={i}
                            className="w-5 h-5 rounded border border-white/20"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="bg-[#071522] border border-white/10 rounded-xl p-4 space-y-3">
                      <h4 className="font-display text-sm font-bold text-[#f4c063]">
                        Exclusive Loot & Unlock Condition
                      </h4>
                      <div className="space-y-2 text-xs">
                        <div className="flex items-start gap-2.5 bg-[#0c2235] border border-[#d4a359]/30 rounded-lg p-3">
                          <Award className="w-4 h-4 text-[#ffd166] shrink-0 mt-0.5" />
                          <div>
                            <div className="font-bold text-[#ffd166]">
                              Signature Weapon: {b.rewardWeaponName}
                            </div>
                            <div className="text-[#c7dceb] font-mono-num">
                              {bp.rewardWeaponDamage} DMG · Ability: {bp.rewardWeaponAbility}
                            </div>
                          </div>
                        </div>
                        <div className="text-[#c7dceb]">
                          <span className="text-[#8eaabf]">Trophy & Materials:</span> {bp.trophyName} ·{' '}
                          {b.rewardMaterial} ·{' '}
                          <span className="font-mono-num text-[#ffd166]">{b.rewardCoins}g</span>
                        </div>
                        <div className="text-[#c7dceb]">
                          <span className="text-[#8eaabf]">Unlock / Encounter:</span> {bp.unlockCondition}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#071522] border border-white/10 rounded-xl p-4 space-y-3">
                    <h4 className="font-display text-sm font-bold text-[#f4c063]">
                      Combat Abilities & AI Telegraph Moveset
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {bp.abilitySpecs.map((ab) => (
                        <div
                          key={ab.name}
                          className="bg-[#0c2235] border border-white/10 rounded-lg p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-xs text-[#f6efe2]">{ab.name}</span>
                            <span className="text-[11px] font-mono-num text-[#90e0ef]">
                              {formatSlug(ab.kind)} · {ab.cooldown}s CD
                            </span>
                          </div>
                          <p className="text-[11px] text-[#a7c2d6]">{ab.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <>
              {/* Featured 5 BROBLOX Showcase Strip */}
              <div className="px-5 py-3 border-b border-white/10 bg-[#06131f]">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#ffd166] uppercase tracking-wider">
                    <Crown className="w-3.5 h-3.5" />
                    <span>Featured BROBLOX Flagship Bosses (#1–#5)</span>
                  </div>
                  <span className="text-[11px] text-[#8eaabf]">
                    Instant 3D Arena Summon · Signature Weapons
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  {featuredBosses.map((fb) => {
                    const defeated = hud.defeatedBossIds.includes(fb.id);
                    return (
                      <div
                        key={fb.id}
                        className="flex items-center gap-2.5 p-2 rounded-lg bg-[#0c2338] border border-[#d4a359]/35"
                      >
                        <BossPortrait boss={fb} discovered size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span className="font-display font-bold text-xs text-[#f8f0dc] truncate">
                              #{fb.id} {fb.name}
                            </span>
                            {defeated && <Check className="w-3.5 h-3.5 text-[#52b788] shrink-0" />}
                          </div>
                          <div className="text-[10px] font-mono-num text-[#9cb8cc] truncate">
                            <span style={{ color: RANK_COLORS[fb.rank] }}>{fb.rank}</span> · Lv.{fb.level}
                          </div>
                          <div className="flex gap-1.5 pt-1">
                            <button
                              onClick={() => setInspectBossId(fb.id)}
                              className="px-2 py-0.5 rounded bg-[#153957] hover:bg-[#1d4c73] text-[10px] text-[#dce9f5] cursor-pointer"
                            >
                              Dossier
                            </button>
                            <button
                              onClick={() => {
                                props.onSpawnBoss(fb.id);
                                onClosePanel();
                              }}
                              className="px-2 py-0.5 rounded bg-[#9e2a2b] hover:bg-[#b83233] text-[10px] font-bold text-white cursor-pointer"
                            >
                              Fight
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Search & 20-Category / 10-Rank / Discovery Filters */}
              <div className="px-5 py-3 border-b border-white/10 bg-[#071522] flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-[#8eaabf] absolute left-3 top-2.5" />
                  <input
                    value={bossSearch}
                    onChange={(e) => {
                      setBossSearch(e.target.value);
                      setBossPage(0);
                    }}
                    placeholder="Search boss name, arena, weapon, or #1–500..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0d273d] border border-white/15 text-xs text-white focus:outline-none focus:border-[#d4a359]"
                  />
                </div>

                <select
                  value={bossCategory}
                  onChange={(e) => {
                    setBossCategory(e.target.value as BossCategoryId | 'all');
                    setBossPage(0);
                  }}
                  className="px-3 py-2 rounded-lg bg-[#0d273d] border border-white/15 text-xs text-white"
                >
                  <option value="all">All 20 Categories (500)</option>
                  {BOSS_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label} (25)
                    </option>
                  ))}
                </select>

                <select
                  value={bossRank}
                  onChange={(e) => {
                    setBossRank(e.target.value as BossRank | 'all');
                    setBossPage(0);
                  }}
                  className="px-3 py-2 rounded-lg bg-[#0d273d] border border-white/15 text-xs text-white"
                >
                  <option value="all">All 10 Ranks</option>
                  {BOSS_RANKS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>

                <select
                  value={bossStatus}
                  onChange={(e) => {
                    setBossStatus(e.target.value as 'all' | 'discovered' | 'undiscovered' | 'defeated');
                    setBossPage(0);
                  }}
                  className="px-3 py-2 rounded-lg bg-[#0d273d] border border-white/15 text-xs text-white"
                >
                  <option value="all">All Status</option>
                  <option value="discovered">Discovered</option>
                  <option value="undiscovered">Undiscovered Silhouette</option>
                  <option value="defeated">Defeated</option>
                </select>
              </div>

              {/* 500-Boss Cards Grid */}
              <div className="p-5 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredBosses.slice(bossPage * 24, (bossPage + 1) * 24).map((b) => {
                  const defeated = hud.defeatedBossIds.includes(b.id);
                  const discovered =
                    defeated || hud.discoveredBossIds.includes(b.id) || Boolean(b.blueprint.featured);
                  const rankColor = RANK_COLORS[b.rank];
                  return (
                    <div
                      key={b.id}
                      className={`p-3.5 rounded-lg border flex flex-col justify-between gap-2.5 ${
                        defeated
                          ? 'bg-[#102c27] border-[#52b788]/45'
                          : b.blueprint.featured
                            ? 'bg-[#112c46] border-[#d4a359]/50'
                            : 'bg-[#0f2940] border-white/10'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <BossPortrait boss={b} discovered={discovered} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-display font-bold text-sm text-[#f8f0dc] truncate">
                                  #{b.id} {b.name}
                                </span>
                                {defeated && <Check className="w-4 h-4 text-[#52b788] shrink-0" />}
                              </div>
                              <div className="text-[11px] text-[#9cb8cc] truncate">
                                <span className="font-semibold" style={{ color: rankColor }}>
                                  {b.rank}
                                </span>{' '}
                                · {b.categoryLabel} · {b.blueprint.arenaName}
                              </div>
                            </div>
                            <span className="font-mono-num text-xs font-bold text-[#ffd166] shrink-0">
                              Lv.{b.level}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 mt-2 text-[11px] font-mono-num text-[#d6e8f2] bg-[#081a29]/70 rounded px-2 py-1.5">
                            <span>HP {b.maxHp.toLocaleString()}</span>
                            <span>DMG {b.damage}</span>
                            <span>Phases {b.phases}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-[11px] text-[#b7cde0] truncate">
                        Weakness: <span className="text-[#90e0ef] capitalize">{b.weakness}</span> · Abilities:{' '}
                        {b.abilities.join(', ')}
                      </div>
                      <div className="text-[11px] text-[#e6b86a] truncate">
                        Signature Reward: {b.rewardWeaponName} · {b.blueprint.trophyName} · {b.rewardCoins}g
                      </div>

                      <div className="flex gap-2 pt-0.5">
                        <button
                          onClick={() => setInspectBossId(b.id)}
                          className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-[#143754] hover:bg-[#1b4a70] text-xs text-[#d6e8f2] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Dossier
                        </button>
                        <button
                          onClick={() => {
                            props.onTrackBoss(b.id);
                            onClosePanel();
                          }}
                          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded bg-[#143754] hover:bg-[#1b4a70] text-xs text-[#d6e8f2] cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Track
                        </button>
                        <button
                          onClick={() => {
                            props.onSpawnBoss(b.id);
                            onClosePanel();
                          }}
                          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded bg-[#9e2a2b] hover:bg-[#b83233] text-xs font-bold text-white cursor-pointer"
                        >
                          <Swords className="w-3.5 h-3.5" />
                          {hud.mode === 'survival' && !discovered && !b.blueprint.featured ? 'Summon (1 Core)' : 'Summon & Fight'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="px-5 py-3 border-t border-white/10 flex items-center justify-between text-xs text-[#9cb8cc]">
                <span className="font-mono-num">
                  Showing {filteredBosses.length === 0 ? 0 : bossPage * 24 + 1}–
                  {Math.min((bossPage + 1) * 24, filteredBosses.length)} of {filteredBosses.length} bosses
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={bossPage === 0}
                    onClick={() => setBossPage((p) => Math.max(0, p - 1))}
                    className="px-3 py-1 rounded bg-white/10 disabled:opacity-35 cursor-pointer"
                  >
                    Prev
                  </button>
                  <button
                    disabled={(bossPage + 1) * 24 >= filteredBosses.length}
                    onClick={() => setBossPage((p) => p + 1)}
                    className="px-3 py-1 rounded bg-white/10 disabled:opacity-35 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* CHAT & MULTIPLAYER ROOM CONTROLS */}
      {panel === 'chat' && !props.disableChat && (
        <div className="w-full max-w-xl max-h-[82vh] flex flex-col bg-[#091c2d] border border-[#d4a359]/45 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
            <h2 className="font-display text-lg font-bold text-[#f6efe2]">Radio & Crew Chat</h2>
            <button onClick={onClosePanel} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>

          {hud.multiplayerRoom && (
            <div className="px-5 py-3 bg-[#071624] border-b border-white/10 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#f5efe2]">{hud.multiplayerRoom.name}</span>
                  <span className="text-[#9cb8cc] ml-2 font-mono-num">
                    {hud.multiplayerRoom.playerCount}/{hud.multiplayerRoom.maxPlayers} sailors
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {hud.multiplayerRoom.code && (
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(hud.multiplayerRoom?.code || '');
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 1800);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#d49b42] text-[#111c26] font-mono-num font-bold cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      Code: {hud.multiplayerRoom.code}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      const inviteUrl = hud.multiplayerRoom?.code
                        ? `${window.location.origin}/?join=${hud.multiplayerRoom.code}`
                        : `${window.location.origin}/?lobby=${hud.multiplayerRoom?.id || ''}`;
                      navigator.clipboard?.writeText(inviteUrl);
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 1800);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#144061] hover:bg-[#1a527a] text-[#d6f3ff] font-semibold cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    Copy Invite Link
                  </button>
                </div>
              </div>

              {hud.multiplayerRoom.isHost && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={() => props.onUpdateHostConfig({ locked: !hud.multiplayerRoom?.locked })}
                    className="px-2.5 py-1 rounded bg-[#102e47] text-[#dce9f5] cursor-pointer"
                  >
                    {hud.multiplayerRoom.locked ? 'Unlock Room' : 'Lock Room'}
                  </button>
                  <button
                    onClick={() => props.onUpdateHostConfig({ allowBuild: !hud.multiplayerRoom?.allowBuild })}
                    className="px-2.5 py-1 rounded bg-[#102e47] text-[#dce9f5] cursor-pointer"
                  >
                    Build: {hud.multiplayerRoom.allowBuild ? 'All' : 'Host Only'}
                  </button>
                  <button
                    onClick={() => props.onUpdateHostConfig({ allowPvp: !hud.multiplayerRoom?.allowPvp })}
                    className="px-2.5 py-1 rounded bg-[#102e47] text-[#dce9f5] cursor-pointer flex items-center gap-1"
                  >
                    <Shield className="w-3 h-3" />
                    PvP: {hud.multiplayerRoom.allowPvp ? 'On' : 'Off'}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="p-4 flex-1 overflow-y-auto space-y-2 min-h-[220px]">
            {props.chatMessages.length === 0 ? (
              <div className="text-xs text-[#8eaabf] text-center py-8">
                No radio transmissions yet. Say ahoy to your crew!
              </div>
            ) : (
              props.chatMessages.map((m) => (
                <div key={m.id} className="text-xs leading-relaxed">
                  <span
                    className={
                      m.channel === 'system'
                        ? 'text-[#f4c063] font-semibold'
                        : m.channel === 'team'
                          ? 'text-[#64c4e8] font-semibold'
                          : 'text-[#80ed99] font-semibold'
                    }
                  >
                    {m.senderName}:{' '}
                  </span>
                  <span className="text-[#eef5fa]">{m.text}</span>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatText.trim()) return;
              props.onSendChat(chatText.trim(), chatChannel);
              setChatText('');
            }}
            className="p-3 border-t border-white/10 flex gap-2 bg-[#071624]"
          >
            <select
              value={chatChannel}
              onChange={(e) => setChatChannel(e.target.value as 'global' | 'team')}
              className="px-2 py-2 rounded bg-[#0d273d] border border-white/15 text-xs text-white"
            >
              <option value="global">Global</option>
              <option value="team">Team</option>
            </select>
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Send message..."
              maxLength={200}
              className="flex-1 px-3 py-2 rounded bg-[#0d273d] border border-white/15 text-xs text-white focus:outline-none focus:border-[#d4a359]"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold text-xs flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
      {/* TACTICAL RAFT RADAR COMPUTER TERMINAL */}
      {panel === 'radar' && (
        <div className="w-full max-w-5xl max-h-[89vh] flex flex-col bg-[#061824] border border-[#72efdd]/45 rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-white/10 bg-[#05141f]">
            <div className="flex items-center gap-2.5">
              <Radar className="w-5 h-5 text-[#72efdd]" />
              <div>
                <h2 className="font-display text-lg font-bold text-[#e8fbff]">
                  Raft Radar Computer & Signal Array
                </h2>
                <div className="text-[11px] text-[#8ecae6] font-mono-num">
                  Computers: {hud.radarComputerCount} · Signal Antennas: {hud.radarAntennaCount} · Scan Range:{' '}
                  {radarEffectiveRange >= 15000
                    ? 'Full Archipelago (500 Bosses)'
                    : radarEffectiveRange > 0
                      ? `${radarEffectiveRange}m`
                      : 'Offline (Build Radar Computer)'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {homeIsland && (
                <button
                  type="button"
                  onClick={() => {
                    props.onSetRouteHome(homeIsland.id);
                    onClosePanel();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#ffd166] hover:bg-[#ffe08a] text-[#111c26] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Route Home
                </button>
              )}
              <button
                type="button"
                onClick={props.onRunRadarDeepScan}
                disabled={hud.radarComputerCount === 0 && hud.mode !== 'sandbox'}
                className="px-3.5 py-1.5 rounded-lg bg-[#72efdd] hover:bg-[#95f6e8] disabled:opacity-40 text-[#061824] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" />
                Deep Pulse Scan
              </button>
              <button onClick={onClosePanel} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Offline / Upgrade Banner */}
          {(hud.radarComputerCount === 0 || hud.radarAntennaCount < 2) && hud.mode !== 'sandbox' && (
            <div className="px-5 py-2.5 bg-[#0b2538] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-[#c8e4f5]">
                {hud.radarComputerCount === 0
                  ? 'Install a Raft Radar Computer (Circuit Board + Battery Cell + Copper Wire) on deck to activate ocean boss scanning. Fish or craft components!'
                  : hud.radarAntennaCount === 0
                    ? 'Local 260m range active. Add 1 Signal Radar Antenna for 1,400m long-range, or 2 Antennas for full 500-Boss Archipelago scan!'
                    : 'Long-range 1,400m array active. Add 1 more Signal Radar Antenna to unlock Full Archipelago scanning!'}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {hud.radarComputerCount === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      props.onSelectBuild('radar_computer');
                      onClosePanel();
                    }}
                    className="px-2.5 py-1 rounded-md bg-[#72efdd] text-[#061824] font-bold text-[11px] cursor-pointer"
                  >
                    Build Computer
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    props.onSelectBuild('radar_antenna');
                    onClosePanel();
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#d49b42] text-[#111c26] font-bold text-[11px] cursor-pointer"
                >
                  Build Antenna
                </button>
              </div>
            </div>
          )}

          <div className="p-5 grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 overflow-y-auto flex-1">
            {/* Left Column: Live Tactical SVG Radar Scope */}
            <div className="space-y-3">
              <div className="aspect-square w-full max-w-[340px] mx-auto bg-[#03131d] border-2 border-[#72efdd]/45 rounded-full relative overflow-hidden">
                <svg viewBox="-160 -160 320 320" className="w-full h-full">
                  {[45, 90, 135].map((r) => (
                    <circle
                      key={r}
                      cx="0"
                      cy="0"
                      r={r}
                      fill="none"
                      stroke="rgba(114,239,221,0.22)"
                      strokeDasharray="3 4"
                    />
                  ))}
                  <line x1="-155" y1="0" x2="155" y2="0" stroke="rgba(114,239,221,0.16)" />
                  <line x1="0" y1="-155" x2="0" y2="155" stroke="rgba(114,239,221,0.16)" />
                  {/* Radar Sweep Wedge */}
                  <path
                    d="M 0 0 L 0 -145 A 145 145 0 0 1 95 -109 Z"
                    fill="rgba(114,239,221,0.12)"
                    transform={`rotate(${hud.headingDeg})`}
                  />
                  <text x="-4" y="-142" fill="#ffd166" fontSize="10" fontWeight="bold">N</text>
                  <text x="-3" y="150" fill="#7ec8d9" fontSize="10">S</text>
                  <text x="142" y="3" fill="#7ec8d9" fontSize="10">E</text>
                  <text x="-152" y="3" fill="#7ec8d9" fontSize="10">W</text>

                  {/* Plot Bosses, Monuments, Islands & Custom Islands */}
                  {(() => {
                    const scopeScaleMeters = Math.max(400, Math.min(2600, radarEffectiveRange || 600));
                    const toScope = (wx: number, wz: number) => {
                      const sx = ((wx - hud.playerX) / scopeScaleMeters) * 135;
                      const sz = ((wz - hud.playerZ) / scopeScaleMeters) * 135;
                      const mag = Math.hypot(sx, sz);
                      if (mag > 138) {
                        return { x: (sx / mag) * 138, y: (sz / mag) * 138, edge: true };
                      }
                      return { x: sx, y: sz, edge: false };
                    };

                    return (
                      <>
                        {hud.pois
                          .filter((p) => p.type === 'island')
                          .slice(0, 20)
                          .map((p) => {
                            const pt = toScope(p.x, p.z);
                            return (
                              <circle
                                key={p.id}
                                cx={pt.x}
                                cy={pt.y}
                                r={pt.edge ? 3 : 4.5}
                                fill="#52b788"
                                opacity={pt.edge ? 0.55 : 0.9}
                              />
                            );
                          })}
                        {hud.homeRouteActive && homeIsland && (() => {
                          const pt = toScope(homeIsland.x, homeIsland.z + homeIsland.radius + 11);
                          return (
                            <line
                              x1="0"
                              y1="0"
                              x2={pt.x}
                              y2={pt.y}
                              stroke="#ffd166"
                              strokeWidth="2.1"
                              strokeDasharray="5 4"
                            />
                          );
                        })()}
                        {hud.customIslands.map((ci) => {
                          const pt = toScope(ci.x, ci.z);
                          return (
                            <circle
                              key={ci.id}
                              cx={pt.x}
                              cy={pt.y}
                              r={ci.isHome ? 6.5 : 5.5}
                              fill={ci.isHome ? '#ffd166' : '#38f2d8'}
                              stroke="#ffffff"
                              strokeWidth="1.2"
                            />
                          );
                        })}
                        {(hud.nearestMonuments ?? []).map((m) => {
                          const pt = toScope(m.x, m.z);
                          return (
                            <polygon
                              key={m.id}
                              points={`${pt.x},${pt.y - 5} ${pt.x + 5},${pt.y} ${pt.x},${pt.y + 5} ${pt.x - 5},${pt.y}`}
                              fill="#c084fc"
                              stroke="#fff3d1"
                              strokeWidth="0.9"
                            />
                          );
                        })}
                        {(hud.radarComputerCount > 0 || hud.mode === 'sandbox') &&
                          radarBossContacts.slice(0, 28).map(({ boss }) => {
                            const pt = toScope(boss.worldX, boss.worldZ);
                            const locked = hud.trackedTarget?.bossId === boss.id;
                            return (
                              <circle
                                key={`rb-${boss.id}`}
                                cx={pt.x}
                                cy={pt.y}
                                r={locked ? 6 : 4}
                                fill="#ef5b5b"
                                stroke={locked ? '#ffd166' : 'none'}
                                strokeWidth={locked ? 1.8 : 0}
                                opacity={pt.edge ? 0.65 : 0.95}
                              />
                            );
                          })}
                      </>
                    );
                  })()}

                  {/* Center Raft Marker */}
                  <polygon
                    points="0,-7 5,5 0,2 -5,5"
                    fill="#ffd166"
                    transform={`rotate(${hud.headingDeg})`}
                  />
                </svg>
              </div>

              {hud.trackedTarget ? (
                <div className="p-3 rounded-lg bg-[#0a2538] border border-[#72efdd]/45 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wide text-[#72efdd] font-semibold">
                      Locked Waypoint
                    </div>
                    <div className="font-bold text-[#f6efe2] truncate">{hud.trackedTarget.name}</div>
                    <div className="font-mono-num text-[11px] text-[#ffd166]">
                      {hud.trackedTarget.distanceM >= 1000
                        ? `${(hud.trackedTarget.distanceM / 1000).toFixed(1)} km`
                        : `${hud.trackedTarget.distanceM} m`}{' '}
                      · Bearing {hud.trackedTarget.bearingDeg}° {bearingCompassLabel(hud.trackedTarget.bearingDeg)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => props.onTrackRadarTarget(null)}
                    className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-[#eef5fa] cursor-pointer shrink-0"
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-[#081f30] border border-white/10 text-[11px] text-[#9cb8cc] text-center">
                  Select any Boss, Ocean Monument, Island, or Custom Island to lock onto your top compass.
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#b8d4e3] px-1">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ef5b5b]" /> Boss Signal
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rotate-45 bg-[#c084fc]" /> Monument
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#52b788]" /> Wild Island
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#38f2d8]" /> My Island
                </div>
              </div>
            </div>

            {/* Right Column: Filterable Ocean Contacts Directory */}
            <div className="flex flex-col min-h-[320px] bg-[#081d2c] border border-white/10 rounded-xl overflow-hidden">
              <div className="p-3 border-b border-white/10 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['bosses', `Bosses (${radarBossContacts.length})`],
                      ['monuments', `Monuments (${(hud.nearestMonuments ?? []).length})`],
                      ['islands', `Islands (${hud.pois.filter((p) => p.type === 'island').length})`],
                      ['custom', `My Islands (${hud.customIslands.length})`],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setRadarFilter(id)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        radarFilter === id
                          ? 'bg-[#72efdd] text-[#061824]'
                          : 'bg-[#0f2c42] text-[#b7cde0] hover:bg-[#173d59]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {radarFilter === 'bosses' && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8eaabf] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={radarSearch}
                      onChange={(e) => setRadarSearch(e.target.value)}
                      placeholder="Filter boss name, rank, or #ID..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#05141f] border border-white/15 text-xs text-white focus:outline-none focus:border-[#72efdd]"
                    />
                  </div>
                )}
              </div>

              <div className="p-3 overflow-y-auto space-y-2 flex-1 max-h-[400px]">
                {radarFilter === 'bosses' &&
                  (hud.radarComputerCount === 0 && hud.mode !== 'sandbox' ? (
                    <div className="text-center py-10 text-xs text-[#9cb8cc]">
                      Build a Raft Radar Computer on your deck to detect the 500 Ocean Bosses.
                    </div>
                  ) : radarBossContacts.length === 0 ? (
                    <div className="text-center py-10 text-xs text-[#9cb8cc]">
                      No boss signals within current radar range ({radarEffectiveRange}m). Add Signal Radar Antennas to expand!
                    </div>
                  ) : (
                    radarBossContacts.map(({ boss, dist, bearingDeg, discovered }) => {
                      const locked = hud.trackedTarget?.bossId === boss.id;
                      return (
                        <div
                          key={boss.id}
                          className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                            locked
                              ? 'bg-[#123845] border-[#72efdd]'
                              : 'bg-[#0c263b] border-white/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#f5efe2] truncate">
                              #{boss.id} {discovered ? boss.name : `Uncharted ${boss.categoryLabel} Signal`}
                            </div>
                            <div className="text-[11px] font-mono-num text-[#9cb8cc]">
                              <span style={{ color: RANK_COLORS[boss.rank] }}>{boss.rank}</span> · Lv.{boss.level} ·{' '}
                              {dist >= 1000 ? `${(dist / 1000).toFixed(1)}km` : `${dist}m`}{' '}
                              {bearingCompassLabel(bearingDeg)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                props.onTrackRadarTarget({
                                  id: `boss-${boss.id}`,
                                  name: discovered ? boss.name : `Uncharted Boss #${boss.id}`,
                                  kind: 'boss',
                                  x: boss.worldX,
                                  z: boss.worldZ,
                                  bossId: boss.id,
                                  subtitle: `${boss.rank} · Lv.${boss.level}`,
                                })
                              }
                              className="px-2.5 py-1 rounded bg-[#16425b] hover:bg-[#1e5778] text-[#72efdd] font-semibold text-[11px] cursor-pointer"
                            >
                              {locked ? 'Locked' : 'Lock'}
                            </button>
                            {(discovered || hud.mode === 'sandbox') && (
                              <button
                                type="button"
                                onClick={() => {
                                  props.onSpawnBoss(boss.id);
                                  onClosePanel();
                                }}
                                className="px-2.5 py-1 rounded bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold text-[11px] cursor-pointer"
                              >
                                Engage
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ))}

                {radarFilter === 'monuments' &&
                  (hud.nearestMonuments ?? []).map((m) => (
                    <div
                      key={m.id}
                      className="p-2.5 rounded-lg bg-[#141733] border border-[#c084fc]/35 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#f3e8ff] truncate">
                          {m.name} {m.conquered ? '✓' : ''}
                        </div>
                        <div className="text-[11px] font-mono-num text-[#d8b4fe]">
                          {m.distanceM >= 1000 ? `${(m.distanceM / 1000).toFixed(1)}km` : `${m.distanceM}m`} {m.bearing}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          props.onTrackRadarTarget({
                            id: m.id,
                            name: m.name,
                            kind: 'monument',
                            x: m.x,
                            z: m.z,
                            subtitle: 'Colossal Ocean Monument',
                          })
                        }
                        className="px-2.5 py-1 rounded bg-[#5b21b6] hover:bg-[#6d28d9] text-white font-semibold text-[11px] cursor-pointer shrink-0"
                      >
                        Lock Compass
                      </button>
                    </div>
                  ))}

                {radarFilter === 'islands' &&
                  hud.pois
                    .filter((p) => p.type === 'island')
                    .map((p) => {
                      const dist = Math.round(Math.hypot(p.x - hud.playerX, p.z - hud.playerZ));
                      const bearingDeg = Math.round(
                        (((Math.atan2(p.x - hud.playerX, -(p.z - hud.playerZ)) * 180) / Math.PI) % 360 + 360) % 360,
                      );
                      return (
                        <div
                          key={p.id}
                          className="p-2.5 rounded-lg bg-[#0c263b] border border-white/10 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#e8fbff] truncate">{p.name}</div>
                            <div className="text-[11px] font-mono-num text-[#80ed99]">
                              {p.biome} · {dist}m {bearingCompassLabel(bearingDeg)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              props.onTrackRadarTarget({
                                id: p.id,
                                name: p.name,
                                kind: 'island',
                                x: p.x,
                                z: p.z,
                                subtitle: `${p.biome} Island`,
                              })
                            }
                            className="px-2.5 py-1 rounded bg-[#16425b] hover:bg-[#1e5778] text-[#80ed99] font-semibold text-[11px] cursor-pointer shrink-0"
                          >
                            Lock
                          </button>
                        </div>
                      );
                    })}

                {radarFilter === 'custom' &&
                  (hud.customIslands.length === 0 ? (
                    <div className="text-center py-10 text-xs text-[#9cb8cc]">
                      You haven't founded a Custom Island yet. Open More → My Island to build one!
                    </div>
                  ) : (
                    hud.customIslands.map((ci) => {
                      const dist = Math.round(Math.hypot(ci.x - hud.playerX, ci.z - hud.playerZ));
                      return (
                        <div
                          key={ci.id}
                          className="p-2.5 rounded-lg bg-[#0c2c38] border border-[#38f2d8]/40 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#e8fbff] truncate">
                              {ci.isHome ? '★ ' : ''}
                              {ci.name}
                            </div>
                            <div className="text-[11px] font-mono-num text-[#72efdd]">
                              {ci.biome} · Radius {ci.radius}m · {dist}m away
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              props.onSailToCustomIsland(ci.id);
                              onClosePanel();
                            }}
                            className="px-2.5 py-1 rounded bg-[#72efdd] hover:bg-[#95f6e8] text-[#061824] font-bold text-[11px] cursor-pointer shrink-0"
                          >
                            {hud.mode === 'sandbox' ? 'Anchor Near' : 'Lock'}
                          </button>
                        </div>
                      );
                    })
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
