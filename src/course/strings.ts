// UI strings of the course screens, keyed by UI language (ui_lang), never mixed with course
// content. A small typed table until i18n arrives in stage 4; `en` doubles as the fallback.

const en = {
  unit: 'Unit {n}',
  start: 'Start',
  upNext: 'Up next',
  review: 'Review',
  locked: 'Locked',
  loading: 'Loading…',
  loadError: 'Could not load the course.',
  retry: 'Try again',
  back: 'Back',
  close: 'Close lesson',
  lessonsDone: '{done} of {total} lessons',
  courseBeta: 'Beta',
  next: 'Next',
  gotIt: 'Got it',
  skipIntro: 'Skip',
  check: 'Check',
  continue: 'Continue',
  correct: 'Correct!',
  wrong: 'Not quite',
  accentNote: 'Watch the accent: {answer}',
  typoNote: 'Almost! Check the spelling: {answer}',
  correctAnswer: 'Correct answer:',
  listen: 'Listen',
  listenSlow: 'Listen slowly',
  typeIn: 'Type in {lang}',
  tapTiles: 'Tap the words in order',
  bankHint: 'Tap, drag or type the words',
  clear: 'Clear',
  boxikSays: 'Boxik explains',
  example: 'Example',
  summaryTitle: 'Lesson complete!',
  accuracy: 'Accuracy',
  mistakes: 'To review',
  backToPath: 'Back to the path',
  nextLesson: 'Next lesson',
  unsupported: 'Some exercises of this lesson are not available in the app yet.',
  instruction_translate_choice: 'Choose the translation',
  instruction_listen_choice: 'What do you hear?',
  instruction_fill_blank: 'Fill in the blank',
  instruction_word_bank: 'Translate this sentence',
  instruction_type_translation: 'Write this in {lang}',
  instruction_listen_type: 'Type what you hear',
}

export type StringKey = keyof typeof en

const es: Record<StringKey, string> = {
  unit: 'Unidad {n}',
  start: 'Empezar',
  upNext: 'Siguiente lección',
  review: 'Repasar',
  locked: 'Bloqueada',
  loading: 'Cargando…',
  loadError: 'No se pudo cargar el curso.',
  retry: 'Reintentar',
  back: 'Volver',
  close: 'Salir de la lección',
  lessonsDone: '{done} de {total} lecciones',
  courseBeta: 'Beta',
  next: 'Siguiente',
  gotIt: '¡Entendido!',
  skipIntro: 'Saltar',
  check: 'Comprobar',
  continue: 'Continuar',
  correct: '¡Correcto!',
  wrong: 'No es correcto',
  accentNote: 'Cuidado con el acento: {answer}',
  typoNote: '¡Casi! Revisa la ortografía: {answer}',
  correctAnswer: 'Respuesta correcta:',
  listen: 'Escuchar',
  listenSlow: 'Escuchar despacio',
  typeIn: 'Escribe en {lang}',
  tapTiles: 'Toca las palabras en orden',
  bankHint: 'Toca, arrastra o escribe las palabras',
  clear: 'Borrar',
  boxikSays: 'Boxik te explica',
  example: 'Ejemplo',
  summaryTitle: '¡Lección completada!',
  accuracy: 'Precisión',
  mistakes: 'Para repasar',
  backToPath: 'Volver al camino',
  nextLesson: 'Siguiente lección',
  unsupported: 'Algunos ejercicios de esta lección aún no están disponibles en la app.',
  instruction_translate_choice: 'Elige la traducción',
  instruction_listen_choice: '¿Qué oyes?',
  instruction_fill_blank: 'Completa la frase',
  instruction_word_bank: 'Traduce esta frase',
  instruction_type_translation: 'Escríbelo en {lang}',
  instruction_listen_type: 'Escribe lo que oyes',
}

const pl: Record<StringKey, string> = {
  unit: 'Rozdział {n}',
  start: 'Zacznij',
  upNext: 'Następna lekcja',
  review: 'Powtórz',
  locked: 'Zablokowana',
  loading: 'Ładowanie…',
  loadError: 'Nie udało się wczytać kursu.',
  retry: 'Spróbuj ponownie',
  back: 'Wróć',
  close: 'Zamknij lekcję',
  lessonsDone: '{done} z {total} lekcji',
  courseBeta: 'Beta',
  next: 'Dalej',
  gotIt: 'Rozumiem!',
  skipIntro: 'Pomiń',
  check: 'Sprawdź',
  continue: 'Dalej',
  correct: 'Dobrze!',
  wrong: 'Niestety nie',
  accentNote: 'Uważaj na akcent: {answer}',
  typoNote: 'Prawie! Sprawdź pisownię: {answer}',
  correctAnswer: 'Poprawna odpowiedź:',
  listen: 'Posłuchaj',
  listenSlow: 'Posłuchaj wolniej',
  typeIn: 'Napisz po {lang}',
  tapTiles: 'Stukaj słowa po kolei',
  bankHint: 'Stuknij, przeciągnij lub wpisz słowa',
  clear: 'Wyczyść',
  boxikSays: 'Boxik wyjaśnia',
  example: 'Przykład',
  summaryTitle: 'Lekcja ukończona!',
  accuracy: 'Trafność',
  mistakes: 'Do powtórki',
  backToPath: 'Wróć do ścieżki',
  nextLesson: 'Następna lekcja',
  unsupported: 'Niektóre ćwiczenia z tej lekcji nie są jeszcze dostępne w aplikacji.',
  instruction_translate_choice: 'Wybierz tłumaczenie',
  instruction_listen_choice: 'Co słyszysz?',
  instruction_fill_blank: 'Uzupełnij lukę',
  instruction_word_bank: 'Przetłumacz to zdanie',
  instruction_type_translation: 'Napisz to po {lang}',
  instruction_listen_type: 'Napisz, co słyszysz',
}

const tables: Record<string, Record<StringKey, string>> = { en, es, pl }

/** Language names as used inside a sentence of each UI language ("Escribe en inglés"). */
const languageNames: Record<string, Record<string, string>> = {
  en: { en: 'English', es: 'Spanish', pl: 'Polish' },
  es: { en: 'inglés', es: 'español', pl: 'polaco' },
  pl: { en: 'angielsku', es: 'hiszpańsku', pl: 'polsku' },
}

export function translate(
  uiLang: string,
  key: StringKey,
  vars: Record<string, string | number> = {},
): string {
  const template = (tables[uiLang] ?? en)[key]
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`))
}

export function languageName(uiLang: string, lang: string): string {
  return (languageNames[uiLang] ?? languageNames.en)[lang] ?? lang
}

/** Binds `translate` to one UI language. */
export function stringsFor(uiLang: string) {
  return (key: StringKey, vars?: Record<string, string | number>) => translate(uiLang, key, vars)
}
