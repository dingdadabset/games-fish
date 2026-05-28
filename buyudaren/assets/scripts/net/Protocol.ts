export type PlayerSeat = 0 | 1 | 2 | 3;

export interface PublicPlayerState {
  playerId: string;
  name: string;
  seat: PlayerSeat;
  connected: boolean;
  score: number;
  coins: number;
  combo: number;
  feverRatio: number;
  feverActive: boolean;
  cannonLevel: number;
  aimAngle: number;
  contribution?: number;
  bossDamage?: number;
  mvpCount?: number;
  roomPoints?: number;
  seasonRank?: string;
  avatarId?: string;
  titleId?: string;
}

export interface ServerFishState {
  fishId: number;
  fishConfigId: string;
  spawnTime: number;
  startX: number;
  baseY: number;
  direction: 1 | -1;
  delay: number;
}

export interface WelcomeMessage {
  type: 'welcome';
  playerId: string;
  roomId: string;
  seat: PlayerSeat;
  serverTime: number;
}

export interface RoomGoalLeaderboardEntry {
  playerId: string;
  name: string;
  score: number;
  coins: number;
  contribution: number;
  bossDamage: number;
  mvpCount: number;
  roomPoints: number;
  seasonRank: string;
}

export interface RoomRareSizeLeaderboardEntry {
  playerId: string;
  name: string;
  fishId: string;
  size: number;
  caughtAt: number;
}

export interface RoomGoalState {
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  tideProgress: number;
  tideTarget: number;
  leaderboard: RoomGoalLeaderboardEntry[];
  event?: 'boss_defeated' | 'tide_reward';
  mvp?: RoomGoalLeaderboardEntry;
  reward?: number;
}

export interface RoomTaskState {
  id: string;
  title: string;
  progress: number;
  target: number;
  reward: number;
  expiresAt: number;
  completed: boolean;
}

export interface RoomSettlementAward {
  playerId: string;
  name: string;
  title: string;
  score: number;
  contribution: number;
  reward: number;
  roomPoints?: number;
  seasonRank?: string;
}

export interface RoomSettlementState {
  mvp?: RoomSettlementAward;
  highestOutput?: RoomSettlementAward;
  mostCatch?: RoomSettlementAward;
  bestAssist?: RoomSettlementAward;
  awards: RoomSettlementAward[];
  sharedReward: number;
  createdAt: number;
}

export interface RoomStateMessage {
  type: 'room_state';
  roomId: string;
  serverTime: number;
  players: PublicPlayerState[];
  fish: ServerFishState[];
  roomGoal?: RoomGoalState;
  roomTasks?: RoomTaskState[];
  settlement?: RoomSettlementState;
  rareSizeLeaderboard?: RoomRareSizeLeaderboardEntry[];
}

export interface PlayerJoinedMessage {
  type: 'player_joined';
  serverTime: number;
  player: PublicPlayerState;
}

export interface PlayerLeftMessage {
  type: 'player_left';
  serverTime: number;
  playerId: string;
}

export interface PlayerAimMessage {
  type: 'player_aim';
  serverTime: number;
  playerId: string;
  angle: number;
}

export interface PlayerLevelMessage {
  type: 'player_level';
  serverTime: number;
  playerId: string;
  level: number;
}

export interface BulletFiredMessage {
  type: 'bullet_fired';
  serverTime: number;
  bulletId: number;
  playerId: string;
  seat: PlayerSeat;
  x: number;
  y: number;
  angle: number;
  level: number;
  speed: number;
  radius: number;
  netRadius: number;
  damage: number;
  captureBonus: number;
  coins: number;
}

export interface BulletBouncedMessage {
  type: 'bullet_bounced';
  serverTime: number;
  bulletId: number;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  bounceCount: number;
}

export interface EconomyUpdateMessage {
  type: 'economy_update';
  serverTime: number;
  playerId: string;
  score: number;
  coins: number;
  combo: number;
  feverRatio: number;
  feverActive: boolean;
  contribution?: number;
  bossDamage?: number;
  mvpCount?: number;
  roomPoints?: number;
  seasonRank?: string;
}

export interface FireRejectedMessage {
  type: 'fire_rejected';
  serverTime: number;
  reason: 'NOT_ENOUGH_COINS' | 'COOLDOWN' | string;
}

export interface RoomGoalMessage {
  type: 'room_goal';
  serverTime: number;
  roomGoal: RoomGoalState;
}

export interface RoomTasksMessage {
  type: 'room_tasks';
  serverTime: number;
  roomTasks: RoomTaskState[];
}

export interface RoomSettlementMessage {
  type: 'room_settlement';
  serverTime: number;
  settlement: RoomSettlementState;
}

export interface PlayerQuickPhraseMessage {
  type: 'player_quick_phrase';
  serverTime: number;
  playerId: string;
  name: string;
  phraseId: string;
  text: string;
}

export interface PlayerFocusTargetMessage {
  type: 'player_focus_target';
  serverTime: number;
  playerId: string;
  name: string;
  target: string;
}

export interface RoomCoopSkillMessage {
  type: 'room_coop_skill';
  serverTime: number;
  playerId: string;
  name: string;
  skillId: string;
  boost: number;
  expiresAt: number;
}

export interface ErrorMessage {
  type: 'error';
  serverTime: number;
  code: string;
  message: string;
}

export interface PongMessage {
  type: 'pong';
  serverTime: number;
  clientTime?: number;
}

export type ServerMessage =
  | WelcomeMessage
  | RoomStateMessage
  | PlayerJoinedMessage
  | PlayerLeftMessage
  | PlayerAimMessage
  | PlayerLevelMessage
  | BulletFiredMessage
  | BulletBouncedMessage
  | EconomyUpdateMessage
  | FireRejectedMessage
  | RoomGoalMessage
  | RoomTasksMessage
  | RoomSettlementMessage
  | PlayerQuickPhraseMessage
  | PlayerFocusTargetMessage
  | RoomCoopSkillMessage
  | ErrorMessage
  | PongMessage;

export type ClientMessage =
  | { type: 'join_room'; roomId: string; name: string; avatarId?: string; titleId?: string; rareSizeRecords?: Record<string, { fishId: string; size: number; caughtAt: number }> }
  | { type: 'set_aim'; angle: number }
  | { type: 'set_level'; level: number }
  | { type: 'fire'; angle: number; level: number; inputSeq: number }
  | { type: 'quick_phrase'; phraseId: string }
  | { type: 'focus_target'; target: string }
  | { type: 'coop_skill'; skillId: string }
  | { type: 'request_settlement' }
  | { type: 'ping'; clientTime: number };
