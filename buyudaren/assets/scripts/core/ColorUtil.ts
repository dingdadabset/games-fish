import { Color } from 'cc';

/**
 * ColorUtil - Static utility class for color operations.
 *
 * Provides hex parsing, color interpolation, and adjustment utilities
 * for use throughout the UI and rendering systems.
 *
 * Usage:
 *   const color = ColorUtil.hexToColor('#FF5500');
 *   const faded = ColorUtil.adjustAlpha(color, 0.5);
 *   const lerped = ColorUtil.lerpColor(colorA, colorB, 0.5);
 */
export class ColorUtil {
  /**
   * Parse a hex color string into a Color.
   * Supports '#RGB', '#RRGGBB', and '#RRGGBBAA' formats.
   * @param hex - The hex string (with or without leading '#')
   * @returns A new Color instance
   */
  static hexToColor(hex: string): Color {
    // Strip leading '#'
    let h = hex.startsWith('#') ? hex.slice(1) : hex;

    // Expand shorthand '#RGB' -> 'RRGGBB'
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }

    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    const a = h.length >= 8 ? parseInt(h.substring(6, 8), 16) : 255;

    return new Color(r, g, b, a);
  }

  /**
   * Convert a Color to a hex string in '#RRGGBB' or '#RRGGBBAA' format.
   * Includes alpha component only if it is not 255.
   * @param color - The color to convert
   * @returns A hex string representation
   */
  static colorToHex(color: Color): string {
    const r = color.r.toString(16).padStart(2, '0');
    const g = color.g.toString(16).padStart(2, '0');
    const b = color.b.toString(16).padStart(2, '0');

    if (color.a < 255) {
      const a = color.a.toString(16).padStart(2, '0');
      return `#${r}${g}${b}${a}`.toUpperCase();
    }

    return `#${r}${g}${b}`.toUpperCase();
  }

  /**
   * Linearly interpolate between two colors.
   * @param a - The start color
   * @param b - The end color
   * @param t - Interpolation factor (0 = a, 1 = b)
   * @returns A new interpolated Color
   */
  static lerpColor(a: Color, b: Color, t: number): Color {
    const clamped = Math.max(0, Math.min(1, t));
    return new Color(
      Math.round(a.r + (b.r - a.r) * clamped),
      Math.round(a.g + (b.g - a.g) * clamped),
      Math.round(a.b + (b.b - a.b) * clamped),
      Math.round(a.a + (b.a - a.a) * clamped),
    );
  }

  /**
   * Create a new color with the specified alpha value.
   * @param color - The source color
   * @param alpha - The new alpha value (0-255)
   * @returns A new Color with adjusted alpha
   */
  static adjustAlpha(color: Color, alpha: number): Color {
    const a = Math.max(0, Math.min(255, Math.round(alpha)));
    return new Color(color.r, color.g, color.b, a);
  }

  /**
   * Brighten a color by the given amount.
   * Each RGB channel is increased proportionally.
   * @param color - The source color
   * @param amount - Brightness increase (0-255)
   * @returns A new brightened Color
   */
  static brighten(color: Color, amount: number): Color {
    const r = Math.min(255, Math.max(0, color.r + amount));
    const g = Math.min(255, Math.max(0, color.g + amount));
    const b = Math.min(255, Math.max(0, color.b + amount));
    return new Color(Math.round(r), Math.round(g), Math.round(b), color.a);
  }

  /**
   * Darken a color by the given amount.
   * Each RGB channel is decreased proportionally.
   * @param color - The source color
   * @param amount - Darkness increase (0-255)
   * @returns A new darkened Color
   */
  static darken(color: Color, amount: number): Color {
    return this.brighten(color, -amount);
  }
}
