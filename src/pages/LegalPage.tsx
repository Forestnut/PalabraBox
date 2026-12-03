import { Link } from 'react-router-dom'
import { PageTransition } from '../components/layout/PageTransition'
import { ScreenWrapper } from '../components/layout/ScreenWrapper'
import { BackButton } from '../components/layout/BackButton'
import { useUiLang } from '../course/useUiLang'
import { legalDoc, type LegalKind } from '../legal/content'
import { LEGAL_UPDATED } from '../legal/contact'

const OTHER: Record<LegalKind, { to: string; label: Record<string, string> }> = {
  privacy: {
    to: '/terms',
    label: { es: 'Condiciones de uso', en: 'Terms of use', pl: 'Warunki korzystania' },
  },
  terms: {
    to: '/privacy',
    label: { es: 'Política de privacidad', en: 'Privacy policy', pl: 'Polityka prywatności' },
  },
}
const UPDATED: Record<string, string> = { es: 'Actualizado', en: 'Updated', pl: 'Zaktualizowano' }

export default function LegalPage({ kind }: { kind: LegalKind }) {
  const { uiLang: lang } = useUiLang()
  const doc = legalDoc(kind, lang)
  const other = OTHER[kind]
  return (
    <PageTransition className="bg-pb-bg">
      <ScreenWrapper className="flex flex-col gap-5 py-6 pb-12 max-w-2xl">
        <div className="flex items-center gap-4">
          <BackButton fallbackUrl="/menu" />
          <h1 className="text-2xl font-black text-pb-dark tracking-tight">{doc.title}</h1>
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-pb-text-light">
          {UPDATED[lang] ?? UPDATED.en}: {LEGAL_UPDATED}
        </p>
        <p className="text-base font-semibold text-pb-dark">{doc.intro}</p>
        {doc.sections.map((s) => (
          <section key={s.heading} className="flex flex-col gap-2">
            <h2 className="text-lg font-extrabold text-pb-dark">{s.heading}</h2>
            {s.body.map((p) => (
              <p key={p} className="text-sm leading-relaxed text-pb-text-light font-semibold">
                {p}
              </p>
            ))}
          </section>
        ))}
        <Link
          to={other.to}
          className="text-sm font-extrabold text-pb-amber-ink underline underline-offset-4"
        >
          {other.label[lang] ?? other.label.en}
        </Link>
      </ScreenWrapper>
    </PageTransition>
  )
}
