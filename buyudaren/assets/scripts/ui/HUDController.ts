import { _decorator, Button, Color, Component, Graphics, HorizontalTextAlignment, Label, Node, Sprite, UITransform, Vec3 } from 'cc';
import { ConfigService } from '../data/ConfigService';

const { ccclass } = _decorator;

@ccclass('HUDController')
export class HUDController extends Component {
  private title!: Label;
  private stats!: Label;
  private fever!: Label;
  private hint!: Label;
  private strategy!: Label;
  private firstBattleGoals!: Label;
  private roomStatus!: Label;
  private players!: Label;
  private multiplier!: Label;
  private skill!: Label;
  private coinValue!: Label;
  private coinChange!: Label;
  private risk!: Label;
  private trackedGoal!: Label;
  private coinIconFallback!: Graphics;
  private coinRiskBorderGraphics!: Graphics;
  private riskLightGraphics!: Graphics;
  private riskPanelBorderGraphics!: Graphics;
  private feverBarGraphics!: Graphics;
  private goalBarGraphics!: Graphics;
  private multiplierBarGraphics!: Graphics;
  private lastCoins = -1;
  private decreaseMultiplier?: () => void;
  private increaseMultiplier?: () => void;
  private useSkill?: () => void;
  private exitToMenu?: () => void;
  private showFishArchive?: () => void;
  private showFeedback?: () => void;

  onLoad(): void {
    const transform = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    transform.setContentSize(1280, 720);
    this.createTopStatusPanel();
    this.createHudInstrumentBackplates();
    this.createCoinIcon();
    this.createRiskVisuals();
    this.title = this.createLabel('捕鱼达人 · 街机猎场', 0, 0, 20, new Color(244, 248, 255, 255));
    this.pinLeft(this.title, -608, 334, 390);

    this.coinValue = this.createLabel('', 0, 0, 25, new Color(255, 238, 156, 255));
    this.pinLeft(this.coinValue, -574, 302, 140);

    this.coinChange = this.createLabel('', 0, 0, 14, new Color(255, 212, 96, 255));
    this.pinLeft(this.coinChange, -574, 278, 140);

    this.stats = this.createLabel('', 0, 0, 15, new Color(225, 236, 255, 255));
    this.pinLeft(this.stats, -336, 302, 205);

    this.risk = this.createLabel('', 0, 0, 14, new Color(132, 238, 184, 255));
    this.pinLeft(this.risk, -306, 278, 180);

    this.fever = this.createLabel('', 0, 0, 15, new Color(255, 219, 120, 255));
    this.pinLeft(this.fever, 284, 302, 290);

    this.roomStatus = this.createLabel('单机模式', 0, 0, 15, new Color(156, 236, 255, 255));
    this.pinRight(this.roomStatus, 608, 334, 260);

    this.players = this.createLabel('', 0, 0, 13, new Color(214, 246, 255, 255));
    this.pinRight(this.players, 608, 306, 260);
    this.createExitButton();
    this.createFishArchiveButton();
    this.createFeedbackButton();
    this.createMissionPanel();

    this.trackedGoal = this.createLabel('', 0, 0, 13, new Color(255, 238, 156, 255));
    this.trackedGoal.node.setPosition(-78, 302, 0);
    this.trackedGoal.node.getComponent(UITransform)?.setContentSize(300, 20);
    this.trackedGoal.horizontalAlign = HorizontalTextAlignment.LEFT;
    this.createGoalProgressBar();

    this.firstBattleGoals = this.createLabel('', 0, 0, 11, new Color(255, 238, 156, 255));
    this.firstBattleGoals.node.setPosition(-78, 246, 0);
    this.firstBattleGoals.node.getComponent(UITransform)?.setContentSize(300, 18);
    this.firstBattleGoals.horizontalAlign = HorizontalTextAlignment.LEFT;

    this.strategy = this.createLabel('', 0, 0, 11, new Color(168, 238, 255, 255));
    this.strategy.node.setPosition(244, 246, 0);
    this.strategy.node.getComponent(UITransform)?.setContentSize(290, 18);
    this.strategy.horizontalAlign = HorizontalTextAlignment.LEFT;

    this.hint = this.createLabel('拖动瞄准，按住发射，点击能量箭头或滚轮切换倍率，高倍率扣费更高', 0, 0, 11, new Color(255, 232, 170, 255));
    this.hint.node.setPosition(0, 220, 0);
    this.hint.node.getComponent(UITransform)?.setContentSize(690, 16);
    this.hint.horizontalAlign = HorizontalTextAlignment.CENTER;

    this.createMultiplierPanel(0, -340);
    this.createMultiplierButton('‹', '降档', -236, -336, () => this.decreaseMultiplier?.());
    this.multiplier = this.createLabel('', 0, -340, 16, new Color(255, 238, 156, 255));
    this.multiplier.node.getComponent(UITransform)?.setContentSize(190, 36);
    this.createMultiplierButton('›', '升档', 236, -336, () => this.increaseMultiplier?.());
    this.createSkillButton();
  }

