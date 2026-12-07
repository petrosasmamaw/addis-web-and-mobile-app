import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';

// Every user-facing string goes through t('key'). Add `am.json` here later for Amharic.
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
