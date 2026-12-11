import React, { Component, useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Smartphone } from 'lucide-react';
import { GameHud } from './components/GameHud';
import { GameModals, type ActivePanel } from './components/GameModals';
import { MainMenu } from './components/MainMenu';
import { MobileControls } from './components/MobileControls';
import type { CustomSoundApi } from './components/SoundManagerSection';
import { signInWithGoogle, signOutCloud, subscribeAuth } from './firebase';
import type { SoundSlotKey } from './game/audio';
import { crazyGames, type CrazyGamesPlatformSettings } from './game/crazygames';
import { ITEMS } from './game/data';
import { OceanCraftEngine } from './game/engine';
import { hasSavedWorld, loadSettings, saveSettings } from './game/storage';
import type { ChatMessage, GameMode, GameSettings, HudSnapshot, ScreenState } from './game/types';

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#061826] text-[#f5efe2] p-6">
          <div className="max-w-md w-full bg-[#0b2338] border border-[#d4a359]/45 rounded-xl p-6 space-y-3 text-center">
            <h2 className="font-display text-xl font-bold text-[#ffd166]">Voyage Interrupted</h2>
            <p className="text-xs text-[#b7cde0] break-words">
              {this.state.error.message || 'An unexpected error occurred.'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold text-xs cursor-pointer"
            >
              Reload OCEANCRAFT
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function OceanCraftApp() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OceanCraftEngine | null>(null);

  const [screen, setScreen] = useState<ScreenState>('menu');
  const [paused, setPaused] = useState(false);
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [playerName, setPlayerName] = useState('Captain Mariner');
  const [hasSave, setHasSave] = useState(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isPortraitPhone, setIsPortraitPhone] = useState(false);
  const [dismissedPortraitHint, setDismissedPortraitHint] = useState(false);
  const [customSoundNames, setCustomSoundNames] = useState<Record<string, string>>({});
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudAuthReady, setCloudAuthReady] = useState(false);
  const [platformSettings, setPlatformSettings] = useState<CrazyGamesPlatformSettings>(() =>
    crazyGames.getSettings(),
  );
  const [adPlaying, setAdPlaying] = useState(false);
  const [canShowRewardedAd, setCanShowRewardedAd] = useState(false);
  const [crazyGamesHosted, setCrazyGamesHosted] = useState(() => crazyGames.isCrazyGamesHosted());
  const [rewardNotice, setRewardNotice] = useState<string | null>(null);

  const triggerMidgameAd = useCallback(() => {
    crazyGames.requestMidgameAd({
      onBeforeStart: () => setAdPlaying(true),
      onComplete: () => setAdPlaying(false),
    });
  }, []);

  const handleWatchRewardedAd = useCallback(() => {
    setRewardNotice(null);
    crazyGames.requestRewardedAd({
      onBeforeStart: () => setAdPlaying(true),
      onReward: () => {
        engineRef.current?.grantRewardedSupplyDrop();
        setRewardNotice('Supply Drop claimed: +150 Gold, Full Vitals & +2 Medkits!');
      },
      onError: (reason) => {
        setRewardNotice(reason);
      },
      onFinally: () => setAdPlaying(false),
    });
  }, []);

  useEffect(() => {
    const updateDeviceFlags = () => {
      if (typeof window === 'undefined') return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const coarseOnly =
        window.matchMedia?.('(pointer: coarse)').matches &&
        !window.matchMedia?.('(any-pointer: fine)').matches;
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const compactTouch = hasTouch && Math.min(w, h) < 920;
      setIsTouchDevice(Boolean(coarseOnly || compactTouch));
      setIsPortraitPhone(hasTouch && h > w && w < 640);
    };

    updateDeviceFlags();
    window.addEventListener('resize', updateDeviceFlags);
    window.addEventListener('orientationchange', updateDeviceFlags);
    hasSavedWorld().then(setHasSave);

    const unsubCg = crazyGames.subscribeSettings((next) => {
      setPlatformSettings(next);
    });
    crazyGames.init().then(() => {
      setCanShowRewardedAd(crazyGames.canShowRewardedAd());
      setCrazyGamesHosted(crazyGames.isCrazyGamesHosted());
    });

    const unsubAuth = subscribeAuth((user, ready) => {
      setCloudUser(user);
      setCloudAuthReady(ready);
      if (user?.displayName) {
        setPlayerName((prev) =>
          prev === 'Captain Mariner' ? user.displayName!.slice(0, 20) : prev,
        );
      }
    });
    return () => {
      window.removeEventListener('resize', updateDeviceFlags);
      window.removeEventListener('orientationchange', updateDeviceFlags);
      unsubCg();
      unsubAuth();
    };
  }, []);

  // Mount Three.js OceanCraftEngine once inside an isolated container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new OceanCraftEngine(mount, settings, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onChatMessage: (msg) =>
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev.slice(-49), msg];
        }),
      onPauseToggle: () => {
        setPaused((prev) => {
          const next = !prev;
          engine.setPaused(next);
          return next;
        });
      },
      onOpenPanel: (panel) => {
        if (panel === 'chat' && crazyGames.getSettings().disableChat) return;
        setActivePanel((prev) => {
          const next = prev === panel ? null : panel;
          engine.setModalOpen(next !== null);
          return next;
        });
      },
      onRequestMidgameAd: () => {
        triggerMidgameAd();
      },
    });

    engineRef.current = engine;
    const initialCg = crazyGames.getSettings();
    engine.setExternalMute(initialCg.muteAudio);
    engine.setChatDisabled(initialCg.disableChat);
    engine.loadCustomSounds().then((names) => setCustomSoundNames(names)).catch(() => {});

    const rafId = window.requestAnimationFrame(() => {
      crazyGames.notifyLoadingStop();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      crazyGames.setGameplayActive(false);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync CrazyGames platform muteAudio & active ad mute to engine
  useEffect(() => {
    engineRef.current?.setExternalMute(platformSettings.muteAudio || adPlaying);
  }, [platformSettings.muteAudio, adPlaying]);

  // Sync CrazyGames platform disableChat setting
  useEffect(() => {
    engineRef.current?.setChatDisabled(platformSettings.disableChat);
    if (platformSettings.disableChat && activePanel === 'chat') {
      setActivePanel(null);
      engineRef.current?.setModalOpen(false);
    }
  }, [platformSettings.disableChat, activePanel]);

  // Sync active ad pause lock to engine
  useEffect(() => {
    engineRef.current?.setAdPause(adPlaying);
  }, [adPlaying]);

  // CrazyGames gameplayStart / gameplayStop lifecycle tracking
  const tdmMatchOver = Boolean(hud?.mode === 'tdm' && hud?.tdm?.matchOver);
  useEffect(() => {
    const active = screen === 'playing' && !paused && !activePanel && !adPlaying && !tdmMatchOver;
    crazyGames.setGameplayActive(active);
  }, [screen, paused, activePanel, adPlaying, tdmMatchOver]);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.applySettings(next);
  }, []);

  const tryLockLandscape = useCallback(() => {
    if (!isTouchDevice) return;
    try {
      const orientation = window.screen?.orientation as (ScreenOrientation & { lock?: (mode: string) => Promise<void> }) | undefined;
      orientation?.lock?.('landscape')?.catch(() => {});
    } catch {
      // Orientation lock is best-effort on browsers that support it
    }
  }, [isTouchDevice]);

  const handleStartMode = useCallback(
    (mode: GameMode, opts?: { seed?: number; roomId?: string; joinToken?: string }) => {
      setChatMessages([]);
      setActivePanel(null);
      setPaused(false);
      setRewardNotice(null);
      setDismissedPortraitHint(false);
      setScreen('playing');
      tryLockLandscape();
      engineRef.current?.startNewGame(mode, { ...opts, playerName });
    },
    [playerName, tryLockLandscape],
  );

  const handleContinueSave = useCallback(async () => {
    setChatMessages([]);
    setActivePanel(null);
    setPaused(false);
    setRewardNotice(null);
    setDismissedPortraitHint(false);
    const ok = await engineRef.current?.loadSavedGame();
    if (ok) {
      setScreen('playing');
      tryLockLandscape();
    }
  }, [tryLockLandscape]);

  const handleReturnMenu = useCallback(() => {
    setActivePanel(null);
    setPaused(false);
    setRewardNotice(null);
    setScreen('menu');
    engineRef.current?.returnToMenu();
    hasSavedWorld().then(setHasSave);
  }, []);

  const handleSave = useCallback(async () => {
    const ok = await engineRef.current?.saveCurrentGame();
    if (ok) setHasSave(true);
  }, []);

  const handleOpenPanel = useCallback(
    (panel: ActivePanel) => {
      if (panel === 'chat' && platformSettings.disableChat) return;
      setActivePanel(panel);
      engineRef.current?.setModalOpen(panel !== null);
    },
    [platformSettings.disableChat],
  );

  const handlePause = useCallback(() => {
    setPaused(true);
    engineRef.current?.setPaused(true);
  }, []);

  const handleResume = useCallback(() => {
    setPaused(false);
    setRewardNotice(null);
    engineRef.current?.setPaused(false);
    if (!isTouchDevice) {
      engineRef.current?.requestPointerLock();
    }
  }, [isTouchDevice]);

  const soundApi: CustomSoundApi = {
    customSoundNames,
    onUploadSound: async (key: SoundSlotKey, file: File) => {
      const eng = engineRef.current;
      if (!eng) return { ok: false, error: 'Audio engine not ready.' };
      const res = await eng.uploadCustomSound(key, file);
      setCustomSoundNames(eng.getCustomSoundNames());
      return res;
    },
    onUploadSoundBatch: async (files: FileList | File[]) => {
      const eng = engineRef.current;
      if (!eng) return { matched: [], unmatched: [], failed: [] };
      const res = await eng.uploadCustomSoundBatch(files);
      setCustomSoundNames(eng.getCustomSoundNames());
      return res;
    },
    onRemoveSound: async (key: SoundSlotKey) => {
      const eng = engineRef.current;
      if (!eng) return;
      await eng.removeCustomSound(key);
      setCustomSoundNames(eng.getCustomSoundNames());
    },
    onClearSounds: async () => {
      const eng = engineRef.current;
      if (!eng) return;
      await eng.clearCustomSounds();
      setCustomSoundNames({});
    },
    onPreviewSound: (key: SoundSlotKey) => {
      engineRef.current?.previewSound(key);
    },
  };

  const showMobileControls =
    screen === 'playing' &&
    !paused &&
    !activePanel &&
    !adPlaying &&
    (settings.mobileControlsMode === 'on' || (settings.mobileControlsMode === 'auto' && isTouchDevice));

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#061826]">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {/* Title Screen Game Shell */}
      {screen === 'menu' && (
        <MainMenu
          hasSave={hasSave}
          playerName={playerName}
          onPlayerNameChange={setPlayerName}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onStartMode={handleStartMode}
          onContinueSave={handleContinueSave}
          soundApi={soundApi}
          cloudUser={cloudUser}
          cloudAuthReady={cloudAuthReady}
          onCloudSignIn={signInWithGoogle}
          onCloudSignOut={signOutCloud}
          hideExternalAuth={crazyGamesHosted}
        />
      )}

      {/* Active Gameplay HUD */}
      {screen === 'playing' && hud && (
        <GameHud
          hud={hud}
          muted={settings.muted || platformSettings.muteAudio}
          disableChat={platformSettings.disableChat}
          mobileActive={showMobileControls || isTouchDevice}
          onToggleMute={() => handleUpdateSettings({ ...settings, muted: !settings.muted })}
          onSelectSlot={(idx) => engineRef.current?.selectHotbarSlot(idx)}
          onOpenPanel={(p) => handleOpenPanel(p)}
          onPause={handlePause}
          onSave={handleSave}
          onRequestLock={() => engineRef.current?.requestPointerLock()}
          onToggleCursorLock={() => engineRef.current?.togglePointerLock()}
          onToggleFlight={() => engineRef.current?.toggleFlight()}
          onSpawnIsland={() => engineRef.current?.spawnSandboxIsland()}
          onTriggerPirate={() => engineRef.current?.triggerPirateRaid()}
          onSetWeather={(w) => engineRef.current?.setWeather(w)}
          onSetTime={(t) => engineRef.current?.setTimeOfDay(t)}
          onUndo={() => engineRef.current?.undoBuild()}
          onRedo={() => engineRef.current?.redoBuild()}
          onSetRouteHome={() => engineRef.current?.setRouteToHomeIsland()}
          onToggleHomeAutopilot={() => engineRef.current?.toggleHomeAutopilot()}
        />
      )}

      {/* Mobile Touch Controls */}
      {showMobileControls && (() => {
        const activeSlot = hud?.hotbar[hud.hotbarIndex];
        const activeItem = activeSlot ? ITEMS[activeSlot.itemId] : null;
        return (
          <MobileControls
            settings={settings}
            buildMode={Boolean(hud?.buildMode)}
            hasInteract={Boolean(hud?.interactPrompt)}
            hasGun={Boolean(activeItem?.magSize)}
            onMove={(x, y) => engineRef.current?.setMobileMove(x, y)}
            onLook={(dx, dy) => engineRef.current?.addTouchLook(dx, dy)}
            onPrimary={() => engineRef.current?.triggerPrimaryAction()}
            onSecondary={() => engineRef.current?.triggerSecondaryAction()}
            onInteract={() => engineRef.current?.triggerInteract()}
            onJump={() => engineRef.current?.triggerJump()}
            onSprintChange={(a) => engineRef.current?.setMobileSprint(a)}
            onReload={() => engineRef.current?.triggerReload()}
            onRotateBuild={() => engineRef.current?.rotateBuildPiece()}
            onOpenBuild={() => handleOpenPanel('build')}
            onSelectHook={() => engineRef.current?.selectHotbarSlot(0)}
          />
        );
      })()}

      {/* Dismissible Rotate-to-Landscape Hint on Portrait Phones */}
      {screen === 'playing' && isTouchDevice && isPortraitPhone && !dismissedPortraitHint && !adPlaying && (
        <div className="fixed inset-0 z-40 bg-[#04111c]/88 flex items-center justify-center p-5 pointer-events-auto">
          <div className="max-w-xs w-full bg-[#092033] border border-[#d4a359]/50 rounded-xl p-5 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#d49b42]/20 border border-[#d4a359]/50 mx-auto flex items-center justify-center">
              <Smartphone className="w-6 h-6 text-[#f4c063] rotate-90" />
            </div>
            <h3 className="font-display text-base font-bold text-[#f8f0dc]">Rotate for Landscape Play</h3>
            <p className="text-xs text-[#b7cde0] leading-relaxed">
              Turn your phone sideways for the clearest ocean view and full dual-thumb controls.
            </p>
            <button
              type="button"
              onClick={() => setDismissedPortraitHint(true)}
              className="w-full py-2.5 rounded-lg bg-[#d49b42] hover:bg-[#e3ab52] text-[#111c26] font-bold text-xs cursor-pointer"
            >
              Play in Portrait Anyway
            </button>
          </div>
        </div>
      )}

      {/* Interactive Modals & Pause Overlay */}
      {screen === 'playing' && hud && (
        <GameModals
          panel={activePanel}
          paused={paused}
          hud={hud}
          chatMessages={chatMessages}
          disableChat={platformSettings.disableChat}
          canWatchRewardedAd={canShowRewardedAd && hud.mode !== 'tdm'}
          onWatchRewardedAd={handleWatchRewardedAd}
          rewardNotice={rewardNotice}
          onClosePanel={() => handleOpenPanel(null)}
          onResume={handleResume}
          onSave={handleSave}
          onReturnMenu={handleReturnMenu}
          onCraft={(id) => engineRef.current?.craftRecipe(id)}
          onEquipToHotbar={(invIdx, hIdx) => engineRef.current?.equipSlotToHotbar(invIdx, hIdx)}
          onConsume={(src, idx) => engineRef.current?.useConsumableAt(src, idx)}
          onSelectBuild={(p) => engineRef.current?.selectBuildPiece(p)}
          onSelectRaftProp={(propId) => engineRef.current?.selectRaftProp(propId)}
          onSelectBaseElement={(elementId) => engineRef.current?.selectBaseElement(elementId)}
          onRotateBuild={() => engineRef.current?.rotateBuildPiece()}
          onSetRaftTheme={(t) => engineRef.current?.setRaftTheme(t)}
          onFoundCustomIsland={(name, biome) => engineRef.current?.foundCustomIsland(name, biome)}
          onExpandCustomIsland={(id) => engineRef.current?.expandCustomIsland(id)}
          onUpdateCustomIsland={(id, patch) => engineRef.current?.updateCustomIslandStyle(id, patch)}
          onAddCustomIslandStructure={(id, s) => engineRef.current?.addCustomIslandStructure(id, s)}
          onRemoveCustomIsland={(id) => engineRef.current?.removeCustomIsland(id)}
          onSailToCustomIsland={(id) => engineRef.current?.sailToCustomIsland(id)}
          onSetRouteHome={(id) => engineRef.current?.setRouteToHomeIsland(id)}
          onClearHomeRoute={() => engineRef.current?.clearHomeRoute()}
          onToggleHomeAutopilot={() => engineRef.current?.toggleHomeAutopilot()}
          onTrackRadarTarget={(target) => engineRef.current?.trackRadarTarget(target)}
          onRunRadarDeepScan={() => engineRef.current?.runRadarDeepScan()}
          onRecruitRescue={() => engineRef.current?.recruitRescueCrew()}
          onSetCrewJob={(id, job) => engineRef.current?.setCrewJob(id, job)}
          onSetCrewCommand={(id, cmd) => engineRef.current?.setCrewCommand(id, cmd)}
          onDismissCrew={(id) => engineRef.current?.dismissCrew(id)}
          onTrackBoss={(id) => engineRef.current?.trackBossOnCompass(id)}
          onSpawnBoss={(id) => engineRef.current?.spawnBossById(id, true)}
          onTriggerPirateRaid={() => engineRef.current?.triggerPirateRaid()}
          onSendChat={(text, ch) => engineRef.current?.sendChatMessage(text, ch)}
          onUpdateHostConfig={(cfg) => engineRef.current?.updateHostRoomConfig(cfg)}
          onApplyTDMLoadout={(l) => engineRef.current?.applyTDMLoadout(l)}
          onRematchTDM={() => engineRef.current?.rematchTDM()}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          soundApi={soundApi}
        />
      )}

      {/* Input-blocking veil while CrazyGames ad is playing */}
      {adPlaying && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center pointer-events-auto"
          aria-live="polite"
        >
          <div className="px-5 py-3 rounded-lg bg-[#081c2d] border border-[#d4a359]/50 text-xs font-semibold text-[#f5efe2]">
            Sponsored Break — Returning to OCEANCRAFT...
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <OceanCraftApp />
    </AppErrorBoundary>
  );
}
