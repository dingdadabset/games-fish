import { _decorator, Color, Component, Graphics, Node, Sprite, UITransform, Vec3 } from 'cc';
import { ConfigService } from '../data/ConfigService';
import { CannonLevelConfig } from '../data/types';

const { ccclass } = _decorator;

@ccclass('CannonController')
export class CannonController extends Component {
  private base!: Node;
  private barrel!: Node;
  private barrelGraphic!: Node;
  private baseSprite!: Sprite;
  private barrelSprite!: Sprite;
  private muzzleFlash!: Node;
  private muzzleFlashGraphics!: Graphics;
  private loadToken = 0;
  private barrelLength = 96;
  private currentLevel = 1;
  private currentAimAngle = 90;
  private fullSpriteMode = false;
  private visualKey = '';
  private readonly aimDirection = new Vec3(0, 1, 0);

  onLoad(): void {
    this.base = new Node('Base');
    this.base.layer = this.node.layer;
    this.base.addComponent(UITransform).setContentSize(128, 128);
    this.baseSprite = this.base.addComponent(Sprite);
    this.baseSprite.sizeMode = Sprite.SizeMode.CUSTOM;
    this.base.setParent(this.node);

    this.barrel = new Node('Barrel');
    this.barrel.layer = this.node.layer;
    const barrelTransform = this.barrel.addComponent(UITransform);
    barrelTransform.setContentSize(96, 180);
    barrelTransform.setAnchorPoint(0.5, 0);
    this.barrelSprite = this.barrel.addComponent(Sprite);
    this.barrelSprite.sizeMode = Sprite.SizeMode.CUSTOM;
    this.barrel.setParent(this.node);

    this.barrelGraphic = new Node('BarrelGraphic');
    this.barrelGraphic.layer = this.node.layer;
    const graphicTransform = this.barrelGraphic.addComponent(UITransform);
    graphicTransform.setContentSize(96, 180);
    graphicTransform.setAnchorPoint(0.5, 0);
    this.barrelGraphic.setParent(this.barrel);

    this.muzzleFlash = new Node('MuzzleEnergy');
    this.muzzleFlash.layer = this.node.layer;
    this.muzzleFlash.addComponent(UITransform).setContentSize(120, 120);
    this.muzzleFlash.setParent(this.barrel);
    this.muzzleFlashGraphics = this.muzzleFlash.addComponent(Graphics);
    this.muzzleFlash.active = false;
    this.drawBarrel(new Color(175, 206, 255, 255));
  }

  setLevel(config: CannonLevelConfig): void {
    const nextFullSpriteMode = Boolean(config.visual?.fullSprite);
    const nextVisualKey = this.getVisualKey(config);
    const visualChanged = nextVisualKey !== this.visualKey;
    this.currentLevel = config.level;
    this.barrelLength = 88 + config.level * 12;
    this.fullSpriteMode = nextFullSpriteMode;
    this.baseSprite.enabled = true;
    this.barrelSprite.enabled = !this.fullSpriteMode;
    this.barrel.active = true;
    this.barrelGraphic.active = !this.fullSpriteMode;
    this.applyAimRotation();
    if (this.fullSpriteMode) {
      this.clearBarrel();
    } else {
      this.drawBarrel(new Color(155 + config.level * 10, 190 + config.level * 7, 255, 255));
    }
    if (visualChanged) {
      this.visualKey = nextVisualKey;
      void this.applyVisual(config);
    }
  }

  aimAt(localTarget: Vec3): void {
    const dx = localTarget.x - this.node.position.x;
    const dy = localTarget.y - this.node.position.y;
    const rawAngle = Math.atan2(dy, dx) * (180 / Math.PI);
    const targetAngle = Math.max(0, Math.min(180, rawAngle));
    let delta = targetAngle - this.currentAimAngle;
    if (delta > 180) {
      delta -= 360;
    } else if (delta < -180) {
      delta += 360;
    }
    const blend = Math.min(0.82, 0.46 + this.currentLevel * 0.035);
    this.currentAimAngle += delta * blend;
    const radians = this.currentAimAngle * (Math.PI / 180);
    this.aimDirection.set(Math.cos(radians), Math.sin(radians), 0);
    this.applyAimRotation();
  }

  getMuzzleWorldPosition(): Vec3 {
    const barrelWorld = new Vec3();
    this.barrel.getWorldPosition(barrelWorld);
    return new Vec3(
      barrelWorld.x + this.aimDirection.x * this.barrelLength,
      barrelWorld.y + this.aimDirection.y * this.barrelLength,
      0,
    );
  }

  getDirection(): Vec3 {
    return this.aimDirection.clone();
  }

  pulse(): void {
    const recoil = Math.min(0.3, 0.045 + this.currentLevel * 0.016);
    const barrelKick = Math.min(0.22, 0.035 + this.currentLevel * 0.011);
    this.base.setScale(1 + recoil, 1 + recoil, 1);
    this.barrel.setScale(1 + barrelKick * 0.45, 1 - barrelKick, 1);
    this.drawMuzzleFlash();
    this.scheduleOnce(() => {
      this.base.setScale(1, 1, 1);
      this.barrel.setScale(1, 1, 1);
      this.muzzleFlash.active = false;
      this.muzzleFlashGraphics.clear();
    }, 0.06 + Math.min(0.06, this.currentLevel * 0.006));
  }

