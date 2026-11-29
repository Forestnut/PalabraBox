import type { Question } from '../../types'
import { MultipleChoice } from './MultipleChoice'
import { ImageMatch } from './ImageMatch'
import { Listening } from './Listening'
import { FillInBlank } from './FillInBlank'
import { WordOrder } from './WordOrder'

export interface QuestionRendererProps {
  question: Question
  onAnswered: (isCorrect: boolean) => void
  /** Optional handler for click / correct / wrong sound effects */
  onPlaySound?: (type: 'click' | 'correct' | 'wrong') => void
  disabled?: boolean
  scenarioLanguage?: string | null
  /** True when English TTS is available in this browser. */
  ttsAvailable?: boolean
}

export function QuestionRenderer({
  question,
  onAnswered,
  onPlaySound,
  disabled,
  scenarioLanguage,
  ttsAvailable = true,
}: QuestionRendererProps) {
  // Key every question by id so local state (selected answer, showCorrect,
  // etc.) and effects reset cleanly between questions.
  switch (question.type) {
    case 'multiple_choice':
      return (
        <MultipleChoice
          key={question.id}
          question={question}
          onAnswer={onAnswered}
          onPlaySound={onPlaySound}
          disabled={disabled}
        />
      )
    case 'image_match':
      return (
        <ImageMatch
          key={question.id}
          question={question}
          onAnswer={onAnswered}
          onPlaySound={onPlaySound}
          disabled={disabled}
        />
      )
    case 'listening':
      return (
        <Listening
          key={question.id}
          question={question}
          onAnswer={onAnswered}
          onPlaySound={onPlaySound}
          disabled={disabled}
          ttsAvailable={ttsAvailable}
        />
      )
    case 'fill_blank':
      return (
        <FillInBlank
          key={question.id}
          question={question}
          onAnswer={onAnswered}
          onPlaySound={onPlaySound}
          disabled={disabled}
          scenarioLanguage={scenarioLanguage}
        />
      )
    case 'word_order':
      return (
        <WordOrder
          key={question.id}
          question={question}
          onAnswer={onAnswered}
          onPlaySound={onPlaySound}
          disabled={disabled}
        />
      )

    default:
      return (
        <div className="p-4 bg-red-50 text-red-500 rounded-xl">
          Unsupported question type: {question.type}
        </div>
      )
  }
}
