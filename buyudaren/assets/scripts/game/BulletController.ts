import { _decorator, Color, Component, Graphics, Node, UITransform, Vec3 } from 'cc';
import { CannonLevelConfig } from '../data/types';

interface TrailParticle {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

const { ccclass } = _decorator;

@ccclass('BulletController')
export class BulletController extends Component {
  radius = 10;
  damage = 1;
  captureBonus = 0;
  netRadius = 48;
  life = 0;
  velocity = new Vec3();

  private graphics!: Graphics;
  private bulletId = 0;
  private bounceCount = 0;
  private maxBounces = 1;
  private trailNode!: Node;
  private trailGraphics!: Graphics;
  private trailColor = new Color(120, 216, 255, 255);
  private readonly particles: TrailParticle[] = [];
  private emitTimer = 0;
  private emitInterval = 0.018;
  private maxParticles = 18;
  private trailPower = 1;
  private level = 1;

  onLoad(): void {
    this.node.addComponent(UITransform).setContentSize(180, 180);
    this.graphics = this.node.getComponent(Graphics) ?? this.node.addComponent(Graphics);
    this.trailNode = new Node('ParticleTrail');
    this.trailNode.layer = this.node.layer;
    this.trailNode.setParent(this.node);
    this.trailGraphics = this.trailNode.addComponent(Graphics);
  }

  onSpawn(position: Vec3, direction: Vec3, config: CannonLevelConfig): void {
    this.node.layer = this.node.parent?.layer ?? this.node.layer;
    this.trailNode.layer = this.node.layer;
    this.node.setPosition(position);
    this.radius = config.bulletRadius;
    this.damage = config.damage;
    this.captureBonus = config.captureBonus;
    this.netRadius = config.netRadius;
    this.life = 1.2;
    this.level = config.level;
    this.bulletId = 0;
    this.bounceCount = 0;
    this.maxBounces = 1;
    this.emitTimer = 0;
    this.emitInterval = Math.max(0.008, 0.022 - config.level * 0.0014);
    this.maxParticles = Math.min(34, 14 + config.level * 2);
    this.trailPower = 0.86 + config.level * 0.09;
    this.particles.length = 0;
    this.trailColor = this.getTrailColor(config.level);
    this.velocity.set(direction.x * config.bulletSpeed, direction.y * config.bulletSpeed, 0);
    this.updateAngleFromVelocity();
    this.draw(config.level);
    this.drawTrail();
  }

  setBulletId(bulletId: number): void {
    this.bulletId = bulletId;
  }

  getBulletId(): number {
    return this.bulletId;
  }

  getLevel(): number {
    return this.level;
  }

  getBounceCount(): number {
    return this.bounceCount;
  }

  canBounce(): boolean {
    return this.bounceCount < this.maxBounces;
  }

  bounce(horizontal: boolean, vertical: boolean): void {
    if (horizontal) {
      this.velocity.x *= -1;
    }
    if (vertical) {
      this.velocity.y *= -1;
    }
    if (horizontal || vertical) {
      this.bounceCount += 1;
      this.updateAngleFromVelocity();
    }
  }

  applyNetworkBounce(position: Vec3, velocityX: number, velocityY: number, bounceCount: number): void {
    this.node.setPosition(position);
    this.velocity.set(velocityX, velocityY, 0);
    this.bounceCount = bounceCount;
    this.life = Math.max(this.life, 0.45);
    this.updateAngleFromVelocity();
  }

  ensurePostBounceLife(minLife = 0.45): void {
    this.life = Math.max(this.life, minLife);
  }

  tick(dt: number): boolean {
    this.life -= dt;
    const next = this.node.position.clone();
    next.x += this.velocity.x * dt;
    next.y += this.velocity.y * dt;
    this.node.setPosition(next);
    this.updateTrail(dt);
    return this.life <= 0;
  }

  private draw(level: number): void {
    const graphics = this.graphics;
    graphics.clear();
    const glow = this.getTrailColor(level);
    const length = this.radius * (2.55 + Math.min(1.35, level * 0.13));
    const outerWidth = this.radius * (1.9 + Math.min(1.05, level * 0.09));
    graphics.fillColor = new Color(glow.r, glow.g, glow.b, 48 + Math.min(58, level * 7));
    graphics.ellipse(0, -this.radius * 0.3, outerWidth, length);
    graphics.fill();
    graphics.fillColor = new Color(glow.r, glow.g, glow.b, 168);
    graphics.ellipse(0, 0, this.radius * 1.22, length * 0.72);
    graphics.fill();
    graphics.fillColor = new Color(255, 250, 214, 245);
    graphics.ellipse(0, this.radius * 0.2, this.radius * 0.55, length * 0.46);
    graphics.fill();
    graphics.strokeColor = new Color(255, 255, 255, 190);
    graphics.lineWidth = level >= 5 ? 3 : 2;
    graphics.ellipse(0, 0, this.radius * 0.92, length * 0.58);
    graphics.stroke();
  }

  private updateAngleFromVelocity(): void {
    this.node.angle = -Math.atan2(this.velocity.x, this.velocity.y) * (180 / Math.PI);
  }

  private updateTrail(dt: number): void {
    this.emitTimer += dt;
    while (this.emitTimer >= this.emitInterval) {
      this.emitTimer -= this.emitInterval;
      const maxLife = 0.22 + this.level * 0.032;
      this.particles.push({
        x: (Math.random() - 0.5) * this.radius * (0.75 + this.level * 0.035),
        y: -this.radius * 0.35,
        radius: this.radius * (0.45 + Math.random() * 0.55) * this.trailPower,
        life: maxLife,
        maxLife,
      });
    }

    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      particle.life -= dt;
      particle.y -= (105 + this.level * 16) * dt;
      particle.x *= 0.985;
      if (particle.life <= 0) {
        this.particles.splice(index, 1);
      }
    }
    if (this.particles.length > this.maxParticles) {
      this.particles.splice(0, this.particles.length - this.maxParticles);
    }
    this.drawTrail();
  }

  private drawTrail(): void {
    this.trailGraphics.clear();
    for (const particle of this.particles) {
      const ratio = Math.max(0, particle.life / particle.maxLife);
      this.trailGraphics.fillColor = new Color(
        this.trailColor.r,
        this.trailColor.g,
        this.trailColor.b,
        Math.floor(130 * ratio),
      );
      this.trailGraphics.ellipse(particle.x, particle.y, particle.radius * 0.72 * ratio, particle.radius * 1.45 * ratio);
      this.trailGraphics.fill();
    }
  }

  private getTrailColor(level: number): Color {
    if (level >= 5) {
      return new Color(182, 122, 255, 255);
    }
    if (level >= 3) {
      return new Color(255, 216, 92, 255);
    }
    return new Color(112, 218, 255, 255);
  }
}
