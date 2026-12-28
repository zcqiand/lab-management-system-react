// React hook：订阅语言变化并暴露 t/setLocale。
import { useEffect, useState } from "react";
import { getLocale, initLocale, setLocale, subscribeLocale, t } from "./core";
import type { Locale } from "./messages";

export interface I18n {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: typeof t;
}

export function useI18n(): I18n {
  const [locale, setLocaleState] = useState<Locale>(() => getLocale());
  useEffect(() => {
    initLocale();
    setLocaleState(getLocale());
    return subscribeLocale(() => setLocaleState(getLocale()));
  }, []);
  return { locale, setLocale, t };
}
