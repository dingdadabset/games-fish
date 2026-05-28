import {
  DifficultyPhaseConfig,
  FishConfig,
  FishTideConfig,
  RuntimeSpawn,
  SpawnTickResult,
  SpawnWaveConfig,
} from '../data/types';

type FishSpawnFilter = Pick<SpawnWaveConfig, 'fishIds' | 'families' | 'rarities' | 'sizeBands' | 'minTier' | 'maxTier'>;
type SpawnEdge = 'left' | 'right' | 'top' | 'bottom';
type SpawnRoute = Pick<RuntimeSpawn, 'startX' | 'startY' | 'endX' | 'endY' | 'facing'>;

type PendingTide = {
  tide: FishTideConfig;
  count: number;
  warningTime: number;
  warningShown: boolean;
};

export class SpawnSystem {
  private timer = 0;
  private tideCooldown = 0;
  private pendingTide: PendingTide | null = null;

  reset(): void {
    this.timer = 0;
    this.tideCooldown = 0;
    this.pendingTide = null;
  }

  tick(
    dt: number,
    difficulty: DifficultyPhaseConfig,
    waves: SpawnWaveConfig[],
    tides: FishTideConfig[],
    fish: FishConfig[],
    activeFishCount: number,
    width: number,
    height: number,
    maxActiveFish = 24,
  ): SpawnTickResult {
    this.timer -= dt;
    this.tideCooldown -= dt;

    const pendingTideResult = this.updatePendingTide(dt, difficulty, fish, activeFishCount, width, height, maxActiveFish);
    if (pendingTideResult) {
      return pendingTideResult;
    }

    if (this.timer > 0 || activeFishCount > maxActiveFish) {
      return { spawns: [] };
    }

    const tideResult = this.tryCreateTideSpawns(difficulty, tides, activeFishCount, maxActiveFish);
    if (tideResult) {
      return tideResult;
    }

    const wave = waves[Math.floor(Math.random() * waves.length)] ?? waves[0];
    const rawCount =
      Math.random() < difficulty.schoolChance
        ? this.randomInt(wave.schoolMin, wave.schoolMax)
        : 1;
    const count = this.clampSchoolCount(rawCount, wave);
    const spawns = this.createWaveSpawns(wave, count, difficulty, fish, width, height);

    this.timer = difficulty.spawnInterval * (0.85 + Math.random() * 0.25);
    return { spawns };
  }

  private tryCreateTideSpawns(
    difficulty: DifficultyPhaseConfig,
    tides: FishTideConfig[],
    activeFishCount: number,
    maxActiveFish: number,
  ): SpawnTickResult | null {
    if (this.tideCooldown > 0 || tides.length === 0) {
      return null;
    }

    const tide = tides[Math.floor(Math.random() * tides.length)] ?? tides[0];
    if (activeFishCount > tide.maxActiveFish || Math.random() >= tide.chance) {
      return null;
    }

    const availableSlots = Math.max(0, maxActiveFish + 6 - activeFishCount);
    const count = Math.min(this.randomInt(tide.countMin, tide.countMax), availableSlots);
    if (count < 4) {
      return null;
    }

    this.pendingTide = {
      tide,
      count,
      warningTime: 2,
      warningShown: true,
    };
    this.timer = difficulty.spawnInterval * 1.5;
    return {
      spawns: [],
      tideWarning: {
        id: tide.id,
        label: tide.label,
      },
    };
  }

  private updatePendingTide(
    dt: number,
    difficulty: DifficultyPhaseConfig,
    fish: FishConfig[],
    activeFishCount: number,
    width: number,
    height: number,
    maxActiveFish: number,
  ): SpawnTickResult | null {
    if (!this.pendingTide) {
      return null;
    }
    const pending = this.pendingTide;
    if (!pending.warningShown) {
      pending.warningShown = true;
      return {
        spawns: [],
        tideWarning: {
          id: pending.tide.id,
          label: pending.tide.label,
        },
      };
    }
    pending.warningTime = Math.max(0, pending.warningTime - dt);
    if (pending.warningTime > 0) {
      return { spawns: [] };
    }

    const availableSlots = Math.max(0, maxActiveFish + 6 - activeFishCount);
    const count = Math.min(pending.count, availableSlots);
    const spawns = count >= 4 ? this.createTideSpawns(pending.tide, count, difficulty, fish, width, height) : [];
    this.pendingTide = null;
    if (spawns.length < 4) {
      return { spawns: [] };
    }

    this.tideCooldown = pending.tide.cooldown;
    this.timer = difficulty.spawnInterval * 1.5;
    return {
      spawns,
      tideStarted: {
        id: pending.tide.id,
        label: pending.tide.label,
        count: spawns.length,
      },
    };
  }

