import React, { useState } from 'react';
import {
  Backpack,
  BookOpen,
  CloudFog,
  CloudLightning,
  CloudRain,
  Compass,
  Droplets,
  Eye,
  EyeOff,
  Flame,
  Hammer,
  Heart,
  Home,
  Lock,
  Map as MapIcon,
  MessageSquare,
  MoreHorizontal,
  Navigation,
  Palmtree,
  Pause,
  Radar,
  Save,
  Shield,
  Snowflake,
  Sparkles,
  Sun,
  ThermometerSun,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { BASE_ELEMENT_MAP } from '../game/baseElements';
import { BUILD_PIECE_MAP, ITEMS } from '../game/data';
import { RAFT_PROP_MAP } from '../game/raftProps';
import type { HudSnapshot, WeatherType } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  disableChat?: boolean;
  mobileActive?: boolean;
  onToggleMute: () => void;
  onSelectSlot: (idx: number) => void;
  onOpenPanel: (
    panel: 'inventory' | 'map' | 'build' | 'crew' | 'bosses' | 'chat' | 'radar' | 'island',
  ) => void;
  onPause: () => void;
  onSave: () => void;
  onRequestLock: () => void;
  onToggleCursorLock: () => void;
  // Sandbox shortcuts
  onToggleFlight: () => void;
  onSpawnIsland: () => void;
  onTriggerPirate: () => void;
  onSetWeather: (w: WeatherType) => void;
  onSetTime: (t: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSetRouteHome: () => void;
  onToggleHomeAutopilot: () => void;
}

function formatClock(timeOfDay: number): string {
  const hrs = Math.floor(timeOfDay * 24);
  const mins = Math.floor((timeOfDay * 24 - hrs) * 60);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function headingLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

const ALL_WEATHERS: Array<{ id: WeatherType; label: string; short: string }> = [
  { id: 'clear', label: 'Clear Skies', short: 'Clear' },
  { id: 'windy', label: 'Gale Winds', short: 'Wind' },
  { id: 'fog', label: 'Sea Fog', short: 'Fog' },
  { id: 'rain', label: 'Ocean Rain', short: 'Rain' },
  { id: 'storm', label: 'Thunderstorm', short: 'Storm' },
  { id: 'snow', label: 'Polar Snow', short: 'Snow' },
  { id: 'heatwave', label: 'Heatwave', short: 'Heat' },
];

export function GameHud({
  hud,
  muted,
  disableChat = false,
  mobileActive = false,
  onToggleMute,
  onSelectSlot,
  onOpenPanel,
  onPause,
  onSave,
  onRequestLock,
  onToggleCursorLock,
  onToggleFlight,
  onSpawnIsland,
  onTriggerPirate,
  onSetWeather,
  onSetTime,
  onUndo,
  onRedo,
  onSetRouteHome,
  onToggleHomeAutopilot,
}: GameHudProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [minimalHud, setMinimalHud] = useState(false);

  const activeSlot = hud.hotbar[hud.hotbarIndex];
  const activeItem = activeSlot ? ITEMS[activeSlot.itemId] : null;
  const buildDef = BUILD_PIECE_MAP[hud.selectedBuildPiece];
  const selectedProp = RAFT_PROP_MAP[hud.selectedPropId];
  const selectedBaseElem = BASE_ELEMENT_MAP[hud.selectedBaseElementId];
  const buildDisplayName =
    hud.selectedBuildPiece === 'raft_prop' && selectedProp
      ? selectedProp.name
      : hud.selectedBuildPiece === 'base_element' && selectedBaseElem
        ? selectedBaseElem.name
        : buildDef.name;

  const weatherMeta = ALL_WEATHERS.find((w) => w.id === hud.weather) || ALL_WEATHERS[0];
  const nextWeatherMeta =
    ALL_WEATHERS.find((w) => w.id === hud.weatherInfo?.nextWeather) || ALL_WEATHERS[0];

  const renderWeatherIcon = (w: WeatherType, cls = 'w-3.5 h-3.5') => {
    switch (w) {
      case 'clear':
        return <Sun className={`${cls} text-[#f4c063]`} />;
      case 'windy':
        return <Wind className={`${cls} text-[#90e0ef]`} />;
      case 'fog':
        return <CloudFog className={`${cls} text-[#b8d4e3]`} />;
      case 'storm':
        return <CloudLightning className={`${cls} text-[#ffd166]`} />;
      case 'snow':
        return <Snowflake className={`${cls} text-[#d8f3ff]`} />;
      case 'heatwave':
        return <ThermometerSun className={`${cls} text-[#ff9f43]`} />;
      default:
        return <CloudRain className={`${cls} text-[#64c4e8]`} />;
    }
  };

  const canControlWeather =
    hud.mode !== 'tdm' && (!hud.multiplayerRoom || hud.multiplayerRoom.isHost);

  const cycleWeather = () => {
    const idx = ALL_WEATHERS.findIndex((w) => w.id === hud.weather);
    const next = ALL_WEATHERS[(idx + 1) % ALL_WEATHERS.length];
    onSetWeather(next.id);
  };

  const hudTextShadow = 'drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]';
  const btnClean =
    'bg-[#051420]/42 hover:bg-[#0c263b]/75 border border-white/12 text-[#edf5fb] transition-colors cursor-pointer';

  const cleanInteractLabel =
    mobileActive && hud.interactPrompt
      ? hud.interactPrompt
          .replace(/^\[[EFG]\]\s*/i, 'Tap Use · ')
          .replace(/\s*\(or walk into it to push\)/i, '')
          .replace(/\[Click\]/gi, 'Tap Action')
          .replace(/\[RMB\]/gi, 'Del')
          .replace(/\[LMB\]/gi, 'Place')
          .replace(/\[R\]/gi, 'Rot')
          .replace(/\[A\/D\]/gi, 'Stick')
          .replace(/\[W\/S\]/gi, 'Stick')
          .replace(/\[F\]/gi, 'Use')
      : hud.interactPrompt;

  const wInfo = hud.weatherInfo;
  const shelterScale = wInfo?.sheltered ? 0.25 : 1.0;
  const atmosRimBg =
    hud.underwater || hud.mode === 'tdm'
      ? null
      : hud.weather === 'snow' && !wInfo?.nearCampfire
        ? `radial-gradient(ellipse at center, transparent 60%, rgba(186, 232, 255, ${(0.22 * shelterScale).toFixed(2)}) 100%)`
        : hud.weather === 'heatwave'
          ? `radial-gradient(ellipse at center, transparent 62%, rgba(255, 186, 86, ${(0.18 * shelterScale).toFixed(2)}) 100%)`
          : hud.weather === 'storm'
            ? `radial-gradient(ellipse at center, transparent 56%, rgba(10, 28, 44, ${(0.28 * shelterScale).toFixed(2)}) 100%)`
            : null;
  const flashOpacity =
    !hud.underwater && hud.mode !== 'tdm' && (wInfo?.lightningFlash ?? 0) > 0.05
      ? Math.min(0.26, (wInfo?.lightningFlash ?? 0) * 0.26)
      : 0;

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));

  // Sleek, frameless vital bars anchored cleanly in bottom-left on desktop
  const renderDesktopVitals = () => (
    <div className="w-[156px] space-y-1.5 select-none">
      <div className="flex items-center gap-2">
        <Heart className={`w-3.5 h-3.5 text-[#f06464] fill-current shrink-0 ${hudTextShadow}`} />
        <div className="flex-1 h-1.5 bg-[#04101a]/55 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#e65555] rounded-full transition-[width] duration-150"
            style={{ width: `${hpPct}%` }}
          />
        </div>
        <span className={`font-mono-num tabular-nums text-[11px] font-semibold w-7 text-right text-[#f4f9fc] ${hudTextShadow}`}>
          {hud.hp}
        </span>
      </div>

      {hud.mode !== 'tdm' && (
        <>
          <div className="flex items-center gap-2">
            <Flame className={`w-3.5 h-3.5 text-[#f4a261] shrink-0 ${hudTextShadow}`} />
            <div className="flex-1 h-1.5 bg-[#04101a]/55 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#e69a45] rounded-full transition-[width] duration-150"
                style={{ width: `${hud.hunger}%` }}
              />
            </div>
            <span className={`font-mono-num tabular-nums text-[11px] w-7 text-right text-[#dceaf5] ${hudTextShadow}`}>
              {hud.hunger}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Droplets className={`w-3.5 h-3.5 text-[#4cc9f0] shrink-0 ${hudTextShadow}`} />
            <div className="flex-1 h-1.5 bg-[#04101a]/55 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#38b6e6] rounded-full transition-[width] duration-150"
                style={{ width: `${hud.thirst}%` }}
              />
            </div>
            <span className={`font-mono-num tabular-nums text-[11px] w-7 text-right text-[#dceaf5] ${hudTextShadow}`}>
              {hud.thirst}
            </span>
          </div>
        </>
      )}

      {(hud.underwater || hud.oxygen < 99) && (
        <div className="flex items-center gap-2">
          <Wind className={`w-3.5 h-3.5 text-[#90e0ef] shrink-0 ${hudTextShadow}`} />
          <div className="flex-1 h-1.5 bg-[#04101a]/55 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#72efdd] rounded-full transition-[width] duration-150"
              style={{ width: `${hud.oxygen}%` }}
            />
          </div>
          <span className={`font-mono-num tabular-nums text-[11px] w-7 text-right text-[#caf0f8] ${hudTextShadow}`}>
            {hud.oxygen}
          </span>
        </div>
      )}
    </div>
  );

  // Ultra-slim single-row vital strip for mobile landscape
  const renderMobileVitalsStrip = () => (
    <div className="bg-[#051420]/45 border border-white/10 rounded-lg px-2 py-1 flex items-center gap-2 font-mono-num tabular-nums text-[10px] text-[#eef5fa]">
      <div className="flex items-center gap-1">
        <Heart className="w-3 h-3 text-[#f06464] fill-current shrink-0" />
        <div className="w-10 h-1.5 bg-white/15 rounded-full overflow-hidden">
          <div className="h-full bg-[#e65555]" style={{ width: `${hpPct}%` }} />
        </div>
        <span>{hud.hp}</span>
      </div>

      {hud.mode !== 'tdm' && (
        <>
          <div className="flex items-center gap-1">
            <Flame className="w-3 h-3 text-[#f4a261] shrink-0" />
            <div className="w-7 h-1.5 bg-white/15 rounded-full overflow-hidden">
              <div className="h-full bg-[#e69a45]" style={{ width: `${hud.hunger}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Droplets className="w-3 h-3 text-[#4cc9f0] shrink-0" />
            <div className="w-7 h-1.5 bg-white/15 rounded-full overflow-hidden">
              <div className="h-full bg-[#38b6e6]" style={{ width: `${hud.thirst}%` }} />
            </div>
          </div>
        </>
      )}

      {(hud.underwater || hud.oxygen < 99) && (
        <div className="flex items-center gap-1">
          <Wind className="w-3 h-3 text-[#90e0ef] shrink-0" />
          <div className="w-7 h-1.5 bg-white/15 rounded-full overflow-hidden">
            <div className="h-full bg-[#72efdd]" style={{ width: `${hud.oxygen}%` }} />
          </div>
        </div>
      )}

      <span className="opacity-35 hidden sm:inline">·</span>
      <span className="text-[#f4c063]">{hud.coins}g</span>
      {hud.mode !== 'tdm' && (
        <button
          type="button"
          onClick={() => {
            setMoreOpen(false);
            setWeatherOpen((v) => !v);
          }}
          title="Weather & Forecast"
          className="pointer-events-auto pl-1.5 border-l border-white/15 flex items-center gap-1 text-[#d7ecf7] cursor-pointer"
        >
          {renderWeatherIcon(hud.weather, 'w-3 h-3')}
          <span className="text-[9px]">{wInfo?.windSpeedKnots ?? 8}kt</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between px-3 py-2.5 sm:px-4 sm:py-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.65rem,env(safe-area-inset-left))] pr-[max(0.65rem,env(safe-area-inset-right))]">
      {/* Subtle non-blocking atmospheric edge rim & lightning flash */}
      {atmosRimBg && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-500"
          style={{ background: atmosRimBg }}
        />
      )}
      {flashOpacity > 0 && (
        <div
          className="fixed inset-0 pointer-events-none bg-[#e6f4ff]"
          style={{ opacity: flashOpacity }}
        />
      )}

      {/* TOP ROW: Unboxed Horizon Readout · Minimalist Compass · Compact 4-Button Cluster */}
      <div data-hud-zone="top" className="relative z-10 flex items-start justify-between gap-2">
        {/* Top-Left: Quiet unboxed voyage metadata (Desktop) or Slim Vitals Strip (Mobile) */}
        <div className="relative flex flex-col gap-1.5 shrink-0 min-w-0">
          {mobileActive ? (
            renderMobileVitalsStrip()
          ) : (
            <div className={`flex items-center gap-2 text-xs font-mono-num tabular-nums text-[#f0f7fc] ${hudTextShadow}`}>
              {hud.mode !== 'tdm' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setSandboxOpen(false);
                    setWeatherOpen((v) => !v);
                  }}
                  title="Weather & Forecast"
                  className="pointer-events-auto flex items-center gap-1.5 px-1.5 py-0.5 -ml-1.5 rounded-md hover:bg-[#051420]/45 transition-colors cursor-pointer"
                >
                  {renderWeatherIcon(hud.weather, 'w-3.5 h-3.5')}
                  <span className="font-sans font-semibold">{weatherMeta.short}</span>
                  <span className="text-[#9de4f5] text-[11px]">{wInfo?.temperatureC ?? 25}°C</span>
                </button>
              ) : (
                renderWeatherIcon(hud.weather, 'w-3.5 h-3.5')
              )}
              <span className="opacity-40" aria-hidden="true">·</span>
              <span>Day {hud.day}</span>
              <span className="opacity-40" aria-hidden="true">·</span>
              <span>{formatClock(hud.timeOfDay)}</span>
              <span className="opacity-40" aria-hidden="true">·</span>
              <span className="text-[#ffd166] font-semibold">{hud.coins}g</span>
              {hud.mode !== 'tdm' && !minimalHud && hud.raftSpeed > 0.2 && (
                <>
                  <span className="opacity-40 hidden md:inline" aria-hidden="true">·</span>
                  <span className="hidden md:inline text-[#90e0ef]">{hud.raftSpeed} kn</span>
                </>
              )}
            </div>
          )}

          {/* Multiplayer room info as clean unboxed caption */}
          {hud.multiplayerRoom && !minimalHud && (
            <div className={`text-[11px] text-[#cbe9f7] flex items-center gap-1.5 ${hudTextShadow}`}>
              <span className="font-semibold truncate max-w-[130px]">{hud.multiplayerRoom.name}</span>
              {hud.multiplayerRoom.code && (
                <>
                  <span className="opacity-40">·</span>
                  <button
                    type="button"
                    title="Click to copy shareable invite link"
                    onClick={() => {
                      const url = `${window.location.origin}/?join=${hud.multiplayerRoom?.code}`;
                      navigator.clipboard?.writeText(url);
                    }}
                    className="pointer-events-auto font-mono-num text-[#ffd166] hover:text-white underline decoration-dotted cursor-pointer"
                  >
                    {hud.multiplayerRoom.code} (Copy Link)
                  </button>
                </>
              )}
              <span className="opacity-40">·</span>
              <span className="font-mono-num tabular-nums">
                {hud.multiplayerRoom.playerCount}/{hud.multiplayerRoom.maxPlayers}
              </span>
            </div>
          )}

          {/* Interactive Weather & Forecast Popover */}
          {weatherOpen && hud.mode !== 'tdm' && wInfo && (
            <div className="pointer-events-auto w-[256px] bg-[#061826]/92 border border-white/15 rounded-xl p-3 text-[11px] text-[#e8f0f6] shadow-2xl space-y-2 z-30">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-[#f6efe2]">
                  {renderWeatherIcon(hud.weather, 'w-4 h-4')}
                  <span>{weatherMeta.label}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setWeatherOpen(false)}
                  className="p-0.5 rounded hover:bg-white/10 text-[#9cb8cc] cursor-pointer"
                  aria-label="Close weather panel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[10px] font-mono-num tabular-nums py-1.5 border-y border-white/10">
                <div>
                  <div className="text-[#8fb0c7] font-sans">Wind</div>
                  <div className="text-[#90e0ef] font-semibold">
                    {wInfo.windSpeedKnots} kt {headingLabel(wInfo.windDirDeg)}
                  </div>
                </div>
                <div>
                  <div className="text-[#8fb0c7] font-sans">Temp</div>
                  <div className="text-[#ffd166] font-semibold">{wInfo.temperatureC}°C</div>
                </div>
                <div>
                  <div className="text-[#8fb0c7] font-sans">Shelter</div>
                  <div className="text-[#72efdd] font-semibold flex items-center gap-0.5 truncate">
                    {wInfo.sheltered ? (
                      <>
                        <Shield className="w-2.5 h-2.5 shrink-0" />
                        Roofed
                      </>
                    ) : wInfo.nearCampfire ? (
                      'Warm'
                    ) : (
                      'Open'
                    )}
                  </div>
                </div>
              </div>

              <div className="text-[10px] text-[#cbe2f2] leading-snug">{wInfo.effectsSummary}</div>

              <div className="flex items-center justify-between text-[10px] text-[#9cb8cc]">
                <span className="flex items-center gap-1">
                  Next: {renderWeatherIcon(wInfo.nextWeather, 'w-3 h-3')}
                  <span className="text-[#eef5fa] font-semibold">{nextWeatherMeta.short}</span>
                </span>
                <span className="font-mono-num tabular-nums">~{wInfo.nextWeatherInSec}s</span>
              </div>

              {canControlWeather ? (
                <div className="pt-2 border-t border-white/10">
                  <div className="grid grid-cols-4 gap-1">
                    {ALL_WEATHERS.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onSetWeather(w.id)}
                        className={`px-1.5 py-1 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
                          hud.weather === w.id
                            ? 'bg-[#d49b42] text-[#111c26] font-bold'
                            : 'bg-white/8 hover:bg-white/16 text-[#dce9f5]'
                        }`}
                      >
                        {w.short}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-[10px] text-[#8fb0c7] pt-1.5 border-t border-white/10">
                  Weather synced by room host.
                </div>
              )}
            </div>
          )}

          {/* Collapsible Sandbox Tools Popover (Desktop) */}
          {sandboxOpen && !mobileActive && hud.mode === 'sandbox' && (
            <div className="pointer-events-auto w-[236px] bg-[#061826]/92 border border-white/15 rounded-xl p-2.5 text-[11px] text-[#e8f0f6] shadow-2xl space-y-2 z-30">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#f4c063]">Sandbox Tools</span>
                <button
                  type="button"
                  onClick={() => setSandboxOpen(false)}
                  className="p-0.5 rounded hover:bg-white/10 text-[#9cb8cc] cursor-pointer"
                  aria-label="Close sandbox tools"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={onToggleFlight}
                  className={`py-1.5 rounded-md font-semibold cursor-pointer ${
                    hud.flying ? 'bg-[#d49b42] text-[#111c26]' : 'bg-white/8 hover:bg-white/16 text-[#dce9f5]'
                  }`}
                >
                  {hud.flying ? 'Fly On' : 'Fly'}
                </button>
                <button
                  type="button"
                  onClick={onSpawnIsland}
                  className="py-1.5 rounded-md bg-white/8 hover:bg-white/16 text-[#dce9f5] cursor-pointer"
                >
                  +Island
                </button>
                <button
                  type="button"
                  onClick={onTriggerPirate}
                  className="py-1.5 rounded-md bg-white/8 hover:bg-white/16 text-[#dce9f5] cursor-pointer"
                >
                  +Pirates
                </button>
                <button
                  type="button"
                  onClick={cycleWeather}
                  className="py-1.5 rounded-md bg-white/8 hover:bg-white/16 text-[#dce9f5] capitalize cursor-pointer"
                >
                  {hud.weather}
                </button>
                <button
                  type="button"
                  onClick={() => onSetTime(hud.timeOfDay + 0.25)}
                  className="py-1.5 rounded-md bg-white/8 hover:bg-white/16 text-[#dce9f5] cursor-pointer"
                >
                  +6h
                </button>
                <button
                  type="button"
                  onClick={onUndo}
                  className="py-1.5 rounded-md bg-white/8 hover:bg-white/16 text-[#dce9f5] cursor-pointer"
                >
                  Undo
                </button>
                <button
                  type="button"
                  onClick={onRedo}
                  className="col-span-3 py-1 rounded-md bg-white/8 hover:bg-white/16 text-[#dce9f5] cursor-pointer"
                >
                  Redo Last Build
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Top-Center: Minimalist Unboxed Compass & Transient Alerts Only */}
        <div className="flex flex-col items-center gap-1.5 flex-1 max-w-[360px] min-w-0">
          {hud.mode === 'tdm' && hud.tdm ? (
            <div className="bg-[#051420]/58 border border-white/12 rounded-lg px-3 py-1 flex items-center gap-4 font-mono-num tabular-nums">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-[#64c4e8]">AZU</span>
                <span className="text-sm font-bold text-[#90e0ef]">{hud.tdm.blueScore}</span>
              </div>
              <div className="px-2 border-x border-white/15 text-xs font-bold text-[#f4c063]">
                {Math.floor(hud.tdm.timeRemaining / 60)}:
                {String(Math.floor(hud.tdm.timeRemaining % 60)).padStart(2, '0')}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-[#ff8fa3]">{hud.tdm.redScore}</span>
                <span className="text-[10px] text-[#ef7a6f]">CRM</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-0.5">
              <div className={`flex items-center gap-1.5 text-xs font-mono-num tabular-nums text-[#e6f1f8] ${hudTextShadow}`}>
                <Compass className="w-3.5 h-3.5 text-[#f4c063]" />
                <span className="font-bold text-[#ffd166]">{headingLabel(hud.headingDeg)}</span>
                <span className="text-[11px] opacity-85">{hud.headingDeg}°</span>
              </div>
              {hud.trackedTarget && !minimalHud && (
                <div className={`flex items-center gap-1.5 text-[11px] font-mono-num tabular-nums text-[#72efdd] max-w-[340px] ${hudTextShadow}`}>
                  {hud.homeRouteActive ? (
                    <Home className="w-3 h-3 shrink-0 text-[#ffd166]" />
                  ) : (
                    <Radar className="w-3 h-3 shrink-0 text-[#72efdd]" />
                  )}
                  <span className="font-sans font-semibold text-[#eaf9ff] truncate">{hud.trackedTarget.name}</span>
                  <span>·</span>
                  <span className="shrink-0">
                    {hud.trackedTarget.distanceM >= 1000
                      ? `${(hud.trackedTarget.distanceM / 1000).toFixed(1)}km`
                      : `${hud.trackedTarget.distanceM}m`}
                  </span>
                  <span className="text-[#ffd166] font-bold shrink-0">{headingLabel(hud.trackedTarget.bearingDeg)}</span>
                  {hud.homeRouteActive && (
                    <button
                      type="button"
                      onClick={onToggleHomeAutopilot}
                      className={`pointer-events-auto ml-1 px-2 py-0.5 rounded font-sans text-[10px] font-bold cursor-pointer shrink-0 transition-colors ${
                        hud.homeAutopilot
                          ? 'bg-[#ffd166] text-[#111c26]'
                          : 'bg-[#051420]/70 border border-[#ffd166]/55 text-[#ffd166] hover:bg-[#102b42]'
                      }`}
                    >
                      {hud.homeAutopilot ? 'Autopilot On' : 'Auto-Sail'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {hud.activeBoss && (
            <div className="w-full max-w-[330px] bg-[#160b14]/78 border border-[#e05252]/45 rounded-lg px-3 py-1.5 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="min-w-0 truncate">
                  <span className="font-display font-bold text-[#ffd6a5]">{hud.activeBoss.name}</span>
                  <span className="text-[#e8b4b8] ml-1 font-mono-num">· Lv.{hud.activeBoss.level}</span>
                </div>
                <span className="font-mono-num tabular-nums text-[#ff9b9b] shrink-0">
                  {hud.activeBoss.hp}/{hud.activeBoss.maxHp}
                </span>
              </div>
              <div className="h-1.5 w-full bg-[#36161d] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#e04848] transition-[width] duration-150"
                  style={{ width: `${Math.max(0, (hud.activeBoss.hp / hud.activeBoss.maxHp) * 100)}%` }}
                />
              </div>
              {hud.activeBoss.telegraphText && (
                <div className="text-[10px] font-semibold text-[#ffd166] text-center truncate">
                  {hud.activeBoss.telegraphText}
                </div>
              )}
            </div>
          )}

          {hud.pirateAlert && (
            <div className="bg-[#4a1414]/80 border border-[#ef6351]/50 rounded-md px-3 py-1 text-[11px] font-semibold text-[#ffe0d6] truncate max-w-full">
              {hud.pirateAlert}
            </div>
          )}

          {hud.statusToast && (
            <div className="bg-[#051420]/70 border border-white/14 rounded-md px-3 py-1 text-[11px] text-[#f8f0dc] text-center truncate max-w-full">
              {hud.statusToast}
            </div>
          )}
        </div>

        {/* Top-Right: Streamlined 3–4 Button Cluster + Clean Overflow Menu */}
        <div className="pointer-events-auto relative flex items-center gap-1.5 shrink-0">
          {!mobileActive && hud.mode === 'sandbox' && !minimalHud && (
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setWeatherOpen(false);
                setSandboxOpen((v) => !v);
              }}
              title="Sandbox Tools"
              className={`h-8 px-2.5 rounded-lg flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                sandboxOpen
                  ? 'bg-[#d49b42]/90 border border-[#fff1c9] text-[#111c26] font-semibold cursor-pointer'
                  : btnClean
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Sandbox</span>
            </button>
          )}

          {!minimalHud && hud.mode !== 'tdm' && (
            <>
              {!mobileActive && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenPanel('inventory');
                  }}
                  title="Inventory & Crafting (Tab)"
                  aria-label="Open Inventory"
                  className={`h-8 w-8 rounded-lg flex items-center justify-center ${btnClean}`}
                >
                  <Backpack className="w-4 h-4 text-[#f4c063]" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenPanel('build');
                }}
                title="Build Pieces (B)"
                aria-label="Open Build Menu"
                className={`rounded-lg flex items-center justify-center gap-1 text-xs font-medium cursor-pointer h-8 ${
                  mobileActive ? 'px-2' : 'w-8'
                } ${
                  hud.buildMode
                    ? 'bg-[#d49b42]/90 border border-[#fff1c9] text-[#111c26] font-semibold'
                    : btnClean
                }`}
              >
                <Hammer className={`w-4 h-4 ${hud.buildMode ? 'text-[#111c26]' : 'text-[#f4c063]'}`} />
                {mobileActive && <span className="hidden sm:inline">Build</span>}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setWeatherOpen(false);
              setSandboxOpen(false);
              setMoreOpen((v) => !v);
            }}
            title="Menu & Tools"
            aria-label="Open More Menu"
            className={`rounded-lg flex items-center justify-center h-8 w-8 ${
              moreOpen
                ? 'bg-[#12334d]/90 border border-[#e6b86a]/65 text-[#fff3d1] cursor-pointer'
                : btnClean
            }`}
          >
            {moreOpen ? <X className="w-4 h-4" /> : <MoreHorizontal className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            title="Pause (Esc)"
            aria-label="Pause Game"
            className={`rounded-lg flex items-center justify-center h-8 w-8 ${btnClean}`}
          >
            <Pause className="w-4 h-4" />
          </button>

          {/* Clean Consolidated Menu Drawer (Desktop & Mobile) */}
          {moreOpen && (
            <div className="absolute right-0 top-10 w-56 bg-[#061826]/94 border border-white/15 rounded-xl p-2 shadow-2xl space-y-1.5 z-30">
              {hud.mode !== 'tdm' && (
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenPanel('inventory');
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/7 hover:bg-white/14 text-[#eef5fa] cursor-pointer"
                  >
                    <Backpack className="w-3.5 h-3.5 text-[#f4c063]" />
                    <span>Bag</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenPanel('map');
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/7 hover:bg-white/14 text-[#eef5fa] cursor-pointer"
                  >
                    <MapIcon className="w-3.5 h-3.5 text-[#64c4e8]" />
                    <span>Map</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenPanel('crew');
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/7 hover:bg-white/14 text-[#eef5fa] cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-[#80ed99]" />
                    <span>Crew ({hud.crew.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenPanel('bosses');
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/7 hover:bg-white/14 text-[#eef5fa] cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#ef7a6f]" />
                    <span>Bosses</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenPanel('radar');
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/7 hover:bg-white/14 text-[#eef5fa] cursor-pointer"
                  >
                    <Radar className="w-3.5 h-3.5 text-[#72efdd]" />
                    <span>Radar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenPanel('island');
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/7 hover:bg-white/14 text-[#eef5fa] cursor-pointer"
                  >
                    <Palmtree className="w-3.5 h-3.5 text-[#80ed99]" />
                    <span>My Island</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onSetRouteHome();
                    }}
                    className={`col-span-2 flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                      hud.homeRouteActive
                        ? 'bg-[#d49b42]/28 border border-[#ffd166]/60 text-[#ffd166]'
                        : 'bg-white/7 hover:bg-white/14 text-[#eef5fa]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-[#ffd166]" />
                      <span>{hud.homeRouteActive ? 'Home Route Active' : 'Set Route Home'}</span>
                    </span>
                    <span className="font-mono-num text-[10px] opacity-75">H</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 text-xs pt-1.5 border-t border-white/10">
                {hud.mode !== 'tdm' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onSave();
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/7 hover:bg-white/14 text-[#eef5fa] cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5 text-[#f4c063]" />
                    <span>Save</span>
                  </button>
                )}
                {!disableChat && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenPanel('chat');
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/7 hover:bg-white/14 text-[#eef5fa] cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#64c4e8]" />
                    <span>Chat</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/7 hover:bg-white/14 text-[#eef5fa] cursor-pointer"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5 text-[#ef7a6f]" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{muted ? 'Unmute' : 'Mute'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMinimalHud((v) => !v)}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/7 hover:bg-white/14 text-[#eef5fa] cursor-pointer"
                >
                  {minimalHud ? <Eye className="w-3.5 h-3.5 text-[#72efdd]" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{minimalHud ? 'Full HUD' : 'Clear HUD'}</span>
                </button>
                {!mobileActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onToggleCursorLock();
                    }}
                    className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/7 hover:bg-white/14 text-[#dceaf5] cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      {hud.pointerLocked ? (
                        <Unlock className="w-3.5 h-3.5 text-[#f4c063]" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-[#64c4e8]" />
                      )}
                      <span>{hud.pointerLocked ? 'Unlock Cursor' : 'Lock Mouse Look'}</span>
                    </span>
                    <span className="font-mono-num text-[10px] text-[#9cb8cc]">Ctrl</span>
                  </button>
                )}
              </div>

              {mobileActive && hud.mode === 'sandbox' && (
                <div className="pt-1.5 border-t border-white/10 space-y-1">
                  <div className="text-[10px] font-medium text-[#9cb8cc] px-1">Sandbox Tools</div>
                  <div className="grid grid-cols-3 gap-1 text-[11px]">
                    <button
                      type="button"
                      onClick={onToggleFlight}
                      className={`py-1.5 rounded-md font-semibold cursor-pointer ${
                        hud.flying ? 'bg-[#d49b42] text-[#111c26]' : 'bg-white/8 text-[#dce9f5]'
                      }`}
                    >
                      {hud.flying ? 'Fly On' : 'Fly'}
                    </button>
                    <button
                      type="button"
                      onClick={onSpawnIsland}
                      className="py-1.5 rounded-md bg-white/8 text-[#dce9f5] cursor-pointer"
                    >
                      +Island
                    </button>
                    <button
                      type="button"
                      onClick={onTriggerPirate}
                      className="py-1.5 rounded-md bg-white/8 text-[#dce9f5] cursor-pointer"
                    >
                      +Pirates
                    </button>
                    <button
                      type="button"
                      onClick={cycleWeather}
                      className="py-1.5 rounded-md bg-white/8 text-[#dce9f5] capitalize cursor-pointer"
                    >
                      {hud.weather}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetTime(hud.timeOfDay + 0.25)}
                      className="py-1.5 rounded-md bg-white/8 text-[#dce9f5] cursor-pointer"
                    >
                      +6h
                    </button>
                    <button
                      type="button"
                      onClick={onUndo}
                      className="py-1.5 rounded-md bg-white/8 text-[#dce9f5] cursor-pointer"
                    >
                      Undo
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* CENTER CROSSHAIR & INTERACT PROMPT (100% Unobstructed View) */}
      <div className="fixed inset-0 flex flex-col items-center justify-center pointer-events-none">
        {hud.mode === 'tdm' && hud.tdm && hud.tdm.respawnTimer > 0 ? (
          <div className="bg-[#1c0d14]/88 border border-[#ef6351]/55 rounded-xl px-5 py-3 text-center">
            <div className="font-display text-base font-bold text-[#ffd6a5]">Eliminated</div>
            <div className="text-xs text-[#e2b4b4] font-mono-num tabular-nums mt-0.5">
              Respawning in {hud.tdm.respawnTimer.toFixed(1)}s
            </div>
          </div>
        ) : (
          <div className="relative flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-white/95 shadow-[0_0_3px_rgba(0,0,0,0.95)]" />
          </div>
        )}

        {cleanInteractLabel && (
          <div className="mt-7 bg-[#051420]/62 border border-white/14 rounded-md px-3 py-1 text-[11px] font-medium text-[#fff4d6]">
            {cleanInteractLabel}
          </div>
        )}
      </div>

      {/* TDM KILL FEED */}
      {hud.mode === 'tdm' && hud.tdm && hud.tdm.killFeed.length > 0 && (
        <div className="fixed top-12 right-3 flex flex-col gap-1 items-end pointer-events-none">
          {hud.tdm.killFeed.slice(-3).map((entry) => (
            <div
              key={entry.id}
              className={`text-[11px] flex items-center gap-1 ${hudTextShadow}`}
            >
              <span className={entry.killerTeam === 'blue' ? 'text-[#64c4e8] font-semibold' : 'text-[#ef7a6f] font-semibold'}>
                {entry.killer}
              </span>
              <span className="text-[#c5d9e8]">· {entry.weapon} ·</span>
              <span className={entry.victimTeam === 'blue' ? 'text-[#64c4e8]' : 'text-[#ef7a6f]'}>{entry.victim}</span>
            </div>
          ))}
        </div>
      )}

      {/* BOTTOM ROW: Frameless Vitals (Left) · Sleek Hotbar (Center) · Whisper Objective (Right) */}
      <div data-hud-zone="bottom" className="relative z-10 flex items-end justify-between gap-3">
        {/* Bottom-Left: Frameless Vitals (Desktop) */}
        <div className={mobileActive ? 'hidden' : 'hidden md:block shrink-0'}>
          {renderDesktopVitals()}
        </div>

        {/* Bottom-Center: Compact Translucent 9-Slot Hotbar */}
        <div className="flex flex-col items-center gap-1 mx-auto max-w-full">
          {!mobileActive && !hud.pointerLocked && !minimalHud && (
            <button
              type="button"
              onClick={onRequestLock}
              className={`pointer-events-auto text-[11px] text-[#dcecf7]/90 hover:text-[#ffd166] transition-colors cursor-pointer ${hudTextShadow}`}
            >
              Click screen to look · Ctrl
            </button>
          )}

          <div className={`text-[11px] font-semibold text-[#f8f2e4] max-w-[72vw] truncate ${hudTextShadow}`}>
            {hud.buildMode
              ? mobileActive
                ? `Build · ${buildDisplayName}`
                : `Build · ${buildDisplayName} · R Rotate · RMB Remove`
              : activeItem
                ? `${activeItem.name}${
                    activeItem.magSize ? ` · ${activeSlot?.ammo ?? 0}/${activeItem.magSize}` : ''
                  }`
                : 'Empty Hand'}
          </div>

          <div
            data-hud-zone="hotbar"
            className="pointer-events-auto flex items-center gap-1 bg-[#051420]/48 border border-white/12 rounded-xl p-1 max-w-full overflow-x-auto"
          >
            {hud.hotbar.map((slot, idx) => {
              const def = slot ? ITEMS[slot.itemId] : null;
              const selected = idx === hud.hotbarIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectSlot(idx)}
                  className={`relative shrink-0 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    mobileActive ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10'
                  } ${
                    selected
                      ? 'bg-[#c98e32]/32 ring-1 ring-[#ffd166] border border-[#ffd166]/80'
                      : 'bg-white/5 border border-white/8 hover:bg-white/12'
                  }`}
                >
                  {!mobileActive && (
                    <span className="absolute top-0.5 left-1 text-[8px] font-mono-num text-[#d8e6f0]/60">
                      {idx + 1}
                    </span>
                  )}
                  {def && (
                    <ItemIcon
                      iconKey={def.iconKey}
                      className={mobileActive ? 'w-5 h-5' : 'w-5 h-5 sm:w-6 sm:h-6'}
                    />
                  )}
                  {slot && slot.count > 1 && (
                    <span className="absolute bottom-0 right-1 text-[9px] font-mono-num font-bold text-[#fff3d1] drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)]">
                      {slot.count}
                    </span>
                  )}
                  {def?.magSize && slot && (
                    <span className="absolute bottom-0 right-1 text-[8px] font-mono-num font-bold text-[#90e0ef] drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)]">
                      {slot.ammo ?? 0}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom-Right: Quiet Unboxed Objective Caption (Desktop wide, hidden in Clear HUD) */}
        <div className={mobileActive || minimalHud ? 'hidden' : 'hidden xl:flex flex-col items-end w-[156px] shrink-0 text-right'}>
          {hud.mode !== 'tdm' &&
            (() => {
              const activeQuest = hud.quests.find((q) => !q.completed);
              if (!activeQuest) return null;
              return (
                <div className={`text-[11px] leading-tight max-w-full ${hudTextShadow}`}>
                  <div className="text-[10px] text-[#ffd166] font-semibold">Objective</div>
                  <div className="text-[#f4f8fb] font-medium truncate">{activeQuest.title}</div>
                  <div className="font-mono-num tabular-nums text-[10px] text-[#8be9dc]">
                    {activeQuest.progress}/{activeQuest.target}
                  </div>
                </div>
              );
            })()}
        </div>
      </div>
    </div>
  );
}
