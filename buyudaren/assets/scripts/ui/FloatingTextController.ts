import { _decorator, Color, Component, Label, Vec3 } from 'cc';

const { ccclass } = _decorator;

@ccclass('FloatingTextController')
export class FloatingTextController extends Component {
  private label!: Label;
  private velocity = new Vec3(0, 36, 0);
  private life = 0;
  private maxLife = 0.7;
  private color = new Color();

  onLoad(): void {
    this.label = this.node.getComponent(Label) ?? this.node.addComponent(Label);
    this.label.fontSize = 26;
    this.label.lineHeight = 28;
  }

  onSpawn(text: string, color: Color, position: Vec3): void {
    this.node.layer = this.node.parent?.layer ?? this.node.layer;
    this.label.string = text;
    this.color = color.clone();
    this.label.color = color;
    this.node.setPosition(position);
    this.maxLife = text.includes('+') || text.includes('狂热') || text.includes('宝藏') || text.includes('Boss') ? 0.95 : 0.62;
    this.life = this.maxLife;
    this.node.setScale(0.78, 0.78, 1);
  }

  tick(dt: number): boolean {
    this.life -= dt;
    const ratio = Math.max(0, this.life / this.maxLife);
    const next = this.node.position.clone();
    next.x += this.velocity.x * dt;
    next.y += this.velocity.y * dt;
    this.node.setPosition(next);
    const pop = 1 + Math.sin((1 - ratio) * Math.PI) * 0.22;
    this.node.setScale(pop, pop, 1);
    this.label.color = new Color(this.color.r, this.color.g, this.color.b, Math.floor(this.color.a * Math.min(1, ratio * 1.45)));
    return this.life <= 0;
  }
}