  private createWaveSpawns(
    wave: SpawnWaveConfig,
    count: number,
    difficulty: DifficultyPhaseConfig,
    fish: FishConfig[],
    width: number,
    height: number,
  ): RuntimeSpawn[] {
    const spawns: RuntimeSpawn[] = [];
    const usedFishIds = new Set<string>();
    const edge = this.pickSpawnEdge();
    const laneSpacing = Math.min(54, Math.max(28, Math.min(width, height) * 0.055));

    for (let index = 0; index < count; index += 1) {
      const laneOffset = (index - (count - 1) / 2) * laneSpacing + this.randomRange(-16, 16);
      const route = this.offsetRoute(this.createSpawnRoute(width, height, edge), laneOffset, index * 12);
      const pick = this.pickFilteredFish(fish, difficulty, wave, usedFishIds);
      usedFishIds.add(pick.id);
      spawns.push({
        fishId: pick.id,
        ...route,
        delay: index * wave.gap,
      });
    }

    return spawns;
  }

  private createTideSpawns(
    tide: FishTideConfig,
    count: number,
    difficulty: DifficultyPhaseConfig,
    fish: FishConfig[],
    width: number,
    height: number,
  ): RuntimeSpawn[] {
    const spawns: RuntimeSpawn[] = [];
    const usedFishIds = new Set<string>();
    const edge = this.pickSpawnEdge();
    const laneCount = Math.max(1, tide.laneCount);
    const laneSpacing = Math.min(78, Math.max(44, Math.min(width, height) * 0.09));

    const rewardIndex = Math.max(0, Math.floor(count * 0.55));
    for (let index = 0; index < count; index += 1) {
      const laneIndex = index % laneCount;
      const rowIndex = Math.floor(index / laneCount);
      const laneCenter = laneIndex - (laneCount - 1) / 2;
      const laneJitter = tide.formation === 'staggered' ? this.randomRange(-18, 18) : 0;
      const fanSpread = tide.formation === 'fan' ? laneCenter * 18 : 0;
      const route = this.offsetRoute(
        this.createSpawnRoute(width, height, edge),
        laneCenter * laneSpacing + laneJitter + fanSpread,
        rowIndex * 24 + Math.abs(fanSpread) * 0.45,
      );
      const pick = index === rewardIndex
        ? this.pickTideRewardFish(fish, difficulty, tide, usedFishIds)
        : this.pickFilteredFish(fish, difficulty, tide, usedFishIds);
      usedFishIds.add(pick.id);
      spawns.push({
        fishId: pick.id,
        ...route,
        delay: index * tide.gap,
        tideId: tide.id,
      });
    }

    return spawns;
  }

  private pickSpawnEdge(): SpawnEdge {
    const roll = Math.random();
    if (roll < 0.34) {
      return 'left';
    }
    if (roll < 0.68) {
      return 'right';
    }
    return roll < 0.84 ? 'top' : 'bottom';
  }

  private createSpawnRoute(width: number, height: number, edge: SpawnEdge): SpawnRoute {
    const outerX = width * 0.72;
    const outerY = height * 0.72;
    const playableX = width * 0.38;
    const playableY = height * 0.2;
    let startX = 0;
    let startY = 0;
    let endX = 0;
    let endY = 0;

    if (edge === 'left' || edge === 'right') {
      const sign = edge === 'left' ? 1 : -1;
      startX = -sign * outerX;
      endX = sign * outerX;
      startY = this.randomRange(-height * 0.28, height * 0.1);
      endY = startY + this.randomRange(-height * 0.24, height * 0.24);
    } else {
      const sign = edge === 'bottom' ? 1 : -1;
      const drift = (Math.random() > 0.5 ? 1 : -1) * this.randomRange(width * 0.26, width * 0.52);
      startY = -sign * outerY;
      endY = sign * outerY;
      startX = this.randomRange(-playableX, playableX);
      endX = Math.max(-outerX, Math.min(outerX, startX + drift));
    }

    startY = Math.max(-outerY, Math.min(outerY, startY));
    endY = Math.max(-outerY, Math.min(outerY, endY));
    if (Math.abs(endY) < playableY && (edge === 'top' || edge === 'bottom')) {
      endY = edge === 'top' ? -outerY : outerY;
    }
    return {
      startX,
      startY,
      endX,
      endY,
      facing: endX >= startX ? 1 : -1,
    };
  }

