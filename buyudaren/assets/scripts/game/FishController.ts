import { _decorator, Color, Component, Graphics, HorizontalTextAlignment, Label, Node, Sprite, SpriteFrame, UITransform, VerticalTextAlignment } from 'cc';
import { ConfigService, FishSkeletonAssets, FishVisualAssets, LoadedSequenceClip } from '../data/ConfigService';
import { FishConfig } from '../data/types';

const { ccclass } = _decorator;

type FishRenderState = 'pending' | 'swim' | 'die';
type FishRenderMode = 'missing' | 'sprite' | 'skeleton';
type SwimPath = {
  startX: number;
  startY: number;
  control1X: number;
  control1Y: number;
  control2X: number;
  control2Y: number;
  endX: number;
  endY: number;
  length: number;
};

@ccclass('FishController')
export class FishController extends Component {
  config!: FishConfig;
  direction: 1 | -1 = 1;
  age = 0;
  phase = 0;
  speedScale = 1;
  pending = 0;

  private graphics!: Graphics;
  private spriteNode!: Node;
  private sprite!: Sprite;
  private shadowNode!: Node;
  private shadowSprite!: Sprite;
  private skeletonRoot!: Node;
  private skeletonBody!: Node;
  private skeletonHead!: Node;
  private skeletonTail!: Node;
  private skeletonTopFin!: Node;
  private skeletonBottomFin!: Node;
  private skeletonSideFin!: Node;
  private specialBadgeNode!: Node;
  private specialBadgeGraphics!: Graphics;
  private specialBadgeLabel!: Label;
  private skeletonBodySprite!: Sprite;
  private skeletonHeadSprite!: Sprite;
  private skeletonTailSprite!: Sprite;
  private skeletonTopFinSprite!: Sprite;
  private skeletonBottomFinSprite!: Sprite;
  private skeletonSideFinSprite!: Sprite;
  private skeletonBaseScale = 1;
  private visualAssets: FishVisualAssets | null = null;
  private renderState: FishRenderState = 'pending';
  private renderMode: FishRenderMode = 'missing';
  private currentClip: LoadedSequenceClip | null = null;
  private currentFrameIndex = -1;
  private animationTime = 0;
  private spriteBaseScale = 1;
  private swimPhase = 0;
  private swimFlutter = 0;
  private swimPath!: SwimPath;
  private pathT = 0;
  private pathSwayPhase = 0;
  private pathSwayStrength = 0;
  private spawnVersion = 0;
  private recycleCallback: (() => void) | null = null;
  private hitFlashTime = 0;
  private hitFlashDuration = 0.14;
  private hitFlashMaxTime = 0.14;
  private hitFlashIntensity = 1;
  private pressureStateTime = 0;
  private pressureStateRatio = 0;

  onLoad(): void {
    this.node.addComponent(UITransform).setContentSize(240, 160);
    this.graphics = this.node.getComponent(Graphics) ?? this.node.addComponent(Graphics);

    this.shadowNode = new Node('Shadow');
    this.shadowNode.layer = this.node.layer;
    this.shadowNode.setParent(this.node);
    this.shadowNode.addComponent(UITransform);
    this.shadowSprite = this.shadowNode.addComponent(Sprite);
    this.shadowNode.active = false;

    this.spriteNode = new Node('Sprite');
    this.spriteNode.layer = this.node.layer;
    this.spriteNode.setParent(this.node);
    this.spriteNode.addComponent(UITransform);
    this.sprite = this.spriteNode.addComponent(Sprite);
    this.spriteNode.active = false;

    this.skeletonRoot = new Node('SkeletonRoot');
    this.skeletonRoot.layer = this.node.layer;
    this.skeletonRoot.setParent(this.node);
    this.skeletonRoot.addComponent(UITransform);
    this.skeletonRoot.active = false;

    this.skeletonBody = this.createSkeletonPart('Body', this.skeletonRoot);
    this.skeletonHead = this.createSkeletonPart('Head', this.skeletonBody);
    this.skeletonTail = this.createSkeletonPart('Tail', this.skeletonBody);
    this.skeletonTopFin = this.createSkeletonPart('TopFin', this.skeletonBody);
    this.skeletonBottomFin = this.createSkeletonPart('BottomFin', this.skeletonBody);
    this.skeletonSideFin = this.createSkeletonPart('SideFin', this.skeletonBody);

    this.specialBadgeNode = new Node('SpecialBadge');
    this.specialBadgeNode.layer = this.node.layer;
    this.specialBadgeNode.setParent(this.node);
    this.specialBadgeNode.addComponent(UITransform).setContentSize(34, 22);
    this.specialBadgeGraphics = this.specialBadgeNode.addComponent(Graphics);
    this.specialBadgeLabel = this.specialBadgeNode.addComponent(Label);
    this.specialBadgeLabel.fontSize = 14;
    this.specialBadgeLabel.lineHeight = 18;
    this.specialBadgeLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
    this.specialBadgeLabel.verticalAlign = VerticalTextAlignment.CENTER;
    this.specialBadgeNode.active = false;

    this.skeletonBodySprite = this.skeletonBody.getComponent(Sprite)!;
    this.skeletonHeadSprite = this.skeletonHead.getComponent(Sprite)!;
    this.skeletonTailSprite = this.skeletonTail.getComponent(Sprite)!;
    this.skeletonTopFinSprite = this.skeletonTopFin.getComponent(Sprite)!;
    this.skeletonBottomFinSprite = this.skeletonBottomFin.getComponent(Sprite)!;
    this.skeletonSideFinSprite = this.skeletonSideFin.getComponent(Sprite)!;
  }

