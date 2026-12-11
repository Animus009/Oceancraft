import type { BossArchetype, BossDefinition, IslandBiome } from '../types';
import type {
  BossAbilityKind,
  BossAbilitySpec,
  BossArenaType,
  BossArmorStyle,
  BossAudioProfile,
  BossBackAccessory,
  BossBlueprint,
  BossCategoryId,
  BossCategoryMeta,
  BossChassis,
  BossColorPalette,
  BossFaceStyle,
  BossHeadgear,
  BossMaterialProfile,
  BossRank,
  BossSkinPattern,
  BossWeaponType,
} from './types';

export const BOSS_RANKS: BossRank[] = [
  'Common',
  'Uncommon',
  'Elite',
  'Rare',
  'Epic',
  'Legendary',
  'Mythic',
  'Ancient',
  'Divine',
  'Ultimate',
];

export const RANK_COLORS: Record<BossRank, string> = {
  Common: '#9cb8cc',
  Uncommon: '#52b788',
  Elite: '#48cae4',
  Rare: '#60a5fa',
  Epic: '#c084fc',
  Legendary: '#f4c063',
  Mythic: '#fb7185',
  Ancient: '#f59e0b',
  Divine: '#fde047',
  Ultimate: '#e879f9',
};

export const BOSS_CATEGORIES: BossCategoryMeta[] = [
  {
    id: 'ocean_monsters',
    label: 'Ocean Monsters',
    shortLabel: 'Ocean Monsters',
    biome: 'tropical',
    arenaType: 'underwater_abyss',
    arenaName: 'Sunken Leviathan Trench',
    defaultChassis: 'leviathan_serpent',
    description: 'Colossal armored aquatic beasts commanding the deep swells.',
  },
  {
    id: 'shark_bosses',
    label: 'Shark Bosses',
    shortLabel: 'Sharks',
    biome: 'tropical',
    arenaType: 'coral_sanctuary',
    arenaName: 'Bloodtide Reef Ring',
    defaultChassis: 'apex_shark',
    description: 'Apex predatory sharks infused with armor, elements, and ancient fury.',
  },
  {
    id: 'pirate_captains',
    label: 'Pirate Captains',
    shortLabel: 'Pirates',
    biome: 'pirate',
    arenaType: 'pirate_fortress',
    arenaName: 'Corsair Bastion Atoll',
    defaultChassis: 'humanoid_warlord',
    description: 'Notorious dreadlords, admirals, and cursed sea emperors.',
  },
  {
    id: 'ancient_guardians',
    label: 'Ancient Guardians',
    shortLabel: 'Guardians',
    biome: 'ancient',
    arenaType: 'ancient_temple',
    arenaName: 'Sunken Rune Sanctum',
    defaultChassis: 'colossus_titan',
    description: 'Stone, bronze, and crystal sentinels awakened from sunken temples.',
  },
  {
    id: 'elemental_bosses',
    label: 'Elemental Bosses',
    shortLabel: 'Elementals',
    biome: 'boss_atoll',
    arenaType: 'ancient_temple',
    arenaName: 'Convergence Maelstrom',
    defaultChassis: 'colossus_titan',
    description: 'Pure embodiments of fire, tide, storm, frost, earth, and light.',
  },
  {
    id: 'undead_bosses',
    label: 'Undead Bosses',
    shortLabel: 'Undead',
    biome: 'pirate',
    arenaType: 'haunted_galleon',
    arenaName: 'Graveyard of Broken Hulls',
    defaultChassis: 'humanoid_warlord',
    description: 'Skeleton monarchs, cursed knights, and spectral galleon commanders.',
  },
  {
    id: 'giant_crustaceans',
    label: 'Giant Crustaceans',
    shortLabel: 'Crustaceans',
    biome: 'rocky',
    arenaType: 'coral_sanctuary',
    arenaName: 'Titan Shell Shoals',
    defaultChassis: 'armored_crustacean',
    description: 'Fortress-shelled crabs, abyssal lobsters, and armored sea scorpions.',
  },
  {
    id: 'deep_sea_horrors',
    label: 'Deep-Sea Horrors',
    shortLabel: 'Deep Horrors',
    biome: 'boss_atoll',
    arenaType: 'underwater_abyss',
    arenaName: 'Midnight Abyssal Chasm',
    defaultChassis: 'kraken_horror',
    description: 'Bioluminescent trench stalkers and multi-tentacled terrors.',
  },
  {
    id: 'volcanic_bosses',
    label: 'Volcanic Bosses',
    shortLabel: 'Volcanic',
    biome: 'volcanic',
    arenaType: 'volcanic_caldera',
    arenaName: 'Obsidian Caldera Ring',
    defaultChassis: 'colossus_titan',
    description: 'Molten magma titans, ash demons, and obsidian forge guardians.',
  },
  {
    id: 'frost_bosses',
    label: 'Frost Bosses',
    shortLabel: 'Frost',
    biome: 'frozen',
    arenaType: 'frozen_citadel',
    arenaName: 'Glacier Spire Citadel',
    defaultChassis: 'colossus_titan',
    description: 'Frozen monarchs, permafrost giants, and blizzard beasts.',
  },
  {
    id: 'forest_bosses',
    label: 'Forest Bosses',
    shortLabel: 'Forest',
    biome: 'forest',
    arenaType: 'coral_sanctuary',
    arenaName: 'Overgrown Root Canopy',
    defaultChassis: 'colossus_titan',
    description: 'Ancient bark titans, spore colossi, and wild thorn guardians.',
  },
  {
    id: 'desert_bosses',
    label: 'Desert Bosses',
    shortLabel: 'Desert',
    biome: 'desert',
    arenaType: 'ancient_temple',
    arenaName: 'Sunbleached Dune Temple',
    defaultChassis: 'humanoid_warlord',
    description: 'Gilded sand pharaohs, dune wyrms, and cursed tomb guardians.',
  },
  {
    id: 'mechanical_bosses',
    label: 'Mechanical Bosses',
    shortLabel: 'Mechanical',
    biome: 'ancient',
    arenaType: 'clockwork_foundry',
    arenaName: 'Clockwork Sea Foundry',
    defaultChassis: 'clockwork_mech',
    description: 'Steam-powered dreadnoughts, brass automatons, and steel leviathans.',
  },
  {
    id: 'dragon_bosses',
    label: 'Dragon Bosses',
    shortLabel: 'Dragons',
    biome: 'volcanic',
    arenaType: 'volcanic_caldera',
    arenaName: 'Dragoncrest Sea Spire',
    defaultChassis: 'winged_dragon',
    description: 'Winged ocean, storm, inferno, frost, and elder scaled dragons.',
  },
  {
    id: 'darkness_bosses',
    label: 'Darkness Bosses',
    shortLabel: 'Darkness',
    biome: 'boss_atoll',
    arenaType: 'void_rift',
    arenaName: 'Umbral Eclipse Rift',
    defaultChassis: 'ethereal_sovereign',
    description: 'Shadow monarchs, nightmare assassins, and living abyssal eclipses.',
  },
  {
    id: 'celestial_bosses',
    label: 'Celestial Bosses',
    shortLabel: 'Celestial',
    biome: 'legendary',
    arenaType: 'sky_sanctum',
    arenaName: 'Astral Horizon Sanctum',
    defaultChassis: 'ethereal_sovereign',
    description: 'Radiant solar wardens, lunar sovereigns, and star-forged titans.',
  },
  {
    id: 'mutated_bosses',
    label: 'Mutated Bosses',
    shortLabel: 'Mutated',
    biome: 'rocky',
    arenaType: 'underwater_abyss',
    arenaName: 'Blighted Trench Reef',
    defaultChassis: 'mutated_aberration',
    description: 'Multi-limbed bio-armored anomalies warped by abyssal energy.',
  },
  {
    id: 'legendary_warriors',
    label: 'Legendary Warriors',
    shortLabel: 'Warriors',
    biome: 'ancient',
    arenaType: 'pirate_fortress',
    arenaName: 'Grand Maritime Coliseum',
    defaultChassis: 'humanoid_warlord',
    description: 'Master swordsmen, spear champions, and immortal arena generals.',
  },
  {
    id: 'mythical_bosses',
    label: 'Mythical Bosses',
    shortLabel: 'Mythical',
    biome: 'legendary',
    arenaType: 'sky_sanctum',
    arenaName: 'Mythic Tide Sanctuary',
    defaultChassis: 'winged_dragon',
    description: 'Fabled phoenixes, elder sea spirits, and legendary ocean deities.',
  },
  {
    id: 'final_endgame',
    label: 'Final Endgame Bosses',
    shortLabel: 'Endgame',
    biome: 'legendary',
    arenaType: 'void_rift',
    arenaName: 'Throne of the Endless Void',
    defaultChassis: 'ethereal_sovereign',
    description: 'The 25 supreme rulers of OCEANCRAFT with multi-phase cataclysms.',
  },
];

export const CATEGORY_MAP: Record<BossCategoryId, BossCategoryMeta> = Object.fromEntries(
  BOSS_CATEGORIES.map((c) => [c.id, c]),
) as Record<BossCategoryId, BossCategoryMeta>;

