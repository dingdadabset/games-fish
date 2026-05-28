import { JsonAsset, SpriteFrame, Texture2D, resources } from 'cc';
import {
  AchievementConfig,
  ActivityConfig,
  BossPhaseConfig,
  CannonArchetypeConfig,
  CannonLevelConfig,
  CannonSkillConfig,
  CannonUnlockConfig,
  ChallengeConfig,
  CannonSkinConfig,
  CannonStarConfig,
  DifficultyPhaseConfig,
  EconomyConfig,
  EffectConfig,
  FeatureFlagsConfig,
  FishConfig,
  FishSetConfig,
  FishSkeletonConfig,
  FishTideConfig,
  MapEcosystemConfig,
  SceneThemeConfig,
  SequenceClipConfig,
  SpawnWaveConfig,
  SpecialComboConfig,
  UIConfig,
} from './types';

export interface LoadedSequenceClip {
  config: SequenceClipConfig;
  frames: SpriteFrame[];
}

export interface FishSkeletonAssets {
  config: FishSkeletonConfig;
  body?: SpriteFrame;
  head?: SpriteFrame;
  tail?: SpriteFrame;
  topFin?: SpriteFrame;
  bottomFin?: SpriteFrame;
  sideFin?: SpriteFrame;
}

export interface FishVisualAssets {
  mode: 'missing' | 'sprite';
  swim?: LoadedSequenceClip;
  hit?: LoadedSequenceClip;
  die?: LoadedSequenceClip;
  shadow?: SpriteFrame;
  skeleton?: FishSkeletonAssets;
}

export class ConfigService {
  private static loaded = false;
  private static fish: FishConfig[] = [];
  private static fishById = new Map<string, FishConfig>();
  private static cannon: CannonLevelConfig[] = [];
  private static difficulty: DifficultyPhaseConfig[] = [];
  private static spawnWaves: SpawnWaveConfig[] = [];
  private static fishTides: FishTideConfig[] = [];
  private static effects: EffectConfig[] = [];
  private static ui: UIConfig | null = null;
  private static sceneThemes: SceneThemeConfig[] = [];
  private static activities: ActivityConfig[] = [];
  private static economy: EconomyConfig | null = null;
  private static cannonStars: CannonStarConfig[] = [];
  private static cannonSkins: CannonSkinConfig[] = [];
  private static cannonSkills: CannonSkillConfig[] = [];
  private static cannonUnlocks: CannonUnlockConfig[] = [];
  private static cannonArchetypes: CannonArchetypeConfig[] = [];
  private static achievements: AchievementConfig[] = [];
  private static fishSets: FishSetConfig[] = [];
  private static challenges: ChallengeConfig[] = [];
  private static mapEcosystems: MapEcosystemConfig[] = [];
  private static bossPhases: BossPhaseConfig[] = [];
  private static specialCombos: SpecialComboConfig[] = [];
  private static featureFlags: FeatureFlagsConfig = {
    cannonStars: true,
    cannonSkins: true,
    cannonSkills: true,
    fishSetRewards: true,
    activityCenter: true,
    multiplayerSeason: true,
    analyticsDashboard: true,
    remoteConfig: false,
  };
  private static fishVisualAssets = new Map<string, FishVisualAssets>();
  private static fishVisualPromises = new Map<string, Promise<FishVisualAssets>>();

  private static loadJson<T>(path: string): Promise<T> {
    return new Promise((resolve, reject) => {
      resources.load(path, JsonAsset, (error, asset) => {
        if (error || !asset) {
          reject(error ?? new Error(`Missing JSON asset: ${path}`));
          return;
        }
        resolve(asset.json as T);
      });
    });
  }