  setStats(
    _score: number,
    coins: number,
    level: number,
    _combo: number,
    _phase: number,
    fireCost: number,
    feverRatio: number,
    feverActive: boolean,
  ): void {
    const delta = this.lastCoins < 0 ? 0 : coins - this.lastCoins;
    this.lastCoins = coins;
    this.coinValue.string = `${coins}`;
    this.coinChange.string = delta === 0 ? '稳定' : `${delta > 0 ? '+' : ''}${delta} ${delta > 0 ? '金光入账' : '红闪扣费'}`;
    this.coinChange.color = delta < 0 ? new Color(255, 128, 96, 255) : new Color(255, 212, 96, 255);
    this.stats.string = `炮台 ${level}x   单发 ${fireCost}`;
    this.multiplier.string = `炮台能级  ${level}x\n消耗 ${fireCost}`;
    this.fever.string = feverActive ? '狂热爆发   双倍奖励 · 降低炮费' : '狂热蓄能   捕获鱼群填充奖励槽';
    this.fever.color = feverActive ? new Color(255, 184, 96, 255) : new Color(255, 219, 120, 255);
    this.drawFeverBar(feverRatio, feverActive);
    this.drawMultiplierEnergy(level);
    this.setRiskStatus(this.getRiskLevel(coins, fireCost));
  }

  setHint(text: string): void {
    this.hint.string = text;
  }

  setStrategyHint(text: string): void {
    this.strategy.string = text;
  }

  setFirstBattleGoals(goals: { title: string; progress: number; target: number; done: boolean }[]): void {
    if (goals.length === 0) {
      this.firstBattleGoals.string = '';
      return;
    }
    this.firstBattleGoals.string = goals
      .map((goal) => `${goal.done ? '✓' : '•'} ${goal.title} ${Math.min(goal.progress, goal.target)}/${goal.target}`)
      .join('   ');
  }

  setTrackedGoalProgress(goal: { label: string; current: number; target: number; done: boolean } | null): void {
    if (!goal) {
      this.trackedGoal.string = '';
      this.drawGoalBar(0, false);
      return;
    }
    const current = Math.min(goal.current, goal.target);
    this.trackedGoal.string = `${goal.done ? '✓' : '追踪'} ${goal.label}   ${current}/${goal.target}`;
    this.drawGoalBar(goal.target > 0 ? current / goal.target : 0, goal.done);
  }

  setRoomStatus(text: string): void {
    this.roomStatus.string = text;
  }

  setPlayers(text: string): void {
    this.players.string = text;
  }

  setMultiplierControls(onDecrease: () => void, onIncrease: () => void): void {
    this.decreaseMultiplier = onDecrease;
    this.increaseMultiplier = onIncrease;
  }

  setSkillHandler(onUseSkill: () => void): void {
    this.useSkill = onUseSkill;
  }

  setSkillStatus(text: string, ready: boolean): void {
    this.skill.string = text;
    this.skill.color = ready ? new Color(255, 232, 128, 255) : new Color(142, 198, 218, 255);
  }

  setExitHandler(onExit: () => void): void {
    this.exitToMenu = onExit;
  }

  setFishArchiveHandler(onShow: () => void): void {
    this.showFishArchive = onShow;
  }

  setFeedbackHandler(onShow: () => void): void {
    this.showFeedback = onShow;
  }

  private createHudInstrumentBackplates(): void {
    this.createInstrumentBackplate('CoinInstrument', -492, 288, 250, 58, new Color(255, 196, 70, 36));
    this.createInstrumentBackplate('CannonRiskInstrument', -232, 288, 250, 58, new Color(84, 220, 255, 32));
    this.createInstrumentBackplate('FeverInstrument', 432, 288, 344, 58, new Color(255, 170, 60, 30));

    const feverNode = new Node('FeverBar');
    feverNode.layer = this.node.layer;
    feverNode.setParent(this.node);
    feverNode.setPosition(new Vec3(432, 270, 0));
    feverNode.addComponent(UITransform).setContentSize(300, 12);
    this.feverBarGraphics = feverNode.addComponent(Graphics);
  }

