export interface CrazyGamesPlatformSettings {
  muteAudio: boolean;
  disableChat: boolean;
}

interface CrazyGamesSDKGame {
  loadingStart?: () => void;
  loadingStop?: () => void;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  happytime?: () => void;
  settings?: Partial<CrazyGamesPlatformSettings>;
  addSettingsChangeListener?: (listener: (key: string, value: unknown) => void) => void;
  removeSettingsChangeListener?: (listener: (key: string, value: unknown) => void) => void;
}

interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

interface CrazyGamesSDKAd {
  requestAd?: (type: 'midgame' | 'rewarded', callbacks?: CrazyGamesAdCallbacks) => void;
  hasAdblock?: () => Promise<boolean>;
}

interface CrazyGamesSDKv3 {
  init: () => Promise<void>;
  environment?: 'crazygames' | 'local' | 'disabled' | string;
  game?: CrazyGamesSDKGame;
  ad?: CrazyGamesSDKAd;
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDKv3;
    };
  }
}

type SettingsListener = (settings: CrazyGamesPlatformSettings) => void;

const MIDGAME_COOLDOWN_MS = 120_000;

class CrazyGamesBridge {
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private sdkAvailable = false;
  private environment: string = 'disabled';
  private loadingStarted = false;
  private loadingStopped = false;
  private gameplayActive = false;
  private adPlaying = false;
  private lastMidgameAdAt = 0;

  private platformSettings: CrazyGamesPlatformSettings = {
    muteAudio: false,
    disableChat: false,
  };

  private listeners = new Set<SettingsListener>();
  private sdkSettingsHandler: ((key: string, value: unknown) => void) | null = null;

  constructor() {
    this.readQueryOverrides();
  }