// 25 curated unique boss names per category (20 x 25 = 500 distinct, hand-crafted names!)
const CATEGORY_ROSTER_NAMES: Record<BossCategoryId, string[]> = {
  ocean_monsters: [
    'Leviathan King', 'Abyssal Maw', 'Tidal Destroyer', 'Deepwater Horror', 'Coral Behemoth',
    'The Drowned Colossus', 'Razorfin Titan', 'Stormjaw', 'The Endless Eel', 'Kraken Emperor',
    'Maelstrom Serpent', 'Sunken Sovereign', 'Pelagic Juggernaut', 'Brinefang Monolith', 'Riptide Gargantuan',
    'Trenchbreaker Hydra', 'Azure Sea Terror', 'Wavecrusher Prime', 'Abyssal Nautilus', 'Sirenscale Monarch',
    'Undertow Scourge', 'Tempest Crest Drake', 'Thalassian Devourer', 'Oceanspine Titan', 'Grand Horizon Beast',
  ],
  shark_bosses: [
    'Ironjaw Dreadshark', 'Voltaic Hammerhead', 'Cinderfin Megalodon', 'Glacierbite Shark', 'Venomgill Stalker',
    'Shadowfin Reaper', 'Clockwork Mecha-Shark', 'Primordial Great White', 'Crimson Shark King', 'Abyssal Sawshark',
    'Stormtooth Thresher', 'Coralback Megashark', 'Obsidian Jaw', 'Sunken Tiger Leviathan', 'Brimstone Bullshark',
    'Frostfang Mako', 'Spectral Ghost Shark', 'Gilded Fin Sovereign', 'Plaguewater Reefshark', 'Voidjaw Megalodon',
    'Tidal Ripper Apex', 'Bronzeclad Warshark', 'Thunderfin Empress', 'Trenchmaw Ancient', 'Grand Megalodon Emperor',
  ],
  pirate_captains: [
    'Cursed Pirate King', 'Captain Bonebeard', 'Admiral Ironhull', 'Ghost Captain Vane', 'Goldtooth Ravager',
    'Warlord Blacktide', 'Twinblade Isabella', 'Master Gunner Krag', 'Shadow Corsair Vex', 'Sea Emperor Drakkar',
    'Captain Barnacle', 'Dread Admiral Thorne', 'Quartermaster Marrow', 'Siren Captain Calypso', 'Redcoat Revenant',
    'Captain Ashwake', 'Baron Stormsail', 'Plunder King Morgan', 'Cursed Commodore Hale', 'Cutlass Queen Riven',
    'Captain Frosthook', 'Bombardier Flint', 'Sovereign Blackflag', 'Galleon Tyrant Corvus', 'The Crimson Sea Lord',
  ],
  ancient_guardians: [
    'Abyssal Guardian', 'Monolith Stone Warden', 'Aurelius the Gold Sentinel', 'Prism Crystal Guardian', 'Forgotten Coral King',
    'Temple Spear Sentinel', 'Runebound Colossus', 'Sunstone Keeper', 'Obsidian Pillar Warden', 'Sanctum Shieldbearer',
    'Elder Tide Automaton', 'Jade Idol Guardian', 'Sunken Gatekeeper', 'Relic Hammer Titan', 'Saphiric Temple Lord',
    'Carved Basalt Watcher', 'Aegis of the Trench', 'Gilded Hierophant', 'Megalith Sovereign', 'Oathbound Stone Knight',
    'Chiseled Oracle', 'Vaultbreaker Sentinel', 'Chronicle Colossus', 'Temple Crown Warden', 'Primeval Sea Guardian',
  ],
  elemental_bosses: [
    'Pyreheart Sea Lord', 'Deluge Avatar', 'Permafrost Elemental', 'Fulminar Storm Spirit', 'Terracrag Earth Giant',
    'Cyclone Gale Monarch', 'Magma Core Elemental', 'Verdant Bloom Avatar', 'Solarius Light Warden', 'Umbra Shade Elemental',
    'Cinderstorm Spirit', 'Tidesurge Paragon', 'Rimefrost Vortex', 'Voltcore Tempest', 'Quakebringer Golem',
    'Zephyr Sovereign', 'Brimstone Surge', 'Briarheart Spirit', 'Radiant Prism Lord', 'Eclipse Essence',
    'Plasma Wave Titan', 'Glacial Squall', 'Solar Flare Avatar', 'Abyssal Gale', 'Prismatic Cataclysm',
  ],
  undead_bosses: [
    'Skeleton King Malakor', 'Drowned Zombie Warlord', 'Cursed Knight Valen', 'Spectral Blade Wraith', 'Bone Dragon Ossuar',
    'Haunted Bosun Grim', 'Sunken Lich Sovereign', 'Gravehull Marauder', 'Rotting Sea Baron', 'Phantom Halberdier',
    'Cryptide Necromancer', 'Blighted Admiral', 'Ashen Skull Tyrant', 'Soulcage Executioner', 'Withered Corsairs Lord',
    'Catacomb Reef Knight', 'Ghoul King Brine', 'Dreadbone Colossus', 'Banshee Tide Queen', 'Tombship Revenant',
    'Pale Marrow Champion', 'Cursed Bannerlord', 'Hollow Crown Monarch', 'Mortis Abyssal Lich', 'Emperor of Sunken Bones',
  ],
  giant_crustaceans: [
    'Karkinos Shellback', 'Abyssal King Crab', 'Ironclaw Emperor Lobster', 'Venomtail Sea Scorpion', 'Coral Fortress Crab',
    'Obsidian Carapace', 'Crystal Pincer Titan', 'Volcanic Lava Crab', 'Glacial Barnacle Lord', 'Trench Hermit Colossus',
    'Dreadclaw Mantis Shrimp', 'Gilded Shell Monarch', 'Stormclaw Reef Crab', 'Sunken Spider Crab', 'Brimstone Scorpion King',
    'Emerald Pinch Behemoth', 'Spiked Nautilus Crab', 'Deepstone Lobster Lord', 'Plagueclaw Crawler', 'Voidshell Crustacean',
    'Tidal Juggernaut Crab', 'Runic Carapace Titan', 'Razorleg Sea Scorpion', 'Ancient Reef Shellback', 'Supreme Crustacean Sovereign',
  ],
  deep_sea_horrors: [
    'Abyssal Angler King', 'Trench Stalker Voryn', 'Void Tentacle Beast', 'Midnight Crawler', 'Abyssal Viper Serpent',
    'Ancient Trench Watcher', 'Bioluminescent Dread', 'Gloomjaw Lanternfish', 'Sunken Mindflayer', 'Inkwell Nightmare',
    'Hadopelagic Terror', 'Six-Eyed Deep Maw', 'Whispering Tentacle Lord', 'Chasm Spine Horror', 'Phantom Jellyfish Titan',
    'Blackwater Leech King', 'Abyssal Gulper Prime', 'Pale Trench Stalker', 'Luminous Kraken Spawn', 'Siltborn Abomination',
    'Riftglow Sea Demon', 'Pressure-Crushed Fiend', 'Hollow Abyssal Eye', 'Endless Fathom Horror', 'Sovereign of the Black Trench',
  ],
  volcanic_bosses: [
    'Inferno Titan', 'Magma Forge Giant', 'Ashborn Demon Lord', 'Caldera Fire Dragon', 'Obsidian Warlord',
    'Brimstone Core Guardian', 'Cinderblade Colossus', 'Pyroclasm Behemoth', 'Slagheart Juggernaut', 'Basalt Flame King',
    'Eruption Sovereign', 'Scorchmaw Hound', 'Molten Crown Tyrant', 'Sulfur Gale Fiend', 'Ignis Sea Hammer',
    'Lavafang Ravager', 'Smoldering Spire Giant', 'Furnace Knight Ignar', 'Emberstorm Titan', 'Volcanic Rift Warden',
    'Charred Obsidian Golem', 'Blazing Caldera Serpent', 'Hellfire Coral Beast', 'Searing Crucible Lord', 'Primeval Magma Emperor',
  ],
  frost_bosses: [
    'Glacier King Boreas', 'Permafrost Giant', 'Frozen Fang Beast', 'Iceberg Citadel Guardian', 'Blizzard Yeti Colossus',
    'Ancient Winter Knight', 'Cryohorn Sea Elk', 'Hoarfrost Revenant', 'Subzero Leviathan', 'Shatterice Warlord',
    'Avalanche Titan', 'Frostbite Valkyrie', 'Polar Crown Monarch', 'Crystal Snow Wyrm', 'Hailstorm Juggernaut',
    'Rimebound Sentinel', 'Arctic Maw Predator', 'Frozen Trident Lord', 'Tundra Golem Prime', 'Whiteout Sovereign',
    'Icicle Spear Champion', 'Glacial Rift Warden', 'Snowdrift Phantom', 'Wintertide Colossus', 'Eternal Frost Emperor',
  ],
  forest_bosses: [
    'Elder Ironwood Guardian', 'Giant Spore Colossus', 'Thornback Briar Beast', 'Emerald Forest King', 'Deep-Root Titan',
    'Corrupted Grove Spirit', 'Mossclad Treant Lord', 'Venombloom Hydra', 'Canopy Stag Sovereign', 'Brambleclaw Ravager',
    'Mycelium Hive Monarch', 'Strangler Vine Giant', 'Jungle Totem Guardian', 'Amber Sap Golem', 'Wildwood Huntmaster',
    'Mangrove Swamp Titan', 'Petrified Oak Warden', 'Razorleaf Mantis', 'Lichenbark Colossus', 'Heartwood Sentinel',
    'Orchid Wraith Queen', 'Fungal Spore Tyrant', 'Gnarled Branch King', 'Verdant Canopy Dragon', 'Primordial Grove Sovereign',
  ],
  desert_bosses: [
    'Pharaoh Khafra the Undying', 'Colossal Dune Worm', 'Gilded Desert Scorpion', 'Anubis Tomb Guardian', 'Sandstorm Colossus',
    'Cursed Treasure Warden', 'Mirage Blade Sultan', 'Sunstone Scarab King', 'Oasis Serpent Lord', 'Dustdevil Warlord',
    'Obsidian Sphinx Titan', 'Pyramidal Relic Golem', 'Sirocco Dune Rider', 'Golden Sarcophagus', 'Viper Crown Pharaoh',
    'Sandblade Assassin', 'Canyon Jackal Chief', 'Solar Obelisk Keeper', 'Scorched Nomad King', 'Quicksand Maw',
    'Amber Dune Stalker', 'Hieroglyph Sentinel', 'Ruin Chariot Tyrant', 'Desert Eclipse Djinn', 'Supreme Pharaoh of the Sands',
  ],
  mechanical_bosses: [
    'Clockwork Robot King', 'Ironfin Mecha-Shark', 'Steam-Powered Dread Titan', 'Ancient Bronze Machine', 'Gearheart Guardian',
    'Artillery Sea Fortress', 'Piston Crusher Mk.IX', 'Tesla Coil Automaton', 'Boilerplate Juggernaut', 'Chronos Brass Knight',
    'Submarine Leviathan Mech', 'Turbine Saw Colossus', 'Aether Engine Warden', 'Steelclaw War-Drone', 'Voltaic Rail-Titan',
    'Rivetlord Siege Golem', 'Gyroscope Sentinel', 'Furnace Core Mech', 'Harpoon Turret Walker', 'Copperplate Centurion',
    'Overclocked Sea Strider', 'Ironclad Drill Titan', 'Magnetar Mech Lord', 'Apex Brass Dreadnought', 'Omega Clockwork Sovereign',
  ],
  dragon_bosses: [
    'Tidewing Ocean Dragon', 'Tempest Storm Dragon', 'Cinderwing Fire Dragon', 'Glaciercrest Ice Dragon', 'Elder Ancient Dragon',
    'Coralscale Sea Drake', 'Thunderjaw Sky Dragon', 'Obsidian Magma Wyrm', 'Emerald Mist Dragon', 'Sunken Pearl Dragon',
    'Bloodmoon Wyvern King', 'Aurelian Gold Dragon', 'Blightbreath Swamp Dragon', 'Sandwing Dune Dragon', 'Steelscale Iron Dragon',
    'Frostfire Twin-Drake', 'Abyssal Trench Dragon', 'Solarflare Sun Dragon', 'Nightwing Shadow Dragon', 'Crystalprism Dragon',
    'Maelstrom Horned Wyrm', 'Runescale Elder Drake', 'Voidwing Star Dragon', 'Crownscale Dragon Lord', 'Sovereign Dragon Emperor',
  ],
  darkness_bosses: [
    'Shadow King Noctis', 'Abyssal Void Stalker', 'Nightmare Armor Knight', 'Umbral Blade Assassin', 'Cursed Eclipse Titan',
    'Living Shadow Sovereign', 'Duskfang Phantom', 'Oblivion Hooded Lord', 'Hollow Star Ravager', 'Grimveil Executioner',
    'Darktide Reaper', 'Shadecrown Monarch', 'Netherclaw Fiend', 'Gloomspire Warden', 'Phantom Mirror Knight',
    'Blackmist Leviathan', 'Sorrowblade Wraith', 'Nightfall Juggernaut', 'Ebonthorn Warlord', 'Voidwhisper Oracle',
    'Cursed Dusk Colossus', 'Shadowflame Tyrant', 'Nullveil Champion', 'Midnight Rift Lord', 'Grand Monarch of Shadows',
  ],
  celestial_bosses: [
    'Helios Sun Guardian', 'Selene Moon King', 'Astral Star Titan', 'Cosmic Nebula Leviathan', 'Seraphim Sky Warrior',
    'Ancient Sky Sovereign', 'Supernova Flame Lord', 'Cometblade Archon', 'Solstice Crown Warden', 'Eclipse Halo Paladin',
    'Orion Starlight Hunter', 'Galactic Prism Titan', 'Dawnbreaker Colossus', 'Zenith Winged Sentinel', 'Constellation Weaver',
    'Radiant Aegis Monarch', 'Meteor Hammer Giant', 'Aurora Sky Serpent', 'Stardust Oracle', 'Lunar Tide Empress',
    'Hyperion Solar Knight', 'Vega Astral Champion', 'Celestial Gatekeeper', 'Cosmos Crown Archon', 'Supreme Celestial Sovereign',
  ],
  mutated_bosses: [
    'Hexa-Limb Trench Mutant', 'Bio-Armored Chimera', 'Tri-Headed Reef Stalker', 'Blightspine Abomination', 'Acidscale Ravager',
    'Graftclaw Sea Horror', 'Plaguecyst Behemoth', 'Fused Coral Amalgam', 'Venomjaw Hydra-Mutant', 'Sporefused Juggernaut',
    'Razorbone Aberration', 'Oozecore Leviathan', 'Spliced Shark-Crab', 'Radiant Isotope Beast', 'Carapace Hive-Mutant',
    'Twisted Barnacle Giant', 'Hollowgaze Parasite', 'Frenzy-Vein Colossus', 'Mireborn Six-Arm Titan', 'Chitinous Rift-Freak',
    'Caustic Tentacle Fiend', 'Overgrown Spine-Brute', 'Blighted Reef Sovereign', 'Omega Genetic Chimera', 'Apex Abyssal Abomination',
  ],
  legendary_warriors: [
    'Kenshin Waveblade', 'Valkor the Spear Master', 'Bastion Shield Guardian', 'Twinfang Arena Champion', 'General Aurelian',
    'Coliseum Grandmaster', 'Oathbreaker Cursed Knight', 'Ronin of the Red Tide', 'Ironclad Halberd Lord', 'Templar of the Deep',
    'Greatsword Tyrant Gorr', 'Gladiator King Magnus', 'Warhammer Marshall', 'Crimson Lancer Lyra', 'Duelist Count Valois',
    'Viking Jarl Stormaxe', 'Paladin of Sunbreak', 'Shogun Kurogane', 'Centurion Captain Rex', 'Sovereign Blade Warden',
    'Dragonslayer Siegfried', 'Executioner Lord Vane', 'Immortal Vanguard', 'Grand Champion Atlas', 'Mythic Warlord Emperor',
  ],
  mythical_bosses: [
    'Jormungandr Tide Serpent', 'Solar Phoenix Ignis', 'Atlas Ocean Pillar', 'Pegasus Storm-Mane', 'Nereid Elder Spirit',
    'Poseidon Echo Sovereign', 'Charybdis Whirlpool Maw', 'Scylla Six-Fang Terror', 'Griffin Sky-King', 'Hydra of Nine Tides',
    'Kitsune Mist Empress', 'Minotaur Labyrinth King', 'Valkyrie Queen Freya', 'Roc Tempest Sovereign', 'Qilin Jade Guardian',
    'Fenrir Frost-Wolf', 'Thunderbird Apex', 'Sphinx of the Deep', 'Behemoth Land-Shaker', 'Chimera Flame-Roar',
    'Basilisk Petrifier', 'Pegasus Astral Wing', 'Raijin Thunder Spirit', 'Susanoo Storm Avatar', 'Primordial Mythic Sovereign',
  ],
  final_endgame: [
    'Void Emperor', 'The Eternal Ocean King', 'Worldbreaker Leviathan', 'The Last Pirate God', 'Primordial Titan',
    'Abyssal Overlord', 'The Ancient World Devourer', 'The Celestial Destroyer', 'The Forgotten Creator', 'The Final Ocean Sovereign',
    'Chronos Tide Architect', 'Eternity Crown Monarch', 'Singularity Dragon Prime', 'Apocalypse Sea Colossus', 'Omniscient Abyssal Eye',
    'Sovereign of Ten Realms', 'Star-Eater Leviathan', 'Cataclysm Warlord Zero', 'Astral Void God-King', 'The First Wave Incarnate',
    'Genesis Reef Creator', 'Infinite Storm Emperor', 'Oblivion Sovereign Prime', 'Ascended Ocean Deity', 'Thalassa Omega, Apex of All Seas',
  ],
};