  onSpawn(config: FishConfig, startX: number, startY: number, endX: number, endY: number, facing: 1 | -1, delay: number): void {
    this.syncLayer();
    this.spawnVersion += 1;
    const version = this.spawnVersion;
    this.config = config;
    this.direction = facing;
    this.pending = delay;
    this.age = 0;
    this.phase = Math.random() * Math.PI * 2;
    this.swimPhase = Math.random() * Math.PI * 2;
    this.pathSwayPhase = Math.random() * Math.PI * 2;
    this.swimFlutter = 0.75 + Math.random() * 0.5;
    this.pathSwayStrength = this.getPathSwayStrength();
    this.swimPath = this.createSwimPath(startX, startY, endX, endY);
    this.pathT = 0;
    this.recycleCallback = null;
    this.visualAssets = null;
    this.renderState = 'pending';
    this.renderMode = 'missing';
    this.currentClip = null;
    this.currentFrameIndex = -1;
    this.animationTime = 0;
    this.spriteBaseScale = 1;
    this.hitFlashTime = 0;
    this.hitFlashDuration = 0.14;
    this.hitFlashMaxTime = 0.14;
    this.hitFlashIntensity = 1;
    this.pressureStateTime = 0;
    this.pressureStateRatio = 0;
    this.node.setPosition(startX, startY, 0);
    this.node.setScale(1, 1, 1);
    this.node.angle = 0;
    this.syncBounds();
    this.graphics.clear();
    this.graphics.enabled = false;
    this.hideSpriteNodes();
    this.drawSpecialBadge();

    const cachedAssets = ConfigService.getFishVisualAssets(config.id);
    if (cachedAssets) {
      this.applyVisualAssets(cachedAssets);
      return;
    }

    void ConfigService.ensureFishVisualAssets(config.id).then((assets) => {
      if (!this.node.isValid || this.spawnVersion !== version || this.config.id !== config.id) {
        return;
      }
      this.applyVisualAssets(assets);
    });
  }

  onRecycle(): void {
    this.spawnVersion += 1;
    this.recycleCallback = null;
    this.visualAssets = null;
    this.currentClip = null;
    this.currentFrameIndex = -1;
    this.animationTime = 0;
    this.spriteBaseScale = 1;
    this.hitFlashTime = 0;
    this.hitFlashDuration = 0.14;
    this.hitFlashMaxTime = 0.14;
    this.hitFlashIntensity = 1;
    this.pressureStateTime = 0;
    this.pressureStateRatio = 0;
    this.renderState = 'pending';
    this.renderMode = 'missing';
    this.node.angle = 0;
    this.node.setScale(1, 1, 1);
    this.graphics.enabled = false;
    this.graphics.clear();
    this.sprite.spriteFrame = null;
    this.shadowSprite.spriteFrame = null;
    this.setHitTint(0);
    this.hideSpecialBadge();
    this.hideSpriteNodes();
  }

  tick(dt: number, speedMultiplier: number): void {
    if (this.pending > 0) {
      this.pending -= dt;
      if (this.pending > 0) {
        return;
      }
      if (this.renderState === 'pending') {
        this.renderState = 'swim';
      }
    }

    let waveTime = this.phase;
    let secondaryTime = this.swimPhase;

    if (this.renderState !== 'die') {
      this.age += dt;
      const swimRate = this.config.frequency * this.swimFlutter;
      waveTime = this.age * swimRate + this.phase;
      secondaryTime = this.age * (swimRate * 1.7 + 0.35) + this.swimPhase;
      const behaviorTags = this.config.behaviorTags ?? [];
      const dashPulse = behaviorTags.includes('dash') ? 1 + Math.max(0, Math.sin(this.age * 2.8 + this.phase)) * 0.42 : 1;
      const escapePulse = behaviorTags.includes('fast_escape') && this.pressureStateTime > 0 ? 1 + Math.min(0.45, this.pressureStateRatio * 0.32) : 1;
      const circleWave = behaviorTags.includes('circle') ? Math.sin(this.age * 1.6 + this.phase) * this.config.radius * 0.42 : 0;
      const guardWave = behaviorTags.includes('guard') ? Math.sin(this.age * 0.9 + this.phase) * this.config.radius * 0.28 : 0;
      const speedPulse = 1 + Math.sin(secondaryTime) * this.getSpeedPulseAmount();
      const pressureSpeed = this.pressureStateTime > 0 ? 1 - Math.min(0.32, this.pressureStateRatio * 0.28) : 1;
      const pathSpeed = this.config.speed * speedMultiplier * speedPulse * pressureSpeed * dashPulse * escapePulse;
      this.pathT = Math.min(1.08, this.pathT + (pathSpeed * dt) / this.swimPath.length);
      const pathPoint = this.getBezierPoint(this.pathT);
      const tangent = this.getBezierTangent(this.pathT);
      const tangentLength = Math.max(0.001, Math.hypot(tangent.x, tangent.y));
      const normalX = -tangent.y / tangentLength;
      const normalY = tangent.x / tangentLength;
      const currentSway =
        Math.sin(waveTime) * this.config.amplitude * 0.72 +
        Math.sin(secondaryTime) * this.config.amplitude * 0.22 +
        Math.sin(this.age * 0.8 + this.pathSwayPhase) * this.pathSwayStrength +
        circleWave +
        guardWave;
      const x = pathPoint.x + normalX * currentSway;
      const y = pathPoint.y + normalY * currentSway;
      this.node.setPosition(x, y, 0);
      this.updatePathTilt(dt, tangent.x, tangent.y, currentSway, waveTime, secondaryTime);
    }

    if (this.renderMode === 'sprite' || this.renderMode === 'skeleton') {
      this.tickAnimation(dt);
      this.updateSwimPose(waveTime, secondaryTime);
    }
    this.updatePressureState(dt);
    this.updateHitFlash(dt);
  }

  isActiveInField(): boolean {
    return this.node.active && this.pending <= 0 && this.renderState !== 'die';
  }

  isOutOfBounds(width: number, height: number): boolean {
    if (this.pending > 0 || this.pathT < 0.96) {
      return false;
    }
    return (
      this.node.position.x < -width * 0.82 ||
      this.node.position.x > width * 0.82 ||
      this.node.position.y < -height * 0.82 ||
      this.node.position.y > height * 0.82
    );
  }

