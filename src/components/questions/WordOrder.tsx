import { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faVolumeHigh, faRotate } from '@fortawesome/free-solid-svg-icons'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  useSensor,
  useSensors,
  DragOverlay,
  defaultDropAnimationSideEffects,
  useDroppable,
  MouseSensor,
  TouchSensor,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

import type { Question } from '../../types'
import { Button } from '../ui/Button'
import { SortableItemUI } from './SortableItemUI'
import { shuffleArray } from '../../utils/shuffle'
import { speak, cancelSpeech, useSpeechStatus } from '../../speak'
import { useSettingsStore } from '../../store/settingsStore'

interface WordOrderProps {
  question: Question
  onAnswer: (isCorrect: boolean) => void
  onPlaySound?: (type: 'click' | 'correct' | 'wrong') => void
  disabled?: boolean
}

interface WordObj {
  id: string
  word: string
}

function SortableWord({ wordObj, onClick }: { wordObj: WordObj; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: wordObj.id,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    opacity: isDragging ? 0 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} className="relative group">
      <div {...attributes} {...listeners}>
        <SortableItemUI
          word={wordObj.word}
          isDragging={isDragging}
          onClick={() => {
            if (!isDragging) {
              onClick()
            }
          }}
        />
      </div>
    </div>
  )
}

