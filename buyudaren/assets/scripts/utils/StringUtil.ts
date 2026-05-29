/**
 * StringUtil - String formatting utilities for game UI.
 *
 * Provides common string formatting operations used in
 * game interfaces: coin display, time formatting, percentages, etc.
 *
 * Usage:
 *   StringUtil.formatCoins(12500);      // '12,500'
 *   StringUtil.formatTime(95);          // '1:35'
 *   StringUtil.formatPercent(0.856, 1); // '85.6%'
 */
export class StringUtil {
  private constructor() {
    // Static class - prevent instantiation
  }

  /**
   * Format a number with comma separators for display (e.g., 1200 -> '1,200').
   * @param amount - The number to format
   * @returns Formatted string with commas
   */
  static formatCoins(amount: number): string {
    const isNegative = amount < 0;
    const abs = Math.abs(Math.floor(amount));
    const str = abs.toString();
    let result = '';
    for (let i = 0; i < str.length; i++) {
      if (i > 0 && (str.length - i) % 3 === 0) {
        result += ',';
      }
      result += str[i];
    }
    return isNegative ? '-' + result : result;
  }

  /**
   * Format seconds into a human-readable time string.
   * - Under 1 hour: 'M:SS' (e.g., 95 -> '1:35')
   * - 1 hour or more: 'H:MM:SS' (e.g., 3661 -> '1:01:01')
   * @param seconds - Total seconds (will be floored)
   * @returns Formatted time string
   */
  static formatTime(seconds: number): string {
    const total = Math.max(0, Math.floor(seconds));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;

    if (h > 0) {
      return `${h}:${StringUtil.padLeft(m.toString(), 2, '0')}:${StringUtil.padLeft(s.toString(), 2, '0')}`;
    }
    return `${m}:${StringUtil.padLeft(s.toString(), 2, '0')}`;
  }

  /**
   * Format a ratio as a percentage string.
   * @param ratio - The ratio (0.0 to 1.0)
   * @param decimals - Number of decimal places (default: 1)
   * @returns Formatted percentage string (e.g., '85.6%')
   */
  static formatPercent(ratio: number, decimals: number = 1): string {
    const percent = ratio * 100;
    return percent.toFixed(decimals) + '%';
  }

  /**
   * Truncate a string to a maximum length, appending a suffix if truncated.
   * @param str - The input string
   * @param maxLen - Maximum length (including suffix)
   * @param suffix - Suffix to append when truncated (default: '...')
   * @returns Truncated string
   */
  static truncate(str: string, maxLen: number, suffix: string = '...'): string {
    if (str.length <= maxLen) {
      return str;
    }
    const cutLen = maxLen - suffix.length;
    if (cutLen <= 0) {
      return suffix.slice(0, maxLen);
    }
    return str.slice(0, cutLen) + suffix;
  }

  /**
   * Pad a string on the left to reach the desired length.
   * @param str - The input string
   * @param len - Desired total length
   * @param char - Character to pad with (default: ' ')
   * @returns Padded string
   */
  static padLeft(str: string, len: number, char: string = ' '): string {
    while (str.length < len) {
      str = char + str;
    }
    return str;
  }

  /**
   * Pad a string on the right to reach the desired length.
   * @param str - The input string
   * @param len - Desired total length
   * @param char - Character to pad with (default: ' ')
   * @returns Padded string
   */
  static padRight(str: string, len: number, char: string = ' '): string {
    while (str.length < len) {
      str = str + char;
    }
    return str;
  }
}