// Map each of our 20 categories to a compatible legacy BossArchetype key for UI/backwards compatibility
const CATEGORY_TO_ARCHETYPE: Record<BossCategoryId, BossArchetype> = {
  ocean_monsters: 'leviathan',
  shark_bosses: 'megalodon',
  pirate_captains: 'cursed_captain',
  ancient_guardians: 'ancient_automaton',
  elemental_bosses: 'tidal_titan',
  undead_bosses: 'cursed_captain',
  giant_crustaceans: 'crab_colossus',
  deep_sea_horrors: 'kraken',
  volcanic_bosses: 'tidal_titan',
  frost_bosses: 'coral_golem',
  forest_bosses: 'coral_golem',
  desert_bosses: 'ancient_automaton',
  mechanical_bosses: 'ancient_automaton',
  dragon_bosses: 'storm_wyrm',
  darkness_bosses: 'abyssal_ray',
  celestial_bosses: 'storm_wyrm',
  mutated_bosses: 'reef_hydra',
  legendary_warriors: 'cursed_captain',
  mythical_bosses: 'sea_serpent',
  final_endgame: 'tidal_titan',
};

const CATEGORY_VISUAL_CONFIG: Record<
  BossCategoryId,
  {
    chassisPool: BossChassis[];
    headgears: BossHeadgear[];
    armors: BossArmorStyle[];
    backs: BossBackAccessory[];
    weapons: BossWeaponType[];
    faces: BossFaceStyle[];
    skins: BossSkinPattern[];
    palettes: BossColorPalette[];
    animatedEffect: BossMaterialProfile['animatedEffect'];
    timbre: BossAudioProfile['timbre'];
    titles: string[];
    personalities: string[];
    weaponTitles: string[];
    materials: string[];
  }