  static async loadAll(): Promise<void> {
    if (this.loaded) {
      return;
    }

    const [fish, cannon, difficulty, spawnWaves, fishTides, effects, ui, sceneThemes, activities, economy, cannonStars, cannonSkins, cannonSkills, cannonUnlocks, fishSets, featureFlags] = await Promise.all([
      this.loadJson<FishConfig[]>('config/fish'),
      this.loadJson<CannonLevelConfig[]>('config/cannon'),
      this.loadJson<DifficultyPhaseConfig[]>('config/difficulty'),
      this.loadJson<SpawnWaveConfig[]>('config/spawn_waves'),
      this.loadJson<FishTideConfig[]>('config/fish_tides'),
      this.loadJson<EffectConfig[]>('config/effects'),
      this.loadJson<UIConfig>('config/ui'),
      this.loadJson<SceneThemeConfig[]>('config/scene_themes'),
      this.loadJson<ActivityConfig[]>('config/event_activities'),
      this.loadJson<EconomyConfig>('config/economy'),
      this.loadJson<CannonStarConfig[]>('config/cannon_stars'),
      this.loadJson<CannonSkinConfig[]>('config/cannon_skins'),
      this.loadJson<CannonSkillConfig[]>('config/cannon_skills'),
      this.loadJson<CannonUnlockConfig[]>('config/cannon_unlocks'),
      this.loadJson<FishSetConfig[]>('config/fish_sets'),
      this.loadJson<FeatureFlagsConfig>('config/feature_flags'),
    ]);

    this.validateFishConfig(fish);
    this.validateFishTides(fishTides, fish);
    this.validateFishSets(fishSets, fish);
    this.validateSceneThemeFish(sceneThemes, fish);
    this.validateCannonUnlocks(cannonUnlocks, cannon, sceneThemes);
    const [challenges, mapEcosystems, bossPhases, specialCombos, cannonArchetypes, achievements] = await Promise.all([
      this.loadJson<ChallengeConfig[]>('config/challenges'),
      this.loadJson<MapEcosystemConfig[]>('config/map_ecosystems'),
      this.loadJson<BossPhaseConfig[]>('config/boss_phases'),
      this.loadJson<SpecialComboConfig[]>('config/special_combos'),
      this.loadJson<CannonArchetypeConfig[]>('config/cannon_archetypes'),
      this.loadJson<AchievementConfig[]>('config/achievements'),
    ]);
    this.validateChallenges(challenges, sceneThemes, fish);
    this.validateMapEcosystems(mapEcosystems, sceneThemes);
    this.validateBossPhases(bossPhases, fish);
    this.validateSpecialCombos(specialCombos);
    this.validateCannonArchetypes(cannonArchetypes, sceneThemes, challenges);
    this.validateAchievements(achievements);
    this.fish = fish;
    this.fishById = new Map(fish.map((entry) => [entry.id, entry]));
    this.cannon = cannon;
    this.difficulty = difficulty;
    this.spawnWaves = spawnWaves;
    this.fishTides = fishTides;
    this.effects = effects;
    this.ui = ui;
    this.sceneThemes = sceneThemes;
    this.activities = activities;
    this.economy = economy;
    this.cannonStars = cannonStars;
    this.cannonSkins = cannonSkins;
    this.cannonSkills = cannonSkills;
    this.cannonUnlocks = cannonUnlocks;
    this.cannonArchetypes = cannonArchetypes;
    this.achievements = achievements;
    this.fishSets = fishSets;
    this.challenges = challenges;
    this.mapEcosystems = mapEcosystems;
    this.bossPhases = bossPhases;
    this.specialCombos = specialCombos;
    this.featureFlags = { ...this.featureFlags, ...featureFlags };
    if (this.featureFlags.remoteConfig) {
      await this.loadRemoteConfigOverrides();
    }
    this.loaded = true;
  }

  static getFish(): FishConfig[] {
    return this.fish;
  }

  static getFishById(id: string): FishConfig {
    const item = this.fishById.get(id);
    if (!item) {
      throw new Error(`Unknown fish id: ${id}`);
    }
    return item;
  }

  static getFishVisualAssets(id: string): FishVisualAssets | null {
    return this.fishVisualAssets.get(id) ?? null;
  }

  static async ensureFishVisualAssets(id: string): Promise<FishVisualAssets> {
    const cached = this.fishVisualAssets.get(id);
    if (cached) {
      return cached;
    }

    const pending = this.fishVisualPromises.get(id);
    if (pending) {
      return pending;
    }

    const fish = this.getFishById(id);
    const promise = this.loadFishVisualAssets(fish)
      .catch(() => ({ mode: 'missing' } as FishVisualAssets))
      .then((assets) => {
        this.fishVisualAssets.set(id, assets);
        this.fishVisualPromises.delete(id);
        return assets;
      });

    this.fishVisualPromises.set(id, promise);
    return promise;
  }

