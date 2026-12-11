import type { IslandBiome } from '../types';

export type BossCategoryId =
  | 'ocean_monsters'
  | 'shark_bosses'
  | 'pirate_captains'
  | 'ancient_guardians'
  | 'elemental_bosses'
  | 'undead_bosses'
  | 'giant_crustaceans'
  | 'deep_sea_horrors'
  | 'volcanic_bosses'
  | 'frost_bosses'
  | 'forest_bosses'
  | 'desert_bosses'
  | 'mechanical_bosses'
  | 'dragon_bosses'
  | 'darkness_bosses'
  | 'celestial_bosses'
  | 'mutated_bosses'
  | 'legendary_warriors'
  | 'mythical_bosses'
  | 'final_endgame';

export type BossRank =
  | 'Common'
  | 'Uncommon'
  | 'Elite'
  | 'Rare'
  | 'Epic'
  | 'Legendary'
  | 'Mythic'
  | 'Ancient'
  | 'Divine'
  | 'Ultimate';

export type BossChassis =
  | 'humanoid_warlord'
  | 'colossus_titan'
  | 'leviathan_serpent'
  | 'apex_shark'
  | 'kraken_horror'
  | 'armored_crustacean'
  | 'winged_dragon'
  | 'clockwork_mech'
  | 'mutated_aberration'
  | 'ethereal_sovereign';

export type BossHeadgear =
  | 'none'
  | 'pirate_tricorn'
  | 'imperial_crown'
  | 'horned_helm'
  | 'skull_crown'
  | 'runic_monolith'
  | 'magma_crest'
  | 'void_halo_crown'
  | 'frost_tiara'
  | 'angler_lure'
  | 'pharaoh_nemes'
  | 'mech_visor'
  | 'dragon_horns'
  | 'antler_canopy'
  | 'celestial_halo'
  | 'coral_crest';

export type BossArmorStyle =
  | 'sea_scales'
  | 'cursed_coat'
  | 'runic_stone'
  | 'magma_obsidian'
  | 'void_plate'
  | 'frost_crystal'
  | 'riveted_brass'
  | 'bone_ribcage'
  | 'coral_carapace'
  | 'bark_plates'
  | 'gilded_sand'
  | 'celestial_gold'
  | 'mutated_chitin'
  | 'imperial_knight';

export type BossBackAccessory =
  | 'none'
  | 'tattered_cape'
  | 'dorsal_fins'
  | 'tentacle_mantle'
  | 'rune_rings'
  | 'magma_vents'
  | 'void_halo'
  | 'dragon_wings'
  | 'celestial_wings'
  | 'steam_pack'
  | 'bone_spines'
  | 'frost_spires'
  | 'war_banners'
  | 'shell_spikes';

export type BossWeaponType =
  | 'trident'
  | 'cutlass'
  | 'dual_cutlass'
  | 'greatsword'
  | 'battleaxe'
  | 'warhammer'
  | 'scythe'
  | 'halberd'
  | 'cannon_arm'
  | 'rune_staff'
  | 'giant_claws'
  | 'void_blade';

export type BossFaceStyle =
  | 'fierce_sea'
  | 'cursed_skull'
  | 'cyclops_rune'
  | 'magma_maw'
  | 'void_visage'
  | 'shark_jaws'
  | 'angler_fangs'
  | 'mech_optics'
  | 'frost_glare'
  | 'dragon_snout'
  | 'royal_beard'
  | 'shadow_slits'
  | 'celestial_mask'
  | 'mutant_eyes';

export type BossSkinPattern =
  | 'scales'
  | 'carved_stone'
  | 'cracked_lava'
  | 'frosted_ice'
  | 'riveted_metal'
  | 'weathered_bone'
  | 'ancient_bark'
  | 'sandstone_glyph'
  | 'void_nebula'
  | 'celestial_marble'
  | 'coral_shell'
  | 'pirate_fabric'
  | 'mutated_veins'
  | 'shark_hide';

export type BossArenaType =
  | 'underwater_abyss'
  | 'pirate_fortress'
  | 'ancient_temple'
  | 'volcanic_caldera'
  | 'frozen_citadel'
  | 'haunted_galleon'
  | 'coral_sanctuary'
  | 'clockwork_foundry'
  | 'sky_sanctum'
  | 'void_rift';

export type BossAbilityKind =
  | 'melee_slam'
  | 'projectile_volley'
  | 'charge_dash'
  | 'aoe_shockwave'
  | 'shield_block'
  | 'beam_sweep'
  | 'summon_orbs';

export interface BossAbilitySpec {
  name: string;
  kind: BossAbilityKind;
  cooldown: number;
  damageMult: number;
  range: number;
  description: string;
}

export interface BossColorPalette {
  primary: string;
  secondary: string;
  armor: string;
  cloth: string;
  emissive: string;
  eye: string;
  weaponBlade: string;
  weaponGlow: string;
}

export interface BossMaterialProfile {
  roughness: number;
  metalness: number;
  armorRoughness: number;
  armorMetalness: number;
  emissiveIntensity: number;
  clearcoat: number;
  animatedEffect: 'none' | 'magma' | 'void' | 'frost' | 'lightning' | 'celestial' | 'abyssal';
}

export interface BossAudioProfile {
  basePitch: number; // Hz for roar/voice timbre
  timbre: 'deep' | 'metallic' | 'ethereal' | 'feral' | 'volcanic' | 'royal';
  tempoBpm: number;
}

export interface BossAnimState {
  action:
    | 'intro'
    | 'idle'
    | 'walk'
    | 'run'
    | 'attack_melee'
    | 'attack_ranged'
    | 'attack_special'
    | 'block'
    | 'damage'
    | 'stagger'
    | 'phase_transition'
    | 'death';
  actionTimer: number;
  actionDuration: number;
  phase: number;
  enraged: boolean;
  speedRatio: number;
  hitFlash: number;
}

export interface BossBlueprint {
  chassis: BossChassis;
  headgear: BossHeadgear;
  armorStyle: BossArmorStyle;
  backAccessory: BossBackAccessory;
  weaponType: BossWeaponType;
  faceStyle: BossFaceStyle;
  skinPattern: BossSkinPattern;
  palette: BossColorPalette;
  materials: BossMaterialProfile;
  arenaType: BossArenaType;
  arenaName: string;
  audioProfile: BossAudioProfile;
  abilitySpecs: BossAbilitySpec[];
  personality: string;
  lore: string;
  unlockCondition: string;
  rewardWeaponType: BossWeaponType;
  rewardWeaponDamage: number;
  rewardWeaponAbility: string;
  trophyName: string;
  featured?: boolean;
}

export interface BossCategoryMeta {
  id: BossCategoryId;
  label: string;
  shortLabel: string;
  biome: IslandBiome;
  arenaType: BossArenaType;
  arenaName: string;
  defaultChassis: BossChassis;
  description: string;
}
