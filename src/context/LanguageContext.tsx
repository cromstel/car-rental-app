'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  type ReactNode,
} from 'react';

type Language = 'en' | 'fr' | 'es' | 'ar';

const TRANSLATIONS: Record<Language, Record<string, string>> = {
  en: {
    'nav.home': 'Home',
    'nav.fleet': 'Our Fleet',
    'nav.services': 'Services',
    'nav.about': 'About',
    'nav.faq': 'FAQ',
    'nav.contact': 'Contact',
    'nav.signin': 'Sign In',
    'nav.getStarted': 'Get Started',
  },
  fr: {
    'nav.home': 'Accueil',
    'nav.fleet': 'Notre Flotte',
    'nav.services': 'Services',
    'nav.about': 'À Propos',
    'nav.faq': 'FAQ',
    'nav.contact': 'Contact',
    'nav.signin': 'Connexion',
    'nav.getStarted': 'Commencer',
  },
  es: {
    'nav.home': 'Inicio',
    'nav.fleet': 'Nuestra Flota',
    'nav.services': 'Servicios',
    'nav.about': 'Acerca de',
    'nav.faq': 'Preguntas Frecuentes',
    'nav.contact': 'Contacto',
    'nav.signin': 'Iniciar Sesión',
    'nav.getStarted': 'Empezar',
  },
  ar: {
    'nav.home': 'الرئيسية',
    'nav.fleet': 'أسطولنا',
    'nav.services': 'الخدمات',
    'nav.about': 'من نحن',
    'nav.faq': 'الأسئلة الشائعة',
    'nav.contact': 'اتصل بنا',
    'nav.signin': 'تسجيل الدخول',
    'nav.getStarted': 'ابدأ الآن',
  },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('cit-language');
      if (saved && (saved === 'en' || saved === 'fr' || saved === 'es' || saved === 'ar')) {
        return saved as Language;
      }
    }
    return 'en';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      document.documentElement.lang = language;
      if (language === 'ar') {
        document.documentElement.dir = 'rtl';
      } else {
        document.documentElement.dir = 'ltr';
      }
    }
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('cit-language', lang);
    document.documentElement.lang = lang;
    if (lang === 'ar') {
      document.documentElement.dir = 'rtl';
    } else {
      document.documentElement.dir = 'ltr';
    }
  }, []);

  const t = useCallback(
    (key: string): string => TRANSLATIONS[language]?.[key] ?? TRANSLATIONS.en[key] ?? key,
    [language],
  );

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useTranslation = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    // Return a fallback instead of throwing during tests/unwrapped component renders
    return {
      language: 'en' as Language,
      setLanguage: () => {},
      t: (key: string) => TRANSLATIONS.en[key] ?? key,
    };
  }
  return context;
};