  static getCannonLevel(level: number): CannonLevelConfig {
    const item = this.cannon.find((entry) => entry.level === level) ?? this.cannon[0];
    if (!item) {
      throw new Error('Missing cannon config');
    }
    return item;
  }

  static getCannonLevels(): CannonLevelConfig[] {
    return this.cannon;
  }

  static getDifficulty(score: number): DifficultyPhaseConfig {
    const item =
      this.difficulty.find((entry) => score >= entry.minScore && score <= entry.maxScore) ??
      this.difficulty[this.difficulty.length - 1];
    if (!item) {
      throw new Error('Missing difficulty config');
    }
    return item;
  }

  static getSpawnWaves(phase: number): SpawnWaveConfig[] {
    const phaseWaves = this.spawnWaves.filter((wave) => wave.phase === phase);
    return phaseWaves.length > 0 ? phaseWaves : this.spawnWaves;
  }

  static getFishTides(phase: number): FishTideConfig[] {
    return this.fishTides.filter((tide) => tide.phase === phase);
  }

  static getEffects(): EffectConfig[] {
    return this.effects;
  }

  static getEffectById(id: string): EffectConfig {
    const item = this.effects.find((effect) => effect.id === id);
    if (!item) {
      throw new Error(`Unknown effect id: ${id}`);
    }
    return item;
  }

  static getUI(): UIConfig {
    if (!this.ui) {
      throw new Error('Missing ui config');
    }
    return this.ui;
  }

  static getSceneThemes(): SceneThemeConfig[] {
    return this.sceneThemes;
  }

  static getSceneThemeById(id: string): SceneThemeConfig {
    const item = this.sceneThemes.find((theme) => theme.id === id);
    if (!item) {
      throw new Error(`Unknown scene theme id: ${id}`);
    }
    return item;
  }

  static getFishForTheme(themeId: string): FishConfig[] {
    const theme = this.sceneThemes.find((item) => item.id === themeId);
    const exclusiveIds = theme?.exclusiveFishIds ?? [];
    if (exclusiveIds.length === 0) {
      return this.fish;
    }
    const exclusive = exclusiveIds.map((id) => this.fishById.get(id)).filter((item): item is FishConfig => Boolean(item));
    return exclusive.length > 0 ? exclusive : this.fish;
  }

  static getActivities(): ActivityConfig[] {
    return this.activities;
  }


  static getEconomy(): EconomyConfig {
    if (!this.economy) {
      throw new Error('Missing economy config');
    }
    return this.economy;
  }

  static getCannonStars(): CannonStarConfig[] {
    return this.featureFlags.cannonStars ? this.cannonStars : [];
  }

  static getCannonStarConfig(level: number): CannonStarConfig | null {
    return this.getCannonStars().find((entry) => entry.level === level) ?? null;
  }

  static getCannonSkins(): CannonSkinConfig[] {
    return this.featureFlags.cannonSkins ? this.cannonSkins : [];
  }

  static getCannonSkills(): CannonSkillConfig[] {
    return this.featureFlags.cannonSkills ? this.cannonSkills : [];
  }

  static getCannonUnlockConfigs(): CannonUnlockConfig[] {
    return this.cannonUnlocks;
  }

  static getCannonUnlockConfig(level: number): CannonUnlockConfig | null {
    return this.cannonUnlocks.find((entry) => entry.level === level) ?? null;
  }

  static getNextCannonUnlockConfig(level: number): CannonUnlockConfig | null {
    return this.cannonUnlocks.find((entry) => entry.level > level) ?? null;
  }

  static getCannonArchetypes(): CannonArchetypeConfig[] {
    return this.featureFlags.cannonArchetypes === false ? [] : this.cannonArchetypes;
  }

  static getCannonArchetypeById(id: string): CannonArchetypeConfig | null {
    return this.getCannonArchetypes().find((archetype) => archetype.id === id) ?? null;
  }

  static getAchievements(): AchievementConfig[] {
    return this.featureFlags.achievements === false ? [] : this.achievements;
  }

  static getFishSets(): FishSetConfig[] {
    return this.featureFlags.fishSetRewards ? this.fishSets : [];
  }

  static getChallenges(): ChallengeConfig[] {
    return this.challenges.filter((challenge) => challenge.active);
  }

