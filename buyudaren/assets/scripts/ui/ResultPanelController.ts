import { _decorator, Button, Color, Component, Graphics, HorizontalTextAlignment, Label, Node, UITransform, Vec3 } from 'cc';

const { ccclass } = _decorator;

type ResultPrimaryAction = {
  text: string;
  detail: string;
  onClick: () => void;
};

type ResultHighlight = {
  title: string;
  value: string;
  detail: string;
  color: Color;
};

export type ResultPanelMultiplayerAward = {
  title: string;
  name: string;
  reward: number;
};

export type ResultPanelChallengeRuleResult = {
  stars: number;
  metricLabel: string;
  metricValue: number;
  target: number;
  passed: boolean;
};

export type ResultPanelChallengeResult = {
  title: string;
  stars: number;
  metricLabel: string;
  metricValue: number;
  bestStars: number;
  rewardCoins: number;
  messages: string[];
  ruleResults: ResultPanelChallengeRuleResult[];
};

export type ResultPanelStats = {
  durationSeconds: number;
  fireCount: number;
  spentCoins: number;
  earnedCoins: number;
  caughtFish: number;
  rareFish: number;
  highestCombo: number;
  fishTideCount: number;
  feverCount: number;
  treasureCaught: number;
  bombCaught: number;
  bossCaught: number;
  highLevelHits: number;
  maxCannonLevelUsed?: number;
  averageSpendPerMinute?: number;
  averageEarnPerMinute?: number;
  settlementTags?: string[];
  multiplayerAwards?: ResultPanelMultiplayerAward[];
  activityMessages?: string[];
  challenge?: ResultPanelChallengeResult;
  nextStepRecommendation?: string;
};

export type ResultPanelDailyTaskView = {
  title: string;
  progress: number;
  target: number;
  reward: number;
  claimed: boolean;
};

export type ResultPanelActions = {
  replay: () => void;
  upgradeCannon: () => void;
  openTasks: () => void;
  openRewardCenter: () => void;
  openFishBook: () => void;
  openFeedback: () => void;
  backToMenu: () => void;
};
@ccclass('ResultPanelController')
export class ResultPanelController extends Component {
  private actions!: ResultPanelActions;

  private pinLeft(label: Label): void {
    label.node.getComponent(UITransform)?.setAnchorPoint(0, 0.5);
  }

  private pinRight(label: Label): void {
    label.node.getComponent(UITransform)?.setAnchorPoint(1, 0.5);
  }

  setup(stats: ResultPanelStats, actions: ResultPanelActions, dailyTasks: ResultPanelDailyTaskView[] = []): void {
    this.actions = actions;
    this.node.removeAllChildren();
    const transform = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    transform.setContentSize(1280, 720);
    this.drawBackdrop();
    this.createPanel(stats, dailyTasks);
  }

  private drawBackdrop(): void {
    const graphics = this.node.getComponent(Graphics) ?? this.node.addComponent(Graphics);
    graphics.clear();
    graphics.fillColor = new Color(0, 8, 18, 204);
    graphics.rect(-640, -360, 1280, 720);
    graphics.fill();
  }

  private createPanel(stats: ResultPanelStats, dailyTasks: ResultPanelDailyTaskView[]): void {
    const panel = new Node('ResultPanel');
    panel.layer = this.node.layer;
    panel.setParent(this.node);
    panel.addComponent(UITransform).setContentSize(900, 590);
    const graphics = panel.addComponent(Graphics);
    graphics.fillColor = new Color(3, 26, 52, 244);
    graphics.roundRect(-450, -295, 900, 590, 34);
    graphics.fill();
    graphics.strokeColor = new Color(100, 230, 255, 230);
    graphics.lineWidth = 3;
    graphics.roundRect(-450, -295, 900, 590, 34);
    graphics.stroke();
    graphics.strokeColor = new Color(255, 218, 108, 90);
    graphics.lineWidth = 1;
    graphics.roundRect(-432, -277, 864, 554, 28);
    graphics.stroke();

    const netCoins = stats.earnedCoins - stats.spentCoins;
    const title = this.createLabel('战果结算', 0, 254, 34, new Color(255, 246, 196, 255), 360, 42, panel);
    title.horizontalAlign = HorizontalTextAlignment.CENTER;
    const subtitle = this.createLabel(`时长 ${this.formatDuration(stats.durationSeconds)} · 发射 ${stats.fireCount} · ${this.getRating(stats)}`, 0, 214, 17, new Color(174, 235, 255, 255), 560, 24, panel);
    subtitle.horizontalAlign = HorizontalTextAlignment.CENTER;

    this.createMetricCard('金币入账', `+${stats.earnedCoins}`, '本局获得奖励', -318, 146, new Color(255, 221, 102, 255), panel);
    this.createMetricCard('净收益', `${netCoins >= 0 ? '+' : ''}${netCoins}`, netCoins >= 0 ? '金币回稳' : '控制消耗', -106, 146, netCoins >= 0 ? new Color(132, 238, 184, 255) : new Color(255, 138, 104, 255), panel);
    this.createMetricCard('捕获', `${stats.caughtFish}`, `连击 ${stats.highestCombo}`, 106, 146, new Color(143, 232, 255, 255), panel);
    this.createHighlightCard(this.getHighlight(stats), 318, 146, panel);

    this.createPerformanceCard(stats, -224, -24, panel);
    this.createProgressCard(stats, dailyTasks, 224, -24, panel);
    this.createNextStepBanner(stats, dailyTasks, 0, -146, panel);
    this.createActionRow(stats, dailyTasks, panel);
  }