  getRadius(): number {
    return this.config.radius;
  }

  playHit(intensity = 1): void {
    if (this.renderState === 'die' || this.pending > 0) {
      return;
    }
    this.hitFlashIntensity = Math.max(0.65, Math.min(1.8, intensity));
    this.hitFlashDuration = 0.12 + this.hitFlashIntensity * 0.055;
    this.hitFlashMaxTime = this.hitFlashDuration;
    this.hitFlashTime = this.hitFlashDuration;
    this.setHitTint(1);
  }

  playPressureFeedback(ratio: number): void {
    if (this.renderState === 'die' || this.pending > 0) {
      return;
    }
    this.pressureStateRatio = Math.max(0, Math.min(1.4, ratio));
    this.pressureStateTime = 0.9 + Math.min(0.7, ratio * 0.45);
    this.playHit(1 + Math.min(0.75, ratio * 0.5));
  }

  setValueHintBadge(text: string, color: Color): void {
    if (this.config.special || !text) {
      return;
    }
    this.specialBadgeNode.active = true;
    this.specialBadgeNode.setPosition(0, this.config.radius + 34, 0);
    this.specialBadgeLabel.string = text;
    this.specialBadgeLabel.color = color;
    this.specialBadgeGraphics.clear();
    this.specialBadgeGraphics.fillColor = new Color(3, 18, 36, 210);
    this.specialBadgeGraphics.roundRect(-17, -11, 34, 22, 8);
    this.specialBadgeGraphics.fill();
    this.specialBadgeGraphics.strokeColor = color;
    this.specialBadgeGraphics.lineWidth = 2;
    this.specialBadgeGraphics.roundRect(-17, -11, 34, 22, 8);
    this.specialBadgeGraphics.stroke();
  }

  playDie(onComplete: () => void): void {
    if (this.renderState === 'die') {
      return;
    }

    this.recycleCallback = onComplete;
    this.renderState = 'die';
    this.hitFlashTime = 0;
    this.hitFlashDuration = 0.14;
    this.hitFlashMaxTime = 0.14;
    this.hitFlashIntensity = 1;
    this.pressureStateTime = 0;
    this.pressureStateRatio = 0;
    this.node.setScale(1, 1, 1);
    this.setHitTint(0);

    if (!this.visualAssets?.die) {
      this.finishDie();
      return;
    }

    this.playDieClip(this.visualAssets.die);
  }

  private syncLayer(): void {
    this.node.layer = this.node.parent?.layer ?? this.node.layer;
    this.shadowNode.layer = this.node.layer;
    this.spriteNode.layer = this.node.layer;
    this.skeletonRoot.layer = this.node.layer;
    this.skeletonBody.layer = this.node.layer;
    this.skeletonHead.layer = this.node.layer;
    this.skeletonTail.layer = this.node.layer;
    this.skeletonTopFin.layer = this.node.layer;
    this.skeletonBottomFin.layer = this.node.layer;
    this.skeletonSideFin.layer = this.node.layer;
    this.specialBadgeNode.layer = this.node.layer;
  }

  private applyVisualAssets(assets: FishVisualAssets): void {
    this.visualAssets = assets;
    if (assets.mode !== 'sprite' || !assets.swim) {
      this.renderMode = 'missing';
      this.graphics.clear();
      this.graphics.enabled = false;
      this.hideSpriteNodes();
      if (this.renderState === 'die') {
        this.finishDie();
      }
      return;
    }

    this.renderMode = assets.skeleton ? 'skeleton' : 'sprite';
    this.graphics.clear();
    this.graphics.enabled = false;
    this.spriteNode.active = this.renderMode === 'sprite';
    this.skeletonRoot.active = this.renderMode === 'skeleton';
    this.shadowNode.active = Boolean(assets.shadow);

    if (assets.shadow) {
      this.shadowSprite.spriteFrame = assets.shadow;
      this.shadowSprite.color = new Color(255, 255, 255, 82);
      this.fitShadow(assets.shadow);
    } else {
      this.shadowSprite.spriteFrame = null;
    }

    if (this.renderMode === 'skeleton' && assets.skeleton) {
      this.applySkeletonAssets(assets.skeleton);
    }

    if (this.renderState === 'die' && assets.die) {
      this.playDieClip(assets.die);
      return;
    }

    this.setClip(assets.swim, this.pending > 0 ? 'pending' : 'swim');
  }

  private tickAnimation(dt: number): void {
    if (!this.currentClip || this.renderState === 'pending') {
      return;
    }

    this.animationTime += dt;
    const clip = this.currentClip;
    const nextIndex = Math.floor(this.animationTime * clip.config.fps * this.getAnimationSpeedScale());

    if (clip.config.loop) {
      this.applyFrame(nextIndex % clip.frames.length);
      return;
    }

    if (nextIndex < clip.frames.length) {
      this.applyFrame(nextIndex);
      return;
    }

    this.applyFrame(clip.frames.length - 1);
    if (this.renderState === 'die') {
      this.finishDie();
    }
  }

  private startSwim(): void {
    if (!this.visualAssets?.swim) {
      return;
    }
    this.setClip(this.visualAssets.swim, this.pending > 0 ? 'pending' : 'swim');
  }

  private setClip(clip: LoadedSequenceClip, state: FishRenderState): void {
    this.currentClip = clip;
    this.renderState = state;
    this.animationTime = state === 'swim' ? Math.random() * clip.frames.length / Math.max(1, clip.config.fps) : 0;
    this.currentFrameIndex = -1;
    const initialFrame = state === 'swim' ? Math.floor(this.animationTime * clip.config.fps) % clip.frames.length : 0;
    this.applyFrame(initialFrame);
  }