  static getMapEcosystem(themeId: string): MapEcosystemConfig | null {
    return this.mapEcosystems.find((ecosystem) => ecosystem.themeId === themeId) ?? null;
  }

  static getMapEcosystems(): MapEcosystemConfig[] {
    return this.mapEcosystems;
  }

  static getBossPhaseConfig(fishId: string): BossPhaseConfig | null {
    return this.bossPhases.find((config) => config.fishId === fishId) ?? null;
  }

  static getBossPhaseConfigs(): BossPhaseConfig[] {
    return this.bossPhases;
  }

  static getSpecialCombos(): SpecialComboConfig[] {
    return this.specialCombos;
  }

  static getChallengeById(id: string): ChallengeConfig | null {
    return this.challenges.find((challenge) => challenge.id === id) ?? null;
  }

  static getFeatureFlags(): FeatureFlagsConfig {
    return this.featureFlags;
  }

  private static async loadRemoteConfigOverrides(): Promise<void> {
    try {
      const response = await fetch('http://localhost:8080/api/config');
      if (!response.ok) {
        return;
      }
      const remote = await response.json() as Partial<{
        activities: ActivityConfig[];
        fishTides: FishTideConfig[];
        economy: EconomyConfig;
        featureFlags: Partial<FeatureFlagsConfig>;
      }>;
      if (Array.isArray(remote.activities)) {
        this.activities = remote.activities;
      }
      if (Array.isArray(remote.fishTides)) {
        this.fishTides = remote.fishTides;
      }
      if (remote.economy && typeof remote.economy === 'object') {
        this.economy = remote.economy;
      }
      if (remote.featureFlags && typeof remote.featureFlags === 'object') {
        this.featureFlags = { ...this.featureFlags, ...remote.featureFlags };
      }
    } catch (error) {
      console.warn('Remote config unavailable, using local config', error);
    }
  }

  private static async loadFishVisualAssets(config: FishConfig): Promise<FishVisualAssets> {
    if (!config.visual) {
      return { mode: 'missing' };
    }

    const swim = await this.loadSequenceClip(config.visual.swim);
    if (!swim) {
      return { mode: 'missing' };
    }

    const [hit, die, shadow, skeleton] = await Promise.all([
      config.visual.hit ? this.loadSequenceClip(config.visual.hit) : Promise.resolve(null),
      config.visual.die ? this.loadSequenceClip(config.visual.die) : Promise.resolve(null),
      config.visual.shadow ? this.loadSpriteFrame(config.visual.shadow) : Promise.resolve(null),
      config.visual.skeleton ? this.loadSkeletonAssets(config.visual.skeleton) : Promise.resolve(null),
    ]);

    return {
      mode: 'sprite',
      swim,
      hit: hit ?? undefined,
      die: die ?? undefined,
      shadow: shadow ?? undefined,
      skeleton: skeleton ?? undefined,
    };
  }

  private static loadSequenceClip(config: SequenceClipConfig): Promise<LoadedSequenceClip | null> {
    return new Promise((resolve) => {
      resources.loadDir(config.folder, SpriteFrame, (spriteFrameError, spriteFrameAssets) => {
        const spriteFrames = this.sliceFrames(spriteFrameAssets, config.frameCount);
        if (!spriteFrameError && spriteFrames) {
          resolve({ config, frames: spriteFrames });
          return;
        }

        resources.loadDir(config.folder, Texture2D, (textureError, textureAssets) => {
          const textures = this.sliceFrames(textureAssets, config.frameCount);
          if (textureError || !textures) {
            resolve(null);
            return;
          }

          resolve({ config, frames: textures.map((texture) => this.createSpriteFrame(texture)) });
        });
      });
    });
  }

  static loadSpriteFrame(path: string): Promise<SpriteFrame | null> {
    return new Promise((resolve) => {
      resources.load(`${path}/spriteFrame`, SpriteFrame, (spriteFrameError, spriteFrame) => {
        if (!spriteFrameError && spriteFrame) {
          resolve(spriteFrame);
          return;
        }

        resources.load(`${path}/texture`, Texture2D, (textureError, texture) => {
          resolve(textureError || !texture ? null : this.createSpriteFrame(texture));
        });
      });
    });
  }