export function WordOrder({ question, onAnswer, onPlaySound, disabled }: WordOrderProps) {
  const correctWords = useMemo(() => {
    if (!question.correct_answer) return []
    return question.correct_answer.split(' ')
  }, [question.correct_answer])

  const allWordObjects = useMemo<WordObj[]>(() => {
    const rawWords = shuffleArray([...correctWords, ...(question.wrong_answers || [])])
    return rawWords.map((w, i) => ({ id: `word-${i}-${w}`, word: w }))
  }, [correctWords, question.wrong_answers])

  const [bank, setBank] = useState<WordObj[]>(allWordObjects)
  const [dropZone, setDropZone] = useState<WordObj[]>([])
  const [isChecking, setIsChecking] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)

  const speechSpeed = useSettingsStore((s) => s.speechSpeed)
  const ttsVolume = useSettingsStore((s) => s.volume.tts)
  const speechStatus = useSpeechStatus()
  const isSpeaking = speechStatus === 'speaking'
  const [showCorrect, setShowCorrect] = useState(false)

  // Target text to speak: prefer structured segments, fall back to the
  // assembled correct_answer string.
  const speakTarget = question.tts.length > 0 ? question.tts : question.correct_answer

  const replaySentence = () => {
    if (isSpeaking || isChecking) return
    speak(speakTarget, {
      defaultLang: 'en',
      volume: ttsVolume,
      rate: speechSpeed,
    })
  }

  // Play the target sentence once when the question mounts (first listen),
  // like Duolingo — the student hears the target before arranging words.
  // The component is keyed by question.id in QuestionRenderer so state and
  // effects reset on every new question.
  useEffect(() => {
    const t = setTimeout(() => {
      replaySentence()
    }, 400)
    return () => {
      clearTimeout(t)
      cancelSpeech()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { setNodeRef: setBankNodeRef } = useDroppable({
    id: 'bank-droppable',
  })

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 10,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 150,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  const handleMoveToDropZone = (item: WordObj, index: number) => {
    if (disabled || isChecking) return
    const newBank = [...bank]
    newBank.splice(index, 1)
    setBank(newBank)
    setDropZone([...dropZone, item])
    onPlaySound?.('click')
  }

  const handleMoveToBank = (item: WordObj) => {
    if (disabled || isChecking) return
    setDropZone(dropZone.filter((x) => x.id !== item.id))
    setBank([...bank, item])
    onPlaySound?.('click')
  }

  const handleDragStart = (event: { active: { id: string | number } }) => {
    setActiveId(String(event.active.id))
    onPlaySound?.('click')
  }

  const handleDragEnd = (event: {
    active: { id: string | number }
    over: { id: string | number } | null
  }) => {
    const { active, over } = event
    setActiveId(null)

    if (!over || over.id === 'bank-droppable') {
      const draggedItem = dropZone.find((i) => i.id === active.id)
      if (draggedItem) {
        handleMoveToBank(draggedItem)
      }
      return
    }

    if (active.id !== over.id) {
      setDropZone((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id)
        const newIndex = items.findIndex((i) => i.id === over.id)
        return arrayMove(items, oldIndex, newIndex)
      })
      onPlaySound?.('click')
    }
  }

  const handleDragCancel = () => {
    setActiveId(null)
  }

  const handleCheck = () => {
    if (disabled || isChecking || dropZone.length === 0) return
    setIsChecking(true)

    // Ignore punctuation, casing and extra spaces
    const sanitizeString = (str: string) =>
      str
        .replace(/[.,!?¡¿""'']/g, '')
        .toLowerCase()
        .trim()

    const currentSentence = dropZone.map((d) => sanitizeString(d.word)).join(' ')
    const correctClean = sanitizeString(question.correct_answer || '')
      .split(' ')
      .join(' ') // ensuring multiple spaces are handled basically the same
    const isCorrect = currentSentence === correctClean

    if (isCorrect) {
      onPlaySound?.('correct')
      // Speak the assembled sentence. Volume and rate come from settings.
      speak(speakTarget, {
        defaultLang: 'en',
        volume: ttsVolume,
        rate: speechSpeed,
        onEnd: () => {
          setTimeout(() => {
            onAnswer(isCorrect)
            setIsChecking(false)
          }, 300)
        },
        onError: () => {
          setTimeout(() => {
            onAnswer(isCorrect)
            setIsChecking(false)
          }, 500)
        },
      })
    } else {
      onPlaySound?.('wrong')
      setShowCorrect(true)
      // Speak the correct answer so the student hears the right phrase.
      speak(speakTarget, {
        defaultLang: 'en',
        volume: ttsVolume,
        rate: speechSpeed,
        onEnd: () => {
          setTimeout(() => {
            onAnswer(isCorrect)
            setIsChecking(false)
          }, 400)
        },
        onError: () => {
          setTimeout(() => {
            onAnswer(isCorrect)
            setIsChecking(false)
          }, 500)
        },
      })
    }
  }

  const activeWordObj = useMemo(
    () => dropZone.find((item) => item.id === activeId),
    [activeId, dropZone],
  )

  const dropAnimation = {
    sideEffects: defaultDropAnimationSideEffects({
      styles: { active: { opacity: '0' } },
    }),
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="flex flex-col gap-3 sm:gap-4 w-full max-w-2xl mx-auto h-full px-1 sm:px-4 flex-1 overflow-y-auto no-scrollbar pb-6">
        {/* QUESTION HEADER — no spoiler quote; shows the instruction + replay */}
        <div className="w-full flex flex-col items-start gap-3 mb-1 sm:mb-2 pt-4 px-2">
          <div className="flex items-center gap-3 w-full">
            <p className="text-lg sm:text-xl font-black text-pb-dark flex-1">
              Ordena las palabras en inglés
            </p>
            <motion.button
              onClick={replaySentence}
              disabled={isSpeaking || isChecking}
              aria-label="Escuchar de nuevo"
              className="shrink-0 w-11 h-11 rounded-full bg-white border-2 border-b-4 border-slate-200 text-pb-text-light flex items-center justify-center active:border-b-2 active:translate-y-[2px] transition-all cursor-pointer disabled:opacity-50"
              whileTap={{ scale: 0.92 }}
            >
              <FontAwesomeIcon icon={isSpeaking ? faVolumeHigh : faRotate} className="text-lg" />
            </motion.button>
          </div>
          {question.hint && (
            <p className="text-sm text-pb-text-light font-semibold">{question.hint}</p>
          )}
        </div>

        {/* Correct-answer feedback after wrong answer */}
        <AnimatePresence>
          {showCorrect && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="w-full bg-red-50 border-2 border-[#ea2b2b]/30 rounded-2xl px-4 py-3 text-left mx-2"
            >
              <p className="text-sm font-bold text-[#ea2b2b]">
                Respuesta correcta:{' '}
                <span className="text-[#58cc02]">{question.correct_answer}</span>
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* DROP ZONE */}
        <div className="w-full relative min-h-32 sm:min-h-40 flex flex-col justify-start mt-2 mb-10">
          {/* Background Drop Slots (Classic Lines) */}
          <div className="absolute inset-0 flex flex-col gap-12 sm:gap-14 items-center pt-10 sm:pt-12 -z-10 px-2 pointer-events-none">
            {[1, 2, 3].map((_, i) => (
              <div key={`line-${i}`} className="w-full border-b-2 border-slate-200" />
            ))}
          </div>

          <SortableContext items={dropZone.map((d) => d.id)} strategy={rectSortingStrategy}>
            <div className="flex flex-wrap gap-x-2 sm:gap-x-3 gap-y-3 sm:gap-y-4 w-full min-h-32 items-start justify-start content-start relative z-10 px-2 py-2">
              {dropZone.map((item) => (
                <SortableWord key={item.id} wordObj={item} onClick={() => handleMoveToBank(item)} />
              ))}
            </div>
          </SortableContext>
        </div>

        {/* BANK - Click to add to dropZone or Drag to move back */}
        <div
          ref={setBankNodeRef}
          className="flex flex-col gap-3 sm:gap-4 mt-auto pt-2 pb-2 shrink-0"
        >
          <div className="flex flex-wrap justify-center gap-2.5 sm:gap-3 min-h-24 content-center p-2 border-t-2 border-slate-100 pt-4">
            <AnimatePresence>
              {bank.map((item, i) => (
                <motion.div
                  layoutId={item.id}
                  key={item.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                >
                  <SortableItemUI word={item.word} onClick={() => handleMoveToDropZone(item, i)} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <Button
            size="lg"
            disabled={isChecking || dropZone.length === 0}
            onClick={handleCheck}
            className="w-full shadow-sm hover:shadow-md transition-shadow"
          >
            COMPROBAR
          </Button>
        </div>
      </div>

      <DragOverlay dropAnimation={dropAnimation}>
        {activeWordObj ? <SortableItemUI word={activeWordObj.word} isDragging={true} /> : null}
      </DragOverlay>
    </DndContext>
  )
}