  private playDieClip(clip: LoadedSequenceClip): void {
    this.skeletonRoot.active = false;
    this.spriteNode.active = true;
    this.spriteNode.angle = 0;
    this.spriteNode.setPosition(0, 0, 0);
    this.skeletonRoot.angle = 0;
    this.skeletonRoot.setPosition(0, 0, 0);
    this.skeletonHead.angle = 0;
    this.skeletonTail.angle = 0;
    this.skeletonTopFin.angle = 0;
    this.skeletonBottomFin.angle = 0;
    this.skeletonSideFin.angle = 0;
    this.setClip(clip, 'die');
  }

  private applyFrame(index: number): void {
    if (!this.currentClip || this.currentFrameIndex === index) {
      return;
    }
    this.currentFrameIndex = index;
    const frame = this.currentClip.frames[index];
    this.sprite.spriteFrame = frame;
    this.fitSprite(frame);
  }

  private createSwimPath(startX: number, startY: number, endX: number, endY: number): SwimPath {
    const dx = endX - startX;
    const dy = endY - startY;
    const travel = Math.max(1, Math.hypot(dx, dy));
    const unitX = dx / travel;
    const unitY = dy / travel;
    const normalX = -unitY;
    const normalY = unitX;
    const wander = this.getPathWanderDistance();
    const waveSign = Math.random() > 0.5 ? 1 : -1;
    const control1Distance = travel * this.randomRange(0.22, 0.36);
    const control2Distance = travel * this.randomRange(0.62, 0.82);
    const control1Offset = waveSign * this.randomRange(wander * 0.35, wander);
    const control2Offset = -waveSign * this.randomRange(wander * 0.28, wander * 0.9);
    const control1X = startX + unitX * control1Distance + normalX * control1Offset;
    const control1Y = startY + unitY * control1Distance + normalY * control1Offset;
    const control2X = startX + unitX * control2Distance + normalX * control2Offset;
    const control2Y = startY + unitY * control2Distance + normalY * control2Offset;
    const length = this.estimateBezierLength(startX, startY, control1X, control1Y, control2X, control2Y, endX, endY);
    return { startX, startY, control1X, control1Y, control2X, control2Y, endX, endY, length };
  }

  private getBezierPoint(t: number): { x: number; y: number } {
    const clamped = Math.max(0, Math.min(1, t));
    const inv = 1 - clamped;
    const inv2 = inv * inv;
    const t2 = clamped * clamped;
    const path = this.swimPath;
    return {
      x: inv2 * inv * path.startX + 3 * inv2 * clamped * path.control1X + 3 * inv * t2 * path.control2X + t2 * clamped * path.endX,
      y: inv2 * inv * path.startY + 3 * inv2 * clamped * path.control1Y + 3 * inv * t2 * path.control2Y + t2 * clamped * path.endY,
    };
  }

  private getBezierTangent(t: number): { x: number; y: number } {
    const clamped = Math.max(0, Math.min(1, t));
    const inv = 1 - clamped;
    const path = this.swimPath;
    return {
      x:
        3 * inv * inv * (path.control1X - path.startX) +
        6 * inv * clamped * (path.control2X - path.control1X) +
        3 * clamped * clamped * (path.endX - path.control2X),
      y:
        3 * inv * inv * (path.control1Y - path.startY) +
        6 * inv * clamped * (path.control2Y - path.control1Y) +
        3 * clamped * clamped * (path.endY - path.control2Y),
    };
  }

  private estimateBezierLength(startX: number, startY: number, control1X: number, control1Y: number, control2X: number, control2Y: number, endX: number, endY: number): number {
    let length = 0;
    let lastX = startX;
    let lastY = startY;
    for (let index = 1; index <= 14; index += 1) {
      const t = index / 14;
      const inv = 1 - t;
      const inv2 = inv * inv;
      const t2 = t * t;
      const x = inv2 * inv * startX + 3 * inv2 * t * control1X + 3 * inv * t2 * control2X + t2 * t * endX;
      const y = inv2 * inv * startY + 3 * inv2 * t * control1Y + 3 * inv * t2 * control2Y + t2 * t * endY;
      length += Math.hypot(x - lastX, y - lastY);
      lastX = x;
      lastY = y;
    }
    return Math.max(1, length);
  }

  private getPathWanderDistance(): number {
    const base = this.config.amplitude * 2.4 + this.config.radius * 0.8;
    switch (this.config.sizeBand) {
      case 'tiny':
      case 'small':
        return Math.max(42, Math.min(118, base));
      case 'mid':
        return Math.max(52, Math.min(138, base));
      case 'big':
      case 'huge':
        return Math.max(46, Math.min(112, base * 0.72));
      default:
        return Math.max(34, Math.min(86, base * 0.52));
    }
  }

  private getPathSwayStrength(): number {
    switch (this.config.sizeBand) {
      case 'tiny':
      case 'small':
        return this.config.radius * this.randomRange(0.18, 0.34);
      case 'mid':
        return this.config.radius * this.randomRange(0.12, 0.24);
      case 'big':
      case 'huge':
        return this.config.radius * this.randomRange(0.07, 0.16);
      default:
        return this.config.radius * this.randomRange(0.04, 0.1);
    }
  }

  private randomRange(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }

  private updatePathTilt(dt: number, tangentX: number, tangentY: number, sway: number, waveTime: number, secondaryTime: number): void {
    const forwardX = Math.max(0.001, Math.abs(tangentX));
    const slopeAngle = Math.atan2(tangentY, forwardX) * (180 / Math.PI);
    const swayTilt = Math.cos(waveTime) * 2.4 + Math.sin(secondaryTime) * 1.3 + Math.sign(sway) * Math.min(2.2, Math.abs(sway) * 0.035);
    const targetAngle = this.clampTilt(this.direction * (slopeAngle + swayTilt));
    const blend = Math.min(1, dt * 7);
    this.node.angle += (targetAngle - this.node.angle) * blend;
  }