  private static async loadSkeletonAssets(config: FishSkeletonConfig): Promise<FishSkeletonAssets | null> {
    const partPath = (name: string | undefined) => (name ? `${config.folder}/${name}` : '');
    const [body, head, tail, topFin, bottomFin, sideFin] = await Promise.all([
      this.loadSpriteFrame(partPath(config.parts.body)),
      config.parts.head ? this.loadSpriteFrame(partPath(config.parts.head)) : Promise.resolve(null),
      config.parts.tail ? this.loadSpriteFrame(partPath(config.parts.tail)) : Promise.resolve(null),
      config.parts.topFin ? this.loadSpriteFrame(partPath(config.parts.topFin)) : Promise.resolve(null),
      config.parts.bottomFin ? this.loadSpriteFrame(partPath(config.parts.bottomFin)) : Promise.resolve(null),
      config.parts.sideFin ? this.loadSpriteFrame(partPath(config.parts.sideFin)) : Promise.resolve(null),
    ]);

    if (!body) {
      return null;
    }

    return {
      config,
      body,
      head: head ?? undefined,
      tail: tail ?? undefined,
      topFin: topFin ?? undefined,
      bottomFin: bottomFin ?? undefined,
      sideFin: sideFin ?? undefined,
    };
  }

  private static sliceFrames<T extends { name: string }>(assets: T[] | null | undefined, frameCount: number): T[] | null {
    if (!assets || assets.length < frameCount) {
      return null;
    }

    const frames = [...assets].sort((left, right) => left.name.localeCompare(right.name)).slice(0, frameCount);
    return frames.length < frameCount ? null : frames;
  }

  private static createSpriteFrame(texture: Texture2D): SpriteFrame {
    const spriteFrame = new SpriteFrame();
    spriteFrame.texture = texture;
    return spriteFrame;
  }

  private static validateFishConfig(fish: FishConfig[]): void {
    const ids = new Set<string>();
    const names = new Set<string>();
    const rewards = new Set<number>();

    for (const entry of fish) {
      if (ids.has(entry.id)) {
        throw new Error(`Duplicate fish id: ${entry.id}`);
      }
      if (names.has(entry.name)) {
        throw new Error(`Duplicate fish name: ${entry.name}`);
      }
      if (rewards.has(entry.coinReward)) {
        throw new Error(`Duplicate fish coinReward: ${entry.coinReward}`);
      }
      ids.add(entry.id);
      names.add(entry.name);
      rewards.add(entry.coinReward);
    }
  }

  private static validateFishSets(sets: FishSetConfig[], fish: FishConfig[]): void {
    const ids = new Set<string>();
    const fishIds = new Set(fish.map((entry) => entry.id));
    for (const set of sets) {
      if (ids.has(set.id)) {
        throw new Error(`Duplicate fish set id: ${set.id}`);
      }
      for (const fishId of set.fishIds) {
        if (!fishIds.has(fishId)) {
          throw new Error(`Unknown fish set fish id: ${fishId}`);
        }
      }
      ids.add(set.id);
    }
  }

  private static validateSceneThemeFish(themes: SceneThemeConfig[], fish: FishConfig[]): void {
    const fishIds = new Set(fish.map((entry) => entry.id));
    const themeIds = new Set(themes.map((theme) => theme.id));
    for (const theme of themes) {
      for (const fishId of theme.exclusiveFishIds ?? []) {
        if (!fishIds.has(fishId)) {
          throw new Error(`Unknown exclusive fish id in scene theme ${theme.id}: ${fishId}`);
        }
      }
    }
    for (const entry of fish) {
      for (const themeId of entry.exclusiveThemes ?? []) {
        if (!themeIds.has(themeId)) {
          throw new Error(`Unknown exclusive theme id in fish ${entry.id}: ${themeId}`);
        }
      }
    }
  }

