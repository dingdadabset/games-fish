import { I18nManager } from '../i18n/I18nManager';

export interface BossFishRef {
  configId: string;
  sizeBand: string;
  name: string;
  id: string;
}

export interface BossPhaseConfig {
  phases: BossPhaseStep[];
}

export interface BossPhaseStep {
  id: string;
  label: string;
  hint: string;
  triggerHits: number;
  durationSeconds: number;
  speedMultiplier?: number;
  captureBonus?: number;
  materialBonus?: number;
  shieldBonusHits?: number;
  summonFishId?: string;
  summonCount?: number;
}

export interface BossManagerCallbacks {
  setHint(msg: string): void;
  showFloatingText(text: string, color?: { r: number; g: number; b: number; a: number }, position?: { x: number; y: number; z: number }): void;
  playSfx(path: string, volume?: number, priority?: string): void;
  playBgm(path: string, volume?: number): void;
  restoreBgm(): void;
  getPhaseConfig(fishConfigId: string): BossPhaseConfig | null;
}

export interface BossState {
  escapeAt: number;
  hitCount: number;
  currentPhaseId: string | null;
  weakPointUntil: number;
  weakPointHits: number;
  lastCountdownHintAt: number;
}

export class BossManager {
  private readonly bosses = new Map<string, BossState>();
  private callbacks: BossManagerCallbacks;

  constructor(callbacks: BossManagerCallbacks) {
    this.callbacks = callbacks;
  }

  initBoss(fishRef: BossFishRef, escapeSeconds: number): void {
    this.bosses.set(fishRef.id, {
      escapeAt: Date.now() + escapeSeconds * 1000,
      hitCount: 0,
      currentPhaseId: null,
      weakPointUntil: 0,
      weakPointHits: 0,
      lastCountdownHintAt: 0,
    });
  }

  registerHit(fishRef: BossFishRef): { phaseChanged: boolean; weakPointOpen: boolean; newPhaseId?: string } {
    const state = this.bosses.get(fishRef.id);
    if (!state) {
      return { phaseChanged: false, weakPointOpen: false };
    }
    state.hitCount += 1;
    const config = this.callbacks.getPhaseConfig(fishRef.configId);
    if (!config) {
      return { phaseChanged: false, weakPointOpen: false };
    }
    const phase = config.phases
      .filter((item) => state.hitCount >= item.triggerHits)
      .sort((left, right) => right.triggerHits - left.triggerHits)[0] ?? null;
    if (!phase || state.currentPhaseId === phase.id) {
      const isWeak = state.weakPointUntil > 0 && Date.now() <= state.weakPointUntil;
      if (isWeak) {
        state.weakPointHits += 1;
      }
      return { phaseChanged: false, weakPointOpen: isWeak };
    }
    state.currentPhaseId = phase.id;
    if (phase.captureBonus || phase.materialBonus) {
      state.weakPointUntil = Date.now() + phase.durationSeconds * 1000;
    }
    const isWeak = state.weakPointUntil > 0 && Date.now() <= state.weakPointUntil;
    if (isWeak) {
      state.weakPointHits += 1;
    }
    return { phaseChanged: true, weakPointOpen: isWeak, newPhaseId: phase.id };
  }

  updateEscape(fishRef: BossFishRef, now: number): { escaped: boolean; showCountdown?: string } {
    const state = this.bosses.get(fishRef.id);
    if (!state) {
      return { escaped: false };
    }
    if (state.weakPointUntil > 0 && now > state.weakPointUntil) {
      state.weakPointUntil = 0;
    }
    const remainingSeconds = Math.ceil((state.escapeAt - now) / 1000);
    if (remainingSeconds <= 0) {
      this.bosses.delete(fishRef.id);
      return { escaped: true };
    }
    const interval = remainingSeconds <= 5 ? 1000 : 8000;
    if (now - state.lastCountdownHintAt >= interval) {
      state.lastCountdownHintAt = now;
      return { escaped: false, showCountdown: I18nManager.t('boss.countdown', { name: fishRef.name, seconds: String(remainingSeconds) }) };
    }
    return { escaped: false };
  }

  isWeakPointOpen(fishId: string, now: number): boolean {
    const state = this.bosses.get(fishId);
    if (!state) {
      return false;
    }
    return state.weakPointUntil > 0 && now <= state.weakPointUntil;
  }

  getActivePhaseId(fishId: string): string | null {
    const state = this.bosses.get(fishId);
    return state?.currentPhaseId ?? null;
  }

  removeBoss(fishId: string): void {
    this.bosses.delete(fishId);
  }

  clear(): void {
    this.bosses.clear();
  }

  hasBosses(): boolean {
    return this.bosses.size > 0;
  }
}