> = {
  ocean_monsters: {
    chassisPool: ['leviathan_serpent', 'kraken_horror', 'colossus_titan'],
    headgears: ['coral_crest', 'imperial_crown', 'horned_helm', 'angler_lure'],
    armors: ['sea_scales', 'coral_carapace', 'runic_stone'],
    backs: ['dorsal_fins', 'tentacle_mantle', 'shell_spikes'],
    weapons: ['trident', 'halberd', 'giant_claws'],
    faces: ['fierce_sea', 'angler_fangs', 'dragon_snout'],
    skins: ['scales', 'coral_shell'],
    palettes: [
      { primary: '#0e4d64', secondary: '#1b7a94', armor: '#173647', cloth: '#144552', emissive: '#38f9d7', eye: '#72efdd', weaponBlade: '#7dd3fc', weaponGlow: '#38f9d7' },
      { primary: '#1d3557', secondary: '#2c5d8a', armor: '#203b54', cloth: '#162c42', emissive: '#48cae4', eye: '#ffd166', weaponBlade: '#90e0ef', weaponGlow: '#48cae4' },
      { primary: '#134e4a', secondary: '#2a7f76', armor: '#1f3a3d', cloth: '#0f2f2c', emissive: '#5eead4', eye: '#fde047', weaponBlade: '#5eead4', weaponGlow: '#2dd4bf' },
    ],
    animatedEffect: 'abyssal',
    timbre: 'deep',
    titles: ['Monarch of the Abyss', 'Dread Sovereign of the Deep', 'Shipbreaker Colossus', 'Tidal Cataclysm'],
    personalities: ['Imperious and territorial, crushing any vessel crossing its trench.', 'Ancient predator that toys with sailors before unleashing tidal waves.'],
    weaponTitles: ['Leviathan Trident', 'Tidal Breaker Glaive', 'Abyssal Coral Halberd', 'Riptide Fang'],
    materials: ['Leviathan Scale', 'Abyssal Pearl', 'Tideheart Core'],
  },
  shark_bosses: {
    chassisPool: ['apex_shark'],
    headgears: ['none', 'horned_helm', 'mech_visor', 'imperial_crown', 'coral_crest'],
    armors: ['sea_scales', 'imperial_knight', 'riveted_brass', 'magma_obsidian', 'frost_crystal'],
    backs: ['dorsal_fins', 'bone_spines', 'magma_vents', 'frost_spires'],
    weapons: ['giant_claws', 'trident', 'battleaxe'],
    faces: ['shark_jaws'],
    skins: ['shark_hide', 'scales', 'riveted_metal', 'cracked_lava', 'frosted_ice'],
    palettes: [
      { primary: '#2d5a7b', secondary: '#c8dbe8', armor: '#394c5e', cloth: '#1e3a4c', emissive: '#38bdf8', eye: '#ff595e', weaponBlade: '#cbd5e1', weaponGlow: '#38bdf8' },
      { primary: '#3a2228', secondary: '#8b3a3a', armor: '#251a1d', cloth: '#471d22', emissive: '#ff6b35', eye: '#ffd166', weaponBlade: '#fb923c', weaponGlow: '#ff6b35' },
      { primary: '#264653', secondary: '#94d2bd', armor: '#1d3540', cloth: '#152933', emissive: '#80ed99', eye: '#fef08a', weaponBlade: '#80ed99', weaponGlow: '#34d399' },
    ],
    animatedEffect: 'lightning',
    timbre: 'feral',
    titles: ['Apex Hunter of the Deep', 'Bloodtide Predator', 'Jaws of the Maelstrom', 'Armored Sea Ripper'],
    personalities: ['Relentless blood-scent hunter that circles and breaches at high speed.', 'Ferocious territorial apex shark scarred by a hundred shipwrecks.'],
    weaponTitles: ['Megalodon Fang Blade', 'Razorfin Harpoon', 'Apex Jaw Cleaver', 'Bloodtide Trident'],
    materials: ['Megalodon Tooth', 'Armored Shark Plate', 'Bloodtide Fin'],
  },
  pirate_captains: {
    chassisPool: ['humanoid_warlord'],
    headgears: ['pirate_tricorn', 'skull_crown', 'imperial_crown'],
    armors: ['cursed_coat', 'imperial_knight', 'bone_ribcage'],
    backs: ['tattered_cape', 'war_banners', 'none'],
    weapons: ['cutlass', 'dual_cutlass', 'cannon_arm', 'greatsword'],
    faces: ['royal_beard', 'cursed_skull', 'fierce_sea'],
    skins: ['pirate_fabric', 'weathered_bone'],
    palettes: [
      { primary: '#3d1c24', secondary: '#d4a359', armor: '#251d26', cloth: '#6e1d2a', emissive: '#34d399', eye: '#4ade80', weaponBlade: '#e2e8f0', weaponGlow: '#34d399' },
      { primary: '#1e293b', secondary: '#e9c46a', armor: '#334155', cloth: '#1e3a5f', emissive: '#f59e0b', eye: '#fbbf24', weaponBlade: '#fcd34d', weaponGlow: '#f59e0b' },
      { primary: '#2b193d', secondary: '#c77dff', armor: '#1f162d', cloth: '#4a1c5c', emissive: '#c084fc', eye: '#e879f9', weaponBlade: '#d8b4fe', weaponGlow: '#a855f7' },
    ],
    animatedEffect: 'abyssal',
    timbre: 'royal',
    titles: ['Scourge of the Seven Seas', 'Cursed Corsair Warlord', 'Dread Admiral of Ash', 'Plunder Sovereign'],
    personalities: ['Boastful and ruthless buccaneer who commands phantom broadsides.', 'Cursed sea captain obsessed with sunken gold and duels of steel.'],
    weaponTitles: ['Pirate King Cutlass', 'Corsair Broadside Cannon', 'Dread Admiral Saber', 'Cursed Plunder Blade'],
    materials: ['Cursed Doubloon', 'Admiral Epaulette', 'Galleon Blackpowder'],
  },
  ancient_guardians: {
    chassisPool: ['colossus_titan', 'humanoid_warlord'],
    headgears: ['runic_monolith', 'imperial_crown', 'celestial_halo'],
    armors: ['runic_stone', 'celestial_gold', 'coral_carapace'],
    backs: ['rune_rings', 'war_banners', 'shell_spikes'],
    weapons: ['halberd', 'warhammer', 'trident', 'rune_staff'],
    faces: ['cyclops_rune', 'celestial_mask'],
    skins: ['carved_stone', 'celestial_marble'],
    palettes: [
      { primary: '#3c4a52', secondary: '#d4a359', armor: '#52616b', cloth: '#293740', emissive: '#38bdf8', eye: '#67e8f9', weaponBlade: '#e2e8f0', weaponGlow: '#38bdf8' },
      { primary: '#6c5838', secondary: '#f4c063', armor: '#8c6d3f', cloth: '#4a3a22', emissive: '#fde047', eye: '#fef08a', weaponBlade: '#f4c063', weaponGlow: '#fde047' },
      { primary: '#2c3e50', secondary: '#56cfe1', armor: '#3b5166', cloth: '#1c2b3a', emissive: '#72efdd', eye: '#80ffdb', weaponBlade: '#72efdd', weaponGlow: '#56cfe1' },
    ],
    animatedEffect: 'abyssal',
    timbre: 'metallic',
    titles: ['Temple Sentinel', 'Runebound Protector', 'Warden of the Sunken Spire', 'Ancient Stone Colossus'],
    personalities: ['Silent, unyielding guardian bound by millennia-old sea oaths.', 'Ancient sentinel that tests intruders with rhythmic runic strikes.'],
    weaponTitles: ['Ancient Guardian Halberd', 'Runestone Warhammer', 'Temple Aegis Trident', 'Relic Monolith Staff'],
    materials: ['Ancient Rune Core', 'Sunken Temple Gold', 'Carved Relic Shard'],
  },
  elemental_bosses: {
    chassisPool: ['colossus_titan', 'ethereal_sovereign'],
    headgears: ['magma_crest', 'frost_tiara', 'celestial_halo', 'runic_monolith'],
    armors: ['magma_obsidian', 'frost_crystal', 'celestial_gold', 'void_plate'],
    backs: ['magma_vents', 'frost_spires', 'rune_rings', 'void_halo'],
    weapons: ['rune_staff', 'warhammer', 'greatsword', 'trident'],
    faces: ['magma_maw', 'frost_glare', 'cyclops_rune', 'celestial_mask'],
    skins: ['cracked_lava', 'frosted_ice', 'void_nebula', 'celestial_marble'],
    palettes: [
      { primary: '#b5381b', secondary: '#ff9f1c', armor: '#2d1e1e', cloth: '#7f1d1d', emissive: '#ff6b35', eye: '#fde047', weaponBlade: '#fb923c', weaponGlow: '#ff5722' },
      { primary: '#1d4ed8', secondary: '#67e8f9', armor: '#1e3a8a', cloth: '#172554', emissive: '#38bdf8', eye: '#e0f2fe', weaponBlade: '#7dd3fc', weaponGlow: '#38bdf8' },
      { primary: '#6d28d9', secondary: '#facc15', armor: '#3b0764', cloth: '#4c1d95', emissive: '#facc15', eye: '#fef08a', weaponBlade: '#fde047', weaponGlow: '#c084fc' },
    ],
    animatedEffect: 'lightning',
    timbre: 'ethereal',
    titles: ['Avatar of Pure Energy', 'Elemental Cataclysm', 'Primal Force Incarnate', 'Sovereign of the Elements'],
    personalities: ['Volatile embodiment of nature that shifts tempo when enraged.', 'Crackling elemental force radiating storms across the surrounding sea.'],
    weaponTitles: ['Stormbreaker Axe', 'Elemental Core Staff', 'Tempest Surge Blade', 'Primal Prism Hammer'],
    materials: ['Elemental Essence', 'Storm-Charged Crystal', 'Primal Catalyst'],
  },
  undead_bosses: {
    chassisPool: ['humanoid_warlord', 'winged_dragon', 'colossus_titan'],
    headgears: ['skull_crown', 'pirate_tricorn', 'horned_helm'],
    armors: ['bone_ribcage', 'cursed_coat', 'imperial_knight'],
    backs: ['tattered_cape', 'bone_spines', 'war_banners'],
    weapons: ['scythe', 'greatsword', 'cutlass', 'halberd'],
    faces: ['cursed_skull', 'shadow_slits'],
    skins: ['weathered_bone', 'pirate_fabric'],
    palettes: [
      { primary: '#d6cfc2', secondary: '#34d399', armor: '#2c3539', cloth: '#1d2f2b', emissive: '#34d399', eye: '#6ee7b7', weaponBlade: '#94a3b8', weaponGlow: '#34d399' },
      { primary: '#c4bcae', secondary: '#a855f7', armor: '#241e2e', cloth: '#311b47', emissive: '#c084fc', eye: '#e879f9', weaponBlade: '#cbd5e1', weaponGlow: '#a855f7' },
    ],
    animatedEffect: 'abyssal',
    timbre: 'ethereal',
    titles: ['Monarch of Sunken Graves', 'Undying Revenant', 'Cursed Bone Warlord', 'Spectral Sovereign'],
    personalities: ['Cold, relentless revenant raised by sunken ocean curses.', 'Laughs hollowly while summoning spectral blades from the deep.'],
    weaponTitles: ['Soulreaper Scythe', 'Bone King Greatsword', 'Cursed Marrow Cutlass', 'Revenant Halberd'],
    materials: ['Cursed Marrow Bone', 'Spectral Ectoplasm', 'Gravehull Iron'],
  },
  giant_crustaceans: {
    chassisPool: ['armored_crustacean'],
    headgears: ['coral_crest', 'none', 'horned_helm'],
    armors: ['coral_carapace', 'sea_scales', 'magma_obsidian', 'frost_crystal'],
    backs: ['shell_spikes', 'bone_spines', 'dorsal_fins'],
    weapons: ['giant_claws'],
    faces: ['fierce_sea', 'mutant_eyes'],
    skins: ['coral_shell', 'scales', 'cracked_lava'],
    palettes: [
      { primary: '#a83424', secondary: '#f4a261', armor: '#6e2117', cloth: '#4a1811', emissive: '#ffbe0b', eye: '#fde047', weaponBlade: '#e76f51', weaponGlow: '#f4a261' },
      { primary: '#1e5b6e', secondary: '#48cae4', armor: '#133a47', cloth: '#0d2833', emissive: '#72efdd', eye: '#90e0ef', weaponBlade: '#48cae4', weaponGlow: '#72efdd' },
    ],
    animatedEffect: 'none',
    timbre: 'deep',
    titles: ['Armored Shell Colossus', 'Fortress of the Shoals', 'Titan Pincer Monarch', 'Reef Crusher'],
    personalities: ['Heavily armored juggernaut that blocks blows before slamming the deck.', 'Territorial reef titan with crushing pincers and seismic stomps.'],
    weaponTitles: ['Titan Pincer Battleaxe', 'Shellback Warhammer', 'Coral Crusher Claws', 'Reefbreaker Mace'],
    materials: ['Titan Carapace Plate', 'Crusher Pincer Shell', 'Reef Pearl'],
  },
  deep_sea_horrors: {
    chassisPool: ['kraken_horror', 'mutated_aberration'],
    headgears: ['angler_lure', 'none', 'coral_crest'],
    armors: ['sea_scales', 'void_plate', 'mutated_chitin'],
    backs: ['tentacle_mantle', 'dorsal_fins', 'bone_spines'],
    weapons: ['giant_claws', 'rune_staff', 'trident'],
    faces: ['angler_fangs', 'mutant_eyes', 'void_visage'],
    skins: ['scales', 'void_nebula', 'mutated_veins'],
    palettes: [
      { primary: '#1b1d36', secondary: '#38f9d7', armor: '#121326', cloth: '#1f2347', emissive: '#00f5d4', eye: '#00f5d4', weaponBlade: '#5eead4', weaponGlow: '#00f5d4' },
      { primary: '#2d1636', secondary: '#f72585', armor: '#1c0d24', cloth: '#3b1542', emissive: '#f72585', eye: '#ff70a6', weaponBlade: '#f472b6', weaponGlow: '#f72585' },
    ],
    animatedEffect: 'abyssal',
    timbre: 'ethereal',
    titles: ['Terror of the Black Trench', 'Bioluminescent Nightmare', 'Abyssal Stalker', 'Fathom Fiend'],
    personalities: ['Lures vessels with eerie bioluminescence before striking from below.', 'Silent deep-trench horror whose glowing eyes pierce the darkest storm.'],
    weaponTitles: ['Abyssal Tentacle Whip-Staff', 'Angler Fang Blade', 'Trenchlight Trident', 'Fathom Maw Scythe'],
    materials: ['Bioluminescent Sac', 'Abyssal Tentacle', 'Trench Ink Crystal'],
  },
  volcanic_bosses: {
    chassisPool: ['colossus_titan', 'winged_dragon', 'humanoid_warlord'],
    headgears: ['magma_crest', 'horned_helm', 'imperial_crown'],
    armors: ['magma_obsidian', 'imperial_knight'],
    backs: ['magma_vents', 'dragon_wings', 'bone_spines'],
    weapons: ['warhammer', 'battleaxe', 'greatsword'],
    faces: ['magma_maw', 'fierce_sea'],
    skins: ['cracked_lava', 'carved_stone'],
    palettes: [
      { primary: '#2b1b1a', secondary: '#ff5a1f', armor: '#1c1414', cloth: '#541b12', emissive: '#ff6b1a', eye: '#ffd166', weaponBlade: '#ff7b00', weaponGlow: '#ff3d00' },
      { primary: '#3b1d15', secondary: '#ffbe0b', armor: '#241310', cloth: '#6e2412', emissive: '#ff9e00', eye: '#fef08a', weaponBlade: '#fb923c', weaponGlow: '#ff9e00' },
    ],
    animatedEffect: 'magma',
    timbre: 'volcanic',
    titles: ['Caldera Colossus', 'Lord of Molten Obsidian', 'Ashborn Destroyer', 'Volcanic Forge Titan'],
    personalities: ['Erupts with volcanic wrath, shattering hulls with superheated slams.', 'Forged in seabed calderas; every blow sends showers of glowing embers.'],
    weaponTitles: ['Worldbreaker Hammer', 'Obsidian Inferno Axe', 'Caldera Greatsword', 'Magma Core Cleaver'],
    materials: ['Molten Obsidian Core', 'Volcanic Ember Heart', 'Caldera Ingot'],
  },
  frost_bosses: {
    chassisPool: ['colossus_titan', 'humanoid_warlord', 'winged_dragon'],
    headgears: ['frost_tiara', 'imperial_crown', 'horned_helm'],
    armors: ['frost_crystal', 'imperial_knight'],
    backs: ['frost_spires', 'tattered_cape', 'dragon_wings'],
    weapons: ['greatsword', 'battleaxe', 'halberd', 'rune_staff'],
    faces: ['frost_glare', 'royal_beard', 'dragon_snout'],
    skins: ['frosted_ice', 'carved_stone'],
    palettes: [
      { primary: '#4ea8de', secondary: '#e0f7ff', armor: '#265c80', cloth: '#183a54', emissive: '#7dd3fc', eye: '#e0f2fe', weaponBlade: '#bae6fd', weaponGlow: '#38bdf8' },
      { primary: '#3a506b', secondary: '#90e0ef', armor: '#1c2541', cloth: '#253954', emissive: '#a5f3fc', eye: '#ffffff', weaponBlade: '#e0f2fe', weaponGlow: '#67e8f9' },
    ],
    animatedEffect: 'frost',
    timbre: 'deep',
    titles: ['Monarch of Eternal Winter', 'Glacier Colossus', 'Permafrost Warden', 'Blizzard Sovereign'],
    personalities: ['Unfeeling sovereign of frozen seas who chills the air around your raft.', 'Commands razor-sharp glacier shards and freezing shockwaves.'],
    weaponTitles: ['Frostbite Sword', 'Glacier Cleaver Axe', 'Permafrost Halberd', 'Blizzard Crown Staff'],
    materials: ['Eternal Glacial Shard', 'Permafrost Core', 'Cryo Crystal'],
  },
  forest_bosses: {
    chassisPool: ['colossus_titan', 'mutated_aberration'],
    headgears: ['antler_canopy', 'coral_crest', 'none'],
    armors: ['bark_plates', 'coral_carapace'],
    backs: ['shell_spikes', 'bone_spines', 'tattered_cape'],
    weapons: ['warhammer', 'rune_staff', 'battleaxe', 'giant_claws'],
    faces: ['cyclops_rune', 'fierce_sea', 'mutant_eyes'],
    skins: ['ancient_bark', 'coral_shell'],
    palettes: [
      { primary: '#4a3525', secondary: '#52b788', armor: '#35261a', cloth: '#2d6a4f', emissive: '#80ed99', eye: '#d9f99d', weaponBlade: '#74c69d', weaponGlow: '#52b788' },
      { primary: '#3d2c3e', secondary: '#a7f3d0', armor: '#2c1e2e', cloth: '#1b4332', emissive: '#34d399', eye: '#fde047', weaponBlade: '#6ee7b7', weaponGlow: '#10b981' },
    ],
    animatedEffect: 'none',
    timbre: 'deep',
    titles: ['Ancient Grove Warden', 'Rootbound Colossus', 'Spore Canopy Monarch', 'Thornheart Guardian'],
    personalities: ['Millennia-old island spirit defending untouched jungles from raiders.', 'Channels living roots and toxic spores with thunderous wooden blows.'],
    weaponTitles: ['Ironwood Greatclub', 'Briarfang Battleaxe', 'Sporeheart Staff', 'Emerald Root Halberd'],
    materials: ['Ancient Heartwood', 'Luminous Spore Cap', 'Living Amber'],
  },
  desert_bosses: {
    chassisPool: ['humanoid_warlord', 'leviathan_serpent', 'armored_crustacean'],
    headgears: ['pharaoh_nemes', 'imperial_crown', 'celestial_halo'],
    armors: ['gilded_sand', 'celestial_gold', 'runic_stone'],
    backs: ['tattered_cape', 'rune_rings', 'war_banners'],
    weapons: ['halberd', 'greatsword', 'rune_staff', 'dual_cutlass'],
    faces: ['celestial_mask', 'cursed_skull', 'royal_beard'],
    skins: ['sandstone_glyph', 'carved_stone'],
    palettes: [
      { primary: '#c89b54', secondary: '#f4c063', armor: '#8c6223', cloth: '#1d4e89', emissive: '#ffd166', eye: '#38bdf8', weaponBlade: '#fcd34d', weaponGlow: '#fbbf24' },
      { primary: '#9e7240', secondary: '#e9c46a', armor: '#5c4020', cloth: '#7f1d1d', emissive: '#fb923c', eye: '#fef08a', weaponBlade: '#f59e0b', weaponGlow: '#f97316' },
    ],
    animatedEffect: 'celestial',
    timbre: 'royal',
    titles: ['Sun-Crowned Pharaoh', 'Dune Tomb Guardian', 'Sandstorm Sovereign', 'Gilded Ruin Keeper'],
    personalities: ['Regal ancient ruler wielding golden solar blades and blinding sandstorms.', 'Guards sunken desert vaults with merciless ceremonial precision.'],
    weaponTitles: ['Solar Khopesh Blade', 'Pharaoh Scepter Staff', 'Dune Viper Halberd', 'Gilded Scarab Cutlass'],
    materials: ['Sun-Forged Gold', 'Pharaoh Relic Seal', 'Sandglass Core'],
  },
  mechanical_bosses: {
    chassisPool: ['clockwork_mech', 'apex_shark'],
    headgears: ['mech_visor', 'imperial_crown', 'runic_monolith'],
    armors: ['riveted_brass', 'imperial_knight'],
    backs: ['steam_pack', 'rune_rings', 'war_banners'],
    weapons: ['cannon_arm', 'warhammer', 'battleaxe', 'void_blade'],
    faces: ['mech_optics'],
    skins: ['riveted_metal'],
    palettes: [
      { primary: '#785a32', secondary: '#d4a359', armor: '#4a5568', cloth: '#2d3748', emissive: '#38bdf8', eye: '#ef4444', weaponBlade: '#cbd5e1', weaponGlow: '#38bdf8' },
      { primary: '#475569', secondary: '#f59e0b', armor: '#1e293b', cloth: '#334155', emissive: '#f97316', eye: '#facc15', weaponBlade: '#e2e8f0', weaponGlow: '#f97316' },
    ],
    animatedEffect: 'lightning',
    timbre: 'metallic',
    titles: ['Clockwork Dreadnought', 'Steam-Powered Colossus', 'Artillery Automaton', 'Brass Sea Engine'],
    personalities: ['Relentless engineered war-machine firing pressurized steam and cannon volleys.', 'Ancient maritime automaton executing relentless tactical protocols.'],
    weaponTitles: ['Clockwork Siege Cannon', 'Overclocked Piston Hammer', 'Voltaic Gearblade', 'Brass Halberd Mk.IV'],
    materials: ['Ancient Brass Gear', 'Aether Piston Core', 'Tempered Steel Plate'],
  },
  dragon_bosses: {
    chassisPool: ['winged_dragon'],
    headgears: ['dragon_horns', 'imperial_crown', 'magma_crest', 'frost_tiara'],
    armors: ['sea_scales', 'magma_obsidian', 'frost_crystal', 'celestial_gold'],
    backs: ['dragon_wings', 'dorsal_fins'],
    weapons: ['giant_claws', 'trident', 'greatsword'],
    faces: ['dragon_snout'],
    skins: ['scales', 'cracked_lava', 'frosted_ice', 'void_nebula'],
    palettes: [
      { primary: '#1b4965', secondary: '#62b6cb', armor: '#14364a', cloth: '#0d2533', emissive: '#5ce1e6', eye: '#ffd166', weaponBlade: '#7dd3fc', weaponGlow: '#38bdf8' },
      { primary: '#7f1d1d', secondary: '#f97316', armor: '#450a0a', cloth: '#290707', emissive: '#fb923c', eye: '#fde047', weaponBlade: '#f97316', weaponGlow: '#ef4444' },
      { primary: '#312e81', secondary: '#a78bfa', armor: '#1e1b4b', cloth: '#151236', emissive: '#c084fc', eye: '#f0abfc', weaponBlade: '#c4b5fd', weaponGlow: '#a855f7' },
    ],
    animatedEffect: 'lightning',
    timbre: 'volcanic',
    titles: ['Winged Sovereign of the Skies', 'Elder Sea Dragon', 'Tempest Drake Monarch', 'Scaled Cataclysm'],
    personalities: ['Proud apex dragon sweeping across the ocean with elemental breath.', 'Ancient winged monarch that tests warriors with sky-high dives and flame.'],
    weaponTitles: ['Dragonfang Spear', 'Skybreaker Greatsword', 'Wyrmscale Trident', 'Elder Drake Halberd'],
    materials: ['Elder Dragon Scale', 'Dragonfire Heart', 'Stormwing Pinion'],
  },
  darkness_bosses: {
    chassisPool: ['ethereal_sovereign', 'humanoid_warlord'],
    headgears: ['void_halo_crown', 'horned_helm', 'skull_crown'],
    armors: ['void_plate', 'cursed_coat'],
    backs: ['void_halo', 'tattered_cape', 'dragon_wings'],
    weapons: ['scythe', 'void_blade', 'dual_cutlass'],
    faces: ['shadow_slits', 'void_visage'],
    skins: ['void_nebula'],
    palettes: [
      { primary: '#141122', secondary: '#7c3aed', armor: '#1f1833', cloth: '#0c0917', emissive: '#a855f7', eye: '#e879f9', weaponBlade: '#c084fc', weaponGlow: '#9333ea' },
      { primary: '#17121c', secondary: '#e11d48', armor: '#261724', cloth: '#0f0a12', emissive: '#f43f5e', eye: '#fb7185', weaponBlade: '#fda4af', weaponGlow: '#e11d48' },
    ],
    animatedEffect: 'void',
    timbre: 'ethereal',
    titles: ['Monarch of Living Shadows', 'Eclipse Phantom', 'Nightmare Sovereign', 'Harbinger of Dusk'],
    personalities: ['Elusive, whispering predator that blinks through shadow to cleave its foes.', 'Feeds on fear and eclipse energy, turning the sea ink-black.'],
    weaponTitles: ['Nightmare Scythe', 'Umbral Fang Katana', 'Shadow Monarch Blade', 'Eclipse Reaver'],
    materials: ['Condensed Shadow Shard', 'Eclipse Cloth', 'Umbral Core'],
  },
  celestial_bosses: {
    chassisPool: ['ethereal_sovereign', 'humanoid_warlord', 'colossus_titan'],
    headgears: ['celestial_halo', 'imperial_crown'],
    armors: ['celestial_gold', 'imperial_knight'],
    backs: ['celestial_wings', 'rune_rings', 'void_halo'],
    weapons: ['greatsword', 'rune_staff', 'halberd', 'trident'],
    faces: ['celestial_mask'],
    skins: ['celestial_marble'],
    palettes: [
      { primary: '#e2e8f0', secondary: '#f4c063', armor: '#fbbf24', cloth: '#1e3a8a', emissive: '#fde047', eye: '#38bdf8', weaponBlade: '#fef08a', weaponGlow: '#f59e0b' },
      { primary: '#dbeafe', secondary: '#818cf8', armor: '#cbd5e1', cloth: '#312e81', emissive: '#60a5fa', eye: '#e0f2fe', weaponBlade: '#93c5fd', weaponGlow: '#6366f1' },
    ],
    animatedEffect: 'celestial',
    timbre: 'royal',
    titles: ['Radiant Sky Warden', 'Astral Star Sovereign', 'Solar Archon', 'Herald of the Horizon'],
    personalities: ['Majestic celestial guardian judging mortals with beams of starlight.', 'Serene yet overwhelmingly powerful keeper of sun and moon tides.'],
    weaponTitles: ['Solar Greatsword', 'Astral Starlight Staff', 'Celestial Dawn Halberd', 'Comet Crown Trident'],
    materials: ['Starforged Ingot', 'Solar Halo Fragment', 'Celestial Dust'],
  },
  mutated_bosses: {
    chassisPool: ['mutated_aberration', 'kraken_horror'],
    headgears: ['none', 'coral_crest', 'angler_lure'],
    armors: ['mutated_chitin', 'coral_carapace'],
    backs: ['tentacle_mantle', 'bone_spines', 'shell_spikes'],
    weapons: ['giant_claws', 'battleaxe', 'warhammer'],
    faces: ['mutant_eyes', 'angler_fangs'],
    skins: ['mutated_veins', 'coral_shell'],
    palettes: [
      { primary: '#2d3b2d', secondary: '#a3e635', armor: '#1f291f', cloth: '#3f6212', emissive: '#bef264', eye: '#ecfccb', weaponBlade: '#a3e635', weaponGlow: '#84cc16' },
      { primary: '#3b2438', secondary: '#f472b6', armor: '#271525', cloth: '#4a1942', emissive: '#e879f9', eye: '#fde047', weaponBlade: '#f0abfc', weaponGlow: '#d946ef' },
    ],
    animatedEffect: 'abyssal',
    timbre: 'feral',
    titles: ['Warped Reef Anomaly', 'Bio-Armored Chimera', 'Frenzied Aberration', 'Abyssal Mutation'],
    personalities: ['Unpredictable multi-limbed horror attacking from erratic angles.', 'Mutated by deep-sea fissures into a berserk bio-armored juggernaut.'],
    weaponTitles: ['Blightspine Cleaver', 'Mutant Chitin Maul', 'Venomclaw Halberd', 'Isotope Fang Blade'],
    materials: ['Mutated Chitin', 'Caustic Gland', 'Aberrant Core'],
  },
  legendary_warriors: {
    chassisPool: ['humanoid_warlord'],
    headgears: ['horned_helm', 'imperial_crown', 'none'],
    armors: ['imperial_knight', 'celestial_gold', 'cursed_coat'],
    backs: ['tattered_cape', 'war_banners'],
    weapons: ['greatsword', 'dual_cutlass', 'halberd', 'battleaxe', 'warhammer'],
    faces: ['royal_beard', 'fierce_sea', 'celestial_mask'],
    skins: ['pirate_fabric', 'riveted_metal'],
    palettes: [
      { primary: '#334155', secondary: '#e11d48', armor: '#64748b', cloth: '#881337', emissive: '#fb7185', eye: '#fde047', weaponBlade: '#f1f5f9', weaponGlow: '#f43f5e' },
      { primary: '#1e3a5f', secondary: '#f4c063', armor: '#475569', cloth: '#1d4ed8', emissive: '#38bdf8', eye: '#bae6fd', weaponBlade: '#e2e8f0', weaponGlow: '#38bdf8' },
    ],
    animatedEffect: 'none',
    timbre: 'royal',
    titles: ['Undefeated Arena Champion', 'Grandmaster of Steel', 'Immortal Vanguard', 'Legendary Duelist'],
    personalities: ['Honorable master of martial combat who blocks, parries, and counters.', 'Relentless warrior seeking a worthy challenger on the open sea.'],
    weaponTitles: ['Champion Greatsword', 'Grandmaster Dual Blades', 'Vanguard War Halberd', 'Sovereign Battleaxe'],
    materials: ['Champion Crest', 'Tempered Honor Steel', 'Arena Medallion'],
  },
  mythical_bosses: {
    chassisPool: ['winged_dragon', 'leviathan_serpent', 'ethereal_sovereign'],
    headgears: ['celestial_halo', 'imperial_crown', 'dragon_horns'],
    armors: ['celestial_gold', 'sea_scales', 'runic_stone'],
    backs: ['celestial_wings', 'dragon_wings', 'rune_rings'],
    weapons: ['trident', 'rune_staff', 'greatsword'],
    faces: ['dragon_snout', 'celestial_mask', 'fierce_sea'],
    skins: ['scales', 'celestial_marble', 'cracked_lava'],
    palettes: [
      { primary: '#b45309', secondary: '#fde047', armor: '#d97706', cloth: '#7c2d12', emissive: '#fbbf24', eye: '#fef9c3', weaponBlade: '#fde047', weaponGlow: '#f59e0b' },
      { primary: '#0f766e', secondary: '#5eead4', armor: '#115e59', cloth: '#134e4a', emissive: '#2dd4bf', eye: '#fde047', weaponBlade: '#99f6e4', weaponGlow: '#14b8a6' },
    ],
    animatedEffect: 'celestial',
    timbre: 'royal',
    titles: ['Living Legend of Myth', 'Fabled Ocean Spirit', 'Mythical Sovereign', 'Immortal Tale'],
    personalities: ['Radiant mythic beast spoken of only in ancient mariner legends.', 'Commands timeless magic and sweeping elemental storms.'],
    weaponTitles: ['Phoenix Flame Glaive', 'Mythic Tide Trident', 'Fabled Spirit Staff', 'Legend-Forged Blade'],
    materials: ['Mythic Phoenix Feather', 'Fabled Tide Pearl', 'Immortal Essence'],
  },
  final_endgame: {
    chassisPool: ['ethereal_sovereign', 'colossus_titan', 'leviathan_serpent', 'winged_dragon'],
    headgears: ['void_halo_crown', 'imperial_crown', 'celestial_halo'],
    armors: ['void_plate', 'celestial_gold', 'magma_obsidian'],
    backs: ['void_halo', 'celestial_wings', 'rune_rings', 'dragon_wings'],
    weapons: ['scythe', 'void_blade', 'trident', 'warhammer', 'greatsword'],
    faces: ['void_visage', 'celestial_mask', 'magma_maw'],
    skins: ['void_nebula', 'celestial_marble', 'cracked_lava'],
    palettes: [
      { primary: '#120d24', secondary: '#f4c063', armor: '#241744', cloth: '#1b0f33', emissive: '#c084fc', eye: '#fde047', weaponBlade: '#e879f9', weaponGlow: '#a855f7' },
      { primary: '#0b2545', secondary: '#ffd166', armor: '#133c6e', cloth: '#081b33', emissive: '#38f9d7', eye: '#ffd166', weaponBlade: '#7dd3fc', weaponGlow: '#38f9d7' },
    ],
    animatedEffect: 'void',
    timbre: 'royal',
    titles: ['Supreme Endgame Sovereign', 'Worldbreaker Deity', 'Eternal Emperor of OCEANCRAFT', 'Apex Cataclysm'],
    personalities: ['Transcendent endgame ruler commanding reality-warping multi-phase cataclysms.', 'The pinnacle test of every captain, crew, and raft ever built.'],
    weaponTitles: ['Void Emperor Scythe', 'Eternal Ocean Trident', 'Worldbreaker Blade', 'Primordial Sovereign Hammer'],
    materials: ['Singularity Heart', 'Crown of Eternity', 'Primordial God-Shard'],
  },
};