  private createMetricCard(title: string, value: string, detail: string, x: number, y: number, valueColor: Color, parent: Node): void {
    const card = this.createCard('MetricCard', x, y, 188, 76, new Color(8, 52, 84, 222), new Color(94, 210, 246, 126), parent);
    const titleLabel = this.createLabel(title, 0, 19, 14, new Color(172, 232, 255, 255), 150, 18, card);
    titleLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    const valueLabel = this.createLabel(value, 0, -2, 24, valueColor, 158, 30, card);
    valueLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    const detailLabel = this.createLabel(detail, 0, -25, 12, new Color(147, 204, 224, 255), 150, 18, card);
    detailLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
  }

  private createHighlightCard(highlight: ResultHighlight, x: number, y: number, parent: Node): void {
    const card = this.createCard('HighlightCard', x, y, 188, 76, new Color(48, 40, 18, 232), new Color(255, 210, 92, 180), parent);
    const title = this.createLabel(highlight.title, 0, 19, 14, new Color(255, 238, 174, 255), 150, 18, card);
    title.horizontalAlign = HorizontalTextAlignment.CENTER;
    const value = this.createLabel(highlight.value, 0, -2, 23, highlight.color, 150, 30, card);
    value.horizontalAlign = HorizontalTextAlignment.CENTER;
    const detail = this.createLabel(highlight.detail, 0, -25, 12, new Color(255, 222, 142, 255), 150, 18, card);
    detail.horizontalAlign = HorizontalTextAlignment.CENTER;
  }

  private createPerformanceCard(stats: ResultPanelStats, x: number, y: number, parent: Node): void {
    const card = this.createCard('PerformanceCard', x, y, 392, 160, new Color(4, 36, 68, 216), new Color(86, 214, 255, 116), parent);
    const title = this.createLabel('本局表现', -174, 50, 18, new Color(255, 232, 136, 255), 160, 24, card);
    title.horizontalAlign = HorizontalTextAlignment.LEFT;
    this.pinLeft(title);
    const rows = [
      ['消耗金币', `${stats.spentCoins}`, '每分消耗', `${stats.averageSpendPerMinute ?? 0}`],
      ['最高倍率', `${stats.maxCannonLevelUsed ?? 1}x`, '高倍命中', `${stats.highLevelHits}`],
      ['稀有/Boss', `${stats.rareFish}/${stats.bossCaught}`, '鱼潮', `${stats.fishTideCount}`],
      ['宝藏/炸弹', `${stats.treasureCaught}/${stats.bombCaught}`, '发烧时刻', `${stats.feverCount}`],
    ];
    rows.forEach((row, index) => {
      const rowY = 18 - index * 28;
      this.createCompactStat(row[0], row[1], -96, rowY, card);
      this.createCompactStat(row[2], row[3], 96, rowY, card);
    });
  }

  private createProgressCard(stats: ResultPanelStats, dailyTasks: ResultPanelDailyTaskView[], x: number, y: number, parent: Node): void {
    const card = this.createCard('ProgressCard', x, y, 392, 160, new Color(4, 36, 68, 216), new Color(86, 214, 255, 116), parent);
    if (stats.challenge) {
      this.createChallengeResultSection(stats.challenge, card);
      return;
    }
    if (stats.multiplayerAwards && stats.multiplayerAwards.length > 0) {
      this.createMultiplayerAwardSection(stats.multiplayerAwards, card);
      return;
    }
    if (stats.activityMessages && stats.activityMessages.length > 0) {
      this.createActivityResultSection(stats.activityMessages, card);
      return;
    }
    this.createDailyTaskSection(dailyTasks, card);
  }

