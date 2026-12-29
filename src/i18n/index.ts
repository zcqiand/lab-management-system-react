// i18n 聚合出口：目录 + 内核（内核在 ./core.ts，避免内部相对 barrel 导入）。
export {
  DEFAULT_LOCALE,
  LANGUAGE_NAMES,
  LOCALES,
  MESSAGES,
  type Locale,
  type MessageKey,
} from "./messages";
export {
  LOCALE_STORAGE_KEY,
  formatMessage,
  getLocale,
  initLocale,
  isLocale,
  setLocale,
  subscribeLocale,
  t,
  withLocaleParam,
} from "./core";
export { dictVerdict } from "./dict-verdict";