function makeAbilitySpecs(cat: BossCategoryId, h: number, phases: number): BossAbilitySpec[] {
  const catalog: Record<BossCategoryId, BossAbilitySpec[]> = {
    ocean_monsters: [
      { name: 'Abyssal Tidal Surge', kind: 'projectile_volley', cooldown: 3.4, damageMult: 1.0, range: 46, description: 'Launches twin pressurized ocean blasts across the waves.' },
      { name: 'Leviathan Jaw Lunge', kind: 'charge_dash', cooldown: 5.2, damageMult: 1.35, range: 28, description: 'Surges through the sea to ram your hull.' },
      { name: 'Maelstrom Shockwave', kind: 'aoe_shockwave', cooldown: 6.4, damageMult: 1.5, range: 22, description: 'Erupts a glowing tidal ring around its arena.' },
      { name: 'Deepwater Beam', kind: 'beam_sweep', cooldown: 7.0, damageMult: 1.4, range: 42, description: 'Fires a focused hydro volley in an arc.' },
    ],
    shark_bosses: [
      { name: 'Breach Lunge', kind: 'charge_dash', cooldown: 4.0, damageMult: 1.3, range: 30, description: 'Rockets forward with snapping armored jaws.' },
      { name: 'Fin-Blade Volley', kind: 'projectile_volley', cooldown: 3.6, damageMult: 0.95, range: 40, description: 'Hurls razor water crescents.' },
      { name: 'Bloodtide Vortex', kind: 'aoe_shockwave', cooldown: 6.0, damageMult: 1.45, range: 20, description: 'Creates a churning whirlpool burst.' },
    ],
    pirate_captains: [
      { name: 'Cursed Cutlass Cleave', kind: 'melee_slam', cooldown: 2.8, damageMult: 1.25, range: 12, description: 'Sweeping spectral blade strike.' },
      { name: 'Phantom Broadside', kind: 'projectile_volley', cooldown: 3.5, damageMult: 1.1, range: 48, description: 'Fires cursed cannonballs in a spread.' },
      { name: 'Captain Parry Stance', kind: 'shield_block', cooldown: 6.5, damageMult: 0.8, range: 18, description: 'Raises blade guard, cutting incoming damage briefly.' },
      { name: 'Dread Anchor Slam', kind: 'aoe_shockwave', cooldown: 6.2, damageMult: 1.5, range: 22, description: 'Crashes spectral chains across the arena.' },
    ],
    ancient_guardians: [
      { name: 'Monolith Quake Slam', kind: 'melee_slam', cooldown: 3.2, damageMult: 1.35, range: 14, description: 'Shatters the surf with a runic pillar blow.' },
      { name: 'Rune Orb Barrage', kind: 'projectile_volley', cooldown: 3.8, damageMult: 1.05, range: 46, description: 'Fires ancient glyph spheres.' },
      { name: 'Aegis Rune Guard', kind: 'shield_block', cooldown: 6.8, damageMult: 0.9, range: 20, description: 'Projects a glowing temple barrier.' },
      { name: 'Temple Shockwave', kind: 'aoe_shockwave', cooldown: 6.5, damageMult: 1.55, range: 24, description: 'Detonates expanding ancient glyph rings.' },
    ],
    elemental_bosses: [
      { name: 'Elemental Nova', kind: 'aoe_shockwave', cooldown: 5.5, damageMult: 1.45, range: 24, description: 'Detonates raw elemental fury.' },
      { name: 'Primal Bolt Volley', kind: 'projectile_volley', cooldown: 3.2, damageMult: 1.05, range: 48, description: 'Unleashes elemental projectiles.' },
      { name: 'Storm Surge Dash', kind: 'charge_dash', cooldown: 5.0, damageMult: 1.25, range: 30, description: 'Charges wrapped in crackling energy.' },
    ],
    undead_bosses: [
      { name: 'Soulreaper Slash', kind: 'melee_slam', cooldown: 2.9, damageMult: 1.3, range: 13, description: 'Cursed bone weapon strike.' },
      { name: 'Spectral Skull Volley', kind: 'projectile_volley', cooldown: 3.6, damageMult: 1.05, range: 45, description: 'Sends flaming green skulls flying.' },
      { name: 'Graveyard Shockwave', kind: 'aoe_shockwave', cooldown: 6.0, damageMult: 1.45, range: 22, description: 'Erupts spectral fire around the boss.' },
    ],
    giant_crustaceans: [
      { name: 'Titan Pincer Smash', kind: 'melee_slam', cooldown: 2.8, damageMult: 1.4, range: 13, description: 'Crushing double-claw slam.' },
      { name: 'Fortress Shell Guard', kind: 'shield_block', cooldown: 6.2, damageMult: 0.7, range: 16, description: 'Tucks into impenetrable shell armor.' },
      { name: 'Reef Boulder Toss', kind: 'projectile_volley', cooldown: 4.0, damageMult: 1.1, range: 42, description: 'Hurls jagged coral boulders.' },
      { name: 'Seismic Shoal Stomp', kind: 'aoe_shockwave', cooldown: 6.4, damageMult: 1.5, range: 22, description: 'Sends shock rings radiating across the water.' },
    ],
    deep_sea_horrors: [
      { name: 'Tentacle Lash', kind: 'melee_slam', cooldown: 2.7, damageMult: 1.25, range: 15, description: 'Whips multiple bioluminescent tentacles.' },
      { name: 'Abyssal Ink Barrage', kind: 'projectile_volley', cooldown: 3.5, damageMult: 1.05, range: 46, description: 'Spits glowing trench venom.' },
      { name: 'Trench Vortex', kind: 'aoe_shockwave', cooldown: 5.8, damageMult: 1.45, range: 23, description: 'Pulses blinding abyssal energy.' },
    ],
    volcanic_bosses: [
      { name: 'Magma Hammer Smash', kind: 'melee_slam', cooldown: 3.1, damageMult: 1.45, range: 14, description: 'Superheated obsidian blow.' },
      { name: 'Pyroclasm Fireballs', kind: 'projectile_volley', cooldown: 3.4, damageMult: 1.15, range: 50, description: 'Launches blazing caldera meteors.' },
      { name: 'Caldera Eruption Ring', kind: 'aoe_shockwave', cooldown: 5.8, damageMult: 1.6, range: 25, description: 'Ignites a scorching shockwave ring.' },
      { name: 'Lava Rush', kind: 'charge_dash', cooldown: 5.4, damageMult: 1.35, range: 30, description: 'Charges forward leaving molten sparks.' },
    ],
    frost_bosses: [
      { name: 'Glacier Lance Volley', kind: 'projectile_volley', cooldown: 3.3, damageMult: 1.1, range: 48, description: 'Fires razor icicle shards.' },
      { name: 'Permafrost Slam', kind: 'melee_slam', cooldown: 3.0, damageMult: 1.35, range: 14, description: 'Heavy frozen cleaver impact.' },
      { name: 'Blizzard Nova', kind: 'aoe_shockwave', cooldown: 6.0, damageMult: 1.5, range: 24, description: 'Explodes outward in a freezing frost ring.' },
    ],
    forest_bosses: [
      { name: 'Ironwood Slam', kind: 'melee_slam', cooldown: 3.0, damageMult: 1.35, range: 14, description: 'Crushing root-fist strike.' },
      { name: 'Thorn Spore Volley', kind: 'projectile_volley', cooldown: 3.6, damageMult: 1.05, range: 44, description: 'Launches thorny glowing seed pods.' },
      { name: 'Root Tremor', kind: 'aoe_shockwave', cooldown: 6.0, damageMult: 1.45, range: 22, description: 'Sends an earthshaking shockwave.' },
    ],
    desert_bosses: [
      { name: 'Solar Khopesh Slash', kind: 'melee_slam', cooldown: 2.8, damageMult: 1.3, range: 13, description: 'Golden blade arc.' },
      { name: 'Sandstorm Scarabs', kind: 'projectile_volley', cooldown: 3.4, damageMult: 1.05, range: 46, description: 'Sends golden solar orbs flying.' },
      { name: 'Mirage Charge', kind: 'charge_dash', cooldown: 4.8, damageMult: 1.3, range: 28, description: 'Dashes in a swirl of golden sand.' },
    ],
    mechanical_bosses: [
      { name: 'Artillery Broadside', kind: 'projectile_volley', cooldown: 3.2, damageMult: 1.15, range: 52, description: 'Fires pressurized brass shells.' },
      { name: 'Piston Crusher Slam', kind: 'melee_slam', cooldown: 3.0, damageMult: 1.4, range: 13, description: 'Hydraulic hammer smash.' },
      { name: 'Overclock Shockwave', kind: 'aoe_shockwave', cooldown: 5.8, damageMult: 1.5, range: 24, description: 'Discharges a voltaic ring.' },
      { name: 'Iron Shield Matrix', kind: 'shield_block', cooldown: 6.5, damageMult: 0.8, range: 18, description: 'Locks armor plates into defensive mode.' },
    ],
    dragon_bosses: [
      { name: 'Dragon Breath Barrage', kind: 'beam_sweep', cooldown: 3.6, damageMult: 1.25, range: 50, description: 'Sweeps elemental dragonfire across the waves.' },
      { name: 'Sky Dive Charge', kind: 'charge_dash', cooldown: 5.0, damageMult: 1.4, range: 34, description: 'Swoops low at lethal velocity.' },
      { name: 'Wing Tempest Shockwave', kind: 'aoe_shockwave', cooldown: 6.0, damageMult: 1.5, range: 25, description: 'Unleashes a gale shock ring.' },
    ],
    darkness_bosses: [
      { name: 'Umbral Scythe Reap', kind: 'melee_slam', cooldown: 2.7, damageMult: 1.35, range: 14, description: 'Sweeping shadow crescent.' },
      { name: 'Eclipse Orbs', kind: 'projectile_volley', cooldown: 3.2, damageMult: 1.15, range: 48, description: 'Fires dark energy spheres.' },
      { name: 'Shadow Blink Dash', kind: 'charge_dash', cooldown: 4.5, damageMult: 1.35, range: 32, description: 'Surges through darkness to ambush.' },
      { name: 'Oblivion Nova', kind: 'aoe_shockwave', cooldown: 6.0, damageMult: 1.55, range: 25, description: 'Detonates a violet void shockwave.' },
    ],
    celestial_bosses: [
      { name: 'Starlight Beam Sweep', kind: 'beam_sweep', cooldown: 3.5, damageMult: 1.25, range: 52, description: 'Sweeps radiant solar bolts.' },
      { name: 'Solar Flare Ring', kind: 'aoe_shockwave', cooldown: 5.8, damageMult: 1.55, range: 25, description: 'Ignites a golden celestial nova.' },
      { name: 'Aegis Halo Guard', kind: 'shield_block', cooldown: 6.6, damageMult: 0.8, range: 18, description: 'Summons a radiant barrier.' },
    ],
    mutated_bosses: [
      { name: 'Frenzy Claw Slam', kind: 'melee_slam', cooldown: 2.5, damageMult: 1.3, range: 13, description: 'Rapid multi-limb strike.' },
      { name: 'Caustic Bile Spray', kind: 'projectile_volley', cooldown: 3.4, damageMult: 1.1, range: 44, description: 'Spits glowing toxic globules.' },
      { name: 'Aberrant Rush', kind: 'charge_dash', cooldown: 4.8, damageMult: 1.35, range: 28, description: 'Erratic berserk lunge.' },
    ],
    legendary_warriors: [
      { name: 'Grandmaster Cleave', kind: 'melee_slam', cooldown: 2.6, damageMult: 1.4, range: 13, description: 'Disciplined high-impact weapon arc.' },
      { name: 'Blade Wave Slash', kind: 'projectile_volley', cooldown: 3.5, damageMult: 1.1, range: 45, description: 'Launches cutting air crescents.' },
      { name: 'Iron Parry Guard', kind: 'shield_block', cooldown: 5.8, damageMult: 0.75, range: 18, description: 'Deflects incoming blows.' },
      { name: 'Vanguard Charge', kind: 'charge_dash', cooldown: 4.6, damageMult: 1.35, range: 30, description: 'Lightning-fast spear/blade thrust.' },
    ],
    mythical_bosses: [
      { name: 'Mythic Storm Volley', kind: 'projectile_volley', cooldown: 3.3, damageMult: 1.2, range: 50, description: 'Unleashes fabled energy waves.' },
      { name: 'Divine Tempest Ring', kind: 'aoe_shockwave', cooldown: 5.8, damageMult: 1.55, range: 25, description: 'Radiates mythic power.' },
      { name: 'Legend Swoop', kind: 'charge_dash', cooldown: 5.0, damageMult: 1.35, range: 32, description: 'Charges in a trail of embers and mist.' },
    ],
    final_endgame: [
      { name: 'Reality Shatter Volley', kind: 'beam_sweep', cooldown: 3.0, damageMult: 1.35, range: 55, description: 'Unleashes a multi-bolt dimensional barrage.' },
      { name: 'Void Cataclysm Ring', kind: 'aoe_shockwave', cooldown: 5.2, damageMult: 1.7, range: 28, description: 'Erupts a colossal dark-gold shockwave.' },
      { name: 'Sovereign Judgment Charge', kind: 'charge_dash', cooldown: 4.5, damageMult: 1.5, range: 36, description: 'Warps across the arena for a devastating strike.' },
      { name: 'Dimensional Aegis', kind: 'shield_block', cooldown: 6.4, damageMult: 0.85, range: 20, description: 'Shields with spinning void rings.' },
    ],
  };
  const pool = catalog[cat];
  const count = Math.min(pool.length, Math.max(2, phases + 1));
  const rotated: BossAbilitySpec[] = [];
  for (let i = 0; i < count; i++) {
    rotated.push(pool[(i + (h % pool.length)) % pool.length]);
  }
  return rotated;
}

