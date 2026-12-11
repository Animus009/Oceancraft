import React from 'react';

export function OceanCraftLogo({ className = '' }: { className?: string }) {
  return (
    <div className={`select-none ${className}`}>
      <svg
        viewBox="0 0 500 118"
        className="w-full max-w-[460px] h-auto drop-shadow-[0_6px_18px_rgba(4,16,28,0.75)]"
        aria-label="OCEANCRAFT"
      >
        <defs>
          <linearGradient id="ocGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff3d1" />
            <stop offset="48%" stopColor="#e6b86a" />
            <stop offset="100%" stopColor="#a96f2d" />
          </linearGradient>
          <linearGradient id="ocSea" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#48cae4" />
            <stop offset="50%" stopColor="#90e0ef" />
            <stop offset="100%" stopColor="#48cae4" />
          </linearGradient>
        </defs>

        {/* Compass rose emblem */}
        <g transform="translate(48, 56)">
          <circle cx="0" cy="0" r="34" fill="rgba(7,26,42,0.85)" stroke="url(#ocGold)" strokeWidth="2.5" />
          <circle cx="0" cy="0" r="27" fill="none" stroke="rgba(230,184,106,0.35)" strokeWidth="1" />
          <polygon points="0,-29 6,-6 29,0 6,6 0,29 -6,6 -29,0 -6,-6" fill="url(#ocGold)" />
          <polygon points="0,-18 4,-4 18,0 4,4 0,18 -4,4 -18,0 -4,-4" fill="#0b2840" />
          <circle cx="0" cy="0" r="4" fill="#fff3d1" />
        </g>

        {/* Title lettering */}
        <text
          x="98"
          y="64"
          fill="url(#ocGold)"
          fontFamily="Cinzel, Georgia, serif"
          fontWeight="800"
          fontSize="44"
          letterSpacing="3"
        >
          OCEANCRAFT
        </text>

        {/* Carved wave underline */}
        <path
          d="M 98 78 Q 130 70 162 78 T 226 78 T 290 78 T 354 78 T 418 78 T 474 78"
          fill="none"
          stroke="url(#ocSea)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <text
          x="100"
          y="99"
          fill="#d6e8f2"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontWeight="600"
          fontSize="11.5"
          letterSpacing="3.3"
        >
          SURVIVE · BUILD · CONQUER THE SEAS
        </text>
      </svg>
    </div>
  );
}