  private updateSwimPose(waveTime: number, secondaryTime: number): void {
    if (this.renderMode === 'skeleton') {
      this.updateSkeletonPose(waveTime, secondaryTime);
      return;
    }

    if (this.renderMode !== 'sprite' || this.renderState !== 'swim') {
      this.spriteNode.angle = 0;
      this.spriteNode.setPosition(0, 0, 0);
      this.spriteNode.setScale(this.spriteBaseScale * this.getFacingScaleSign(), this.spriteBaseScale, 1);
      return;
    }

    const tailBeat = Math.sin(secondaryTime);
    const wiggle = tailBeat * this.getBodyWiggleAmount();
    const bob = Math.sin(waveTime * 1.35) * this.config.radius * this.getBodyBobAmount();
    const thrust = Math.cos(secondaryTime) * this.config.radius * this.getBodyThrustAmount();
    const squash = 1 + Math.sin(secondaryTime + Math.PI * 0.5) * this.getBodySquashAmount();
    const scaleSign = this.getFacingScaleSign();
    this.spriteNode.angle = this.direction * wiggle;
    this.spriteNode.setPosition(this.direction * thrust, bob, 0);
    this.spriteNode.setScale(this.spriteBaseScale * scaleSign * squash, this.spriteBaseScale / squash, 1);
  }

  private updatePressureState(dt: number): void {
    if (this.pressureStateTime <= 0) {
      return;
    }
    this.pressureStateTime = Math.max(0, this.pressureStateTime - dt);
    if (this.hitFlashTime <= 0) {
      this.setHitTint(Math.min(0.42, this.pressureStateRatio * 0.24));
    }
  }

  private updateHitFlash(dt: number): void {
    if (this.hitFlashTime <= 0) {
      this.node.setScale(1, 1, 1);
      if (this.pressureStateTime <= 0) {
        this.setHitTint(0);
      }
      return;
    }

    this.hitFlashTime = Math.max(0, this.hitFlashTime - dt);
    const ratio = this.hitFlashTime / Math.max(0.001, this.hitFlashMaxTime);
    const pulse = 1 + Math.sin(ratio * Math.PI) * (0.06 + this.hitFlashIntensity * 0.035);
    this.node.setScale(pulse, pulse, 1);
    this.setHitTint(ratio * this.hitFlashIntensity);
  }

  private setHitTint(ratio: number): void {
    const clamped = Math.max(0, Math.min(1.8, ratio));
    const warn = this.pressureStateTime > 0 ? Math.min(1, this.pressureStateRatio) : 0;
    const color = new Color(
      255,
      255 - Math.round(clamped * 58) - Math.round(warn * 28),
      255 - Math.round(clamped * 84) - Math.round(warn * 72),
      255,
    );
    this.sprite.color = color;
    this.skeletonBodySprite.color = color;
    this.skeletonHeadSprite.color = color;
    this.skeletonTailSprite.color = color;
    this.skeletonTopFinSprite.color = color;
    this.skeletonBottomFinSprite.color = color;
    this.skeletonSideFinSprite.color = color;
  }

  private drawSpecialBadge(): void {
    const shouldBadge = Boolean(this.config.special) || this.config.sizeBand === 'boss' || this.config.rarity === 'elite' || this.config.rarity === 'legend' || this.config.rarity === 'rare';
    if (!shouldBadge) {
      this.hideSpecialBadge();
      return;
    }
    const width = this.config.sizeBand === 'boss' ? 48 : 34;
    const height = 22;
    const y = this.config.radius + 34;
    const color = this.getSpecialBadgeColor();
    this.specialBadgeNode.active = true;
    this.specialBadgeNode.setPosition(0, y, 0);
    this.specialBadgeLabel.string = this.getSpecialBadgeText();
    this.specialBadgeLabel.color = color;
    this.specialBadgeGraphics.clear();
    this.specialBadgeGraphics.fillColor = new Color(3, 18, 36, 210);
    this.specialBadgeGraphics.roundRect(-width / 2, -height / 2, width, height, 8);
    this.specialBadgeGraphics.fill();
    this.specialBadgeGraphics.strokeColor = color;
    this.specialBadgeGraphics.lineWidth = 2;
    this.specialBadgeGraphics.roundRect(-width / 2, -height / 2, width, height, 8);
    this.specialBadgeGraphics.stroke();
  }

  private hideSpecialBadge(): void {
    if (!this.specialBadgeNode) {
      return;
    }
    this.specialBadgeNode.active = false;
    this.specialBadgeGraphics.clear();
    this.specialBadgeLabel.string = '';
  }

  private getSpecialBadgeText(): string {
    if (this.config.special) {
      const badges: Record<string, string> = {
        treasure: '宝',
        bomb: '爆',
        freeze: '冰',
        lightning: '电',
        multiplier: '倍',
        shield: '盾',
      };
      return badges[this.config.special] ?? '特';
    }
    if (this.config.sizeBand === 'boss') {
      return 'Boss';
    }
    return '稀';
  }

  private getSpecialBadgeColor(): Color {
    if (!this.config.special) {
      return this.config.sizeBand === 'boss' ? new Color(255, 112, 84, 255) : new Color(255, 238, 144, 255);
    }
    switch (this.config.special) {
      case 'bomb':
        return new Color(255, 132, 112, 255);
      case 'freeze':
        return new Color(142, 232, 255, 255);
      case 'lightning':
        return new Color(166, 226, 255, 255);
      case 'multiplier':
        return new Color(255, 210, 96, 255);
      case 'shield':
        return new Color(118, 210, 255, 255);
      default:
        return new Color(255, 238, 144, 255);
    }
  }

  private clampTilt(angle: number): number {
    const limit = this.getTiltLimit();
    return Math.max(-limit, Math.min(limit, angle));
  }

  private getTiltLimit(): number {
    switch (this.config.sizeBand) {
      case 'tiny':
      case 'small':
        return 15;
      case 'mid':
        return 11;
      case 'big':
        return 8;
      default:
        return 6;
    }
  }

  private getSpeedPulseAmount(): number {
    switch (this.config.sizeBand) {
      case 'tiny':
      case 'small':
        return 0.12;
      case 'mid':
        return 0.09;
      case 'big':
        return 0.065;
      default:
        return 0.045;
    }
  }

