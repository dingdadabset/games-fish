import { CannonLevelConfig, FishConfig } from '../data/types';

export class ScoreSystem {
  score = 0;
  coins = 120;
  combo = 0;

  private comboTimer = 0;
  private feverCharge = 0;
  private feverTime = 0;
  private rewardBoostTime = 0;
  private rewardBoostMultiplier = 1;

  private readonly feverThreshold = 100;
  private readonly feverDuration = 8;

  reset(): void {
    this.score = 0;
    this.coins = 120;
    this.resetTransientState();
  }

  resetTransientState(): void {
    this.combo = 0;
    this.comboTimer = 0;
    this.feverCharge = 0;
    this.feverTime = 0;
    this.rewardBoostTime = 0;
    this.rewardBoostMultiplier = 1;
  }

  setEconomy(score: number, coins: number): void {
    this.score = Math.max(0, Math.floor(score));
    this.coins = Math.max(0, Math.floor(coins));
  }

  tick(dt: number): void {
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer === 0) {
      this.combo = 0;
    }

    if (this.feverTime > 0) {
      this.feverTime = Math.max(0, this.feverTime - dt);
      if (this.feverTime === 0) {
        this.feverCharge = 0;
      }
    }

    if (this.rewardBoostTime > 0) {
      this.rewardBoostTime = Math.max(0, this.rewardBoostTime - dt);
      if (this.rewardBoostTime === 0) {
        this.rewardBoostMultiplier = 1;
      }
    }
  }

  canFire(config: CannonLevelConfig): boolean {
    return this.coins >= this.getFireCost(config);
  }

  getFireCost(config: CannonLevelConfig): number {
    return this.isFeverActive() ? Math.max(0, config.fireCost - 1) : config.fireCost;
  }

  getCooldownMultiplier(): number {
    return this.isFeverActive() ? 0.65 : 1;
  }

  onFire(config: CannonLevelConfig): void {
    this.coins -= this.getFireCost(config);
  }

  onCatch(fish: FishConfig, cannon: CannonLevelConfig): number {
    const multiplier = this.getRewardMultiplier();
    const reward = Math.round(fish.coinReward * cannon.level * multiplier);
    const gainedScore = Math.round(fish.score * cannon.level * multiplier);
    this.score += gainedScore;
    this.coins += reward;
    this.combo += 1;
    this.comboTimer = 2.8;
    if (!this.isFeverActive()) {
      this.feverCharge = Math.min(this.feverThreshold, this.feverCharge + fish.score + (fish.special ? 15 : 0));
      if (this.feverCharge >= this.feverThreshold) {
        this.feverTime = this.feverDuration;
      }
    }
    return reward;
  }

  onSpecialReward(coins: number, score = 0): number {
    const multiplier = this.getRewardMultiplier();
    const coinGain = Math.round(coins * multiplier);
    const scoreGain = Math.round(score * multiplier);
    this.coins += coinGain;
    this.score += scoreGain;
    return coinGain;
  }

  breakCombo(): void {
    this.combo = 0;
    this.comboTimer = 0;
  }

  isFeverActive(): boolean {
    return this.feverTime > 0;
  }

  getRewardMultiplier(): number {
    return (this.isFeverActive() ? 2 : 1) * this.rewardBoostMultiplier;
  }

  startRewardBoost(multiplier: number, duration: number): void {
    this.rewardBoostMultiplier = Math.max(this.rewardBoostMultiplier, multiplier);
    this.rewardBoostTime = Math.max(this.rewardBoostTime, duration);
  }

  isRewardBoostActive(): boolean {
    return this.rewardBoostTime > 0;
  }

  getRewardBoostMultiplier(): number {
    return this.rewardBoostMultiplier;
  }

  getFeverRatio(): number {
    return this.isFeverActive() ? this.feverTime / this.feverDuration : this.feverCharge / this.feverThreshold;
  }
}
