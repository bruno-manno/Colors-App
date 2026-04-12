import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import { resources } from './resources';

const deviceCode = Localization.getLocales()[0]?.languageCode ?? 'en';
const lng = Object.prototype.hasOwnProperty.call(resources, deviceCode)
  ? (deviceCode as keyof typeof resources)
  : 'en';

void i18n.use(initReactI18next).init({
  resources,
  lng,
  fallbackLng: 'en',
  defaultNS: 'translation',
  interpolation: { escapeValue: false },
  compatibilityJSON: 'v4',
  react: { useSuspense: false },
});

export default i18n;
export { resources };