  private getAnimationSpeedScale(): number {
    switch (this.config.sizeBand) {
      case 'tiny':
      case 'small':
        return 0.9;
      case 'mid':
        return 0.82;
      case 'big':
        return 0.74;
      default:
        return 0.68;
    }
  }

  private getBodyWiggleAmount(): number {
    switch (this.config.sizeBand) {
      case 'tiny':
      case 'small':
        return 4.2;
      case 'mid':
        return 3.2;
      case 'big':
        return 2.4;
      default:
        return 1.8;
    }
  }

  private getBodyBobAmount(): number {
    switch (this.config.sizeBand) {
      case 'tiny':
      case 'small':
        return 0.052;
      case 'mid':
        return 0.038;
      case 'big':
        return 0.03;
      default:
        return 0.022;
    }
  }

  private getBodySquashAmount(): number {
    switch (this.config.sizeBand) {
      case 'tiny':
      case 'small':
        return 0.032;
      case 'mid':
        return 0.026;
      case 'big':
        return 0.02;
      default:
        return 0.014;
    }
  }

  private getBodyThrustAmount(): number {
    switch (this.config.sizeBand) {
      case 'tiny':
      case 'small':
        return 0.1;
      case 'mid':
        return 0.075;
      case 'big':
        return 0.055;
      default:
        return 0.04;
    }
  }

  private fitSprite(frame: SpriteFrame): void {
    const width = Math.max(1, frame.rect.width);
    const height = Math.max(1, frame.rect.height);
    const targetWidth = this.config.radius * this.getVisualWidthScale();
    const targetHeight = this.config.radius * this.getVisualHeightScale();
    const scale = Math.min(targetWidth / width, targetHeight / height);
    this.spriteBaseScale = scale;
    this.spriteNode.setScale(scale * this.getFacingScaleSign(), scale, 1);
    this.spriteNode.setPosition(0, 0, 0);
  }

  private getVisualWidthScale(): number {
    switch (this.config.sizeBand) {
      case 'tiny':
        return 3.45;
      case 'small':
        return 3.55;
      case 'mid':
        return 3.4;
      case 'big':
        return 3.2;
      case 'huge':
        return 2.88;
      default:
        return 2.7;
    }
  }

  private getVisualHeightScale(): number {
    switch (this.config.sizeBand) {
      case 'tiny':
        return 2.2;
      case 'small':
        return 2.3;
      case 'mid':
        return 2.18;
      case 'big':
        return 2.02;
      case 'huge':
        return 1.84;
      default:
        return 1.72;
    }
  }

  private applySkeletonAssets(assets: FishSkeletonAssets): void {
    this.skeletonBodySprite.spriteFrame = assets.body ?? null;
    this.skeletonHeadSprite.spriteFrame = assets.head ?? null;
    this.skeletonTailSprite.spriteFrame = assets.tail ?? null;
    this.skeletonTopFinSprite.spriteFrame = assets.topFin ?? null;
    this.skeletonBottomFinSprite.spriteFrame = assets.bottomFin ?? null;
    this.skeletonSideFinSprite.spriteFrame = assets.sideFin ?? null;
    this.skeletonBody.active = Boolean(assets.body);
    this.skeletonHead.active = Boolean(assets.head);
    this.skeletonTail.active = Boolean(assets.tail);
    this.skeletonTopFin.active = Boolean(assets.topFin);
    this.skeletonBottomFin.active = Boolean(assets.bottomFin);
    this.skeletonSideFin.active = Boolean(assets.sideFin);
    const headPivot = assets.config.headPivot ?? { x: this.getSourceFacing() === 'left' ? 0.35 : 0.65, y: 0.52 };
    const tailPivot = assets.config.tailPivot ?? { x: this.getSourceFacing() === 'left' ? 0.98 : 0.02, y: 0.5 };
    const topFinPivot = assets.config.topFinPivot ?? { x: 0.5, y: 0.54 };
    const bottomFinPivot = assets.config.bottomFinPivot ?? { x: 0.5, y: 0.5 };
    const sideFinPivot = assets.config.sideFinPivot ?? { x: 0.5, y: 0.5 };
    this.fitSkeletonPart(this.skeletonBody, assets.body, 0.5, 0.5);
    this.fitSkeletonPart(this.skeletonHead, assets.head, headPivot.x, headPivot.y);
    this.fitSkeletonPart(this.skeletonTail, assets.tail, tailPivot.x, tailPivot.y);
    this.fitSkeletonPart(this.skeletonTopFin, assets.topFin, topFinPivot.x, topFinPivot.y);
    this.fitSkeletonPart(this.skeletonBottomFin, assets.bottomFin, bottomFinPivot.x, bottomFinPivot.y);
    this.fitSkeletonPart(this.skeletonSideFin, assets.sideFin, sideFinPivot.x, sideFinPivot.y);

    const frame = assets.body;
    if (!frame) {
      return;
    }

    const width = Math.max(1, frame.rect.width);
    const height = Math.max(1, frame.rect.height);
    const targetWidth = this.config.radius * (this.getVisualWidthScale() + 0.15);
    const targetHeight = this.config.radius * (this.getVisualHeightScale() + 0.05);
    this.skeletonBaseScale = Math.min(targetWidth / width, targetHeight / height);
    this.skeletonRoot.setScale(this.skeletonBaseScale * this.getFacingScaleSign(), this.skeletonBaseScale, 1);
    this.skeletonRoot.setPosition(0, 0, 0);
    this.layoutSkeletonParts(assets);
  }

  private fitSkeletonPart(node: Node, frame: SpriteFrame | undefined, anchorX: number, anchorY: number): void {
    const transform = node.getComponent(UITransform);
    transform?.setAnchorPoint(anchorX, anchorY);
    if (!frame) {
      return;
    }
    transform?.setContentSize(frame.rect.width, frame.rect.height);
  }