  private offsetRoute(route: SpawnRoute, laneOffset: number, rowOffset: number): SpawnRoute {
    const dx = route.endX - route.startX;
    const dy = route.endY - route.startY;
    const length = Math.max(1, Math.hypot(dx, dy));
    const unitX = dx / length;
    const unitY = dy / length;
    const normalX = -unitY;
    const normalY = unitX;
    const startX = route.startX + normalX * laneOffset - unitX * rowOffset;
    const startY = route.startY + normalY * laneOffset - unitY * rowOffset;
    const endX = route.endX + normalX * laneOffset + unitX * rowOffset * 0.35;
    const endY = route.endY + normalY * laneOffset + unitY * rowOffset * 0.35;
    return {
      startX,
      startY,
      endX,
      endY,
      facing: endX >= startX ? 1 : -1,
    };
  }

  private pickTideRewardFish(
    fish: FishConfig[],
    difficulty: DifficultyPhaseConfig,
    filter: FishSpawnFilter,
    usedFishIds: Set<string>,
  ): FishConfig {
    const pool = this.filterFishPool(fish, difficulty, filter).filter((entry) => !usedFishIds.has(entry.id));
    const rewardPool = pool.filter((entry) => entry.special || entry.rarity === 'rare' || entry.rarity === 'elite' || entry.rarity === 'legend');
    if (rewardPool.length > 0) {
      return this.pickFish(rewardPool, difficulty.rareFishWeight * 1.35);
    }
    const phaseRewardPool = fish.filter((entry) =>
      difficulty.phase >= entry.minPhase &&
      difficulty.phase <= entry.maxPhase &&
      entry.sizeBand !== 'huge' &&
      entry.sizeBand !== 'boss' &&
      (entry.special || entry.rarity === 'rare' || entry.rarity === 'elite' || entry.rarity === 'legend') &&
      !usedFishIds.has(entry.id),
    );
    return phaseRewardPool.length > 0
      ? this.pickFish(phaseRewardPool, difficulty.rareFishWeight * 1.35)
      : this.pickFilteredFish(fish, difficulty, filter, usedFishIds);
  }

  private pickFilteredFish(
    fish: FishConfig[],
    difficulty: DifficultyPhaseConfig,
    filter: FishSpawnFilter,
    usedFishIds: Set<string>,
  ): FishConfig {
    const pool = this.filterFishPool(fish, difficulty, filter);
    const phasePool = fish.filter((entry) => difficulty.phase >= entry.minPhase && difficulty.phase <= entry.maxPhase);
    const sourcePool = pool.length > 0 ? pool : phasePool.length > 0 ? phasePool : fish;
    const variedPool = sourcePool.filter((entry) => !usedFishIds.has(entry.id));
    return this.pickFish(variedPool.length > 0 ? variedPool : sourcePool, difficulty.rareFishWeight);
  }

  private filterFishPool(fish: FishConfig[], difficulty: DifficultyPhaseConfig, filter: FishSpawnFilter): FishConfig[] {
    return fish.filter((entry) => {
      if (difficulty.phase < entry.minPhase || difficulty.phase > entry.maxPhase) {
        return false;
      }
      if (filter.fishIds && filter.fishIds.length > 0 && filter.fishIds.indexOf(entry.id) < 0) {
        return false;
      }
      if (filter.families && filter.families.length > 0 && filter.families.indexOf(entry.family) < 0) {
        return false;
      }
      if (filter.rarities && filter.rarities.length > 0 && filter.rarities.indexOf(entry.rarity) < 0) {
        return false;
      }
      if (filter.sizeBands && filter.sizeBands.length > 0 && filter.sizeBands.indexOf(entry.sizeBand) < 0) {
        return false;
      }
      if (filter.minTier !== undefined && entry.tier < filter.minTier) {
        return false;
      }
      if (filter.maxTier !== undefined && entry.tier > filter.maxTier) {
        return false;
      }
      return true;
    });
  }

  private clampSchoolCount(count: number, wave: SpawnWaveConfig): number {
    const sizeBands = wave.sizeBands ?? [];
    if (sizeBands.includes('boss') || sizeBands.includes('huge')) {
      return 1;
    }
    if (sizeBands.includes('big')) {
      return Math.min(count, 2);
    }
    return count;
  }

  private pickFish(pool: FishConfig[], rareFishWeight: number): FishConfig {
    const rarityWeight: Record<FishConfig['rarity'], number> = {
      common: 1,
      uncommon: 1.08,
      rare: rareFishWeight,
      elite: rareFishWeight * 1.12,
      legend: rareFishWeight * 1.24,
    };
    const weighted = pool.map((item) => ({
      item,
      weight: item.spawnWeight * (rarityWeight[item.rarity] ?? 1),
    }));
    const total = weighted.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * total;
    for (const entry of weighted) {
      roll -= entry.weight;
      if (roll <= 0) {
        return entry.item;
      }
    }
    return weighted[weighted.length - 1].item;
  }

  private randomRange(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }

  private randomInt(min: number, max: number): number {
    return Math.floor(min + Math.random() * (max - min + 1));
  }
}
