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
    this.callbacks.setHint('新手引导 1/4：拖动或移动鼠标瞄准小鱼。');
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
    this.callbacks.showFloatingText('新手奖励 +80');
    this.callbacks.patchSave({
      tutorialCompleted: true,
      tutorialRewardClaimed: true,
      firstBattleCompleted: true,
    });
    this.callbacks.trackAnalytics('tutorial_completed', { reward: 80 });
    this.callbacks.setHint('新手引导完成，奖励已发放，开始自由捕鱼吧！');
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
      this.callbacks.setHint('新手引导 2/4：按住发射，金币会按炮台消耗扣除。');
    } else if (nextStep === 'level') {
      this.callbacks.setHint('新手引导 3/4：点击箭头或滚轮切换到 2x 炮台。');
    } else if (nextStep === 'catch') {
      this.callbacks.setHint('新手引导 4/4：继续命中鱼，捕获后获得金币并蓄能狂热。');
    }
  }
}