  private layoutSkeletonParts(assets: FishSkeletonAssets): void {
    const bodyFrame = assets.body;
    if (!bodyFrame) {
      return;
    }

    const width = bodyFrame.rect.width;
    const height = bodyFrame.rect.height;
    const headPivot = assets.config.headPivot ?? { x: this.getSourceFacing() === 'left' ? 0.35 : 0.65, y: 0.52 };
    const tailPivot = assets.config.tailPivot ?? { x: this.getSourceFacing() === 'left' ? 0.98 : 0.02, y: 0.5 };
    const topFinPivot = assets.config.topFinPivot ?? { x: 0.5, y: 0.54 };
    const bottomFinPivot = assets.config.bottomFinPivot ?? { x: 0.5, y: 0.5 };
    const sideFinPivot = assets.config.sideFinPivot ?? { x: 0.5, y: 0.5 };
    const tailPivotX = tailPivot.x * width - width / 2;
    const tailPivotY = tailPivot.y * height - height / 2;

    const headSameCanvas = this.isSameCanvasPart(assets.head, bodyFrame);
    const topFinSameCanvas = this.isSameCanvasPart(assets.topFin, bodyFrame);
    const bottomFinSameCanvas = this.isSameCanvasPart(assets.bottomFin, bodyFrame);
    const sideFinSameCanvas = this.isSameCanvasPart(assets.sideFin, bodyFrame);

    this.skeletonBody.setPosition(0, 0, 0);
    this.skeletonHead.setPosition(headSameCanvas ? this.getSameCanvasPivotX(width, headPivot.x) : -width * 0.2, headSameCanvas ? this.getSameCanvasPivotY(height, headPivot.y) : 0, 0);
    this.skeletonTail.setPosition(tailPivotX, tailPivotY, 0);
    this.skeletonTopFin.setPosition(topFinSameCanvas ? this.getSameCanvasPivotX(width, topFinPivot.x) : 0, topFinSameCanvas ? this.getSameCanvasPivotY(height, topFinPivot.y) : height * 0.12, 0);
    this.skeletonBottomFin.setPosition(bottomFinSameCanvas ? this.getSameCanvasPivotX(width, bottomFinPivot.x) : 0, bottomFinSameCanvas ? this.getSameCanvasPivotY(height, bottomFinPivot.y) : -height * 0.1, 0);
    this.skeletonSideFin.setPosition(sideFinSameCanvas ? this.getSameCanvasPivotX(width, sideFinPivot.x) : -width * 0.04, sideFinSameCanvas ? this.getSameCanvasPivotY(height, sideFinPivot.y) : -height * 0.02, 0);
  }

  private getSameCanvasPivotX(width: number, pivotX: number): number {
    return pivotX * width - width / 2;
  }

  private getSameCanvasPivotY(height: number, pivotY: number): number {
    return pivotY * height - height / 2;
  }

  private isSameCanvasPart(part: SpriteFrame | undefined, body: SpriteFrame): boolean {
    return Boolean(part && Math.abs(part.rect.width - body.rect.width) < 1 && Math.abs(part.rect.height - body.rect.height) < 1);
  }