// Shift a hex color slightly per boss ID so even bosses in the same category have their own signature hue!
function shiftHexColor(hex: string, hueShiftDeg: number, lightShift = 0): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  let r = ((num >> 16) & 255) / 255;
  let g = ((num >> 8) & 255) / 255;
  let b = (num & 255) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  let l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  h = (h + hueShiftDeg / 360 + 1) % 1;
  l = Math.max(0.1, Math.min(0.88, l + lightShift));

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  const toHex = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

const WEAKNESSES: BossDefinition['weakness'][] = ['spear', 'firearm', 'blade', 'harpoon', 'explosive'];

// THE 5 FLAGSHIP HAND-CRAFTED BROBLOX SHOWCASE BOSSES (Stage 2 Featured Roster)
// Mapped to IDs #1..#5 so players can immediately encounter, inspect, summon, and fight all 5!
interface FeaturedOverride {
  id: number;
  category: BossCategoryId;
  name: string;
  title: string;
  level: number;
  tier: number;
  rank: BossRank;
  maxHp: number;
  damage: number;
  defense: number;
  speed: number;
  attackRange: number;
  phases: number;
  scale: number;
  weakness: BossDefinition['weakness'];
  rewardWeaponName: string;
  rewardMaterial: string;
  rewardCoins: number;
  worldX: number;
  worldZ: number;
  blueprint: BossBlueprint;
}