  private createChallengeResultSection(result: ResultPanelChallengeResult, parent: Node): void {
    const title = this.createLabel(`挑战 · ${result.title}`, -174, 50, 18, new Color(255, 232, 136, 255), 220, 28, parent);
    title.horizontalAlign = HorizontalTextAlignment.LEFT;
    this.pinLeft(title);
    const stars = this.createLabel(`${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)}`, 174, 50, 19, new Color(255, 226, 142, 255), 120, 28, parent);
    stars.horizontalAlign = HorizontalTextAlignment.RIGHT;
    this.pinRight(stars);
    const reward = this.createLabel(`奖励 +${result.rewardCoins} · 最佳 ${result.bestStars} 星`, -174, 28, 14, new Color(214, 246, 255, 255), 300, 20, parent);
    reward.horizontalAlign = HorizontalTextAlignment.LEFT;
    this.pinLeft(reward);
    result.ruleResults.slice(0, 3).forEach((rule, index) => {
      const state = rule.passed ? '达成' : '未达成';
      const color = rule.passed ? new Color(255, 226, 142, 255) : new Color(176, 238, 255, 255);
      const label = this.createLabel(`${rule.stars}星 ${rule.metricLabel} ${rule.metricValue}/${rule.target} · ${state}`, -174, 0 - index * 26, 13, color, 300, 20, parent);
      label.horizontalAlign = HorizontalTextAlignment.LEFT;
      this.pinLeft(label);
    });
    result.messages.slice(0, 1).forEach((message, index) => {
      const label = this.createLabel(message, -174, -68 - index * 20, 13, new Color(176, 238, 255, 255), 300, 18, parent);
      label.horizontalAlign = HorizontalTextAlignment.LEFT;
      this.pinLeft(label);
    });
  }

  private createActivityResultSection(messages: string[], parent: Node): void {
    const title = this.createLabel('活动目标进度', -174, 50, 18, new Color(255, 232, 136, 255), 180, 28, parent);
    title.horizontalAlign = HorizontalTextAlignment.LEFT;
    this.pinLeft(title);
    messages.slice(0, 4).forEach((message, index) => {
      const y = 20 - index * 28;
      const label = this.createLabel(message, -174, y, 15, new Color(214, 246, 255, 255), 306, 24, parent);
      label.horizontalAlign = HorizontalTextAlignment.LEFT;
      this.pinLeft(label);
    });
  }

  private createDailyTaskSection(tasks: ResultPanelDailyTaskView[], parent: Node): void {
    const title = this.createLabel('今日目标', -174, 50, 18, new Color(255, 232, 136, 255), 160, 28, parent);
    title.horizontalAlign = HorizontalTextAlignment.LEFT;
    this.pinLeft(title);
    const visibleTasks = tasks.slice(0, 4);
    const claimable = visibleTasks.filter((task) => !task.claimed && task.progress >= task.target).length;
    const summary = this.createLabel(claimable > 0 ? `${claimable} 项可领奖` : '继续推进拿金币', 174, 50, 14, new Color(255, 226, 142, 255), 150, 28, parent);
    summary.horizontalAlign = HorizontalTextAlignment.RIGHT;
    this.pinRight(summary);

    if (visibleTasks.length === 0) {
      const empty = this.createLabel('本局收益已入账，继续出海积累地图熟练度。', -154, -4, 15, new Color(214, 246, 255, 255), 308, 64, parent);
      empty.horizontalAlign = HorizontalTextAlignment.LEFT;
      return;
    }

    visibleTasks.forEach((task, index) => {
      const y = 20 - index * 28;
      const done = task.progress >= task.target;
      const state = task.claimed ? '已领' : done ? `可领 +${task.reward}` : `${Math.min(task.progress, task.target)}/${task.target}`;
      const stateColor = task.claimed ? new Color(132, 162, 178, 255) : done ? new Color(255, 202, 82, 255) : new Color(146, 220, 246, 255);
      const name = this.createLabel(task.title, -174, y, 15, new Color(214, 246, 255, 255), 184, 24, parent);
      name.horizontalAlign = HorizontalTextAlignment.LEFT;
      this.pinLeft(name);
      const status = this.createLabel(state, 174, y, 15, stateColor, 106, 24, parent);
      status.horizontalAlign = HorizontalTextAlignment.RIGHT;
      this.pinRight(status);
    });
  }