  private updateSkeletonPose(waveTime: number, secondaryTime: number): void {
    const skeleton = this.visualAssets?.skeleton;
    if (!skeleton || this.renderState !== 'swim') {
      this.skeletonRoot.angle = 0;
      this.skeletonRoot.setPosition(0, 0, 0);
      this.skeletonRoot.setScale(this.skeletonBaseScale * this.getFacingScaleSign(), this.skeletonBaseScale, 1);
      return;
    }

    const config = skeleton.config;
    const motionProfile = config.motionProfile ?? 'swim';
    const tailSwing = config.tailSwingDeg ?? this.getSkeletonTailSwingDeg();
    const finSwing = config.finSwingDeg ?? this.getSkeletonFinSwingDeg();
    const bodyBob = config.bodyBob ?? this.getSkeletonBodyBob();
    const bodyRoll = config.bodyRollDeg ?? this.getSkeletonBodyRollDeg();
    const swimRate = config.swimRate ?? 1;

    // Primary phase drives tail beat
    const skeletonPhase = this.age * swimRate + this.swimPhase;
    // Secondary phase for body bob/roll (slower, offset)
    const bodyPhase = this.age * swimRate * 0.42 + this.phase;

    // --- Asymmetric tail beat: fast stroke one way, slow return ---
    // Using a shaped sine: sin(x) + 0.25*sin(2x) gives a sharper peak
    const rawTail = Math.sin(skeletonPhase) + 0.25 * Math.sin(skeletonPhase * 2);
    // Normalize to roughly [-1, 1] range (max of sin+0.25sin2x ≈ 1.17)
    const tailBeat = rawTail / 1.17;

    // --- Forward thrust: body pushes forward on each tail stroke ---
    const thrust = Math.cos(skeletonPhase) * this.config.radius * 0.012;

    // --- Secondary tail wiggle for liveliness ---
    const secondaryWiggle = Math.sin(skeletonPhase * 2.3 + 1.2) * tailSwing * 0.08;

    // --- Fin beat with phase offset ---
    const finBeat = Math.sin(skeletonPhase + Math.PI * 0.55);
    const finSecondary = Math.sin(skeletonPhase * 1.6 + 0.8) * 0.3;

    // --- Body bob and squash ---
    const bob = Math.sin(bodyPhase * 0.82) * bodyBob;
    const squash = 1 + Math.sin(skeletonPhase + Math.PI * 0.5) * this.getBodySquashAmount() * 0.75;

    if (motionProfile === 'armored') {
      const heavyBeat = Math.sin(skeletonPhase * 0.82);
      const bodyHeave = Math.sin(bodyPhase * 0.58) * bodyBob;
      const thrust = Math.cos(skeletonPhase * 0.72) * this.config.radius * 0.0075;
      const squashAmount = 1 + Math.sin(skeletonPhase * 0.7 + Math.PI * 0.35) * this.getBodySquashAmount() * 0.22;
      const headJab = Math.sin(skeletonPhase * 0.94 + 0.45) * Math.max(1.4, tailSwing * 0.42);
      const tailDrag = Math.sin(skeletonPhase * 0.9 + 1.2) * tailSwing * 0.45;
      const bodyLean = Math.sin(bodyPhase * 0.33) * bodyRoll;

      this.skeletonRoot.angle = this.direction * bodyLean;
      this.skeletonRoot.setPosition(this.direction * thrust, bodyHeave, 0);
      this.skeletonRoot.setScale(this.skeletonBaseScale * this.getFacingScaleSign() * squashAmount, this.skeletonBaseScale / squashAmount, 1);

      this.skeletonBody.angle = this.direction * Math.sin(bodyPhase * 0.44) * bodyRoll * 0.22;
      this.skeletonHead.angle = this.direction * headJab;
      this.skeletonTail.angle = this.direction * tailDrag;
      this.skeletonTopFin.angle = 0;
      this.skeletonBottomFin.angle = 0;
      this.skeletonSideFin.angle = -this.direction * heavyBeat * Math.max(0.6, finSwing * 0.35);
      return;
    }

    // --- Apply to SkeletonRoot (whole fish) ---
    this.skeletonRoot.angle = this.direction * Math.sin(bodyPhase * 0.35) * bodyRoll;
    this.skeletonRoot.setPosition(this.direction * thrust, bob, 0);
    this.skeletonRoot.setScale(this.skeletonBaseScale * this.getFacingScaleSign() * squash, this.skeletonBaseScale / squash, 1);

    // --- Body: very subtle counter-roll (children follow automatically) ---
    this.skeletonBody.angle = this.direction * Math.sin(bodyPhase * 0.58) * bodyRoll * 0.15;

    // --- Head: gentle counter-sway, much smaller than tail to avoid neck gap ---
    // Since Head is now a child of Body, it inherits Body's roll.
    // Keep head motion minimal to prevent neck disconnection.
    this.skeletonHead.angle = -this.direction * tailBeat * Math.min(1.5, tailSwing * 0.12);

    // --- Tail: main propulsion swing + secondary wiggle ---
    this.skeletonTail.angle = this.direction * (tailBeat * tailSwing + secondaryWiggle);

    // --- Fins: phase-offset flutter with secondary layer ---
    this.skeletonTopFin.angle = -this.direction * (finBeat + finSecondary) * finSwing * 0.9;
    this.skeletonBottomFin.angle = this.direction * Math.sin(skeletonPhase + Math.PI * 0.15) * finSwing * 0.8;
    this.skeletonSideFin.angle = -this.direction * Math.sin(skeletonPhase + Math.PI * 0.72) * finSwing * 1.15;
  }

  private getSkeletonTailSwingDeg(): number {
    switch (this.config.sizeBand) {
      case 'small':
      case 'tiny':
        return 14;
      case 'mid':
        return 11;
      case 'big':
        return 9;
      case 'huge':
        return 7;
      default:
        return 5;
    }
  }

  private getSkeletonFinSwingDeg(): number {
    switch (this.config.sizeBand) {
      case 'small':
      case 'tiny':
        return 6;
      case 'mid':
        return 5;
      case 'big':
        return 4;
      default:
        return 3;
    }
  }

  private getSkeletonBodyBob(): number {
    return this.config.sizeBand === 'boss' ? 1.5 : this.config.radius * 0.04;
  }

  private getSkeletonBodyRollDeg(): number {
    return this.config.sizeBand === 'boss' ? 1.2 : 2;
  }

  private getFacingScaleSign(): number {
    return this.getSourceFacing() === 'right' ? this.direction : -this.direction;
  }

  private getSourceFacing(): 'left' | 'right' {
    return this.config.visual?.facing ?? 'right';
  }

  private fitShadow(frame: SpriteFrame): void {
    const width = Math.max(1, frame.rect.width);
    const baseScale = (this.config.radius * 1.65) / width;
    const scale = baseScale * Math.min(1, this.config.visual?.shadowScale ?? 1);
    this.shadowNode.setScale(scale, scale * 0.78, 1);
    this.shadowNode.setPosition(0, -this.config.radius * 0.46, 0);
  }

  private finishDie(): void {
    const callback = this.recycleCallback;
    this.recycleCallback = null;
    callback?.();
  }

  private syncBounds(): void {
    const transform = this.node.getComponent(UITransform)!;
    transform.setContentSize(Math.max(180, this.config.radius * 6), Math.max(100, this.config.radius * 4.5));
  }

  private hideSpriteNodes(): void {
    this.spriteNode.active = false;
    this.skeletonRoot.active = false;
    this.shadowNode.active = false;
    this.spriteNode.angle = 0;
    this.spriteNode.setPosition(0, 0, 0);
    this.skeletonRoot.angle = 0;
    this.skeletonRoot.setPosition(0, 0, 0);
    this.skeletonHead.angle = 0;
    this.skeletonTail.angle = 0;
    this.skeletonTopFin.angle = 0;
    this.skeletonBottomFin.angle = 0;
    this.skeletonSideFin.angle = 0;
    this.sprite.spriteFrame = null;
    this.shadowSprite.spriteFrame = null;
    this.skeletonBodySprite.spriteFrame = null;
    this.skeletonHeadSprite.spriteFrame = null;
    this.skeletonTailSprite.spriteFrame = null;
    this.skeletonTopFinSprite.spriteFrame = null;
    this.skeletonBottomFinSprite.spriteFrame = null;
    this.skeletonSideFinSprite.spriteFrame = null;
  }

  private createSkeletonPart(name: string, parent: Node): Node {
    const node = new Node(name);
    node.layer = this.node.layer;
    node.setParent(parent);
    node.addComponent(UITransform);
    node.addComponent(Sprite);
    node.active = false;
    return node;
  }

}
