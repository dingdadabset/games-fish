export interface DailyTaskView {
  id: string;
  title: string;
  progress: number;
  target: number;
  reward: number;
  claimed: boolean;
}

export interface MilestoneView {
  id: string;
  title: string;
  progress: number;
  target: number;
  reward: number;
  claimed: boolean;
}

export interface SaveAccessor {
  getSave(): any;
  patchSave(patch: any): void;
  getCoins(): number;
  setEconomy(score: number, coins: number): void;
}

export interface TaskIncrements {
  caughtFish: number;
  feverCount: number;
  treasureCaught: number;
  highLevelHits: number;
  fishTideCount: number;
  rareFish: number;
  fireCount: number;
  earnedCoins: number;
}

type TaskDefinition = {
  id: string;
  title: string;
  target: number;
  reward: number;
};

export const DAILY_TASK_DEFINITIONS: TaskDefinition[] = [
  { id: 'catch_30', title: '捕获 30 条鱼', target: 30, reward: 80 },
  { id: 'fever_1', title: '触发 1 次狂热', target: 1, reward: 70 },
  { id: 'treasure_1', title: '捕获 1 条宝藏鱼', target: 1, reward: 90 },
  { id: 'high_level_hits_20', title: '3x 以上命中 20 次', target: 20, reward: 80 },
  { id: 'tide_1', title: '参与 1 次鱼潮', target: 1, reward: 60 },
];

export const WEEKLY_TASK_DEFINITIONS: TaskDefinition[] = [
  { id: 'weekly_catch_180', title: '本周捕获 180 条鱼', target: 180, reward: 420 },
  { id: 'weekly_rare_12', title: '本周捕获 12 条稀有鱼', target: 12, reward: 360 },
  { id: 'weekly_tide_5', title: '本周参与 5 次鱼潮', target: 5, reward: 320 },
  { id: 'weekly_active_chest', title: '周活跃宝箱', target: 3, reward: 520 },
];

export const FISH_COLLECTION_MILESTONES: TaskDefinition[] = [
  { id: 'collect_5', title: '收集 5 种鱼', target: 5, reward: 160 },
  { id: 'collect_10', title: '收集 10 种鱼', target: 10, reward: 320 },
  { id: 'collect_20', title: '收集 20 种鱼', target: 20, reward: 720 },
  { id: 'collect_30', title: '收集 30 种鱼', target: 30, reward: 1200 },
];

export class DailyTaskManager {
  getDailyTaskViews(save: any): DailyTaskView[] {
    return this.getTaskViews(DAILY_TASK_DEFINITIONS, save.dailyTasks?.tasks ?? {});
  }

  getWeeklyTaskViews(save: any): DailyTaskView[] {
    return this.getTaskViews(WEEKLY_TASK_DEFINITIONS, save.weeklyTasks?.tasks ?? {});
  }

  applySessionProgress(increments: TaskIncrements, save: any, activities: string[]): string[] {
    const dailyIncrements: Record<string, number> = {
      catch_30: increments.caughtFish,
      fever_1: increments.feverCount,
      treasure_1: increments.treasureCaught,
      high_level_hits_20: increments.highLevelHits,
      tide_1: increments.fishTideCount,
    };
    const dailyTasks = save.dailyTasks?.tasks ?? {};
    let dailyChanged = false;
    for (const definition of DAILY_TASK_DEFINITIONS) {
      const amount = dailyIncrements[definition.id] ?? 0;
      const current = dailyTasks[definition.id];
      if (amount <= 0 || !current || current.claimed) {
        continue;
      }
      const progress = Math.min(definition.target, current.progress + amount);
      if (progress !== current.progress) {
        dailyTasks[definition.id] = { ...current, progress };
        dailyChanged = true;
      }
    }

    const weeklyIncrements: Record<string, number> = {
      weekly_catch_180: increments.caughtFish,
      weekly_rare_12: increments.rareFish,
      weekly_tide_5: increments.fishTideCount,
      weekly_active_chest: increments.fireCount > 0 ? 1 : 0,
    };
    const weeklyTasks = save.weeklyTasks?.tasks ?? {};
    const messages: string[] = [...activities];
    let weeklyChanged = false;
    for (const definition of WEEKLY_TASK_DEFINITIONS) {
      const amount = weeklyIncrements[definition.id] ?? 0;
      const current = weeklyTasks[definition.id];
      if (amount <= 0 || !current || current.claimed) {
        continue;
      }
      const progress = Math.min(definition.target, current.progress + amount);
      if (progress !== current.progress) {
        weeklyTasks[definition.id] = { ...current, progress };
        weeklyChanged = true;
        if (progress >= definition.target) {
          messages.push(`${definition.title} 可领取`);
        }
      }
    }

    return messages;
  }

  claimDailyTask(taskId: string, save: any, activityBoostMultiplier: number): { reward: number; success: boolean } {
    const definition = DAILY_TASK_DEFINITIONS.find((item) => item.id === taskId);
    const current = save.dailyTasks?.tasks?.[taskId];
    if (!definition || !current || current.claimed || current.progress < definition.target) {
      return { reward: 0, success: false };
    }
    const reward = Math.max(1, Math.round(definition.reward * activityBoostMultiplier));
    return { reward, success: true };
  }

  claimWeeklyTask(taskId: string, save: any, activityBoostMultiplier: number): { message: string; reward: number; materialReward: number } {
    const definition = WEEKLY_TASK_DEFINITIONS.find((item) => item.id === taskId);
    const current = save.weeklyTasks?.tasks?.[taskId];
    if (!definition || !current || current.claimed || current.progress < definition.target) {
      return { message: '周目标尚未完成。', reward: 0, materialReward: 0 };
    }
    const materialReward = taskId === 'weekly_active_chest' ? 6 : 2;
    const reward = Math.max(1, Math.round(definition.reward * activityBoostMultiplier));
    return { message: `${definition.title} 奖励 +${reward} 金币，炮台核心 +${materialReward}。`, reward, materialReward };
  }

  getMilestoneViews(save: any, fishCollection: Record<string, { catchCount: number }>): MilestoneView[] {
    const caughtKinds = Object.values(fishCollection).filter((entry) => entry.catchCount > 0).length;
    return FISH_COLLECTION_MILESTONES.map((definition) => ({
      id: definition.id,
      title: definition.title,
      progress: Math.min(definition.target, caughtKinds),
      target: definition.target,
      reward: definition.reward,
      claimed: save.fishCollectionMilestones?.[definition.id] === true,
    }));
  }

  claimMilestone(milestoneId: string, save: any, caughtKinds: number, activityBoostMultiplier: number): { reward: number; success: boolean } {
    const definition = FISH_COLLECTION_MILESTONES.find((item) => item.id === milestoneId);
    if (!definition || save.fishCollectionMilestones?.[milestoneId] || caughtKinds < definition.target) {
      return { reward: 0, success: false };
    }
    const reward = Math.max(1, Math.round(definition.reward * activityBoostMultiplier));
    return { reward, success: true };
  }

  private getTaskViews(definitions: TaskDefinition[], tasks: Record<string, { progress: number; claimed: boolean }>): DailyTaskView[] {
    return definitions.map((definition) => {
      const task = tasks[definition.id] ?? { progress: 0, claimed: false };
      return {
        id: definition.id,
        title: definition.title,
        progress: Math.min(definition.target, task.progress),
        target: definition.target,
        reward: definition.reward,
        claimed: task.claimed,
      };
    });
  }
}