  private static validateFishTides(tides: FishTideConfig[], fish: FishConfig[]): void {
    const ids = new Set<string>();
    const fishIds = new Set(fish.map((entry) => entry.id));

    for (const tide of tides) {
      if (ids.has(tide.id)) {
        throw new Error(`Duplicate fish tide id: ${tide.id}`);
      }
      if (tide.chance < 0 || tide.chance > 1) {
        throw new Error(`Invalid fish tide chance: ${tide.id}`);
      }
      if (tide.cooldown <= 0) {
        throw new Error(`Invalid fish tide cooldown: ${tide.id}`);
      }
      if (tide.countMin > tide.countMax) {
        throw new Error(`Invalid fish tide count range: ${tide.id}`);
      }
      if (tide.laneCount <= 0) {
        throw new Error(`Invalid fish tide lane count: ${tide.id}`);
      }
      for (const fishId of tide.fishIds ?? []) {
        if (!fishIds.has(fishId)) {
          throw new Error(`Unknown fish tide fish id: ${fishId}`);
        }
      }
      ids.add(tide.id);
    }
  }

  private static validateBossPhases(configs: BossPhaseConfig[], fish: FishConfig[]): void {
    const fishById = new Map(fish.map((entry) => [entry.id, entry]));
    const ids = new Set<string>();
    for (const config of configs) {
      const boss = fishById.get(config.fishId);
      if (!boss || boss.sizeBand !== 'boss') {
        throw new Error(`Boss phase config must target boss fish: ${config.fishId}`);
      }
      if (ids.has(config.fishId)) {
        throw new Error(`Duplicate boss phase config: ${config.fishId}`);
      }
      for (const phase of config.phases) {
        if (phase.triggerHits < 0 || phase.durationSeconds <= 0) {
          throw new Error(`Invalid boss phase: ${config.fishId}/${phase.id}`);
        }
        if (phase.summonFishId && !fishById.has(phase.summonFishId)) {
          throw new Error(`Unknown boss phase summon fish id: ${phase.summonFishId}`);
        }
      }
      ids.add(config.fishId);
    }
  }

  private static validateSpecialCombos(combos: SpecialComboConfig[]): void {
    const ids = new Set<string>();
    for (const combo of combos) {
      if (ids.has(combo.id)) {
        throw new Error(`Duplicate special combo id: ${combo.id}`);
      }
      if (combo.windowSeconds <= 0 || combo.rewardBonus < 0) {
        throw new Error(`Invalid special combo: ${combo.id}`);
      }
      ids.add(combo.id);
    }
  }

  private static validateCannonArchetypes(archetypes: CannonArchetypeConfig[], themes: SceneThemeConfig[], challenges: ChallengeConfig[]): void {
    const ids = new Set<string>();
    const themeIds = new Set(themes.map((theme) => theme.id));
    const challengeIds = new Set(challenges.map((challenge) => challenge.id));
    for (const archetype of archetypes) {
      if (ids.has(archetype.id)) {
        throw new Error(`Duplicate cannon archetype id: ${archetype.id}`);
      }
      if (archetype.requiredLevel <= 0 || archetype.unlockCost < 0 || archetype.damageMultiplier <= 0 || archetype.cooldownMultiplier <= 0 || archetype.netRadiusMultiplier <= 0) {
        throw new Error(`Invalid cannon archetype: ${archetype.id}`);
      }
      for (const themeId of archetype.recommendedThemeIds) {
        if (!themeIds.has(themeId)) {
          throw new Error(`Unknown archetype theme id: ${themeId}`);
        }
      }
      if (archetype.trialChallengeId && !challengeIds.has(archetype.trialChallengeId)) {
        throw new Error(`Unknown archetype trial challenge id: ${archetype.trialChallengeId}`);
      }
      ids.add(archetype.id);
    }
  }

  private static validateCannonUnlocks(unlocks: CannonUnlockConfig[], cannonLevels: CannonLevelConfig[], themes: SceneThemeConfig[]): void {
    const seenLevels = new Set<number>();
    const cannonLevelIds = new Set(cannonLevels.map((entry) => entry.level));
    const themeIds = new Set(themes.map((theme) => theme.id));
    let previousLevel = 0;
    for (const unlock of unlocks) {
      if (seenLevels.has(unlock.level)) {
        throw new Error(`Duplicate cannon unlock level: ${unlock.level}`);
      }
      if (!cannonLevelIds.has(unlock.level)) {
        throw new Error(`Unknown cannon unlock level: ${unlock.level}`);
      }
      if (unlock.level <= previousLevel) {
        throw new Error(`Cannon unlock levels must be ascending: ${unlock.level}`);
      }
      if (unlock.unlockCoins < 0 || unlock.requireScore < 0 || unlock.requireChallengeStars < 0) {
        throw new Error(`Invalid cannon unlock costs: ${unlock.level}`);
      }
      if (unlock.requireThemeId && !themeIds.has(unlock.requireThemeId)) {
        throw new Error(`Unknown cannon unlock theme id: ${unlock.requireThemeId}`);
      }
      for (const material of unlock.requireMaterials) {
        if (!material.materialId || material.count < 0) {
          throw new Error(`Invalid cannon unlock material: ${unlock.level}`);
        }
      }
      seenLevels.add(unlock.level);
      previousLevel = unlock.level;
    }
  }

