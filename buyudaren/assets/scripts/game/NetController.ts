import { _decorator, Color, Component, Graphics, UITransform, Vec3 } from 'cc';

const { ccclass } = _decorator;

@ccclass('NetController')
export class NetController extends Component {
  radius = 48;
  life = 0.25;
  private maxLife = 0.28;
  private level = 1;

  onLoad(): void {
    this.node.addComponent(UITransform).setContentSize(200, 200);
  }

  onSpawn(position: Vec3, radius: number, level = 1): void {
    this.node.layer = this.node.parent?.layer ?? this.node.layer;
    this.node.setPosition(position);
    this.radius = radius;
    this.level = level;
    this.maxLife = 0.28 + Math.min(0.18, level * 0.014);
    this.life = this.maxLife;
    this.node.setScale(0.2, 0.2, 1);
    this.draw(1);
  }

  tick(dt: number): boolean {
    this.life -= dt;
    const progress = 1 - Math.max(0, this.life) / this.maxLife;
    const scale = 0.2 + progress * (1.02 + Math.min(0.24, this.level * 0.018));
    this.node.setScale(scale, scale, 1);
    this.node.angle += (190 + this.level * 14) * dt;
    this.draw(Math.max(0, this.life / this.maxLife));
    return this.life <= 0;
  }

  private draw(alphaRatio: number): void {
    const graphics = this.node.getComponent(Graphics) ?? this.node.addComponent(Graphics);
    const alpha = Math.floor(230 * alphaRatio);
    const heavy = this.level >= 5;
    const accent = heavy ? new Color(194, 126, 255, 255) : this.level >= 3 ? new Color(255, 220, 92, 255) : new Color(94, 226, 255, 255);
    const spokes = heavy ? 14 : this.level >= 3 ? 12 : 10;
    graphics.clear();
    graphics.fillColor = new Color(accent.r, accent.g, accent.b, Math.floor((heavy ? 48 : 34) * alphaRatio));
    graphics.circle(0, 0, this.radius * 0.92);
    graphics.fill();
    graphics.strokeColor = new Color(230, 250, 255, alpha);
    graphics.lineWidth = 2.2 + Math.min(2.2, this.level * 0.18);
    graphics.circle(0, 0, this.radius);
    graphics.stroke();
    graphics.strokeColor = new Color(accent.r, accent.g, accent.b, Math.floor(160 * alphaRatio));
    graphics.lineWidth = 1.4 + Math.min(1.6, this.level * 0.12);
    graphics.circle(0, 0, this.radius * 0.68);
    graphics.stroke();
    if (heavy) {
      graphics.circle(0, 0, this.radius * 0.42);
      graphics.stroke();
    }
    for (let index = 0; index < spokes; index += 1) {
      const radians = (Math.PI * 2 * index) / spokes;
      graphics.moveTo(Math.cos(radians) * this.radius * 0.22, Math.sin(radians) * this.radius * 0.22);
      graphics.lineTo(Math.cos(radians) * this.radius, Math.sin(radians) * this.radius);
      graphics.stroke();
    }
  }
}
