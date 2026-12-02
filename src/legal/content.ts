// Plain-language privacy policy and terms, per UI language. General information, not legal advice:
// have it reviewed before the project becomes more than a personal one (see ROADMAP).

import { CONTACT_EMAIL, CONTROLLER_NAME } from './contact'

export interface LegalSection {
  heading: string
  body: string[]
}
export interface LegalDoc {
  title: string
  intro: string
  sections: LegalSection[]
}
export type LegalKind = 'privacy' | 'terms'

const who = (lang: 'es' | 'en' | 'pl') =>
  ({
    es: `${CONTROLLER_NAME}, persona física que gestiona PalabraBox como proyecto personal (no es una empresa registrada). Contacto: ${CONTACT_EMAIL}.`,
    en: `${CONTROLLER_NAME}, an individual who runs PalabraBox as a personal project (not a registered company). Contact: ${CONTACT_EMAIL}.`,
    pl: `${CONTROLLER_NAME}, osoba fizyczna prowadząca PalabraBox jako projekt osobisty (nie zarejestrowana firma). Kontakt: ${CONTACT_EMAIL}.`,
  })[lang]

const privacy: Record<string, LegalDoc> = {
  es: {
    title: 'Política de privacidad',
    intro:
      'PalabraBox es una aplicación gratuita para aprender idiomas. Esta página explica qué datos trata, para qué y qué derechos tienes.',
    sections: [
      { heading: 'Responsable', body: [who('es')] },
      {
        heading: 'Qué datos tratamos',
        body: [
          'Sin cuenta (modo invitado): tu progreso y tus ajustes se guardan solo en tu navegador (almacenamiento local). No los recibimos.',
          'Con cuenta: tu correo electrónico y un identificador de usuario; si entras con Google, también el nombre y la foto de perfil que Google comparte con nosotros. Además, tu progreso en las lecciones (lecciones completadas, sellos, precisión), tu actividad diaria (racha), tus Boxcoins y tus ajustes (idioma, zona horaria, objetivo diario).',
          'No usamos publicidad ni analíticas de terceros. La voz de los ejercicios la genera tu propio navegador (síntesis de voz del dispositivo); según tu navegador, ese servicio puede ser del fabricante del navegador.',
        ],
      },
      {
        heading: 'Para qué y con qué base legal',
        body: [
          'Para crear y mantener tu cuenta y guardar tu progreso entre dispositivos (ejecución del servicio que pides) y para enviarte el enlace de acceso por correo. No enviamos publicidad ni correos comerciales.',
        ],
      },
      {
        heading: 'Dónde se guardan y quién los procesa',
        body: [
          'Base de datos y autenticación: Supabase (servidores en la UE, región de Irlanda). Alojamiento de la web: Vercel, que puede registrar datos técnicos de las visitas (por ejemplo, la dirección IP). Inicio de sesión: Google, si eliges esa opción. Envío de correos: el proveedor de correo que configuremos para los enlaces de acceso.',
          'Algunos de estos proveedores pueden tratar datos fuera del Espacio Económico Europeo con las garantías previstas por la ley.',
        ],
      },
      {
        heading: 'Cuánto tiempo',
        body: [
          'Guardamos los datos de tu cuenta mientras la tengas. Si la eliminas, borramos tus datos de la base de datos. Los datos del modo invitado permanecen en tu navegador hasta que los borres.',
        ],
      },
      {
        heading: 'Tus derechos',
        body: [
          `Puedes pedir acceso, rectificación, supresión (eliminar tu cuenta y tus datos), limitación y portabilidad escribiendo a ${CONTACT_EMAIL}. Si crees que tratamos tus datos incorrectamente, puedes reclamar ante tu autoridad de protección de datos (en España, la AEPD; en Polonia, la UODO).`,
        ],
      },
      {
        heading: 'Menores',
        body: ['PalabraBox no está dirigida a menores de 14 años sin la supervisión de un adulto.'],
      },
      {
        heading: 'Cambios',
        body: ['Si cambiamos esta política, actualizaremos la fecha de esta página.'],
      },
    ],
  },
  en: {
    title: 'Privacy policy',
    intro:
      'PalabraBox is a free language-learning app. This page explains what data it handles, why, and what rights you have.',
    sections: [
      { heading: 'Who is responsible', body: [who('en')] },
      {
        heading: 'What data we handle',
        body: [
          'Without an account (guest mode): your progress and settings are stored only in your browser (local storage). We do not receive them.',
          'With an account: your e-mail address and a user ID; if you sign in with Google, also the name and profile picture Google shares with us. Plus your lesson progress (completed lessons, stamps, accuracy), daily activity (streak), Boxcoins and settings (language, time zone, daily goal).',
          'We use no advertising and no third-party analytics. The voice in exercises is produced by your own browser (the device speech synthesis); depending on your browser, that service may be provided by the browser vendor.',
        ],
      },
      {
        heading: 'Why, and on what legal basis',
        body: [
          'To create and keep your account and save your progress across devices (performing the service you ask for) and to send you the sign-in link by e-mail. We send no advertising or marketing e-mails.',
        ],
      },
      {
        heading: 'Where it is stored and who processes it',
        body: [
          'Database and authentication: Supabase (servers in the EU, Ireland region). Website hosting: Vercel, which may log technical visit data (for example the IP address). Sign-in: Google, if you choose it. E-mail delivery: the mail provider we configure for sign-in links.',
          'Some of these providers may process data outside the European Economic Area under the safeguards required by law.',
        ],
      },
      {
        heading: 'How long',
        body: [
          'We keep your account data while you have an account. If you delete it, we remove your data from the database. Guest-mode data stays in your browser until you clear it.',
        ],
      },
      {
        heading: 'Your rights',
        body: [
          `You can ask for access, correction, deletion (of your account and data), restriction and portability by writing to ${CONTACT_EMAIL}. If you believe we handle your data improperly you can complain to your data protection authority (in Spain the AEPD, in Poland the UODO).`,
        ],
      },
      {
        heading: 'Children',
        body: ['PalabraBox is not aimed at children under 14 without adult supervision.'],
      },
      {
        heading: 'Changes',
        body: ['If we change this policy we will update the date on this page.'],
      },
    ],
  },
  pl: {
    title: 'Polityka prywatności',
    intro:
      'PalabraBox to darmowa aplikacja do nauki języków. Ta strona wyjaśnia, jakie dane przetwarza, po co i jakie masz prawa.',
    sections: [
      { heading: 'Administrator danych', body: [who('pl')] },
      {
        heading: 'Jakie dane przetwarzamy',
        body: [
          'Bez konta (tryb gościa): postęp i ustawienia zapisują się tylko w Twojej przeglądarce (pamięć lokalna). Nie otrzymujemy ich.',
          'Z kontem: adres e-mail i identyfikator użytkownika; przy logowaniu przez Google także imię i zdjęcie profilowe, które Google nam udostępnia. Do tego postęp w lekcjach (ukończone lekcje, pieczątki, trafność), dzienna aktywność (seria), Boxcoiny i ustawienia (język, strefa czasowa, cel dzienny).',
          'Nie używamy reklam ani zewnętrznej analityki. Głos w ćwiczeniach generuje Twoja przeglądarka (syntezator mowy urządzenia); zależnie od przeglądarki usługę tę może świadczyć jej producent.',
        ],
      },
      {
        heading: 'W jakim celu i na jakiej podstawie',
        body: [
          'Aby założyć i utrzymać konto oraz zapisywać postęp między urządzeniami (wykonanie usługi, o którą prosisz) i wysłać Ci link logowania e-mailem. Nie wysyłamy reklam ani e-maili marketingowych.',
        ],
      },
      {
        heading: 'Gdzie są przechowywane i kto je przetwarza',
        body: [
          'Baza danych i uwierzytelnianie: Supabase (serwery w UE, region Irlandia). Hosting strony: Vercel, który może zapisywać techniczne dane odwiedzin (np. adres IP). Logowanie: Google, jeśli wybierzesz tę opcję. Wysyłka e-maili: dostawca poczty skonfigurowany dla linków logowania.',
          'Niektórzy z tych dostawców mogą przetwarzać dane poza Europejskim Obszarem Gospodarczym, stosując zabezpieczenia wymagane prawem.',
        ],
      },
      {
        heading: 'Jak długo',
        body: [
          'Dane konta przechowujemy, dopóki je masz. Po usunięciu konta usuwamy Twoje dane z bazy. Dane trybu gościa zostają w przeglądarce, dopóki ich nie wyczyścisz.',
        ],
      },
      {
        heading: 'Twoje prawa',
        body: [
          `Możesz żądać dostępu, sprostowania, usunięcia (konta i danych), ograniczenia przetwarzania i przeniesienia danych, pisząc na ${CONTACT_EMAIL}. Jeśli uważasz, że przetwarzamy dane niewłaściwie, możesz złożyć skargę do organu ochrony danych (w Polsce UODO, w Hiszpanii AEPD).`,
        ],
      },
      {
        heading: 'Dzieci',
        body: [
          'PalabraBox nie jest kierowana do dzieci poniżej 14. roku życia bez nadzoru dorosłego.',
        ],
      },
      {
        heading: 'Zmiany',
        body: ['Jeśli zmienimy tę politykę, zaktualizujemy datę na tej stronie.'],
      },
    ],
  },
}

