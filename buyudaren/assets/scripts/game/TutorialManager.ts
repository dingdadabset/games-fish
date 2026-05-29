import { I18nManager } from '../i18n/I18nManager';

export type TutorialStep = 'idle' | 'aim' | 'fire' | 'level' | 'catch' | 'complete';

export interface TutorialManagerCallbacks {
  setHint: (msg: string) => void;
  addReward: (coins: number) => void;
  patchSave: (patch: object) => void;
  trackAnalytics: (event: string, data: object) => void;
  showFloatingText: (text: string) => void;
}

export class TutorialManager {
  private step: TutorialStep = 'idle';
  private stepTime = 0;
  private aimMoved = false;
  private callbacks: TutorialManagerCallbacks;

  constructor(callbacks: TutorialManagerCallbacks) {
    this.callbacks = callbacks;
  }

  start(gameMode: string, tutorialCompleted: boolean): void {
    if (gameMode !== 'single' || tutorialCompleted) {
      this.step = 'idle';
      return;
    }
    this.step = 'aim';
    this.stepTime = 0;
    this.aimMoved = false;
    this.callbacks.setHint(I18nManager.t('tutorial.step1'));
  }

  update(dt: number): void {
    if (this.step === 'idle' || this.step === 'complete') {
      return;
    }
    this.stepTime += dt;
    if (this.step === 'aim' && (this.aimMoved || this.stepTime >= 8)) {
      this.advance('fire');
      return;
    }
    if (this.step === 'level' && this.stepTime >= 10) {
      this.advance('catch');
    }
  }

  onAimMoved(): void {
    if (this.step !== 'aim') {
      return;
    }
    this.aimMoved = true;
  }

  onFire(): void {
    if (this.step === 'fire') {
      this.advance('level');
    }
  }

  onLevelChanged(level: number): void {
    if (this.step === 'level' && level >= 2) {
      this.advance('catch');
    }
  }

  onCapture(): void {
    if (this.step !== 'catch') {
      return;
    }
    this.step = 'complete';
    this.callbacks.addReward(80);
    this.callbacks.showFloatingText(I18nManager.t('tutorial.reward', { coins: '80' }));
    this.callbacks.patchSave({
      tutorialCompleted: true,
      tutorialRewardClaimed: true,
      firstBattleCompleted: true,
    });
    this.callbacks.trackAnalytics('tutorial_completed', { reward: 80 });
    this.callbacks.setHint(I18nManager.t('tutorial.complete'));
  }

  isActive(): boolean {
    return this.step !== 'idle' && this.step !== 'complete';
  }

  isComplete(): boolean {
    return this.step === 'complete';
  }

  getStep(): TutorialStep {
    return this.step;
  }

  private advance(nextStep: TutorialStep): void {
    this.step = nextStep;
    this.stepTime = 0;
    if (nextStep === 'fire') {
      this.callbacks.setHint(I18nManager.t('tutorial.step2'));
    } else if (nextStep === 'level') {
      this.callbacks.setHint(I18nManager.t('tutorial.step3'));
    } else if (nextStep === 'catch') {
      this.callbacks.setHint(I18nManager.t('tutorial.step4'));
    }
  }
}
