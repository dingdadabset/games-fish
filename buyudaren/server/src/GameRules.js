const { CANNON_LEVELS, SEATS } = require('./config');

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeAngle(angle) {
  let result = Number(angle);
  if (!Number.isFinite(result)) {
    return 0;
  }
  while (result < 0) result += 360;
  while (result >= 360) result -= 360;
  return result;
}

function getCannonLevel(level) {
  const normalized = clamp(Math.floor(Number(level) || 1), 1, CANNON_LEVELS.length);
  return CANNON_LEVELS.find((entry) => entry.level === normalized) || CANNON_LEVELS[0];
}

function getSeatConfig(seat) {
  return SEATS.find((entry) => entry.seat === seat) || SEATS[0];
}

function clampAimAngleForSeat(angle, seat) {
  const seatConfig = getSeatConfig(seat);
  if (seat === 3) {
    const normalized = normalizeAngle(angle);
    return normalized > 180 ? Math.max(270, normalized) : Math.min(90, normalized);
  }
  return clamp(normalizeAngle(angle), seatConfig.minAngle, seatConfig.maxAngle);
}

function canFire(player, now) {
  const cannon = getCannonLevel(player.cannonLevel);
  return player.coins >= cannon.fireCost && now >= player.nextFireAt;
}

function applyFire(player, now) {
  const cannon = getCannonLevel(player.cannonLevel);
  player.coins -= cannon.fireCost;
  player.nextFireAt = now + cannon.cooldown * 1000;
  return cannon;
}

module.exports = {
  clamp,
  normalizeAngle,
  getCannonLevel,
  getSeatConfig,
  clampAimAngleForSeat,
  canFire,
  applyFire,
};