const FEATURED_FIVE_BOSSES: Record<number, FeaturedOverride> = {
  1: {
    id: 1,
    category: 'ocean_monsters',
    name: 'Leviathan King',
    title: 'Sovereign of the Abyssal Trench',
    level: 25,
    tier: 5,
    rank: 'Legendary',
    maxHp: 3200,
    damage: 38,
    defense: 26,
    speed: 7.4,
    attackRange: 11.5,
    phases: 3,
    scale: 1.85,
    weakness: 'harpoon',
    rewardWeaponName: 'Leviathan Trident',
    rewardMaterial: 'Leviathan Crown Scale',
    rewardCoins: 450,
    worldX: 310,
    worldZ: -240,
    blueprint: {
      featured: true,
      chassis: 'leviathan_serpent',
      headgear: 'imperial_crown',
      armorStyle: 'sea_scales',
      backAccessory: 'dorsal_fins',
      weaponType: 'trident',
      faceStyle: 'fierce_sea',
      skinPattern: 'scales',
      palette: {
        primary: '#0c4a6e',
        secondary: '#22d3ee',
        armor: '#164e63',
        cloth: '#083344',
        emissive: '#22d3ee',
        eye: '#fde047',
        weaponBlade: '#67e8f9',
        weaponGlow: '#06b6d4',
      },
      materials: {
        roughness: 0.34,
        metalness: 0.32,
        armorRoughness: 0.24,
        armorMetalness: 0.78,
        emissiveIntensity: 1.4,
        clearcoat: 0.55,
        animatedEffect: 'abyssal',
      },
      arenaType: 'underwater_abyss',
      arenaName: 'Sunken Leviathan Trench',
      audioProfile: { basePitch: 74, timbre: 'deep', tempoBpm: 118 },
      abilitySpecs: [
        { name: 'Abyssal Tidal Surge', kind: 'projectile_volley', cooldown: 3.1, damageMult: 1.1, range: 48, description: 'Fires pressurized aqua spears across the waves.' },
        { name: 'Sovereign Jaw Breach', kind: 'charge_dash', cooldown: 4.8, damageMult: 1.4, range: 30, description: 'Surges forward with jagged blocky jaws wide open.' },
        { name: 'Maelstrom Trident Slam', kind: 'aoe_shockwave', cooldown: 6.0, damageMult: 1.6, range: 24, description: 'Slams the Leviathan Trident to trigger a glowing ocean shockwave.' },
      ],
      personality: 'Imperious ruler of the open ocean who tolerates no rival vessel on its domain.',
      lore: 'Crowned in sunken gold and clad in luminous sapphire scales, the Leviathan King commands the tides from the deepest trench in OCEANCRAFT.',
      unlockCondition: 'Available immediately — Featured BROBLOX Boss #1',
      rewardWeaponType: 'trident',
      rewardWeaponDamage: 74,
      rewardWeaponAbility: 'Tidal Surge Pierce',
      trophyName: 'Crown of the Leviathan King',
    },
  },
  2: {
    id: 2,
    category: 'pirate_captains',
    name: 'Cursed Pirate King',
    title: 'Immortal Dreadlord of the Haunted Armada',
    level: 35,
    tier: 6,
    rank: 'Legendary',
    maxHp: 3900,
    damage: 44,
    defense: 30,
    speed: 7.8,
    attackRange: 10.5,
    phases: 3,
    scale: 1.68,
    weakness: 'firearm',
    rewardWeaponName: "Pirate King's Cutlass",
    rewardMaterial: 'Cursed Sovereign Doubloon',
    rewardCoins: 560,
    worldX: -360,
    worldZ: -290,
    blueprint: {
      featured: true,
      chassis: 'humanoid_warlord',
      headgear: 'pirate_tricorn',
      armorStyle: 'cursed_coat',
      backAccessory: 'tattered_cape',
      weaponType: 'dual_cutlass',
      faceStyle: 'cursed_skull',
      skinPattern: 'pirate_fabric',
      palette: {
        primary: '#2c151c',
        secondary: '#f4c063',
        armor: '#1e2430',
        cloth: '#7f1d1d',
        emissive: '#34d399',
        eye: '#4ade80',
        weaponBlade: '#e2e8f0',
        weaponGlow: '#10b981',
      },
      materials: {
        roughness: 0.56,
        metalness: 0.25,
        armorRoughness: 0.28,
        armorMetalness: 0.85,
        emissiveIntensity: 1.35,
        clearcoat: 0.25,
        animatedEffect: 'abyssal',
      },
      arenaType: 'haunted_galleon',
      arenaName: 'Haunted Sovereign Bastion',
      audioProfile: { basePitch: 112, timbre: 'royal', tempoBpm: 126 },
      abilitySpecs: [
        { name: 'Phantom Cutlass Barrage', kind: 'melee_slam', cooldown: 2.7, damageMult: 1.3, range: 13, description: 'Twin cursed steel slashes glowing with emerald fire.' },
        { name: 'Cursed Broadside Volley', kind: 'projectile_volley', cooldown: 3.3, damageMult: 1.15, range: 50, description: 'Summons spectral cannon shot from his ghost armada.' },
        { name: 'Iron Corsair Parry', kind: 'shield_block', cooldown: 6.2, damageMult: 0.75, range: 18, description: 'Crosses twin cutlasses to deflect incoming damage.' },
        { name: 'Dread Anchor Shockwave', kind: 'aoe_shockwave', cooldown: 6.4, damageMult: 1.55, range: 24, description: 'Detonates a cursed green shockwave across the waves.' },
      ],
      personality: 'Arrogant, cackling pirate monarch who challenges captains to duels of gunpowder and steel.',
      lore: 'Clad in gold-trimmed crimson coat and cursed skull armor, the Cursed Pirate King never surrendered his crown even after his flagship sank.',
      unlockCondition: 'Available immediately — Featured BROBLOX Boss #2',
      rewardWeaponType: 'cutlass',
      rewardWeaponDamage: 78,
      rewardWeaponAbility: 'Spectral Broadside Slash',
      trophyName: 'Plumed Tricorn of the Pirate King',
    },
  },
  3: {
    id: 3,
    category: 'ancient_guardians',
    name: 'Abyssal Guardian',
    title: 'Runebound Colossus of the Sunken Temple',
    level: 50,
    tier: 7,
    rank: 'Mythic',
    maxHp: 4900,
    damage: 50,
    defense: 38,
    speed: 6.6,
    attackRange: 11.5,
    phases: 3,
    scale: 1.95,
    weakness: 'explosive',
    rewardWeaponName: 'Ancient Guardian Shield-Halberd',
    rewardMaterial: 'Sunken Rune Monolith',
    rewardCoins: 720,
    worldX: 440,
    worldZ: 350,
    blueprint: {
      featured: true,
      chassis: 'colossus_titan',
      headgear: 'runic_monolith',
      armorStyle: 'runic_stone',
      backAccessory: 'rune_rings',
      weaponType: 'halberd',
      faceStyle: 'cyclops_rune',
      skinPattern: 'carved_stone',
      palette: {
        primary: '#334155',
        secondary: '#d4a359',
        armor: '#475569',
        cloth: '#1e293b',
        emissive: '#38f9d7',
        eye: '#5eead4',
        weaponBlade: '#f4c063',
        weaponGlow: '#2dd4bf',
      },
      materials: {
        roughness: 0.72,
        metalness: 0.2,
        armorRoughness: 0.3,
        armorMetalness: 0.82,
        emissiveIntensity: 1.5,
        clearcoat: 0.15,
        animatedEffect: 'abyssal',
      },
      arenaType: 'ancient_temple',
      arenaName: 'Sunken Abyssal Temple',
      audioProfile: { basePitch: 64, timbre: 'metallic', tempoBpm: 112 },
      abilitySpecs: [
        { name: 'Monolith Halberd Cleave', kind: 'melee_slam', cooldown: 3.0, damageMult: 1.4, range: 15, description: 'Heavy bronze-stone halberd sweep.' },
        { name: 'Runic Beam Volley', kind: 'beam_sweep', cooldown: 3.6, damageMult: 1.2, range: 50, description: 'Projects luminous cyan rune spheres.' },
        { name: 'Sanctum Aegis Guard', kind: 'shield_block', cooldown: 6.4, damageMult: 0.8, range: 20, description: 'Activates floating temple shield runes.' },
        { name: 'Sunken Quake Nova', kind: 'aoe_shockwave', cooldown: 6.2, damageMult: 1.6, range: 25, description: 'Slams the sea to unleash an expanding glyph ring.' },
      ],
      personality: 'Silent, ancient protector driven by immutable temple decrees.',
      lore: 'Carved from weathered seabed basalt and bound with gilded rune rings, the Abyssal Guardian has defended the forgotten vaults for three thousand years.',
      unlockCondition: 'Available immediately — Featured BROBLOX Boss #3',
      rewardWeaponType: 'halberd',
      rewardWeaponDamage: 84,
      rewardWeaponAbility: 'Runic Aegis Shockwave',
      trophyName: 'Runestone Core of the Abyssal Guardian',
    },
  },
  4: {
    id: 4,
    category: 'volcanic_bosses',
    name: 'Inferno Titan',
    title: 'Molten Colossus of the Obsidian Caldera',
    level: 75,
    tier: 8,
    rank: 'Ancient',
    maxHp: 6400,
    damage: 58,
    defense: 44,
    speed: 7.2,
    attackRange: 12.0,
    phases: 3,
    scale: 2.1,
    weakness: 'spear',
    rewardWeaponName: 'Worldbreaker Hammer',
    rewardMaterial: 'Molten Caldera Heart',
    rewardCoins: 980,
    worldX: -520,
    worldZ: 410,
    blueprint: {
      featured: true,
      chassis: 'colossus_titan',
      headgear: 'magma_crest',
      armorStyle: 'magma_obsidian',
      backAccessory: 'magma_vents',
      weaponType: 'warhammer',
      faceStyle: 'magma_maw',
      skinPattern: 'cracked_lava',
      palette: {
        primary: '#231717',
        secondary: '#ff5a1f',
        armor: '#191111',
        cloth: '#5e170e',
        emissive: '#ff6b1a',
        eye: '#fde047',
        weaponBlade: '#ff7b00',
        weaponGlow: '#ff3d00',
      },
      materials: {
        roughness: 0.62,
        metalness: 0.28,
        armorRoughness: 0.35,
        armorMetalness: 0.74,
        emissiveIntensity: 1.85,
        clearcoat: 0.2,
        animatedEffect: 'magma',
      },
      arenaType: 'volcanic_caldera',
      arenaName: 'Obsidian Inferno Caldera',
      audioProfile: { basePitch: 56, timbre: 'volcanic', tempoBpm: 130 },
      abilitySpecs: [
        { name: 'Worldbreaker Slam', kind: 'melee_slam', cooldown: 2.9, damageMult: 1.5, range: 15, description: 'Crashes its molten obsidian warhammer into the waves.' },
        { name: 'Caldera Meteor Volley', kind: 'projectile_volley', cooldown: 3.1, damageMult: 1.25, range: 52, description: 'Hurls blazing magma boulders across the arena.' },
        { name: 'Magma Charge', kind: 'charge_dash', cooldown: 4.9, damageMult: 1.4, range: 32, description: 'Surges forward wreathed in volcanic flame.' },
        { name: 'Pyroclasm Eruption', kind: 'aoe_shockwave', cooldown: 5.8, damageMult: 1.7, range: 26, description: 'Detonates a scorching molten shockwave ring.' },
      ],
      personality: 'Wrathful volcanic titan whose very footsteps boil the surrounding ocean.',
      lore: 'Born where tectonic trenches split the seabed, the Inferno Titan wears cracked obsidian armor over a raging furnace of pure magma.',
      unlockCondition: 'Available immediately — Featured BROBLOX Boss #4',
      rewardWeaponType: 'warhammer',
      rewardWeaponDamage: 92,
      rewardWeaponAbility: 'Caldera Quake Slam',
      trophyName: 'Obsidian Horn of the Inferno Titan',
    },
  },
  5: {
    id: 5,
    category: 'final_endgame',
    name: 'Void Emperor',
    title: 'Supreme Dark Sovereign of the Shattered Rift',
    level: 100,
    tier: 10,
    rank: 'Ultimate',
    maxHp: 9200,
    damage: 68,
    defense: 54,
    speed: 8.6,
    attackRange: 13.0,
    phases: 3,
    scale: 2.25,
    weakness: 'blade',
    rewardWeaponName: 'Void Scythe',
    rewardMaterial: 'Singularity Crown Shard',
    rewardCoins: 1650,
    worldX: 40,
    worldZ: -680,
    blueprint: {
      featured: true,
      chassis: 'ethereal_sovereign',
      headgear: 'void_halo_crown',
      armorStyle: 'void_plate',
      backAccessory: 'void_halo',
      weaponType: 'scythe',
      faceStyle: 'void_visage',
      skinPattern: 'void_nebula',
      palette: {
        primary: '#110b22',
        secondary: '#f4c063',
        armor: '#1e1438',
        cloth: '#2c124d',
        emissive: '#c084fc',
        eye: '#fde047',
        weaponBlade: '#e879f9',
        weaponGlow: '#a855f7',
      },
      materials: {
        roughness: 0.28,
        metalness: 0.68,
        armorRoughness: 0.18,
        armorMetalness: 0.92,
        emissiveIntensity: 1.9,
        clearcoat: 0.85,
        animatedEffect: 'void',
      },
      arenaType: 'void_rift',
      arenaName: 'Throne of the Shattered Void',
      audioProfile: { basePitch: 62, timbre: 'ethereal', tempoBpm: 138 },
      abilitySpecs: [
        { name: 'Void Scythe Reap', kind: 'melee_slam', cooldown: 2.5, damageMult: 1.45, range: 15, description: 'Cuts reality itself with a massive cosmic scythe.' },
        { name: 'Dimensional Rift Barrage', kind: 'beam_sweep', cooldown: 2.9, damageMult: 1.3, range: 56, description: 'Fires an arc of unstable violet singularity bolts.' },
        { name: 'Eclipse Warp Dash', kind: 'charge_dash', cooldown: 4.4, damageMult: 1.5, range: 36, description: 'Surges across the void arena to cleave from close range.' },
        { name: 'Singularity Cataclysm', kind: 'aoe_shockwave', cooldown: 5.4, damageMult: 1.8, range: 28, description: 'Triggers an immense dark-gold reality shockwave.' },
      ],
      personality: 'Cold, omniscient sovereign who views the entire ocean as an experiment to be unmade.',
      lore: 'Crowned by orbiting dark-gold geometry and cloaked in starlit void steel, the Void Emperor reigns over the farthest rift beyond the charted seas.',
      unlockCondition: 'Available immediately — Featured BROBLOX Boss #5 (Endgame Showcase)',
      rewardWeaponType: 'scythe',
      rewardWeaponDamage: 112,
      rewardWeaponAbility: 'Singularity Rift Cleave',
      trophyName: 'Shattered Halo of the Void Emperor',
    },
  },
};