  private createMultiplayerAwardSection(awards: ResultPanelMultiplayerAward[], parent: Node): void {
    const title = this.createLabel('房间荣誉', -174, 50, 18, new Color(255, 232, 136, 255), 180, 28, parent);
    title.horizontalAlign = HorizontalTextAlignment.LEFT;
    this.pinLeft(title);
    awards.slice(0, 4).forEach((award, index) => {
      const y = 20 - index * 28;
      const titleLabel = this.createLabel(award.title, -174, y, 15, new Color(214, 246, 255, 255), 116, 24, parent);
      titleLabel.horizontalAlign = HorizontalTextAlignment.LEFT;
      this.pinLeft(titleLabel);
      const name = this.createLabel(award.name, -34, y, 15, new Color(176, 238, 255, 255), 132, 24, parent);
      name.horizontalAlign = HorizontalTextAlignment.LEFT;
      this.pinLeft(name);
      const reward = this.createLabel(`+${award.reward}`, 174, y, 15, new Color(255, 202, 82, 255), 72, 24, parent);
      reward.horizontalAlign = HorizontalTextAlignment.RIGHT;
      this.pinRight(reward);
    });
  }

  private createNextStepBanner(stats: ResultPanelStats, dailyTasks: ResultPanelDailyTaskView[], x: number, y: number, parent: Node): void {
    const action = this.getPrimaryAction(stats, dailyTasks);
    const banner = this.createCard('NextStepBanner', x, y, 804, 58, new Color(16, 64, 86, 228), new Color(255, 216, 96, 116), parent);
    const label = this.createLabel('下一步', -310, 3, 18, new Color(255, 232, 136, 255), 120, 26, banner);
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
    const detail = this.createLabel(action.detail, 64, 3, 16, new Color(214, 246, 255, 255), 548, 26, banner);
    detail.horizontalAlign = HorizontalTextAlignment.LEFT;
  }

  private createActionRow(stats: ResultPanelStats, dailyTasks: ResultPanelDailyTaskView[], parent: Node): void {
    const primary = this.getPrimaryAction(stats, dailyTasks);
    this.createButton(primary.text, -292, -244, primary.onClick, parent, 212, 58, true);
    const secondary = [
      { text: '意见反馈', onClick: () => this.actions.openFeedback() },
      { text: '升级炮台', onClick: () => this.actions.upgradeCannon() },
      { text: '奖励中心', onClick: () => this.actions.openRewardCenter() },
      { text: '查看图鉴', onClick: () => this.actions.openFishBook() },
      { text: '返回菜单', onClick: () => this.actions.backToMenu() },
    ].filter((item) => item.text !== primary.text);
    secondary.slice(0, 4).forEach((item, index) => {
      this.createButton(item.text, -104 + index * 126, -244, item.onClick, parent, 116, 48, false);
    });
  }

  private createCompactStat(labelText: string, valueText: string, x: number, y: number, parent: Node): void {
    const label = this.createLabel(labelText, x - 38, y, 14, new Color(144, 220, 246, 255), 86, 22, parent);
    label.horizontalAlign = HorizontalTextAlignment.RIGHT;
    const value = this.createLabel(valueText, x + 58, y, 18, new Color(255, 232, 136, 255), 84, 24, parent);
    value.horizontalAlign = HorizontalTextAlignment.LEFT;
  }

