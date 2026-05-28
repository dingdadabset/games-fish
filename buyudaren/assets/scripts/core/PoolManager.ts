import { _decorator, Component, Node } from 'cc';

const { ccclass } = _decorator;

@ccclass('PoolManager')
export class PoolManager extends Component {
  private pools = new Map<string, Node[]>();

  spawn(key: string, factory: () => Node, parent: Node): Node {
    const pool = this.pools.get(key) ?? [];
    const node = pool.pop() ?? factory();
    this.pools.set(key, pool);
    node.active = true;
    node.setParent(parent);
    return node;
  }

  despawn(key: string, node: Node): void {
    node.removeFromParent();
    node.active = false;
    const pool = this.pools.get(key) ?? [];
    pool.push(node);
    this.pools.set(key, pool);
  }

  warm(key: string, count: number, factory: () => Node): void {
    const pool = this.pools.get(key) ?? [];
    while (pool.length < count) {
      const node = factory();
      node.active = false;
      pool.push(node);
    }
    this.pools.set(key, pool);
  }

  clear(): void {
    this.pools.forEach((nodes) => {
      nodes.forEach((node) => node.destroy());
    });
    this.pools.clear();
  }
}
