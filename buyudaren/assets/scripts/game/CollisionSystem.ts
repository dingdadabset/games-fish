import { Vec3 } from 'cc';
import { FishConfig } from '../data/types';

type CatchProfile = {
  baseScale: number;
  powerScale: number;
  bonusScale: number;
  pressureCap: number;
  min: number;
  max: number;
};

export class CollisionSystem {
  private static readonly sizeProfiles: Record<FishConfig['sizeBand'], CatchProfile> = {
    tiny: { baseScale: 0.75, powerScale: 0.42, bonusScale: 0.6, pressureCap: 0.2, min: 0.16, max: 0.76 },
    small: { baseScale: 0.65, powerScale: 0.35, bonusScale: 0.55, pressureCap: 0.18, min: 0.12, max: 0.68 },
    mid: { baseScale: 0.5, powerScale: 0.28, bonusScale: 0.45, pressureCap: 0.16, min: 0.07, max: 0.5 },
    big: { baseScale: 0.38, powerScale: 0.22, bonusScale: 0.35, pressureCap: 0.14, min: 0.04, max: 0.35 },
    huge: { baseScale: 0.25, powerScale: 0.16, bonusScale: 0.25, pressureCap: 0.1, min: 0.02, max: 0.22 },
    boss: { baseScale: 0.1, powerScale: 0.075, bonusScale: 0.1, pressureCap: 0.05, min: 0.004, max: 0.08 },
  };
  private static readonly economyCatchScale = 0.62;

  static circlesOverlap(a: Vec3, aRadius: number, b: Vec3, bRadius: number): boolean {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const radius = aRadius + bRadius;
    return dx * dx + dy * dy <= radius * radius;
  }

  static clampChance(value: number, profile: CatchProfile): number {
    return Math.max(profile.min, Math.min(profile.max, value));
  }

  private static getRewardCatchScale(coinReward: number): number {
    const normalizedReward = Math.max(0, coinReward - 1);
    return 1 / (1 + Math.log1p(normalizedReward) * 0.18);
  }

  static getCatchChance(
    fish: FishConfig,
    damage: number,
    captureBonus: number,
    combo: number,
    pressure: number,
    areaFactor: number,
  ): number {
    const profile = this.sizeProfiles[fish.sizeBand];
    const hp = Math.max(1, fish.hp);
    const damageRatio = damage / hp;
    const pressureRatio = pressure / hp;
    const baseChance = fish.catchBase * profile.baseScale;
    const powerChance = profile.powerScale * (1 - Math.exp(-1.3 * damageRatio));
    const bonusChance = captureBonus * profile.bonusScale;
    const pressureChance = Math.min(profile.pressureCap, profile.pressureCap * (1 - Math.exp(-1.4 * pressureRatio)));
    const comboChance = Math.min(0.02, Math.log1p(combo) * 0.005);
    const rawChance = baseChance + powerChance + bonusChance + pressureChance + comboChance;
    const rewardCatchScale = this.getRewardCatchScale(fish.coinReward);
    const scaledChance = rawChance * areaFactor * this.economyCatchScale * rewardCatchScale;
    return this.clampChance(scaledChance, profile);
  }
}
