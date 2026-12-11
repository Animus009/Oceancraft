import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Anchor,
  Compass,
  Crosshair,
  Gamepad2,
  Globe,
  Hammer,
  Info,
  KeyRound,
  LogIn,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Users,
  Volume2,
  X,
  Copy,
  Check,
  Link2,
} from 'lucide-react';
import { FIREBASE_PROJECT_ID } from '../firebase';
import { MultiplayerClient } from '../game/multiplayer';
import type { GameMode, GameSettings, LobbySummary } from '../game/types';
import { OceanCraftLogo } from './ItemIcon';
import { SoundManagerSection, type CustomSoundApi } from './SoundManagerSection';

interface MainMenuProps {
  hasSave: boolean;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  settings: GameSettings;
  onUpdateSettings: (s: GameSettings) => void;
  onStartMode: (mode: GameMode, opts?: { seed?: number; roomId?: string; joinToken?: string }) => void;
  onContinueSave: () => void;
  soundApi: CustomSoundApi;
  cloudUser: User | null;
  cloudAuthReady: boolean;
  onCloudSignIn: () => Promise<User>;
  onCloudSignOut: () => Promise<void>;
  hideExternalAuth?: boolean;
}

type MenuSubView = 'home' | 'multiplayer' | 'settings' | 'sounds' | 'controls' | 'credits';

