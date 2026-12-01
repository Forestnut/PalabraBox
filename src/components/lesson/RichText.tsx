import { Fragment } from 'react'

/** Minimal inline markdown used by explanations: *emphasis* and **strong**. */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4)
          return <strong key={i}>{part.slice(2, -2)}</strong>
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2)
          return (
            <em key={i} className="not-italic font-extrabold text-pb-emerald">
              {part.slice(1, -1)}
            </em>
          )
        return <Fragment key={i}>{part}</Fragment>
      })}
    </>
  )
}
