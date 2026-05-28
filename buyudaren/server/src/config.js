const INITIAL_COINS = 120;
const ROOM_MAX_PLAYERS = 4;

const SEATS = [
  { seat: 0, x: 0, y: -270, defaultAngle: 90, minAngle: 0, maxAngle: 180 },
  { seat: 1, x: 570, y: 0, defaultAngle: 180, minAngle: 90, maxAngle: 270 },
  { seat: 2, x: 0, y: 270, defaultAngle: 270, minAngle: 180, maxAngle: 360 },
  { seat: 3, x: -570, y: 0, defaultAngle: 0, minAngle: -90, maxAngle: 90 },
];

const CANNON_LEVELS = [
  { level: 1, fireCost: 0, cooldown: 0.2, bulletSpeed: 760, bulletRadius: 9, damage: 1, netRadius: 46, captureBonus: 0.02 },
  { level: 2, fireCost: 1, cooldown: 0.18, bulletSpeed: 810, bulletRadius: 11, damage: 2, netRadius: 56, captureBonus: 0.06 },
  { level: 3, fireCost: 2, cooldown: 0.16, bulletSpeed: 850, bulletRadius: 12, damage: 3, netRadius: 66, captureBonus: 0.1 },
  { level: 4, fireCost: 3, cooldown: 0.145, bulletSpeed: 900, bulletRadius: 14, damage: 5, netRadius: 78, captureBonus: 0.15 },
  { level: 5, fireCost: 4, cooldown: 0.13, bulletSpeed: 960, bulletRadius: 16, damage: 7, netRadius: 92, captureBonus: 0.21 },
];

module.exports = {
  INITIAL_COINS,
  ROOM_MAX_PLAYERS,
  SEATS,
  CANNON_LEVELS,
};