  private getVisualKey(config: CannonLevelConfig): string {
    const visual = config.visual;
    return [config.level, visual?.fullSprite ?? '', visual?.baseSprite ?? '', visual?.barrelSprite ?? ''].join('|');
  }

  private applyAimRotation(): void {
    const angle = -Math.atan2(this.aimDirection.x, this.aimDirection.y) * (180 / Math.PI);
    this.barrel.angle = angle;
    this.base.angle = this.fullSpriteMode ? angle : 0;
  }

  private async applyVisual(config: CannonLevelConfig): Promise<void> {
    const visual = config.visual;
    if (!visual) {
      return;
    }

    const token = ++this.loadToken;
    if (visual.fullSprite) {
      const fullFrame = await ConfigService.loadSpriteFrame(visual.fullSprite);
      if (token !== this.loadToken || !this.node.isValid) {
        return;
      }
      if (fullFrame) {
        const size = 102 + config.level * 10;
        this.base.getComponent(UITransform)?.setContentSize(size, size);
        this.baseSprite.spriteFrame = fullFrame;
        this.baseSprite.enabled = true;
        this.barrelSprite.spriteFrame = null;
        this.barrelSprite.enabled = false;
        this.barrel.active = true;
        this.barrelGraphic.active = false;
        this.clearBarrel();
      }
      return;
    }

    const [baseFrame, barrelFrame] = await Promise.all([
      ConfigService.loadSpriteFrame(visual.baseSprite),
      ConfigService.loadSpriteFrame(visual.barrelSprite),
    ]);
    if (token !== this.loadToken || !this.node.isValid) {
      return;
    }

    if (baseFrame) {
      this.baseSprite.spriteFrame = baseFrame;
    }
    if (barrelFrame) {
      this.barrelSprite.enabled = true;
      this.barrelSprite.spriteFrame = barrelFrame;
      this.barrelGraphic.active = false;
    }
  }

  private clearBarrel(): void {
    const graphics = this.barrelGraphic.getComponent(Graphics) ?? this.barrelGraphic.addComponent(Graphics);
    graphics.clear();
  }

  private drawMuzzleFlash(): void {
    const radius = 14 + this.currentLevel * 3.2;
    const y = this.barrelLength + 9;
    this.muzzleFlash.active = true;
    this.muzzleFlash.setPosition(0, y, 0);
    this.muzzleFlashGraphics.clear();
    const coreColor = this.currentLevel >= 7 ? new Color(208, 124, 255, 255) : this.currentLevel >= 3 ? new Color(255, 220, 100, 255) : new Color(116, 232, 255, 255);
    this.muzzleFlashGraphics.fillColor = new Color(coreColor.r, coreColor.g, coreColor.b, 54);
    this.muzzleFlashGraphics.circle(0, 0, radius * 1.65);
    this.muzzleFlashGraphics.fill();
    this.muzzleFlashGraphics.fillColor = new Color(coreColor.r, coreColor.g, coreColor.b, 158);
    this.muzzleFlashGraphics.circle(0, 0, radius);
    this.muzzleFlashGraphics.fill();
    this.muzzleFlashGraphics.fillColor = new Color(255, 255, 236, 235);
    this.muzzleFlashGraphics.circle(0, 0, radius * 0.42);
    this.muzzleFlashGraphics.fill();
  }

  private drawBarrel(color: Color): void {
    const graphics = this.barrelGraphic.getComponent(Graphics) ?? this.barrelGraphic.addComponent(Graphics);
    graphics.clear();
    const width = this.fullSpriteMode ? 18 + this.currentLevel * 3 : 28;
    graphics.fillColor = new Color(34, 92, 128, this.fullSpriteMode ? 150 : 255);
    graphics.roundRect(-width * 0.66, 4, width * 1.32, this.barrelLength, width * 0.42);
    graphics.fill();
    graphics.fillColor = new Color(color.r, Math.min(255, color.g + 28), 255, 210);
    graphics.roundRect(-width * 0.38, 8, width * 0.76, this.barrelLength * 0.96, width * 0.34);
    graphics.fill();
    graphics.fillColor = new Color(238, 252, 255, 245);
    graphics.roundRect(-width * 0.14, 12, width * 0.28, this.barrelLength * 0.88, width * 0.2);
    graphics.fill();
    graphics.fillColor = new Color(110, 232, 255, 220);
    graphics.circle(0, this.barrelLength + 4, 10 + this.currentLevel * 1.6);
    graphics.fill();
    graphics.fillColor = new Color(245, 255, 255, 245);
    graphics.circle(0, this.barrelLength + 4, 5 + this.currentLevel);
    graphics.fill();
  }
}