  private readQueryOverrides() {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('muteAudio') === 'true') {
        this.platformSettings.muteAudio = true;
      }
      if (params.get('disableChat') === 'true') {
        this.platformSettings.disableChat = true;
      }
    } catch {
      // Ignore malformed query strings
    }
  }

  private getSdk(): CrazyGamesSDKv3 | null {
    if (typeof window === 'undefined') return null;
    return window.CrazyGames?.SDK ?? null;
  }

  private getActiveSdk(): CrazyGamesSDKv3 | null {
    const sdk = this.getSdk();
    if (!sdk || !this.initialized || !this.sdkAvailable) return null;
    const env = sdk.environment;
    if (env !== 'crazygames' && env !== 'local') return null;
    return sdk;
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const sdk = this.getSdk();
      if (!sdk || typeof sdk.init !== 'function') {
        this.initialized = true;
        this.sdkAvailable = false;
        this.environment = 'disabled';
        return;
      }

      try {
        await sdk.init();
        const env = sdk.environment || 'disabled';
        this.environment = env;
        this.sdkAvailable = env === 'crazygames' || env === 'local';
        this.initialized = true;

        // Never access sdk.game or sdk.ad when environment is 'disabled' or 'uninitialized'
        if (!this.sdkAvailable) {
          return;
        }

        // Read initial CrazyGames platform settings (muteAudio, disableChat)
        const s = sdk.game?.settings;
        if (s) {
          if (typeof s.muteAudio === 'boolean') {
            this.platformSettings.muteAudio = this.platformSettings.muteAudio || s.muteAudio;
          }
          if (typeof s.disableChat === 'boolean') {
            this.platformSettings.disableChat = this.platformSettings.disableChat || s.disableChat;
          }
        }

        // Subscribe to live setting toggles from the CrazyGames wrapper UI
        if (sdk.game?.addSettingsChangeListener) {
          this.sdkSettingsHandler = (key: string, value: unknown) => {
            if (key === 'muteAudio') {
              this.platformSettings = {
                ...this.platformSettings,
                muteAudio: Boolean(value),
              };
              this.emitSettings();
            } else if (key === 'disableChat') {
              this.platformSettings = {
                ...this.platformSettings,
                disableChat: Boolean(value),
              };
              this.emitSettings();
            }
          };
          sdk.game.addSettingsChangeListener(this.sdkSettingsHandler);
        }

        this.emitSettings();

        // Notify loading lifecycle right after init
        if (!this.loadingStarted) {
          this.loadingStarted = true;
          try {
            sdk.game?.loadingStart?.();
          } catch {
            // Safe no-op
          }
        }
        if (this.loadingStopped) {
          try {
            sdk.game?.loadingStop?.();
          } catch {
            // Safe no-op
          }
        }
        if (this.gameplayActive) {
          try {
            sdk.game?.gameplayStart?.();
          } catch {
            // Safe no-op
          }
        }
      } catch {
        this.initialized = true;
        this.sdkAvailable = false;
        this.environment = 'disabled';
      }
    })();

    return this.initPromise;
  }

  public notifyLoadingStop() {
    if (this.loadingStopped) return;
    this.loadingStopped = true;
    const sdk = this.getActiveSdk();
    if (!sdk) return;
    try {
      if (!this.loadingStarted) {
        this.loadingStarted = true;
        sdk.game?.loadingStart?.();
      }
      sdk.game?.loadingStop?.();
    } catch {
      // Safe no-op
    }
  }

  public setGameplayActive(active: boolean) {
    if (this.gameplayActive === active) return;
    this.gameplayActive = active;
    const sdk = this.getActiveSdk();
    if (!sdk) return;
    try {
      if (active) {
        sdk.game?.gameplayStart?.();
      } else {
        sdk.game?.gameplayStop?.();
      }
    } catch {
      // Safe no-op
    }
  }

  public triggerHappytime() {
    const sdk = this.getActiveSdk();
    if (!sdk) return;
    try {
      sdk.game?.happytime?.();
    } catch {
      // Safe no-op
    }
  }

  public getSettings(): CrazyGamesPlatformSettings {
    return { ...this.platformSettings };
  }

  public subscribeSettings(listener: SettingsListener): () => void {
    this.listeners.add(listener);
    listener(this.getSettings());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitSettings() {
    const snapshot = this.getSettings();
    for (const l of this.listeners) {
      l(snapshot);
    }
  }

  public isSdkAvailable(): boolean {
    return this.sdkAvailable;
  }

  public isCrazyGamesHosted(): boolean {
    if (this.environment === 'crazygames') return true;
    if (typeof window === 'undefined') return false;
    try {
      const host = window.location.hostname.toLowerCase();
      const ref = document.referrer.toLowerCase();
      return host.includes('crazygames') || ref.includes('crazygames');
    } catch {
      return false;
    }
  }

  public isAdPlaying(): boolean {
    return this.adPlaying;
  }

  public canShowRewardedAd(): boolean {
    const sdk = this.getActiveSdk();
    if (!sdk) return false;
    try {
      return Boolean(sdk.ad?.requestAd);
    } catch {
      return false;
    }
  }

  public requestMidgameAd(hooks?: {
    onBeforeStart?: () => void;
    onComplete?: () => void;
  }): boolean {
    if (this.adPlaying) return false;
    const now = Date.now();
    if (now - this.lastMidgameAdAt < MIDGAME_COOLDOWN_MS) return false;

    const sdk = this.getActiveSdk();
    if (!sdk) return false;
    let adModule: CrazyGamesSDKAd | undefined;
    try {
      adModule = sdk.ad;
    } catch {
      return false;
    }
    if (!adModule?.requestAd) {
      return false;
    }

    this.lastMidgameAdAt = now;
    this.adPlaying = true;
    const wasGameplay = this.gameplayActive;
    if (wasGameplay) this.setGameplayActive(false);
    hooks?.onBeforeStart?.();

    const finish = () => {
      if (!this.adPlaying) return;
      this.adPlaying = false;
      hooks?.onComplete?.();
    };

    try {
      adModule.requestAd('midgame', {
        adStarted: () => {
          this.adPlaying = true;
        },
        adFinished: () => finish(),
        adError: () => finish(),
      });
      return true;
    } catch {
      finish();
      return false;
    }
  }

  public requestRewardedAd(hooks: {
    onBeforeStart?: () => void;
    onReward: () => void;
    onError?: (reason: string) => void;
    onFinally?: () => void;
  }): boolean {
    if (this.adPlaying) return false;
    const sdk = this.getActiveSdk();
    let adModule: CrazyGamesSDKAd | undefined;
    if (sdk) {
      try {
        adModule = sdk.ad;
      } catch {
        adModule = undefined;
      }
    }
    if (!adModule?.requestAd) {
      hooks.onError?.('Rewarded ads are only available on CrazyGames.');
      return false;
    }

    this.adPlaying = true;
    const wasGameplay = this.gameplayActive;
    if (wasGameplay) this.setGameplayActive(false);
    hooks.onBeforeStart?.();

    let settled = false;
    const settle = (rewarded: boolean, errMsg?: string) => {
      if (settled) return;
      settled = true;
      this.adPlaying = false;
      if (rewarded) {
        hooks.onReward();
      } else {
        hooks.onError?.(errMsg || 'Ad unavailable right now. Please try again later.');
      }
      hooks.onFinally?.();
    };

    try {
      adModule.requestAd('rewarded', {
        adStarted: () => {
          this.adPlaying = true;
        },
        adFinished: () => settle(true),
        adError: (err) => {
          const msg =
            err && typeof err === 'object' && 'message' in err
              ? String((err as { message?: unknown }).message)
              : 'Ad could not be shown right now.';
          settle(false, msg);
        },
      });
      return true;
    } catch {
      settle(false, 'Ad could not be started.');
      return false;
    }
  }
}

export const crazyGames = new CrazyGamesBridge();