  private createInstrumentBackplate(name: string, x: number, y: number, width: number, height: number, glow: Color): void {
    const node = new Node(name);
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = new Color(4, 24, 44, 172);
    graphics.roundRect(-width / 2, -height / 2, width, height, 18);
    graphics.fill();
    graphics.fillColor = glow;
    graphics.roundRect(-width / 2 + 8, -height / 2 + 8, width - 16, height - 16, 14);
    graphics.fill();
    graphics.strokeColor = new Color(102, 232, 255, 145);
    graphics.lineWidth = 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, 18);
    graphics.stroke();
  }

  private createCoinIcon(): void {
    const node = new Node('HudCoinIcon');
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(-604, 288, 0));
    node.addComponent(UITransform).setContentSize(34, 34);
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    this.coinIconFallback = node.addComponent(Graphics);
    this.drawCoinIconFallback();
    void this.loadHudCoinIcon(sprite);
  }

  private drawCoinIconFallback(): void {
    const graphics = this.coinIconFallback;
    graphics.clear();
    graphics.fillColor = new Color(255, 204, 72, 245);
    graphics.circle(0, 0, 19);
    graphics.fill();
    graphics.fillColor = new Color(255, 245, 156, 245);
    graphics.circle(-5, 6, 6);
    graphics.fill();
    graphics.strokeColor = new Color(138, 82, 18, 230);
    graphics.lineWidth = 3;
    graphics.circle(0, 0, 19);
    graphics.stroke();
  }

  private async loadHudCoinIcon(sprite: Sprite): Promise<void> {
    try {
      const spriteFrame = await ConfigService.loadSpriteFrame(ConfigService.getUI().hud.coinIcon);
      if (spriteFrame) {
        sprite.spriteFrame = spriteFrame;
        this.coinIconFallback.clear();
      }
    } catch {
      this.drawCoinIconFallback();
    }
  }

  private createRiskVisuals(): void {
    this.coinRiskBorderGraphics = this.createInstrumentBorder('CoinRiskBorder', -492, 288, 250, 58);
    this.riskPanelBorderGraphics = this.createInstrumentBorder('CannonRiskBorder', -232, 288, 250, 58);

    const node = new Node('RiskStatusLight');
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(-334, 270, 0));
    node.addComponent(UITransform).setContentSize(32, 32);
    this.riskLightGraphics = node.addComponent(Graphics);
    this.drawRiskVisuals('safe');
  }

  private createInstrumentBorder(name: string, x: number, y: number, width: number, height: number): Graphics {
    const node = new Node(name);
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    return node.addComponent(Graphics);
  }

  private drawRiskVisuals(level: 'safe' | 'caution' | 'danger'): void {
    const color = level === 'danger'
      ? new Color(255, 90, 64, 245)
      : level === 'caution'
        ? new Color(255, 198, 72, 235)
        : new Color(102, 238, 168, 205);
    const glow = level === 'danger'
      ? new Color(255, 72, 52, 62)
      : level === 'caution'
        ? new Color(255, 178, 52, 46)
        : new Color(70, 220, 160, 26);
    const lineWidth = level === 'danger' ? 4 : level === 'caution' ? 3 : 2;

    this.drawRiskBorder(this.coinRiskBorderGraphics, 250, 58, color, glow, lineWidth);
    this.drawRiskBorder(this.riskPanelBorderGraphics, 250, 58, color, glow, lineWidth);

    const light = this.riskLightGraphics;
    light.clear();
    light.fillColor = glow;
    light.circle(0, 0, level === 'danger' ? 16 : 14);
    light.fill();
    light.fillColor = color;
    light.circle(0, 0, 10);
    light.fill();
    light.fillColor = new Color(255, 255, 255, level === 'safe' ? 120 : 185);
    light.circle(-3, 4, 3);
    light.fill();
    light.strokeColor = new Color(3, 22, 34, 220);
    light.lineWidth = 2;
    light.circle(0, 0, 10);
    light.stroke();
  }

  private drawRiskBorder(graphics: Graphics, width: number, height: number, color: Color, glow: Color, lineWidth: number): void {
    graphics.clear();
    graphics.fillColor = glow;
    graphics.roundRect(-width / 2 + 4, -height / 2 + 4, width - 8, height - 8, 16);
    graphics.fill();
    graphics.strokeColor = color;
    graphics.lineWidth = lineWidth;
    graphics.roundRect(-width / 2 + 2, -height / 2 + 2, width - 4, height - 4, 17);
    graphics.stroke();
  }

  private createGoalProgressBar(): void {
    const node = new Node('TrackedGoalBar');
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(78, 278, 0));
    node.addComponent(UITransform).setContentSize(280, 8);
    this.goalBarGraphics = node.addComponent(Graphics);
    this.drawGoalBar(0, false);
  }

  private drawFeverBar(ratio: number, active: boolean): void {
    const filled = Math.max(0, Math.min(1, ratio));
    const graphics = this.feverBarGraphics;
    graphics.clear();
    graphics.fillColor = new Color(8, 34, 56, 228);
    graphics.roundRect(-150, -5, 300, 10, 5);
    graphics.fill();
    graphics.fillColor = active ? new Color(255, 184, 70, 245) : new Color(86, 224, 255, 220);
    graphics.roundRect(-148, -3, 296 * filled, 6, 3);
    graphics.fill();
    graphics.strokeColor = active ? new Color(255, 236, 146, 255) : new Color(126, 238, 255, 205);
    graphics.lineWidth = active ? 3 : 2;
    graphics.roundRect(-150, -5, 300, 10, 5);
    graphics.stroke();
  }

  private drawGoalBar(ratio: number, done: boolean): void {
    const filled = Math.max(0, Math.min(1, ratio));
    const graphics = this.goalBarGraphics;
    graphics.clear();
    graphics.fillColor = new Color(5, 24, 44, 205);
    graphics.roundRect(-140, -4, 280, 8, 4);
    graphics.fill();
    graphics.fillColor = done ? new Color(255, 216, 88, 238) : new Color(88, 236, 255, 220);
    graphics.roundRect(-138, -2, 276 * filled, 4, 2);
    graphics.fill();
    graphics.strokeColor = done ? new Color(255, 238, 142, 255) : new Color(112, 232, 255, 200);
    graphics.lineWidth = 2;
    graphics.roundRect(-140, -4, 280, 8, 4);
    graphics.stroke();
  }

  private drawMultiplierEnergy(level: number): void {
    const graphics = this.multiplierBarGraphics;
    if (!graphics) {
      return;
    }
    const filled = Math.max(0.14, Math.min(1, level / 10));
    graphics.clear();
    graphics.fillColor = new Color(8, 34, 56, 210);
    graphics.roundRect(-88, -5, 176, 10, 5);
    graphics.fill();
    graphics.fillColor = new Color(255, 202, 76, 225);
    graphics.roundRect(-86, -3, 172 * filled, 6, 3);
    graphics.fill();
    graphics.strokeColor = new Color(255, 226, 116, 220);
    graphics.lineWidth = 2;
    graphics.roundRect(-88, -5, 176, 10, 5);
    graphics.stroke();
  }

  private getRiskLevel(coins: number, fireCost: number): 'safe' | 'caution' | 'danger' {
    if (coins <= fireCost * 4) {
      return 'danger';
    }
    if (coins <= fireCost * 10) {
      return 'caution';
    }
    return 'safe';
  }

  private setRiskStatus(level: 'safe' | 'caution' | 'danger'): void {
    this.drawRiskVisuals(level);
    if (level === 'danger') {
      this.risk.string = '危险 · 建议降档';
      this.risk.color = new Color(255, 118, 88, 255);
      return;
    }
    if (level === 'caution') {
      this.risk.string = '注意 · 优先小鱼';
      this.risk.color = new Color(255, 204, 92, 255);
      return;
    }
    this.risk.string = '安全 · 稳步输出';
    this.risk.color = new Color(132, 238, 184, 255);
  }

  private createTopStatusPanel(): void {
    const node = new Node('TopStatusPanel');
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(0, 316, 0));
    node.addComponent(UITransform).setContentSize(1240, 76);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = new Color(4, 19, 36, 112);
    graphics.roundRect(-620, -38, 1240, 76, 22);
    graphics.fill();
    graphics.fillColor = new Color(26, 133, 168, 34);
    graphics.roundRect(-606, -27, 1212, 54, 18);
    graphics.fill();
  }

  private createMissionPanel(): void {
    const node = new Node('MissionStatusPanel');
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(78, 288, 0));
    node.addComponent(UITransform).setContentSize(340, 58);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = new Color(4, 22, 42, 142);
    graphics.roundRect(-170, -29, 340, 58, 18);
    graphics.fill();
    graphics.fillColor = new Color(28, 152, 190, 38);
    graphics.roundRect(-158, -19, 316, 38, 14);
    graphics.fill();
    graphics.strokeColor = new Color(100, 232, 255, 156);
    graphics.lineWidth = 2;
    graphics.roundRect(-170, -29, 340, 58, 18);
    graphics.stroke();
    graphics.strokeColor = new Color(255, 220, 108, 165);
    graphics.lineWidth = 2;
    graphics.moveTo(-144, 18);
    graphics.lineTo(-92, 18);
    graphics.moveTo(92, 18);
    graphics.lineTo(144, 18);
    graphics.stroke();
  }

  private pinLeft(label: Label, x: number, y: number, width: number): void {
    const transform = label.node.getComponent(UITransform);
    transform?.setAnchorPoint(0, 0.5);
    transform?.setContentSize(width, 28);
    label.lineHeight = this.getSafeLineHeight(label.fontSize, 28);
    label.horizontalAlign = HorizontalTextAlignment.LEFT;
    label.node.setPosition(x, y, 0);
  }

  private pinRight(label: Label, x: number, y: number, width: number): void {
    const transform = label.node.getComponent(UITransform);
    transform?.setAnchorPoint(1, 0.5);
    transform?.setContentSize(width, 28);
    label.lineHeight = this.getSafeLineHeight(label.fontSize, 28);
    label.horizontalAlign = HorizontalTextAlignment.RIGHT;
    label.node.setPosition(x, y, 0);
  }

  private createSkillButton(): void {
    const node = new Node('SkillButton');
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(428, -336, 0));
    node.addComponent(UITransform).setContentSize(142, 48);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = new Color(34, 74, 132, 226);
    graphics.roundRect(-77, -28, 154, 56, 18);
    graphics.fill();
    graphics.strokeColor = new Color(122, 232, 255, 220);
    graphics.lineWidth = 2;
    graphics.roundRect(-77, -28, 154, 56, 18);
    graphics.stroke();
    const button = node.addComponent(Button);
    button.transition = Button.Transition.SCALE;
    button.zoomScale = 0.92;
    node.on(Button.EventType.CLICK, () => this.useSkill?.(), this);
    this.skill = this.createLabel('技能未装备', 0, 0, 15, new Color(142, 198, 218, 255));
    this.skill.node.setParent(node);
    this.skill.node.setPosition(0, 0, 0);
    this.skill.horizontalAlign = HorizontalTextAlignment.CENTER;
    this.skill.node.getComponent(UITransform)?.setContentSize(136, 34);
  }

  private createExitButton(): void {
    this.createTopRightButton('ExitToMenuButton', '返回菜单', 548, 198, () => this.exitToMenu?.());
  }

  private createFishArchiveButton(): void {
    this.createTopRightButton('FishArchiveButton', '鱼类百科', 548, 146, () => this.showFishArchive?.());
  }

  private createFeedbackButton(): void {
    this.createTopRightButton('FeedbackButton', '意见反馈', 548, 94, () => this.showFeedback?.());
  }

  private createTopRightButton(name: string, text: string, x: number, y: number, onClick: () => void): void {
    const node = new Node(name);
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(140, 64);

    const graphics = node.addComponent(Graphics);
    graphics.fillColor = new Color(7, 38, 66, 218);
    graphics.roundRect(-56, -21, 112, 42, 14);
    graphics.fill();
    graphics.strokeColor = new Color(111, 234, 255, 230);
    graphics.lineWidth = 2;
    graphics.roundRect(-56, -21, 112, 42, 14);
    graphics.stroke();

    const button = node.addComponent(Button);
    button.transition = Button.Transition.SCALE;
    button.zoomScale = 0.92;
    node.on(Button.EventType.CLICK, onClick, this);

    const labelNode = new Node('Label');
    labelNode.layer = this.node.layer;
    labelNode.setParent(node);
    labelNode.addComponent(UITransform).setContentSize(100, 34);
    const label = labelNode.addComponent(Label);
    label.string = text;
    label.color = new Color(238, 250, 255, 255);
    label.fontSize = 17;
    label.lineHeight = 23;
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
  }

  private createMultiplierPanel(x: number, y: number): void {
    const node = new Node('CannonEnergyPanel');
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(230, 48);

    const graphics = node.addComponent(Graphics);
    graphics.fillColor = new Color(5, 24, 44, 188);
    graphics.roundRect(-115, -24, 230, 48, 14);
    graphics.fill();
    graphics.fillColor = new Color(24, 126, 164, 56);
    graphics.roundRect(-106, -18, 212, 36, 10);
    graphics.fill();
    graphics.strokeColor = new Color(88, 237, 255, 198);
    graphics.lineWidth = 2;
    graphics.roundRect(-115, -24, 230, 48, 14);
    graphics.stroke();
    graphics.strokeColor = new Color(255, 214, 106, 165);
    graphics.lineWidth = 2;
    graphics.moveTo(-92, -14);
    graphics.lineTo(-64, -14);
    graphics.moveTo(64, -14);
    graphics.lineTo(92, -14);
    graphics.moveTo(-92, 14);
    graphics.lineTo(-64, 14);
    graphics.moveTo(64, 14);
    graphics.lineTo(92, 14);
    graphics.stroke();

    const barNode = new Node('CannonEnergyBar');
    barNode.layer = this.node.layer;
    barNode.setParent(node);
    barNode.setPosition(new Vec3(0, -17, 0));
    barNode.addComponent(UITransform).setContentSize(176, 10);
    this.multiplierBarGraphics = barNode.addComponent(Graphics);
  }

  private createMultiplierButton(symbol: string, caption: string, x: number, y: number, onClick: () => void): void {
    const node = new Node(`Multiplier${caption}`);
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(94, 58);

    const graphics = node.addComponent(Graphics);
    graphics.fillColor = new Color(6, 34, 58, 205);
    graphics.moveTo(-28, -26);
    graphics.lineTo(28, -26);
    graphics.lineTo(38, 0);
    graphics.lineTo(28, 26);
    graphics.lineTo(-28, 26);
    graphics.lineTo(-38, 0);
    graphics.close();
    graphics.fill();
    graphics.fillColor = new Color(32, 176, 220, 62);
    graphics.roundRect(-25, -16, 50, 32, 10);
    graphics.fill();
    graphics.strokeColor = new Color(111, 234, 255, 235);
    graphics.lineWidth = 2;
    graphics.moveTo(-28, -26);
    graphics.lineTo(28, -26);
    graphics.lineTo(38, 0);
    graphics.lineTo(28, 26);
    graphics.lineTo(-28, 26);
    graphics.lineTo(-38, 0);
    graphics.close();
    graphics.stroke();
    graphics.strokeColor = new Color(255, 220, 112, 220);
    graphics.lineWidth = 2;
    graphics.moveTo(symbol === '‹' ? -22 : 22, 0);
    graphics.lineTo(symbol === '‹' ? 0 : 0, 16);
    graphics.lineTo(symbol === '‹' ? 0 : 0, -16);
    graphics.close();
    graphics.stroke();

    const button = node.addComponent(Button);
    button.transition = Button.Transition.SCALE;
    button.zoomScale = 0.9;
    node.on(Button.EventType.CLICK, onClick, this);

    const symbolNode = new Node('Symbol');
    symbolNode.layer = this.node.layer;
    symbolNode.setParent(node);
    symbolNode.setPosition(0, 5, 0);
    symbolNode.addComponent(UITransform).setContentSize(58, 34);
    const symbolLabel = symbolNode.addComponent(Label);
    symbolLabel.string = symbol;
    symbolLabel.color = new Color(242, 252, 255, 255);
    symbolLabel.fontSize = 28;
    symbolLabel.lineHeight = 34;
    symbolLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    symbolLabel.overflow = Label.Overflow.SHRINK;

    const captionNode = new Node('Caption');
    captionNode.layer = this.node.layer;
    captionNode.setParent(node);
    captionNode.setPosition(0, -17, 0);
    captionNode.addComponent(UITransform).setContentSize(58, 18);
    const captionLabel = captionNode.addComponent(Label);
    captionLabel.string = caption;
    captionLabel.color = new Color(139, 240, 255, 255);
    captionLabel.fontSize = 12;
    captionLabel.lineHeight = 16;
  }

  private createLabel(text: string, x: number, y: number, fontSize: number, color: Color): Label {
    const node = new Node('Label');
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(960, 60);
    const label = node.addComponent(Label);
    label.string = text;
    label.color = color;
    label.fontSize = fontSize;
    label.lineHeight = this.getSafeLineHeight(fontSize, 60);
    label.enableWrapText = true;
    label.overflow = Label.Overflow.SHRINK;
    return label;
  }

  private getSafeLineHeight(fontSize: number, height: number): number {
    const safeForGlyph = Math.ceil(fontSize * 1.24);
    return Math.min(Math.max(fontSize + 6, height - 2), safeForGlyph);
  }
}
