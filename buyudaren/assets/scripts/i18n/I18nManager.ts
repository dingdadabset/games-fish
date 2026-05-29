/**
 * I18nManager - Static singleton internationalization manager.
 * No 'cc' module imports. Provides locale registration, lookup with
 * parameter interpolation, and fallback to key if translation missing.
 */

export type LocaleData = Record<string, string>;

export class I18nManager {
    private static _currentLocale: string = 'zh';
    private static _locales: Map<string, LocaleData> = new Map();

    /** Initialize the i18n system with a default locale. */
    static init(defaultLocale: string = 'zh'): void {
        I18nManager._currentLocale = defaultLocale;
    }

    /** Set the active locale. */
    static setLocale(locale: string): void {
        I18nManager._currentLocale = locale;
    }

    /** Get the current active locale. */
    static getLocale(): string {
        return I18nManager._currentLocale;
    }

    /** Register locale data (flat key-value map with dot-notation keys). */
    static registerLocale(locale: string, data: LocaleData): void {
        I18nManager._locales.set(locale, data);
    }

    /**
     * Translate a key with optional parameter interpolation.
     * Placeholders use {paramName} syntax.
     * Falls back to the key itself if no translation is found.
     */
    static t(key: string, params?: Record<string, string | number>): string {
        const localeData = I18nManager._locales.get(I18nManager._currentLocale);
        let result: string = localeData ? (localeData[key] ?? key) : key;

        if (params) {
            for (const paramKey in params) {
                result = result.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(params[paramKey]));
            }
        }

        return result;
    }

    /** Check if a key exists in the current locale. */
    static hasKey(key: string): boolean {
        const localeData = I18nManager._locales.get(I18nManager._currentLocale);
        return localeData ? key in localeData : false;
    }

    /** Get all registered locale identifiers. */
    static getRegisteredLocales(): string[] {
        return Array.from(I18nManager._locales.keys());
    }
}
