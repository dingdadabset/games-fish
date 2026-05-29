export interface GameEvents {
  'fever:start': [];
  'fever:end': [];
  'tide:warning': [label: string];
  'tide:started': [id: string, label: string, count: number];
  'boss:spawned': [configId: string, name: string];
}
