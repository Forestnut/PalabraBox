import { useNavigate } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronLeft } from '@fortawesome/free-solid-svg-icons'
import { useUiLang } from '../../course/useUiLang'

interface BackButtonProps {
  label?: string
  fallbackUrl?: string
}

export function BackButton({ label, fallbackUrl }: BackButtonProps) {
  const navigate = useNavigate()
  const { t } = useUiLang()

  return (
    <button
      onClick={() => navigate(fallbackUrl || '/menu')}
      className="w-11 h-11 rounded-full flex items-center justify-center bg-white/60 backdrop-blur-lg text-pb-dark shadow-soft border-2 border-pb-line hover:bg-white/90 hover:shadow-glass active:scale-95 transition-all duration-200 cursor-pointer"
      aria-label={label || t('back')}
    >
      <FontAwesomeIcon icon={faChevronLeft} className="text-sm" />
    </button>
  )
}
