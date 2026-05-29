/**
 * MathUtil - Static utility class for common math operations.
 *
 * Provides commonly used math functions for game development,
 * replacing duplicated patterns like Math.max(min, Math.min(max, value)).
 *
 * Usage:
 *   MathUtil.clamp(value, 0, 1);
 *   MathUtil.lerp(startPos, endPos, 0.5);
 *   MathUtil.randomInt(1, 6);
 */
export class MathUtil {
  private constructor() {
    // Static class - prevent instantiation
  }

  /**
   * Clamp a value between min and max (inclusive).
   * @param value - The value to clamp
   * @param min - Minimum bound
   * @param max - Maximum bound
   * @returns The clamped value
   */
  static clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

  /**
   * Linear interpolation between two values.
   * @param a - Start value
   * @param b - End value
   * @param t - Interpolation factor (0 = a, 1 = b)
   * @returns Interpolated value
   */
  static lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  }

  /**
   * Inverse linear interpolation: find the t factor for a value between a and b.
   * @param a - Start value
   * @param b - End value
   * @param value - The value to find the factor for
   * @returns The interpolation factor (0 when value=a, 1 when value=b)
   */
  static inverseLerp(a: number, b: number, value: number): number {
    if (a === b) {
      return 0;
    }
    return (value - a) / (b - a);
  }

  /**
   * Generate a random floating-point number in the range [min, max).
   * @param min - Minimum value (inclusive)
   * @param max - Maximum value (exclusive)
   * @returns A random number in the range
   */
  static randomRange(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }

  /**
   * Generate a random integer in the range [min, max] (inclusive on both ends).
   * @param min - Minimum value (inclusive)
   * @param max - Maximum value (inclusive)
   * @returns A random integer in the range
   */
  static randomInt(min: number, max: number): number {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /**
   * Remap a value from one range to another.
   * @param value - The input value
   * @param inMin - Input range minimum
   * @param inMax - Input range maximum
   * @param outMin - Output range minimum
   * @param outMax - Output range maximum
   * @returns The remapped value
   */
  static remap(value: number, inMin: number, inMax: number, outMin: number, outMax: number): number {
    const t = MathUtil.inverseLerp(inMin, inMax, value);
    return MathUtil.lerp(outMin, outMax, t);
  }

  /**
   * Convert degrees to radians.
   * @param degrees - Angle in degrees
   * @returns Angle in radians
   */
  static degToRad(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Convert radians to degrees.
   * @param radians - Angle in radians
   * @returns Angle in degrees
   */
  static radToDeg(radians: number): number {
    return radians * (180 / Math.PI);
  }

  /**
   * Move a value toward a target by a maximum delta.
   * Useful for smooth movement that caps speed.
   * @param current - Current value
   * @param target - Target value
   * @param maxDelta - Maximum change allowed per step
   * @returns The new value, at most maxDelta away from current toward target
   */
  static approach(current: number, target: number, maxDelta: number): number {
    if (Math.abs(target - current) <= maxDelta) {
      return target;
    }
    return current + Math.sign(target - current) * maxDelta;
  }

  /**
   * Hermite interpolation (smooth step) between two edges.
   * Returns 0 if x <= edge0, 1 if x >= edge1, and a smooth curve in between.
   * @param edge0 - Lower edge
   * @param edge1 - Upper edge
   * @param x - The value to evaluate
   * @returns Smoothed value between 0 and 1
   */
  static smoothStep(edge0: number, edge1: number, x: number): number {
    const t = MathUtil.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }
}
