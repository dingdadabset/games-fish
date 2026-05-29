export interface GameEvents {
  'fever:start': [];
  'fever:end': [];
  'score:changed': [score: number, coins: number];
  'fish:spawned': [fishId: string, sizeBand: string];
  'tide:warning': [label: string];
  'tide:started': [id: string, label: string, count: number];
  'tide:ended': [label: string, earned: number, caught: number];
  'boss:spawned': [configId: string, name: string];
  'boss:escaped': [configId: string, name: string];
  'boss:captured': [configId: string, name: string];
}
