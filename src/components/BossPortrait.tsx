import React from 'react';
import type { BossDefinition } from '../game/types';

interface BossPortraitProps {
  boss: BossDefinition;
  discovered: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BossPortrait({ boss, discovered, size = 'md' }: BossPortraitProps) {
  const bp = boss.blueprint;
  const pal = bp.palette;
  const dim = size === 'sm' ? 'w-12 h-12' : size === 'lg' ? 'w-28 h-28' : 'w-16 h-16';

  const bgTop = discovered ? pal.cloth : '#060d14';
  const bgBot = discovered ? '#071522' : '#03080d';
  const bodyFill = discovered ? pal.primary : '#0b131d';
  const armorFill = discovered ? pal.armor : '#0d1724';
  const trimFill = discovered ? pal.secondary : '#172638';
  const glowFill = discovered ? pal.emissive : '#475569';
  const eyeFill = discovered ? pal.eye : '#94a3b8';

  const isWide = bp.chassis === 'apex_shark' || bp.chassis === 'armored_crustacean';
  const hasWings = bp.backAccessory === 'dragon_wings' || bp.backAccessory === 'celestial_wings' || bp.chassis === 'winged_dragon';
  const hasHalo = bp.backAccessory === 'rune_rings' || bp.backAccessory === 'void_halo' || bp.headgear === 'void_halo_crown' || bp.headgear === 'celestial_halo';

  return (
    <div
      className={`${dim} rounded-lg border overflow-hidden shrink-0 flex items-center justify-center`}
      style={{
        borderColor: discovered ? `${pal.emissive}77` : 'rgba(255,255,255,0.12)',
        background: `linear-gradient(180deg, ${bgTop} 0%, ${bgBot} 100%)`,
      }}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        {/* Back Halo / Rune Ring */}
        {hasHalo && (
          <circle
            cx="32"
            cy="28"
            r="22"
            fill="none"
            stroke={glowFill}
            strokeWidth="2.5"
            strokeDasharray="6 3"
            opacity={discovered ? 0.85 : 0.35}
          />
        )}

        {/* Back Wings */}
        {hasWings && (
          <g fill={discovered ? pal.cloth : '#0b1521'} stroke={trimFill} strokeWidth="1.2">
            <polygon points="18,32 3,16 5,36 16,42" />
            <polygon points="46,32 61,16 59,36 48,42" />
          </g>
        )}

        {/* BROBLOX Shoulders & Armored Torso */}
        <rect
          x={isWide ? '10' : '15'}
          y="35"
          width={isWide ? '44' : '34'}
          height="24"
          rx="2"
          fill={armorFill}
          stroke={trimFill}
          strokeWidth="1.6"
        />
        {/* Pauldron Blocks */}
        <rect x="8" y="34" width="10" height="11" rx="1.5" fill={armorFill} stroke={trimFill} strokeWidth="1.3" />
        <rect x="46" y="34" width="10" height="11" rx="1.5" fill={armorFill} stroke={trimFill} strokeWidth="1.3" />
        {/* Chest Emissive Core */}
        <polygon points="32,40 37,46 32,52 27,46" fill={glowFill} opacity={discovered ? 0.95 : 0.35} />

        {/* BROBLOX Block Head */}
        <rect
          x="20"
          y="15"
          width="24"
          height="21"
          rx="2"
          fill={bp.faceStyle === 'cursed_skull' && discovered ? '#ddd6c7' : bodyFill}
          stroke={trimFill}
          strokeWidth="1.4"
        />

        {/* Headgear */}
        {bp.headgear === 'pirate_tricorn' && (
          <g>
            <rect x="11" y="13" width="42" height="4" fill={discovered ? pal.cloth : '#0a121b'} stroke={trimFill} strokeWidth="1" />
            <rect x="18" y="6" width="28" height="8" fill={discovered ? pal.cloth : '#0a121b'} stroke={trimFill} strokeWidth="1" />
            <rect x="29" y="8" width="6" height="4" fill={glowFill} />
          </g>
        )}
        {(bp.headgear === 'imperial_crown' || bp.headgear === 'skull_crown' || bp.headgear === 'void_halo_crown') && (
          <polygon
            points="19,15 19,8 25,12 32,6 39,12 45,8 45,15"
            fill={trimFill}
            stroke={glowFill}
            strokeWidth="1"
          />
        )}
        {(bp.headgear === 'horned_helm' || bp.headgear === 'dragon_horns' || bp.headgear === 'magma_crest') && (
          <g fill={trimFill}>
            <polygon points="20,16 11,6 17,15" />
            <polygon points="44,16 53,6 47,15" />
            <rect x="27" y="10" width="10" height="5" fill={glowFill} />
          </g>
        )}
        {bp.headgear === 'runic_monolith' && (
          <g>
            <rect x="18" y="8" width="28" height="7" fill={armorFill} stroke={trimFill} strokeWidth="1.2" />
            <rect x="28" y="4" width="8" height="5" fill={glowFill} />
          </g>
        )}
        {bp.headgear === 'pharaoh_nemes' && (
          <g fill={trimFill}>
            <rect x="14" y="11" width="36" height="5" />
            <rect x="14" y="16" width="5" height="17" />
            <rect x="45" y="16" width="5" height="17" />
          </g>
        )}
        {bp.headgear === 'angler_lure' && (
          <g>
            <path d="M32 15 Q34 5 44 9" fill="none" stroke={trimFill} strokeWidth="2" />
            <circle cx="45" cy="10" r="3.5" fill={glowFill} />
          </g>
        )}

        {/* Distinct Eyes / Visor */}
        {bp.faceStyle === 'cyclops_rune' ? (
          <rect x="24" y="22" width="16" height="4.5" rx="1" fill={eyeFill} />
        ) : (
          <>
            <rect x="23" y="22" width="6" height="4" rx="0.8" fill={eyeFill} />
            <rect x="35" y="22" width="6" height="4" rx="0.8" fill={eyeFill} />
          </>
        )}

        {/* Jaw / Mouth */}
        {discovered && (
          <rect
            x="25"
            y="29"
            width="14"
            height="3.5"
            rx="0.8"
            fill={bp.faceStyle === 'magma_maw' ? glowFill : '#0c1118'}
          />
        )}
      </svg>
    </div>
  );
}
