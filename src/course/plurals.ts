/** Picks the right plural form of "lessons" for the UI language (Polish has 1 / 2-4 / 5+ forms). */
export function lessonsKey(uiLang: string, n: number) {
  const category = new Intl.PluralRules(uiLang).select(n)
  return category === 'one'
    ? 'questLessonsOne'
    : category === 'few'
      ? 'questLessonsFew'
      : 'questLessonsMany'
}