  private static validateAchievements(achievements: AchievementConfig[]): void {
    const ids = new Set<string>();
    for (const achievement of achievements) {
      if (ids.has(achievement.id)) {
        throw new Error(`Duplicate achievement id: ${achievement.id}`);
      }
      if (!achievement.title || achievement.target <= 0 || achievement.rewardCoins < 0 || !achievement.badgeId) {
        throw new Error(`Invalid achievement: ${achievement.id}`);
      }
      ids.add(achievement.id);
    }
  }

  private static validateMapEcosystems(ecosystems: MapEcosystemConfig[], themes: SceneThemeConfig[]): void {
    const themeIds = new Set(themes.map((theme) => theme.id));
    const ids = new Set<string>();
    for (const ecosystem of ecosystems) {
      if (!themeIds.has(ecosystem.themeId)) {
        throw new Error(`Unknown map ecosystem theme id: ${ecosystem.themeId}`);
      }
      if (ids.has(ecosystem.themeId)) {
        throw new Error(`Duplicate map ecosystem theme id: ${ecosystem.themeId}`);
      }
      for (const event of ecosystem.weatherEvents) {
        if (event.chance < 0 || event.chance > 1 || event.durationSeconds <= 0) {
          throw new Error(`Invalid map weather event: ${event.id}`);
        }
      }
      for (const zone of ecosystem.zones) {
        if (zone.durationSeconds <= 0 || zone.radius <= 0) {
          throw new Error(`Invalid map zone: ${zone.id}`);
        }
      }
      for (const task of ecosystem.tasks) {
        if (task.target <= 0 || task.rewardXp <= 0) {
          throw new Error(`Invalid map task: ${task.id}`);
        }
      }
      ids.add(ecosystem.themeId);
    }
  }

  private static validateChallenges(challenges: ChallengeConfig[], themes: SceneThemeConfig[], fish: FishConfig[]): void {
    const ids = new Set<string>();
    const themeIds = new Set(themes.map((theme) => theme.id));
    const fishIds = new Set(fish.map((entry) => entry.id));
    for (const challenge of challenges) {
      if (ids.has(challenge.id)) {
        throw new Error(`Duplicate challenge id: ${challenge.id}`);
      }
      if (!themeIds.has(challenge.themeId)) {
        throw new Error(`Unknown challenge theme id: ${challenge.themeId}`);
      }
      if (challenge.durationSeconds <= 0) {
        throw new Error(`Invalid challenge duration: ${challenge.id}`);
      }
      if (challenge.cannonLevelCap <= 0) {
        throw new Error(`Invalid challenge cannon cap: ${challenge.id}`);
      }
      for (const fishId of challenge.targetFishIds ?? []) {
        if (!fishIds.has(fishId)) {
          throw new Error(`Unknown challenge target fish id: ${fishId}`);
        }
      }
      const stars = new Set<number>();
      for (const rule of challenge.starRules) {
        if (rule.stars < 1 || rule.stars > 3 || stars.has(rule.stars)) {
          throw new Error(`Invalid challenge star rule: ${challenge.id}`);
        }
        if (rule.target <= 0) {
          throw new Error(`Invalid challenge star target: ${challenge.id}`);
        }
        stars.add(rule.stars);
      }
      for (const reward of challenge.rewards) {
        if (!stars.has(reward.stars)) {
          throw new Error(`Unknown challenge reward star: ${challenge.id}`);
        }
        if (reward.coins < 0) {
          throw new Error(`Invalid challenge reward coins: ${challenge.id}`);
        }
      }
      ids.add(challenge.id);
    }
  }
}