const terms: Record<string, LegalDoc> = {
  es: {
    title: 'Condiciones de uso',
    intro: 'Al usar PalabraBox aceptas estas condiciones sencillas.',
    sections: [
      {
        heading: 'El servicio',
        body: [
          'PalabraBox es gratuita y se ofrece «tal cual», como proyecto personal, sin garantía de disponibilidad continua ni de que el contenido esté libre de errores. Puede cambiar o dejar de ofrecerse.',
        ],
      },
      {
        heading: 'Tu cuenta',
        body: [
          'Puedes usar la aplicación sin cuenta. Si creas una, eres responsable de tu correo y de tu acceso. No intentes manipular el progreso, las monedas (Boxcoins) ni acceder a datos de otras personas.',
        ],
      },
      {
        heading: 'Uso aceptable',
        body: [
          'No uses el servicio para dañarlo, sobrecargarlo ni automatizar su uso de forma abusiva.',
        ],
      },
      {
        heading: 'Boxcoins y sellos',
        body: [
          'Son elementos del juego sin valor económico: no se pueden canjear por dinero y pueden ajustarse o reiniciarse.',
        ],
      },
      {
        heading: 'Contenido',
        body: [
          'El contenido didáctico y el diseño de PalabraBox son de su autor. Puedes usarlos para aprender, pero no copiarlos para redistribuirlos sin permiso.',
        ],
      },
      {
        heading: 'Responsabilidad',
        body: [
          'En la medida permitida por la ley, no respondemos de daños derivados del uso de la aplicación. Esto no limita los derechos que la ley te reconoce como consumidor.',
        ],
      },
      { heading: 'Contacto', body: [`Preguntas o solicitudes: ${CONTACT_EMAIL}.`] },
    ],
  },
  en: {
    title: 'Terms of use',
    intro: 'By using PalabraBox you accept these simple terms.',
    sections: [
      {
        heading: 'The service',
        body: [
          'PalabraBox is free and offered "as is", as a personal project, with no guarantee of continuous availability or error-free content. It may change or stop being offered.',
        ],
      },
      {
        heading: 'Your account',
        body: [
          "You can use the app without an account. If you create one, you are responsible for your e-mail and your access. Do not try to manipulate progress or coins (Boxcoins) or access other people's data.",
        ],
      },
      {
        heading: 'Acceptable use',
        body: [
          'Do not use the service to damage or overload it, or to automate its use abusively.',
        ],
      },
      {
        heading: 'Boxcoins and stamps',
        body: [
          'They are in-game items with no monetary value: they cannot be exchanged for money and may be adjusted or reset.',
        ],
      },
      {
        heading: 'Content',
        body: [
          'The teaching content and design of PalabraBox belong to its author. You may use them to learn, but not copy them for redistribution without permission.',
        ],
      },
      {
        heading: 'Liability',
        body: [
          'To the extent permitted by law, we are not liable for damages arising from use of the app. This does not limit the rights the law gives you as a consumer.',
        ],
      },
      { heading: 'Contact', body: [`Questions or requests: ${CONTACT_EMAIL}.`] },
    ],
  },
  pl: {
    title: 'Warunki korzystania',
    intro: 'Korzystając z PalabraBox, akceptujesz te proste warunki.',
    sections: [
      {
        heading: 'Usługa',
        body: [
          'PalabraBox jest darmowa i udostępniana „tak, jak jest”, jako projekt osobisty, bez gwarancji ciągłej dostępności ani braku błędów w treściach. Może się zmienić lub przestać być oferowana.',
        ],
      },
      {
        heading: 'Twoje konto',
        body: [
          'Z aplikacji możesz korzystać bez konta. Jeśli je założysz, odpowiadasz za swój e-mail i dostęp. Nie próbuj manipulować postępem ani monetami (Boxcoinami) ani uzyskiwać dostępu do danych innych osób.',
        ],
      },
      {
        heading: 'Dozwolone użycie',
        body: [
          'Nie używaj usługi, aby ją uszkodzić lub przeciążyć ani do nadużywającej automatyzacji.',
        ],
      },
      {
        heading: 'Boxcoiny i pieczątki',
        body: [
          'To elementy gry bez wartości pieniężnej: nie można ich wymienić na pieniądze, a ich zasady mogą się zmienić lub zostać zresetowane.',
        ],
      },
      {
        heading: 'Treści',
        body: [
          'Treści edukacyjne i projekt PalabraBox należą do autora. Możesz z nich korzystać do nauki, ale nie kopiować ich w celu dalszej dystrybucji bez zgody.',
        ],
      },
      {
        heading: 'Odpowiedzialność',
        body: [
          'W zakresie dozwolonym prawem nie odpowiadamy za szkody wynikłe z korzystania z aplikacji. Nie ogranicza to praw przysługujących Ci jako konsumentowi.',
        ],
      },
      { heading: 'Kontakt', body: [`Pytania lub wnioski: ${CONTACT_EMAIL}.`] },
    ],
  },
}

export function legalDoc(kind: LegalKind, lang: string): LegalDoc {
  const table = kind === 'privacy' ? privacy : terms
  return table[lang] ?? table.en
}