export function MainMenu({
  hasSave,
  playerName,
  onPlayerNameChange,
  settings,
  onUpdateSettings,
  onStartMode,
  onContinueSave,
  soundApi,
  cloudUser,
  cloudAuthReady,
  onCloudSignIn,
  onCloudSignOut,
  hideExternalAuth = false,
}: MainMenuProps) {
  const [subView, setSubView] = useState<MenuSubView>('home');
  const [lobbies, setLobbies] = useState<LobbySummary[]>([]);
  const [loadingLobbies, setLoadingLobbies] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpTab, setMpTab] = useState<'public' | 'create' | 'join'>('public');

  // Private room create/join form state
  const [roomName, setRoomName] = useState('Expedition Raft');
  const [roomMode, setRoomMode] = useState<'survival' | 'sandbox' | 'tdm'>('survival');
  const [roomMax, setRoomMax] = useState(12);
  const [roomPass, setRoomPass] = useState('');
  const [roomPvp, setRoomPvp] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinPass, setJoinPass] = useState('');
  const [invitedLobbyId, setInvitedLobbyId] = useState<string | null>(null);
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  // Detect shareable invite links (?join=K7M4PX or ?lobby=pub-1) on page load
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const codeParam = (params.get('join') || '').trim().toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
      const lobbyParam = (params.get('lobby') || '').trim();
      if (codeParam.length === 6) {
        setJoinCode(codeParam);
        setSubView('multiplayer');
        setMpTab('join');
      } else if (/^pub-([1-9]|1[0-9]|2[0-5])$/.test(lobbyParam)) {
        setInvitedLobbyId(lobbyParam);
        setSubView('multiplayer');
        setMpTab('public');
      }
    } catch {
      // Ignore malformed URL params
    }
  }, []);

  const refreshLobbies = async () => {
    setLoadingLobbies(true);
    setMpError(null);
    const list = await MultiplayerClient.fetchPublicLobbies();
    setLobbies(list);
    setLoadingLobbies(false);
  };

  const [authBusy, setAuthBusy] = useState(false);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setMpError(null);
    setUnauthorizedHost(null);
    try {
      await onCloudSignIn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('unauthorized-domain')) {
        const host = window.location.hostname;
        setUnauthorizedHost(host);
        setMpError(
          `Add "${host}" to Firebase Console → Authentication → Settings → Authorized domains (project: ${FIREBASE_PROJECT_ID}) to enable Google Sign-In on this Vercel domain.`,
        );
      } else if (msg.includes('Redirecting to Google Sign-In')) {
        setMpError('Opening Google Sign-In...');
      } else {
        setMpError(msg || 'Google Sign-In was cancelled or blocked.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthBusy(true);
    try {
      await onCloudSignOut();
    } finally {
      setAuthBusy(false);
    }
  };

  useEffect(() => {
    if (subView === 'multiplayer' && cloudAuthReady) {
      refreshLobbies();
    }
  }, [subView, cloudUser?.uid, cloudAuthReady]);

  const handleQuickJoin = async (mode: 'survival' | 'sandbox' | 'tdm') => {
    setMpError(null);
    const res = await MultiplayerClient.quickJoin(mode);
    if ('error' in res) {
      setMpError(res.error);
      return;
    }
    onStartMode('multiplayer', { roomId: res.roomId, seed: res.seed });
  };

  const handleCreatePrivate = async () => {
    setMpError(null);
    const res = await MultiplayerClient.createPrivateRoom({
      name: roomName,
      mode: roomMode,
      maxPlayers: roomMax,
      password: roomPass || undefined,
      allowPvp: roomPvp,
      allowBuild: true,
    });
    if ('error' in res) {
      setMpError(res.error);
      return;
    }
    onStartMode('multiplayer', { roomId: res.roomId, seed: res.seed, joinToken: res.joinToken });
  };

  const handleJoinByCode = async () => {
    setMpError(null);
    const res = await MultiplayerClient.resolveInviteCode(joinCode, joinPass || undefined);
    if ('error' in res) {
      setMpError(res.error);
      return;
    }
    onStartMode('multiplayer', { roomId: res.roomId, seed: res.seed, joinToken: res.joinToken });
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 md:p-10 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pointer-events-auto overflow-y-auto">
      {/* Subtle left-side contrast gradient over live 3D ocean scene so right 60% stays pure sunlit ocean & raft */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(6,22,36,0.84) 0%, rgba(6,22,36,0.52) 38%, rgba(6,22,36,0.06) 72%, rgba(6,22,36,0.18) 100%)',
        }}
      />

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 flex items-center py-1 sm:py-2">
        {subView === 'home' && (
          <div className="w-full max-w-[430px] pointer-events-auto flex flex-col gap-2.5 sm:gap-4 [@media(max-height:460px)]:gap-2">
            <div className="[@media(max-height:460px)]:origin-left [@media(max-height:460px)]:scale-[0.84] [@media(max-height:460px)]:-mb-2">
              <OceanCraftLogo />
              <div className="mt-0.5 pl-1 text-[10px] sm:text-xs font-semibold tracking-[0.18em] uppercase text-[#e6b86a]">
                MADE BY ANIKET MUKHERJEE | GAME DEVELOPER
              </div>
            </div>

            {/* Sailor Profile Callsign */}
            <div className="flex items-center gap-3 bg-[#0a1e30]/90 border border-[#d4a359]/35 rounded-lg px-3.5 py-1.5 sm:py-2 [@media(max-height:460px)]:py-1">
              <Compass className="w-4 h-4 text-[#e6b86a] shrink-0" />
              <label className="text-xs text-[#9cb8cc] whitespace-nowrap">Captain</label>
              <input
                type="text"
                value={playerName}
                maxLength={20}
                onChange={(e) => onPlayerNameChange(e.target.value)}
                className="flex-1 bg-transparent text-sm font-semibold text-[#f8f1e3] focus:outline-none"
                placeholder="Enter callsign"
              />
            </div>

            {/* Primary Mode Buttons */}
            <div className="flex flex-col gap-2 [@media(max-height:460px)]:gap-1.5">
              {hasSave && (
                <button
                  onClick={onContinueSave}
                  className="w-full flex items-center justify-between px-4 sm:px-5 py-2.5 sm:py-3.5 [@media(max-height:460px)]:py-1.5 rounded-lg bg-[#d49b42] hover:bg-[#e2aa50] text-[#111c26] font-bold text-sm transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <RotateCcw className="w-4 h-4" />
                    Continue Survival Voyage
                  </span>
                  <span className="text-xs font-semibold opacity-80">Resume Save</span>
                </button>
              )}

              <button
                onClick={() => onStartMode('survival')}
                className={`w-full flex items-center justify-between px-4 sm:px-5 py-2.5 sm:py-3.5 [@media(max-height:460px)]:py-1.5 rounded-lg font-bold text-sm transition-colors cursor-pointer ${
                  hasSave
                    ? 'bg-[#0e2a42]/92 hover:bg-[#153a5a] text-[#f5efe2] border border-[#d4a359]/40'
                    : 'bg-[#d49b42] hover:bg-[#e2aa50] text-[#111c26]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Play className="w-4 h-4 fill-current" />
                  Play Survival
                </span>
                <span className="text-xs opacity-75">2×2 Raft · 500 Bosses</span>
              </button>

              <button
                onClick={() => setSubView('multiplayer')}
                className="w-full flex items-center justify-between px-4 sm:px-5 py-2.5 sm:py-3.5 [@media(max-height:460px)]:py-1.5 rounded-lg bg-[#0d273d]/92 hover:bg-[#143754] text-[#f5efe2] border border-[#48cae4]/35 font-semibold text-sm transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <Globe className="w-4 h-4 text-[#48cae4]" />
                  Multiplayer
                </span>
                <span className="text-xs text-[#9cb8cc]">Public & Private Rooms</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onStartMode('sandbox')}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 sm:py-3 [@media(max-height:460px)]:py-1.5 rounded-lg bg-[#0d273d]/92 hover:bg-[#143754] text-[#f5efe2] border border-[#d4a359]/30 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Hammer className="w-4 h-4 text-[#e6b86a]" />
                  Sandbox
                </button>
                <button
                  onClick={() => onStartMode('tdm')}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 sm:py-3 [@media(max-height:460px)]:py-1.5 rounded-lg bg-[#2b171c]/92 hover:bg-[#3d2027] text-[#f5efe2] border border-[#e06458]/40 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Crosshair className="w-4 h-4 text-[#ef7a6f]" />
                  5v5 TDM
                </button>
              </div>
            </div>

            {/* Utility Navigation Row */}
            <div className="flex items-center gap-3 sm:gap-4 pt-0.5 text-xs sm:text-sm text-[#c7dae8] whitespace-nowrap">
              <button
                onClick={() => setSubView('settings')}
                className="flex items-center gap-1.5 hover:text-[#f4c063] transition-colors cursor-pointer py-1"
              >
                <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Settings
              </button>
              <span className="opacity-30">·</span>
              <button
                onClick={() => setSubView('sounds')}
                className="flex items-center gap-1.5 text-[#ffd166] hover:text-[#ffe399] transition-colors cursor-pointer py-1"
              >
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Sounds
              </button>
              <span className="opacity-30">·</span>
              <button
                onClick={() => setSubView('controls')}
                className="flex items-center gap-1.5 hover:text-[#f4c063] transition-colors cursor-pointer py-1"
              >
                <Gamepad2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Controls
              </button>
              <span className="opacity-30">·</span>
              <button
                onClick={() => setSubView('credits')}
                className="flex items-center gap-1.5 hover:text-[#f4c063] transition-colors cursor-pointer py-1"
              >
                <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Credits
              </button>
            </div>
          </div>
        )}

        {/* MULTIPLAYER LOBBY SCREEN */}
        {subView === 'multiplayer' && (
          <div className="w-full max-w-[780px] max-h-[82vh] flex flex-col bg-[#081b2c]/95 border border-[#d4a359]/40 rounded-xl overflow-hidden pointer-events-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <Globe className="w-5 h-5 text-[#48cae4]" />
                <h2 className="font-display text-xl font-bold text-[#f6efe2]">Multiplayer Oceans</h2>
              </div>
              <button
                onClick={() => setSubView('home')}
                className="p-2 rounded-lg hover:bg-white/10 text-[#b7cde0] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 px-6 py-3 border-b border-white/10 bg-[#061421]/70 flex-wrap">
              <div className="flex items-center gap-1 p-1 bg-[#0b2338] rounded-lg">
                {(['public', 'create', 'join'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setMpTab(tab)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mpTab === tab ? 'bg-[#d49b42] text-[#111c26]' : 'text-[#b7cde0] hover:text-white'
                    }`}
                  >
                    {tab === 'public' ? 'Public Lobbies (25)' : tab === 'create' ? 'Create Private Room' : 'Join by Code'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleQuickJoin('survival')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1d7099] hover:bg-[#2485b5] text-white text-xs font-semibold cursor-pointer"
                >
                  Quick Join Survival
                </button>
                <button
                  onClick={refreshLobbies}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-[#dbe9f5] cursor-pointer"
                  aria-label="Refresh lobbies"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingLobbies ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Global Cloud Multiplayer Auth Bar (hidden inside CrazyGames iframe to avoid external OAuth popups) */}
            {!hideExternalAuth && (
              <div className="px-6 py-2.5 border-b border-white/10 bg-[#0b2338]/90 flex flex-wrap items-center justify-between gap-2 text-xs">
                {cloudUser ? (
                  <>
                    <div className="text-[#cde6f5] flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-[#52b788]">Cloud Multiplayer Active</span>
                      <span className="opacity-35">·</span>
                      <span className="truncate text-[#f5efe2]">{cloudUser.displayName || 'Captain'}</span>
                    </div>
                    <button
                      onClick={handleGoogleSignOut}
                      disabled={authBusy}
                      className="flex items-center gap-1.5 px-3 py-1 rounded bg-white/10 hover:bg-white/15 text-[#dbe9f5] cursor-pointer disabled:opacity-50"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </>
                ) : (
                  <>
                    <div className="text-[#b7cde0]">
                      Sign in with Google for <span className="text-[#ffd166] font-semibold">Global Cloud Multiplayer</span> (works on mobile & desktop).
                    </div>
                    <button
                      onClick={handleGoogleSignIn}
                      disabled={authBusy}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold cursor-pointer disabled:opacity-50"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      {authBusy ? 'Signing In...' : 'Sign in with Google'}
                    </button>
                  </>
                )}
              </div>
            )}

            {mpError && (
              <div className="mx-6 mt-3 px-4 py-2.5 rounded-lg bg-[#591c1c] border border-[#e05252]/50 text-xs text-[#ffd6d6] flex flex-wrap items-center justify-between gap-2">
                <span>{mpError}</span>
                {unauthorizedHost && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(unauthorizedHost);
                      setCopiedDomain(true);
                      setTimeout(() => setCopiedDomain(false), 1800);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer shrink-0"
                  >
                    {copiedDomain ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedDomain ? 'Copied Domain' : `Copy ${unauthorizedHost}`}
                  </button>
                )}
              </div>
            )}

            {invitedLobbyId && mpTab === 'public' && (
              <div className="mx-6 mt-3 px-4 py-2.5 rounded-lg bg-[#0f344d] border border-[#48cae4]/45 text-xs text-[#d6f3ff] flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#48cae4]" />
                  Invited to public lobby <strong className="text-white">{invitedLobbyId}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const lb = lobbies.find((l) => l.id === invitedLobbyId);
                    onStartMode('multiplayer', { roomId: invitedLobbyId, seed: lb?.seed });
                  }}
                  className="px-3 py-1 rounded bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold cursor-pointer"
                >
                  Board Invited Lobby
                </button>
              </div>
            )}

            <div className="p-6 overflow-y-auto flex-1">
              {mpTab === 'public' && (
                <div className="space-y-2">
                  <div className="text-xs text-[#9cb8cc] mb-3">
                    Active network:{' '}
                    <span className="font-semibold text-[#f5efe2]">
                      {cloudUser ? 'Global Cloud Lobbies (Google Sign-In)' : 'Guest Server Lobbies (Sign in with Google for Global Cloud)'}
                    </span>{' '}
                    · 25 public lobbies · up to 50 Survival/Sandbox &amp; 20 TDM slots · real live counts only.
                  </div>
                  {lobbies.map((lb) => (
                    <div
                      key={lb.id}
                      className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg bg-[#0d273d]/85 border border-white/10 hover:border-[#d4a359]/40 transition-colors"
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#f5efe2]">{lb.name}</div>
                        <div className="text-xs text-[#9cb8cc]">
                          Mode: {lb.mode.toUpperCase()} · Seed {lb.seed} · {lb.allowPvp ? 'PvP On' : 'Co-op'}
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-mono-num text-xs text-[#d6e8f2] flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-[#48cae4]" />
                          {lb.players}/{lb.maxPlayers}
                        </span>
                        <button
                          onClick={() => onStartMode('multiplayer', { roomId: lb.id, seed: lb.seed })}
                          className="px-4 py-1.5 rounded-md bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] text-xs font-bold cursor-pointer"
                        >
                          Board
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {mpTab === 'create' && (
                <div className="max-w-md space-y-4">
                  <div>
                    <label className="block text-xs text-[#9cb8cc] mb-1">Room Name</label>
                    <input
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d273d] border border-white/15 text-sm text-white focus:outline-none focus:border-[#d4a359]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#9cb8cc] mb-1">Game Mode</label>
                      <select
                        value={roomMode}
                        onChange={(e) => setRoomMode(e.target.value as 'survival' | 'sandbox' | 'tdm')}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#0d273d] border border-white/15 text-sm text-white"
                      >
                        <option value="survival">Survival Co-op</option>
                        <option value="sandbox">Shared Sandbox</option>
                        <option value="tdm">Team Deathmatch</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-[#9cb8cc] mb-1">Max Players (2–50)</label>
                      <input
                        type="number"
                        min={2}
                        max={50}
                        value={roomMax}
                        onChange={(e) => setRoomMax(Number(e.target.value))}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#0d273d] border border-white/15 text-sm text-white font-mono-num"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#9cb8cc] mb-1">Optional Password</label>
                    <input
                      type="password"
                      value={roomPass}
                      onChange={(e) => setRoomPass(e.target.value)}
                      placeholder="Leave blank for code-only invite"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d273d] border border-white/15 text-sm text-white"
                    />
                  </div>
                  <label className="flex items-center gap-2.5 text-sm text-[#dbe9f5] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={roomPvp}
                      onChange={(e) => setRoomPvp(e.target.checked)}
                      className="accent-[#d49b42]"
                    />
                    Enable PvP combat inside this private room
                  </label>
                  <button
                    onClick={handleCreatePrivate}
                    className="flex items-center gap-2 px-5 py-3 rounded-lg bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold text-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Create Private Room & Generate Code
                  </button>
                </div>
              )}

              {mpTab === 'join' && (
                <div className="max-w-md space-y-4">
                  {joinCode.length === 6 && !cloudUser && !hideExternalAuth && (
                    <div className="px-3.5 py-2.5 rounded-lg bg-[#0f344d] border border-[#ffd166]/45 text-xs text-[#f6e8c8] space-y-2">
                      <div>
                        Invited to Private Room <strong className="font-mono-num text-[#ffd166]">{joinCode}</strong>. Sign in with Google first so you connect to your friend&apos;s Global Cloud room!
                      </div>
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={authBusy}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold cursor-pointer disabled:opacity-50"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        {authBusy ? 'Signing In...' : 'Sign in with Google'}
                      </button>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs text-[#9cb8cc] mb-1">6-Character Invitation Code</label>
                    <input
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="e.g. K7M4PX"
                      maxLength={8}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d273d] border border-white/15 text-base font-mono-num tracking-widest uppercase text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9cb8cc] mb-1">Password (if required)</label>
                    <input
                      type="password"
                      value={joinPass}
                      onChange={(e) => setJoinPass(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0d273d] border border-white/15 text-sm text-white"
                    />
                  </div>
                  <button
                    onClick={handleJoinByCode}
                    className="flex items-center gap-2 px-5 py-3 rounded-lg bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold text-sm cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" />
                    Join Private Raft
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SETTINGS PANEL */}
        {subView === 'settings' && (
          <div className="w-full max-w-[660px] max-h-[82vh] flex flex-col bg-[#081b2c]/95 border border-[#d4a359]/40 rounded-xl overflow-hidden pointer-events-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <h2 className="font-display text-xl font-bold text-[#f6efe2]">Game Settings</h2>
              <button onClick={() => setSubView('home')} className="p-2 hover:bg-white/10 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#9cb8cc] mb-1.5">Graphics Preset</label>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-[#0d273d] rounded-lg">
                    {(['low', 'medium', 'high', 'ultra'] as const).map((p) => (
                      <button
                        key={p}
                        onClick={() => onUpdateSettings({ ...settings, graphicsPreset: p })}
                        className={`py-1.5 text-xs font-semibold rounded capitalize cursor-pointer ${
                          settings.graphicsPreset === p ? 'bg-[#d49b42] text-[#111c26]' : 'text-[#b7cde0]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="flex justify-between text-xs text-[#9cb8cc] mb-1.5">
                    <span>Chunk Render Radius</span>
                    <span className="font-mono-num text-[#f4c063]">{settings.renderDistance} blocks</span>
                  </label>
                  <input
                    type="range"
                    min={80}
                    max={200}
                    step={10}
                    value={settings.renderDistance}
                    onChange={(e) => onUpdateSettings({ ...settings, renderDistance: Number(e.target.value) })}
                    className="w-full accent-[#d49b42]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                <div>
                  <label className="flex justify-between text-xs text-[#9cb8cc] mb-1">
                    <span>Master Volume</span>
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
                    <span>Music Volume</span>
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
                <div>
                  <label className="flex justify-between text-xs text-[#9cb8cc] mb-1">
                    <span>SFX Volume</span>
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
                    <span>Ambience Volume</span>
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
                    <span>Look Sensitivity</span>
                    <span className="font-mono-num">{settings.mouseSensitivity.toFixed(1)}×</span>
                  </label>
                  <input
                    type="range"
                    min={0.4}
                    max={2.4}
                    step={0.1}
                    value={settings.mouseSensitivity}
                    onChange={(e) => onUpdateSettings({ ...settings, mouseSensitivity: Number(e.target.value) })}
                    className="w-full accent-[#d49b42]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9cb8cc] mb-1.5">Touch / Mobile Controls</label>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-[#0d273d] rounded-lg">
                    {(['auto', 'on', 'off'] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => onUpdateSettings({ ...settings, mobileControlsMode: m })}
                        className={`py-1.5 text-xs font-semibold rounded capitalize cursor-pointer ${
                          settings.mobileControlsMode === m ? 'bg-[#d49b42] text-[#111c26]' : 'text-[#b7cde0]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.invertY}
                    onChange={(e) => onUpdateSettings({ ...settings, invertY: e.target.checked })}
                    className="accent-[#d49b42]"
                  />
                  Invert Look Y
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.cameraBob}
                    onChange={(e) => onUpdateSettings({ ...settings, cameraBob: e.target.checked })}
                    className="accent-[#d49b42]"
                  />
                  Camera Head-Bob
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.leftHandedMobile}
                    onChange={(e) => onUpdateSettings({ ...settings, leftHandedMobile: e.target.checked })}
                    className="accent-[#d49b42]"
                  />
                  Left-Handed Touch
                </label>
              </div>

              <SoundManagerSection {...soundApi} />
            </div>
          </div>
        )}

        {/* DEDICATED CUSTOM SOUNDS (MP3) PANEL */}
        {subView === 'sounds' && (
          <div className="w-full max-w-[700px] max-h-[84vh] flex flex-col bg-[#081b2c]/95 border border-[#d4a359]/45 rounded-xl overflow-hidden pointer-events-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Volume2 className="w-5 h-5 text-[#f4c063]" />
                <h2 className="font-display text-xl font-bold text-[#f6efe2]">Game Sounds & MP3 Studio</h2>
              </div>
              <button onClick={() => setSubView('home')} className="p-2 hover:bg-white/10 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-sm">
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
        )}

        {/* CONTROLS PANEL */}
        {subView === 'controls' && (
          <div className="w-full max-w-[640px] max-h-[82vh] flex flex-col bg-[#081b2c]/95 border border-[#d4a359]/40 rounded-xl overflow-hidden pointer-events-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <h2 className="font-display text-xl font-bold text-[#f6efe2]">Desktop & Mobile Controls</h2>
              <button onClick={() => setSubView('home')} className="p-2 hover:bg-white/10 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                ['W / A / S / D', 'Move, Swim, or Steer Raft at Helm'],
                ['Mouse / Right-Touch', 'Look Around (Click canvas for Pointer Lock)'],
                ['Left Click / Action', 'Cast Hook, Attack, Fire Weapon, or Place Build'],
                ['Right Click', 'Remove Build Piece, Rotate, or Consume Food'],
                ['Space', 'Jump, Swim Upward, or Double-Tap Fly (Sandbox)'],
                ['Shift / C', 'Sprint / Crouch & Dive Underwater'],
                ['Q / E', 'Lean Left / Lean Right'],
                ['F', 'Interact (Cook, Purify, Sail, Cannon, Recruit Crew)'],
                ['1 – 9 / Wheel', 'Select Hotbar Slot'],
                ['B / R', 'Build Piece Selector / Reload or Rotate Piece'],
                ['Tab / M', 'Inventory & Crafting / Exploration World Map'],
                ['Escape', 'Pause Menu & Release Cursor'],
              ].map(([k, desc]) => (
                <div key={k} className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#0d273d]/80 border border-white/10">
                  <span className="font-mono-num font-semibold text-[#f4c063] whitespace-nowrap">{k}</span>
                  <span className="text-[#c7dae8] text-right">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CREDITS PANEL */}
        {subView === 'credits' && (
          <div className="w-full max-w-[540px] bg-[#081b2c]/95 border border-[#d4a359]/40 rounded-xl overflow-hidden pointer-events-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <h2 className="font-display text-xl font-bold text-[#f6efe2]">Credits & Features</h2>
              <button onClick={() => setSubView('home')} className="p-2 hover:bg-white/10 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-sm text-[#c7dae8] leading-relaxed">
              <div className="pb-3 border-b border-[#d4a359]/30">
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#9cb8cc]">Creator & Lead Developer</div>
                <div className="font-display text-lg font-bold tracking-wide text-[#ffd166] mt-0.5">
                  MADE BY ANIKET MUKHERJEE | GAME DEVELOPER
                </div>
              </div>
              <p className="font-semibold text-[#f5efe2] flex items-center gap-2">
                <Anchor className="w-4 h-4 text-[#e6b86a]" />
                OCEANCRAFT — 3D Ocean Survival & Adventure
              </p>
              <p>
                Built with Three.js procedural Gerstner wave shaders, 200-block seeded chunk streaming, grid raft construction, grappling hook salvage physics, 10-job recruitable crew AI, dynamic pirate ship raids, a 500-entry BROBLOX Edition multi-phase Boss Compendium, Creative Sandbox, 5v5 Team Deathmatch, and real WebSocket multiplayer lobbies.
              </p>
              <p className="text-xs text-[#8eaabf]">
                Features 50 custom MP3 soundtracks, ambience loops, and combat sound effects alongside real-time 3D models and PBR textures — optimized for Desktop & Mobile Touch.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Single flat control hint line at bottom */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 sm:gap-3 pt-2 text-[11px] sm:text-xs text-[#d6e6f2]/85">
        <span className="hidden md:inline">WASD Move · Mouse Look · Left Click Hook/Attack · F Interact · B Build · Tab Inventory · Esc Pause</span>
        <span className="md:hidden">Virtual Joystick · Touch Drag Look · Tap Buttons to Hook, Build & Fight</span>
        <span className="font-semibold tracking-[0.12em] uppercase text-[#e6b86a]">
          MADE BY ANIKET MUKHERJEE | GAME DEVELOPER
        </span>
      </div>
    </div>
  );
}