function buildAll500Bosses(): BossDefinition[] {
  const list: BossDefinition[] = [];
  const featuredNames = new Set(Object.values(FEATURED_FIVE_BOSSES).map((f) => f.name));

  // Build ordered slots:
  // IDs 1..5 are our 5 Featured BROBLOX Showcase Bosses (Leviathan King, Cursed Pirate King, Abyssal Guardian, Inferno Titan, Void Emperor).
  // IDs 6..500 fill out all 20 categories so every single category has EXACTLY 25 unique bosses (total = 500)!
  const categoryQueues: Record<BossCategoryId, string[]> = {} as Record<BossCategoryId, string[]>;
  for (const cat of BOSS_CATEGORIES) {
    categoryQueues[cat.id] = CATEGORY_ROSTER_NAMES[cat.id].filter((n) => !featuredNames.has(n));
  }

  // First push the 5 featured bosses
  for (let id = 1; id <= 5; id++) {
    const f = FEATURED_FIVE_BOSSES[id];
    const catMeta = CATEGORY_MAP[f.category];
    list.push({
      id: f.id,
      name: f.name,
      title: f.title,
      archetype: CATEGORY_TO_ARCHETYPE[f.category],
      category: f.category,
      categoryLabel: catMeta.label,
      rank: f.rank,
      tier: f.tier,
      level: f.level,
      maxHp: f.maxHp,
      damage: f.damage,
      defense: f.defense,
      speed: f.speed,
      attackRange: f.attackRange,
      biome: catMeta.biome,
      weakness: f.weakness,
      abilities: f.blueprint.abilitySpecs.map((a) => a.name),
      phases: f.phases,
      primaryColor: f.blueprint.palette.primary,
      accentColor: f.blueprint.palette.emissive,
      scale: f.scale,
      rewardWeaponName: f.rewardWeaponName,
      rewardMaterial: f.rewardMaterial,
      rewardCoins: f.rewardCoins,
      worldX: f.worldX,
      worldZ: f.worldZ,
      blueprint: f.blueprint,
    });
  }

  // Now distribute remaining 495 bosses in interleaved category progression so every category has 25 bosses
  // and player encounters escalating difficulty from Lv.6 up to Lv.500!
  const remainingEntries: Array<{ catId: BossCategoryId; name: string; localIdx: number }> = [];
  for (let slot = 0; slot < 25; slot++) {
    for (const cat of BOSS_CATEGORIES) {
      const q = categoryQueues[cat.id];
      if (q.length > 0) {
        const name = q.shift()!;
        remainingEntries.push({ catId: cat.id, name, localIdx: slot });
      }
    }
  }

  remainingEntries.forEach((entry, idx) => {
    const id = 6 + idx; // 6..500
    const catMeta = CATEGORY_MAP[entry.catId];
    const cfg = CATEGORY_VISUAL_CONFIG[entry.catId];

    const h1 = (id * 2654435761) >>> 0;
    const h2 = ((id + 137) * 2246822519) >>> 0;
    const h3 = ((id + 313) * 3266489917) >>> 0;

    // Progression tier 1..10 (final_endgame always tier 9..10)
    const rawTier = Math.min(10, Math.floor((id - 1) / 50) + 1);
    const tier = entry.catId === 'final_endgame' ? Math.max(9, rawTier) : rawTier;
    const rank = BOSS_RANKS[tier - 1];
    const phases = tier >= 8 ? 3 : tier >= 4 ? 2 : id % 5 === 0 ? 2 : 1;

    // Distinct per-boss silhouette & material variations
    const chassis = cfg.chassisPool[h1 % cfg.chassisPool.length];
    const headgear = cfg.headgears[(h2 >> 2) % cfg.headgears.length];
    const armorStyle = cfg.armors[(h3 >> 1) % cfg.armors.length];
    const backAccessory = cfg.backs[(h1 >> 4) % cfg.backs.length] || 'none';
    const weaponType = cfg.weapons[(h2 >> 5) % cfg.weapons.length];
    const faceStyle = cfg.faces[(h3 >> 3) % cfg.faces.length];
    const skinPattern = cfg.skins[(h1 >> 7) % cfg.skins.length];

    const basePalette = cfg.palettes[(h1 + entry.localIdx) % cfg.palettes.length];
    const hueShift = (((h2 % 48) - 24) * 1.15);
    const lightShift = ((h3 % 11) - 5) * 0.018;
    const palette: BossColorPalette = {
      primary: shiftHexColor(basePalette.primary, hueShift, lightShift),
      secondary: shiftHexColor(basePalette.secondary, hueShift * 0.7, 0),
      armor: shiftHexColor(basePalette.armor, hueShift * 0.5, lightShift * 0.6),
      cloth: shiftHexColor(basePalette.cloth, hueShift * 0.8, 0),
      emissive: shiftHexColor(basePalette.emissive, hueShift * 0.45, 0),
      eye: basePalette.eye,
      weaponBlade: basePalette.weaponBlade,
      weaponGlow: shiftHexColor(basePalette.weaponGlow, hueShift * 0.45, 0),
    };

    const abilitySpecs = makeAbilitySpecs(entry.catId, h3, phases);
    const weakness = WEAKNESSES[h3 % WEAKNESSES.length];
    const title = cfg.titles[h2 % cfg.titles.length];
    const personality = cfg.personalities[h1 % cfg.personalities.length];
    const weaponBase = cfg.weaponTitles[(h2 + entry.localIdx) % cfg.weaponTitles.length];
    const rewardWeaponName = `${entry.name.split(' ')[0]}'s ${weaponBase}`;
    const rewardMaterial = cfg.materials[h3 % cfg.materials.length];

    const ringDist = 320 + Math.sqrt(id) * 96;
    const angle = id * 2.399963229728653;
    const worldX = Math.round(Math.cos(angle) * ringDist);
    const worldZ = Math.round(Math.sin(angle) * ringDist);

    const scale = Number((1.24 + tier * 0.1 + ((h3 % 9) * 0.025)).toFixed(2));
    const maxHp = Math.round(1150 + id * 58 + tier * 420);
    const damage = Math.round(24 + Math.sqrt(id) * 3.6 + tier * 3.8);
    const defense = Math.round(12 + tier * 4.8);
    const speed = Number((5.6 + (h2 % 22) * 0.11 + tier * 0.22).toFixed(1));
    const rewardWeaponDamage = Math.round(42 + tier * 8.5 + (h1 % 10));

    const blueprint: BossBlueprint = {
      chassis,
      headgear,
      armorStyle,
      backAccessory,
      weaponType,
      faceStyle,
      skinPattern,
      palette,
      materials: {
        roughness: Number((0.3 + ((h1 % 40) / 100)).toFixed(2)),
        metalness: Number((0.18 + ((h2 % 45) / 100)).toFixed(2)),
        armorRoughness: Number((0.2 + ((h3 % 30) / 100)).toFixed(2)),
        armorMetalness: Number((0.55 + ((h1 % 35) / 100)).toFixed(2)),
        emissiveIntensity: Number((0.9 + tier * 0.09).toFixed(2)),
        clearcoat: tier >= 6 ? 0.45 : 0.18,
        animatedEffect: cfg.animatedEffect,
      },
      arenaType: catMeta.arenaType,
      arenaName: catMeta.arenaName,
      audioProfile: {
        basePitch: Math.round(58 + (h1 % 75)),
        timbre: cfg.timbre,
        tempoBpm: 108 + tier * 3,
      },
      abilitySpecs,
      personality,
      lore: `${entry.name}, ${title} of the ${catMeta.label}, guards the ${catMeta.arenaName} wielding ${rewardWeaponName}.`,
      unlockCondition:
        tier <= 2
          ? 'Open Ocean Discovery or Boss Compendium'
          : tier <= 5
            ? `Recommended Level ${Math.max(10, id - 10)}+ · Sail to (${worldX}, ${worldZ}) or Summon`
            : `Tier ${tier} ${rank} Encounter · Sail to (${worldX}, ${worldZ}) or Summon`,
      rewardWeaponType: weaponType,
      rewardWeaponDamage,
      rewardWeaponAbility: abilitySpecs[0]?.name || 'Sovereign Strike',
      trophyName: `${entry.name} Trophy Crest`,
    };

    list.push({
      id,
      name: entry.name,
      title,
      archetype: CATEGORY_TO_ARCHETYPE[entry.catId],
      category: entry.catId,
      categoryLabel: catMeta.label,
      rank,
      tier,
      level: id,
      maxHp,
      damage,
      defense,
      speed,
      attackRange: chassis === 'leviathan_serpent' || chassis === 'winged_dragon' ? 10.5 : 7.8,
      biome: catMeta.biome,
      weakness,
      abilities: abilitySpecs.map((a) => a.name),
      phases,
      primaryColor: palette.primary,
      accentColor: palette.emissive,
      scale,
      rewardWeaponName,
      rewardMaterial,
      rewardCoins: 120 + id * 14,
      worldX,
      worldZ,
      blueprint,
    });
  });

  return list;
}

export const BOSS_REGISTRY: BossDefinition[] = buildAll500Bosses();

export const FEATURED_BOSS_IDS = [1, 2, 3, 4, 5] as const;

export function getBossById(id: number): BossDefinition | undefined {
  return BOSS_REGISTRY[id - 1];
}

export const ARCHETYPE_LABELS: Record<BossArchetype, string> = {
  megalodon: 'Giant Shark',
  kraken: 'Deep-Sea Horror',
  leviathan: 'Sea Leviathan',
  crab_colossus: 'Giant Crustacean',
  cursed_captain: 'Pirate / Warlord',
  sea_serpent: 'Mythical Serpent',
  ancient_automaton: 'Guardian / Mech',
  coral_golem: 'Elemental Golem',
  abyssal_ray: 'Dark Sovereign',
  reef_hydra: 'Mutated Chimera',
  storm_wyrm: 'Dragon / Celestial',
  tidal_titan: 'Titan / Endgame',
};