export function ItemIcon({ iconKey, className = 'w-7 h-7' }: { iconKey: string; className?: string }) {
  switch (iconKey) {
    case 'hook':
    case 'hook_iron':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path
            d="M8 24 L20 12 M18 6 C24 6 26 11 22 15 M12 10 L22 10 M20 12 L25 18"
            fill="none"
            stroke={iconKey === 'hook_iron' ? '#f4c063' : '#d5dde5'}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path d="M5 27 L11 21" stroke="#b57c41" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'hammer':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M7 25 L19 13" stroke="#c89252" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M14 8 L24 18 L27 15 L17 5 Z" fill="#9fb0bf" stroke="#364652" strokeWidth="1.2" />
        </svg>
      );
    case 'repair_kit':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M11 10 V7 C11 5.8 12 5 13.2 5 H18.8 C20 5 21 5.8 21 7 V10" fill="none" stroke="#d4a359" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="5" y="10" width="22" height="16" rx="2.6" fill="#9c6638" stroke="#4a2e16" strokeWidth="1.5" />
          <line x1="5" y1="15.5" x2="27" y2="15.5" stroke="#5c391b" strokeWidth="1.4" />
          <rect x="13.5" y="13.5" width="5" height="4" rx="0.8" fill="#f4c063" stroke="#5c391b" strokeWidth="1" />
          <path d="M16 19.2 V24 M13.6 21.6 H18.4" stroke="#52d69a" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'axe':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M7 26 L20 12" stroke="#b97f42" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M16 9 C21 5 26 8 27 15 C22 17 18 15 15 12 Z" fill="#cbd5e1" stroke="#334155" strokeWidth="1.3" />
          <path d="M24 9 C26 11 26.5 13 26.5 14.5" stroke="#f8fafc" strokeWidth="1.2" fill="none" />
        </svg>
      );
    case 'spear':
    case 'iron_spear':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M6 26 L22 10" stroke="#a66f38" strokeWidth="2.8" strokeLinecap="round" />
          <polygon points="27,5 23,14 18,9" fill={iconKey === 'iron_spear' ? '#cbd5e1' : '#e0b070'} />
        </svg>
      );
    case 'trident':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M7 26 L21 12" stroke="#38bdf8" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M16 7 L26 6 L25 16 M18 11 L25 9" fill="none" stroke="#90e0ef" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'sword':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M7 25 L12 20" stroke="#7c4b23" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M9 17 L15 23" stroke="#e6b85c" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M13 19 Q21 14 26 6 Q18 10 11 17 Z" fill="#dce5ed" />
        </svg>
      );
    case 'glaive':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M5 27 L21 11" stroke="#0f766e" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M18 14 Q24 5 28 4 Q27 12 20 16 Z" fill="#5eead4" stroke="#115e59" strokeWidth="1" />
          <circle cx="19" cy="13" r="2.2" fill="#99f6e4" />
        </svg>
      );
    case 'handcannon':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M6 16 L12 16 L10 25 L5 24 Z" fill="#7c4b23" />
          <polygon points="8,11 26,8.5 26,18.5 8,16.5" fill="#475569" stroke="#e6b85c" strokeWidth="1.4" />
          <rect x="24" y="8" width="3.2" height="11" rx="1" fill="#f4c063" />
          <circle cx="27" cy="13.5" r="2" fill="#ff7b00" />
        </svg>
      );
    case 'magma_blade':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M6 26 L11 21" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M9 17 L15 23" stroke="#ff7b00" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M12 20 L27 5 L23 14 L15 21 Z" fill="#2b2129" stroke="#ff5a1f" strokeWidth="1.4" />
          <path d="M15 17 L24 8" stroke="#ffb703" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'frost_bow':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M10 5 C24 8 24 24 10 27" fill="none" stroke="#74c7ec" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="10" y1="5" x2="10" y2="27" stroke="#caf0f8" strokeWidth="1.4" />
          <line x1="6" y1="16" x2="26" y2="16" stroke="#38bdf8" strokeWidth="2.2" />
          <polygon points="28,16 23,13 23,19" fill="#e0f2fe" />
        </svg>
      );
    case 'sun_lance':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M6 26 L21 11" stroke="#d49b42" strokeWidth="3" strokeLinecap="round" />
          <circle cx="23" cy="9" r="5" fill="#fff3b0" stroke="#f59e0b" strokeWidth="1.6" />
          <circle cx="23" cy="9" r="2" fill="#ffffff" />
        </svg>
      );
    case 'storm_blade':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M6 26 L11 21" stroke="#312e81" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M9 18 L14 23" stroke="#5eead4" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M12 19 Q21 13 27 5 Q19 9 11 17 Z" fill="#a855f7" stroke="#5eead4" strokeWidth="1.3" />
        </svg>
      );
    case 'bow':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M10 6 C23 9 23 23 10 26" fill="none" stroke="#c88d4b" strokeWidth="3" strokeLinecap="round" />
          <line x1="10" y1="6" x2="10" y2="26" stroke="#e2d5bd" strokeWidth="1.4" />
          <line x1="7" y1="16" x2="25" y2="16" stroke="#b9c7d4" strokeWidth="2" />
        </svg>
      );
    case 'pistol':
    case 'dual_pistol':
    case 'rifle':
    case 'carbine':
    case 'shotgun':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          {iconKey === 'dual_pistol' ? (
            <>
              <rect x="4" y="8" width="16" height="3.8" rx="1" fill="#9fb0bf" />
              <path d="M5 11.5 L9.5 11.5 L8 17.5 L4.5 17 Z" fill="#8c5628" />
              <rect x="11" y="15" width="16" height="3.8" rx="1" fill="#cbd5e1" />
              <path d="M12 18.5 L16.5 18.5 L15 25 L11.5 24.5 Z" fill="#a46632" />
              <rect x="16" y="18.2" width="4.5" height="2.2" fill="#e6b85c" />
            </>
          ) : iconKey === 'carbine' ? (
            <>
              <rect x="4" y="11" width="24" height="3.6" rx="1" fill="#94a3b8" />
              <rect x="12" y="14.6" width="14" height="2.2" rx="0.8" fill="#e6b85c" />
              <rect x="9" y="13.5" width="7" height="4.2" rx="0.8" fill="#d4a359" />
              <path d="M4 14 L10 14 L8 22 L3.5 21 Z" fill="#7c4b23" />
              <ellipse cx="12.5" cy="19.5" rx="3" ry="1.8" fill="none" stroke="#e6b85c" strokeWidth="1.4" />
            </>
          ) : iconKey === 'shotgun' ? (
            <>
              <rect x="6" y="12" width="14" height="4.5" rx="1" fill="#8b9aa8" />
              <polygon points="19,12 28,9.5 28,19 19,16.5" fill="#e6b85c" />
              <path d="M6 16 L12 16 L10 24 L5 23 Z" fill="#7c4b23" />
            </>
          ) : (
            <>
              <rect x="5" y="12" width={iconKey === 'rifle' ? '23' : '18'} height="4.2" rx="1" fill="#94a3b8" />
              {iconKey === 'rifle' && <rect x="10" y="9" width="9" height="2.4" rx="1" fill="#e6b85c" />}
              <path d="M6 16 L12 16 L10 24 L5 23 Z" fill="#8c5628" />
              <rect x="12" y="16" width="5.5" height="2.5" fill="#e6b85c" />
            </>
          )}
        </svg>
      );
    case 'rod':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M6 26 Q14 14 25 6" fill="none" stroke="#d4a359" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M25 6 L25 22" stroke="#cceeff" strokeWidth="1.2" strokeDasharray="2 2" />
          <circle cx="25" cy="23" r="2.2" fill="#e63946" />
        </svg>
      );
    case 'water':
    case 'cup':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M9 10 L11 25 L21 25 L23 10 Z" fill="#9c6a3b" stroke="#5e3a18" strokeWidth="1.5" />
          {iconKey === 'water' && <ellipse cx="16" cy="11.5" rx="6" ry="2.2" fill="#4cc9f0" />}
        </svg>
      );
    case 'wood':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <rect x="4" y="9" width="24" height="6" rx="1.5" fill="#c88d4b" stroke="#6c421a" strokeWidth="1.2" />
          <rect x="5" y="17" width="22" height="6" rx="1.5" fill="#b37838" stroke="#6c421a" strokeWidth="1.2" />
        </svg>
      );
    case 'plastic':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <rect x="10" y="9" width="12" height="17" rx="3" fill="#64c4e8" stroke="#1d6fa5" strokeWidth="1.4" />
          <rect x="13" y="5" width="6" height="4" rx="1" fill="#e63946" />
        </svg>
      );
    case 'leaf':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M6 24 C8 10 18 6 26 8 C24 18 18 24 6 24 Z" fill="#5cb846" stroke="#2f6e22" strokeWidth="1.4" />
          <path d="M7 23 L22 11" stroke="#a6e288" strokeWidth="1.4" />
        </svg>
      );
    case 'rope':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <circle cx="16" cy="16" r="9" fill="none" stroke="#d4b178" strokeWidth="4" />
          <circle cx="16" cy="16" r="5" fill="none" stroke="#9e7a47" strokeWidth="2" />
        </svg>
      );
    case 'scrap':
    case 'metal':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <polygon
            points="6,21 11,11 26,11 21,21"
            fill={iconKey === 'metal' ? '#cbd5e1' : '#7b8794'}
            stroke="#334155"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'stone':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <polygon points="7,22 10,10 21,8 26,17 20,24" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
        </svg>
      );
    case 'raw_fish':
    case 'cooked_fish':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <ellipse
            cx="15"
            cy="16"
            rx="9"
            ry="5.5"
            fill={iconKey === 'cooked_fish' ? '#e08b3e' : '#58b4d1'}
            stroke="#243b4a"
            strokeWidth="1.2"
          />
          <polygon points="23,16 29,11 29,21" fill={iconKey === 'cooked_fish' ? '#c26c26' : '#3a8fb7'} />
          <circle cx="10" cy="15" r="1.4" fill="#111" />
        </svg>
      );
    case 'raw_meat':
    case 'cooked_meat':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path
            d="M7 20 C6 12 13 7 21 9 C26 10 27 16 24 21 C20 26 10 26 7 20 Z"
            fill={iconKey === 'cooked_meat' ? '#9c4a1a' : '#d64545'}
            stroke={iconKey === 'cooked_meat' ? '#58250a' : '#7f1d1d'}
            strokeWidth="1.5"
          />
          <ellipse
            cx="17"
            cy="15.5"
            rx="4.2"
            ry="2.8"
            fill={iconKey === 'cooked_meat' ? '#c97a3d' : '#f7b2ad'}
          />
          <circle cx="17" cy="15.5" r="1.6" fill="#f8fafc" />
        </svg>
      );
    case 'coconut':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <circle cx="16" cy="17" r="9" fill="#7c4d28" stroke="#452710" strokeWidth="1.5" />
          <circle cx="13" cy="14" r="1.4" fill="#3a1f0b" />
          <circle cx="17" cy="13" r="1.4" fill="#3a1f0b" />
        </svg>
      );
    case 'medkit':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <rect x="6" y="9" width="20" height="16" rx="2.5" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1.4" />
          <path d="M16 12 V22 M11 17 H21" stroke="#dc2626" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'arrow':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M6 26 L24 8" stroke="#b67d43" strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="26,6 20,7 25,12" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
          <path d="M6 22 L10 22 L10 26 M9 19 L13 19 L13 23" stroke="#ef4444" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'bullet':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M9 22 V13 C9 8.5 14 7 14 13 V22 Z" fill="#d4a359" stroke="#7c5024" strokeWidth="1.2" />
          <rect x="8.5" y="21" width="6" height="3" rx="0.8" fill="#a87632" />
          <path d="M18 23 V14 C18 9.5 23 8 23 14 V23 Z" fill="#e6b86a" stroke="#7c5024" strokeWidth="1.2" />
          <rect x="17.5" y="22" width="6" height="3" rx="0.8" fill="#a87632" />
        </svg>
      );
    case 'essence':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <polygon points="16,4 26,16 16,28 6,16" fill="#48cae4" stroke="#ffd166" strokeWidth="2" />
          <polygon points="16,10 21,16 16,22 11,16" fill="#fff3b0" />
        </svg>
      );
    case 'rod_pro':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M5 27 Q13 13 26 5" fill="none" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
          <path d="M5 27 L11 21" stroke="#f4c063" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M26 5 L26 22" stroke="#90e0ef" strokeWidth="1.4" strokeDasharray="2 2" />
          <circle cx="26" cy="24" r="2.8" fill="#ffd166" stroke="#ef476f" strokeWidth="1.2" />
        </svg>
      );
    case 'copper_wire':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <ellipse cx="16" cy="16" rx="10" ry="8" fill="none" stroke="#d97742" strokeWidth="3.2" />
          <ellipse cx="16" cy="16" rx="6" ry="4.5" fill="none" stroke="#f4a261" strokeWidth="2.2" />
          <path d="M22 22 L28 26" stroke="#38b6a3" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'circuit_board':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <rect x="5" y="6" width="22" height="20" rx="2.5" fill="#0f5132" stroke="#34d399" strokeWidth="1.5" />
          <rect x="11" y="11" width="10" height="10" rx="1" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
          <path d="M8 10 H11 M21 10 H24 M8 22 H14 M18 22 H24 M16 6 V11" stroke="#f4c063" strokeWidth="1.4" />
        </svg>
      );
    case 'battery_cell':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <rect x="12" y="5" width="8" height="3" rx="1" fill="#f4c063" />
          <rect x="8" y="8" width="16" height="19" rx="2.5" fill="#1e3a5f" stroke="#64c4e8" strokeWidth="1.5" />
          <path d="M17 12 L13 18 H17 L15 24 L20 17 H16 Z" fill="#ffd166" />
        </svg>
      );
    case 'radar_dish':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M7 11 C7 21 16 25 24 21 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
          <line x1="15" y1="17" x2="23" y2="9" stroke="#f4c063" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="24" cy="8" r="2.4" fill="#38bdf8" />
          <path d="M11 23 L8 28 H18 L15 23" fill="#64748b" />
        </svg>
      );
    case 'sonar_crystal':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <polygon points="16,3 24,13 20,28 12,28 8,13" fill="#22d3ee" stroke="#a5f3fc" strokeWidth="1.6" />
          <polygon points="16,7 20,14 16,24 12,14" fill="#ecfeff" opacity="0.7" />
        </svg>
      );
    case 'coral_sand':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M7 14 C6 23 9 27 16 27 C23 27 26 23 25 14 L21 9 H11 Z" fill="#e6cfa0" stroke="#9e7b47" strokeWidth="1.5" />
          <path d="M10 11 H22" stroke="#c84b31" strokeWidth="2" strokeLinecap="round" />
          <circle cx="13" cy="19" r="1.3" fill="#b5835a" />
          <circle cx="19" cy="20" r="1.3" fill="#b5835a" />
        </svg>
      );
    case 'tuna':
    case 'cooked_tuna':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <ellipse cx="14.5" cy="16" rx="10" ry="6.2" fill={iconKey === 'cooked_tuna' ? '#b85328' : '#2b6cb0'} stroke="#1e293b" strokeWidth="1.3" />
          <polygon points="23,16 30,9.5 28,16 30,22.5" fill={iconKey === 'cooked_tuna' ? '#923a17' : '#1e4e8c'} />
          <path d="M9 15 Q15 12 21 15" stroke={iconKey === 'cooked_tuna' ? '#ffd166' : '#90e0ef'} strokeWidth="1.5" fill="none" />
          <circle cx="9.5" cy="14.5" r="1.4" fill="#fff" />
        </svg>
      );
    case 'golden_koi':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <ellipse cx="14.5" cy="16" rx="9.5" ry="5.8" fill="#ffd166" stroke="#b45309" strokeWidth="1.4" />
          <polygon points="23,16 30,10 29,22" fill="#f59e0b" />
          <circle cx="15" cy="14" r="2.2" fill="#ef4444" />
          <circle cx="9.5" cy="15" r="1.3" fill="#1e293b" />
        </svg>
      );
    case 'glow_squid':
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <path d="M16 4 C22 4 24 11 22 17 H10 C8 11 10 4 16 4 Z" fill="#38bdf8" stroke="#67e8f9" strokeWidth="1.4" />
          <path d="M11 17 L9 27 M14 17 L14 28 M18 17 L18 28 M21 17 L23 27" stroke="#72efdd" strokeWidth="2" strokeLinecap="round" />
          <circle cx="13.5" cy="13" r="1.3" fill="#0f172a" />
          <circle cx="18.5" cy="13" r="1.3" fill="#0f172a" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 32 32" className={className}>
          <circle cx="16" cy="16" r="8" fill="#d4a359" />
        </svg>
      );
  }
}