  private createCard(name: string, x: number, y: number, width: number, height: number, fillColor: Color, strokeColor: Color, parent: Node): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = fillColor;
    graphics.roundRect(-width / 2, -height / 2, width, height, 18);
    graphics.fill();
    graphics.strokeColor = strokeColor;
    graphics.lineWidth = 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, 18);
    graphics.stroke();
    return node;
  }

  private createButton(text: string, x: number, y: number, onClick: () => void, parent: Node, width = 132, height = 48, primary = false): void {
    const node = new Node(`${text}Button`);
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = primary ? new Color(244, 171, 44, 248) : new Color(28, 142, 192, 232);
    graphics.roundRect(-width / 2, -height / 2, width, height, primary ? 20 : 16);
    graphics.fill();
    graphics.strokeColor = primary ? new Color(255, 247, 192, 240) : new Color(222, 250, 255, 220);
    graphics.lineWidth = primary ? 3 : 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, primary ? 20 : 16);
    graphics.stroke();
    const button = node.addComponent(Button);
    button.transition = Button.Transition.SCALE;
    button.zoomScale = 0.94;
    node.on(Button.EventType.CLICK, onClick, this);
    const labelWidth = Math.max(12, width - 10);
    const labelHeight = Math.max(12, height - 8);
    const label = this.createLabel(text, 0, 0, this.getButtonFontSize(text, labelWidth, labelHeight, primary), new Color(255, 252, 232, 255), labelWidth, labelHeight, node);
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
  }

  private createLabel(text: string, x: number, y: number, fontSize: number, color: Color, width: number, height: number, parent: Node): Label {
    const node = new Node('Label');
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const label = node.addComponent(Label);
    label.string = text;
    label.color = color;
    label.fontSize = fontSize;
    label.lineHeight = this.getSafeLineHeight(fontSize, height);
    label.enableWrapText = true;
    label.overflow = Label.Overflow.SHRINK;
    return label;
  }

  private getButtonFontSize(text: string, width: number, height: number, primary: boolean): number {
    const maxByHeight = Math.min(primary ? 22 : 18, Math.max(12, height - 5));
    const units = this.measureTextUnits(text);
    const maxByWidth = units > 0 ? Math.floor((width * 0.94) / units) : maxByHeight;
    return Math.max(12, Math.min(maxByHeight, maxByWidth));
  }

  private getSafeLineHeight(fontSize: number, height: number): number {
    const safeForGlyph = Math.ceil(fontSize * 1.25);
    return Math.min(Math.max(fontSize + 5, height - 2), safeForGlyph);
  }

  private measureTextUnits(text: string): number {
    return Array.from(text).reduce((total, character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code > 0x2e80) {
        return total + 1;
      }
      if (/[A-Z0-9]/.test(character)) {
        return total + 0.62;
      }
      if (/[a-z]/.test(character)) {
        return total + 0.55;
      }
      if (/\s/.test(character)) {
        return total + 0.32;
      }
      return total + 0.5;
    }, 0);
  }

  private getPrimaryAction(stats: ResultPanelStats, dailyTasks: ResultPanelDailyTaskView[]): ResultPrimaryAction {
    const recommendation = stats.nextStepRecommendation ?? '';
    const rewardReady = dailyTasks.some((task) => !task.claimed && task.progress >= task.target);
    if (rewardReady || recommendation.includes('奖励') || recommendation.includes('领取')) {
      return { text: '领取奖励', detail: recommendation || '目标奖励已经可领，先收进奖励中心。', onClick: () => this.actions.openRewardCenter() };
    }
    if (recommendation.includes('升级')) {
      return { text: '升级炮台', detail: recommendation, onClick: () => this.actions.upgradeCannon() };
    }
    if (recommendation.includes('图鉴') || recommendation.includes('记录')) {
      return { text: '查看图鉴', detail: recommendation, onClick: () => this.actions.openFishBook() };
    }
    return { text: '继续出海', detail: recommendation || '继续浅海练手，优先锁定小鱼和宝藏鱼。', onClick: () => this.actions.replay() };
  }

  private getHighlight(stats: ResultPanelStats): ResultHighlight {
    if (stats.bossCaught > 0) {
      return { title: '最高光', value: `Boss x${stats.bossCaught}`, detail: '强敌压制', color: new Color(255, 219, 92, 255) };
    }
    if (stats.highestCombo >= 15) {
      return { title: '最高光', value: `${stats.highestCombo} 连击`, detail: '爆发手感', color: new Color(255, 219, 92, 255) };
    }
    if (stats.fishTideCount > 0) {
      return { title: '最高光', value: `鱼潮 x${stats.fishTideCount}`, detail: '群鱼入场', color: new Color(143, 232, 255, 255) };
    }
    if (stats.rareFish > 0) {
      return { title: '最高光', value: `稀有 x${stats.rareFish}`, detail: '图鉴推进', color: new Color(194, 156, 255, 255) };
    }
    if (stats.caughtFish > 0) {
      return { title: '最高光', value: `${stats.caughtFish} 条`, detail: '稳定收获', color: new Color(132, 238, 184, 255) };
    }
    return { title: '最高光', value: '待突破', detail: '继续冲刺', color: new Color(176, 238, 255, 255) };
  }

  private formatDuration(seconds: number): string {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const remain = total % 60;
    return `${minutes}:${remain.toString().padStart(2, '0')}`;
  }

  private getRating(stats: ResultPanelStats): string {
    if (stats.bossCaught > 0 || stats.highestCombo >= 15) {
      return '传奇渔王';
    }
    if (stats.rareFish >= 3 || stats.highestCombo >= 8) {
      return '高能连捕';
    }
    if (stats.caughtFish >= 10) {
      return '稳定收获';
    }
    return '继续冲刺';
  }
}
