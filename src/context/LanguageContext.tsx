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

type Language = 'en' | 'fr' | 'es' | 'sv' | 'da';

const TRANSLATIONS: Record<Language, Record<string, string>> = {
  en: {
    // Navigation
    'nav.home': 'Home',
    'nav.fleet': 'Fleet',
    'nav.services': 'Services',
    'nav.about': 'About',
    'nav.faq': 'FAQ',
    'nav.contact': 'Contact',
    'nav.signin': 'Sign In',
    'nav.getStarted': 'Get Started',

    // Common Actions & Labels
    'common.search': 'Search',
    'common.book': 'Book Now',
    'common.price': 'Price',
    'common.location': 'Location',
    'common.date': 'Date',
    'common.loading': 'Loading...',
    'common.submit': 'Submit',
    'common.cancel': 'Cancel',
    'common.learnMore': 'Learn More',

    // Fleet Page
    'fleet.title': 'Our Premium Fleet',
    'fleet.subtitle': 'Explore our range of sedans, SUVs, and executive vans.',
    'fleet.category.sedan': 'Economy & Luxury Sedans',
    'fleet.category.suv': 'Premium SUVs & 4x4s',
    'fleet.category.van': 'Passenger Vans & Minivans',
    'fleet.category.corporate': 'Executive Fleet',

    // Services Page
    'services.title': 'Our Services',
    'services.subtitle': 'Professional mobility solutions across Ghana.',
    'services.corporate.title': 'Corporate Invoicing & Credit',
    'services.corporate.desc':
      'Flexible credit limits, approval workflows, and corporate invoicing for enterprise clients.',
    'services.chauffeur.title': 'Chauffeur & Airport Transfer',
    'services.chauffeur.desc':
      '24/7 airport pickup and professional chauffeur services across Accra, Kumasi, and Takoradi.',
    'services.gps.title': 'Real-Time GPS & Geofencing',
    'services.gps.desc':
      'Cartrack and Tramigo dual-vendor telemetry with automated geofence breach detection.',
    'services.longterm.title': 'Long-Term Fleet Leasing',
    'services.longterm.desc':
      'Cost-effective long-term lease options with full maintenance and insurance coverage.',

    // About Page
    'about.badge': "Ghana's Premier Mobility Platform",
    'about.title': 'Driving Excellence & Trust Across West Africa',
    'about.description':
      'CIT Car Rentals combines state-of-the-art vehicle fleet management, dual-vendor GPS tracking, rigorous Smile ID KYC verification, and transparent GHS pricing to serve individuals, branches, and corporate clients nationwide.',
    'about.visionTitle': 'Modernizing Mobility & Fleet Management in Africa',
    'about.visionDesc':
      'Founded to eliminate the friction and uncertainty of traditional car rentals, CIT Car Rentals integrates instant verification, transparent GHS rate calculations, and live GPS telemetry into a seamless web and mobile experience.',

    // FAQ Page
    'faq.title': 'Frequently Asked Questions',
    'faq.subtitle':
      'Find answers to common questions about booking, payments, insurance, and GPS tracking.',

    // Contact Page
    'contact.title': 'Contact Us',
    'contact.subtitle': 'We are here to help you 24/7 across Ghana.',
  },
  fr: {
    // Navigation
    'nav.home': 'Accueil',
    'nav.fleet': 'Flotte',
    'nav.services': 'Services',
    'nav.about': 'À Propos',
    'nav.faq': 'FAQ',
    'nav.contact': 'Contact',
    'nav.signin': 'Connexion',
    'nav.getStarted': 'Commencer',

    // Common Actions & Labels
    'common.search': 'Rechercher',
    'common.book': 'Réserver',
    'common.price': 'Prix',
    'common.location': 'Emplacement',
    'common.date': 'Date',
    'common.loading': 'Chargement...',
    'common.submit': 'Soumettre',
    'common.cancel': 'Annuler',
    'common.learnMore': 'En savoir plus',

    // Fleet Page
    'fleet.title': 'Notre Flotte Premium',
    'fleet.subtitle': 'Découvrez notre gamme de berlines, SUV et vans exécutifs.',
    'fleet.category.sedan': 'Berlines Économiques & de Luxe',
    'fleet.category.suv': 'SUV & 4x4 Premium',
    'fleet.category.van': 'Vans de Passagers & Minivans',
    'fleet.category.corporate': 'Flotte Exécutive',

    // Services Page
    'services.title': 'Nos Services',
    'services.subtitle': 'Solutions de mobilité professionnelles à travers le Ghana.',
    'services.corporate.title': 'Facturation d’Entreprise & Crédit',
    'services.corporate.desc':
      'Limites de crédit flexibles, flux d’approbation et facturation d’entreprise.',
    'services.chauffeur.title': 'Chauffeur & Transfert Aéroport',
    'services.chauffeur.desc':
      'Prise en charge aéroport 24/7 et services de chauffeur professionnel.',
    'services.gps.title': 'GPS en Temps Réel & Géorepérage',
    'services.gps.desc': 'Télémétrie double fournisseur Cartrack et Tramigo.',
    'services.longterm.title': 'Location de Flotte à Long Terme',
    'services.longterm.desc': 'Options de location longue durée rentables.',

    // About Page
    'about.badge': 'Première Plateforme de Mobilité au Ghana',
    'about.title': 'Excellence & Confiance en Afrique de l’Ouest',
    'about.description':
      'CIT Car Rentals associe la gestion de flotte moderne, le suivi GPS et la vérification KYC.',
    'about.visionTitle': 'Moderniser la Mobilité et la Gestion de Flotte en Afrique',
    'about.visionDesc':
      'Fondé pour éliminer les incertitudes de la location de voitures traditionnelle.',

    // FAQ Page
    'faq.title': 'Questions Fréquemment Posées',
    'faq.subtitle': 'Trouvez des réponses sur les réservations, les paiements et le suivi GPS.',

    // Contact Page
    'contact.title': 'Contactez-nous',
    'contact.subtitle': 'Nous sommes à votre disposition 24/7 au Ghana.',
  },
  es: {
    // Navigation
    'nav.home': 'Inicio',
    'nav.fleet': 'Flota',
    'nav.services': 'Servicios',
    'nav.about': 'Acerca de',
    'nav.faq': 'Preguntas Frecuentes',
    'nav.contact': 'Contacto',
    'nav.signin': 'Iniciar Sesión',
    'nav.getStarted': 'Empezar',

    // Common Actions & Labels
    'common.search': 'Buscar',
    'common.book': 'Reservar',
    'common.price': 'Precio',
    'common.location': 'Ubicación',
    'common.date': 'Fecha',
    'common.loading': 'Cargando...',
    'common.submit': 'Enviar',
    'common.cancel': 'Cancelar',
    'common.learnMore': 'Saber más',

    // Fleet Page
    'fleet.title': 'Nuestra Flota Premium',
    'fleet.subtitle': 'Explore nuestra gama de sedanes, SUVs y furgonetas ejecutivas.',
    'fleet.category.sedan': 'Sedanes Económicos y de Lujo',
    'fleet.category.suv': 'SUVs y 4x4 Premium',
    'fleet.category.van': 'Furgonetas de Pasajeros',
    'fleet.category.corporate': 'Flota Ejecutiva',

    // Services Page
    'services.title': 'Nuestros Servicios',
    'services.subtitle': 'Soluciones de movilidad profesional en todo Ghana.',
    'services.corporate.title': 'Facturación Corporativa y Crédito',
    'services.corporate.desc': 'Límites de crédito flexibles y facturación corporativa.',
    'services.chauffeur.title': 'Chofer y Traslado al Aeropuerto',
    'services.chauffeur.desc': 'Recogida en aeropuerto 24/7 y servicios de chofer profesional.',
    'services.gps.title': 'GPS en Tiempo Real y Geo cerca',
    'services.gps.desc': 'Telemetría de doble proveedor Cartrack y Tramigo.',
    'services.longterm.title': 'Arrendamiento de Flota a Largo Plazo',
    'services.longterm.desc': 'Opciones de arrendamiento a largo plazo rentables.',

    // About Page
    'about.badge': 'Principal Plataforma de Movilidad en Ghana',
    'about.title': 'Excelencia y Confianza en África Occidental',
    'about.description': 'CIT Car Rentals combina gestión moderna de flotas y seguimiento GPS.',
    'about.visionTitle': 'Modernizando la Movilidad y Gestión de Flotas en África',
    'about.visionDesc':
      'Fundado para eliminar la fricción y la incertidumbre del alquiler tradicional.',

    // FAQ Page
    'faq.title': 'Preguntas Frecuentes',
    'faq.subtitle': 'Encuentre respuestas sobre reservas, pagos y seguimiento GPS.',

    // Contact Page
    'contact.title': 'Contáctenos',
    'contact.subtitle': 'Estamos aquí para ayudarle 24/7 en Ghana.',
  },
  sv: {
    // Navigation
    'nav.home': 'Hem',
    'nav.fleet': 'Flotta',
    'nav.services': 'Tjänster',
    'nav.about': 'Om oss',
    'nav.faq': 'FAQ',
    'nav.contact': 'Kontakt',
    'nav.signin': 'Logga in',
    'nav.getStarted': 'Kom igång',

    // Common Actions & Labels
    'common.search': 'Sök',
    'common.book': 'Boka nu',
    'common.price': 'Pris',
    'common.location': 'Plats',
    'common.date': 'Datum',
    'common.loading': 'Laddar...',
    'common.submit': 'Skicka',
    'common.cancel': 'Avbryt',
    'common.learnMore': 'Läs mer',

    // Fleet Page
    'fleet.title': 'Vår Premiumflotta',
    'fleet.subtitle': 'Utforska vårt utbud av sedaner, SUV:ar och executive-bussar.',
    'fleet.category.sedan': 'Ekonomi- & Lyxsedaner',
    'fleet.category.suv': 'Premium-SUV:ar & 4x4',
    'fleet.category.van': 'Passengerarbussar & Minibussar',
    'fleet.category.corporate': 'Executive-flotta',

    // Services Page
    'services.title': 'Våra Tjänster',
    'services.subtitle': 'Professionella mobilitetslösningar i hela Ghana.',
    'services.corporate.title': 'Företagsfakturering & Krediter',
    'services.corporate.desc': 'Flexibla kreditgränser och företagsfakturering för företagskunder.',
    'services.chauffeur.title': 'Chaufför & Flygplatstransfer',
    'services.chauffeur.desc': '24/7 flygplatstransfer och professionella chaufförstjänster.',
    'services.gps.title': 'Realtids-GPS & Geofencing',
    'services.gps.desc': 'Cartrack och Tramigo telematik med automatisk övervakning.',
    'services.longterm.title': 'Långtidsleasing av Flotta',
    'services.longterm.desc': 'Kostnadseffektiva leasingalternativ med fullt underhåll.',

    // About Page
    'about.badge': 'Ghanas Ledande Mobilitetsplattform',
    'about.title': 'Drivande Expertis & Tillit i Västafrika',
    'about.description':
      'CIT Car Rentals kombinerar modern fordonsförvaltning, dubbel GPS-spårning och Smile ID KYC.',
    'about.visionTitle': 'Modernisera Mobilitet & Fleet Management i Afrika',
    'about.visionDesc': 'Grundat för att eliminera osäkerheten vid traditionell biluthyrning.',

    // FAQ Page
    'faq.title': 'Vanliga Frågor',
    'faq.subtitle': 'Hitta svar på vanliga frågor om bokning, betalningar och GPS-spårning.',

    // Contact Page
    'contact.title': 'Kontakta oss',
    'contact.subtitle': 'Vi finns här för att hjälpa dig dygnet runt i Ghana.',
  },
  da: {
    // Navigation
    'nav.home': 'Hjem',
    'nav.fleet': 'Flåde',
    'nav.services': 'Tjenester',
    'nav.about': 'Om os',
    'nav.faq': 'FAQ',
    'nav.contact': 'Kontakt',
    'nav.signin': 'Log ind',
    'nav.getStarted': 'Kom i gang',

    // Common Actions & Labels
    'common.search': 'Søg',
    'common.book': 'Book nu',
    'common.price': 'Pris',
    'common.location': 'Placering',
    'common.date': 'Dato',
    'common.loading': 'Indlæser...',
    'common.submit': 'Indsend',
    'common.cancel': 'Annuller',
    'common.learnMore': 'Læs mere',

    // Fleet Page
    'fleet.title': 'Vores Premium Flåde',
    'fleet.subtitle': 'Udforsk vores udvalg af sedaner, SUV er og executive vans.',
    'fleet.category.sedan': 'Økonomi & Luksus Sedaner',
    'fleet.category.suv': 'Premium SUV er & 4x4',
    'fleet.category.van': 'Passenger Vans & Minivans',
    'fleet.category.corporate': 'Executive Flåde',

    // Services Page
    'services.title': 'Vores Tjenester',
    'services.subtitle': 'Professionelle mobilitetsløsninger i hele Ghana.',
    'services.corporate.title': 'Virksomhedsfakturering & Kredit',
    'services.corporate.desc': 'Fleksible kreditgrænser og virksomhedsfakturering.',
    'services.chauffeur.title': 'Chauffør & Lufthavnstransfer',
    'services.chauffeur.desc': '24/7 lufthavnsafhentning og professionel chaufførservice.',
    'services.gps.title': 'Realtids GPS & Geofencing',
    'services.gps.desc': 'Cartrack og Tramigo telematik med automatisk overvågning.',
    'services.longterm.title': 'Langtidsleasing af Flåde',
    'services.longterm.desc': 'Omkostningseffektive langtidsleasingmuligheder.',

    // About Page
    'about.badge': 'Ghanas Førende Mobilitetsplatform',
    'about.title': 'Drivende Ekspertise & Tillid i Vestafrika',
    'about.description':
      'CIT Car Rentals kombinerer moderne flådestyring, dobbelt GPS-sporing og Smile ID KYC.',
    'about.visionTitle': 'Modernisering af Mobilitet & Flådestyring i Afrika',
    'about.visionDesc': 'Grundlagt for at fjerne usikkerheden ved traditionel biludlejning.',

    // FAQ Page
    'faq.title': 'Ofte Stillede Spørgsmål',
    'faq.subtitle': 'Find svar på almindelige spørgsmål om booking, betalinger og GPS-sporing.',

    // Contact Page
    'contact.title': 'Kontakt os',
    'contact.subtitle': 'Vi er her for at hjælpe dig 24/7 i Ghana.',
  },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>('en');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem('cit-language');
    if (
      saved &&
      (saved === 'en' || saved === 'fr' || saved === 'es' || saved === 'sv' || saved === 'da')
    ) {
      setLanguageState(saved as Language);
      document.documentElement.lang = saved;
      document.documentElement.dir = 'ltr';
    }
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('cit-language', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = 'ltr';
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
