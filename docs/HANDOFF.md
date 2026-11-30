# HANDOFF — PalabraBox, po mergu PR #14 (Faza 3 TTS)

> **Superseded (2026-11-30):** the master plan is now [`ROADMAP.md`](../ROADMAP.md). This file is kept as history of phases F0–F3.

> Data: 2026-10-19
> Branch z ktorego mergowano: `arena/8cf4e90e-palabrabox`
> Ostatnie zielone commity na tym branchu (starszy -> nowszy):
> `27f127a` F1, `75b0fec` F2, `62e23e2` F3, `2a4136f` F4, `d47a9d7` ADR+PLAN,
> `1d9e611` prettier, `2139588` fix package-lock, `46513e8` UX polish, `774063d` regeneracja lockfile.
> Stan CI po ostatnim pushu: **zielony** (lint, typecheck, 122 testow, build).
> PR: https://github.com/Forestnut/PalabraBox/pull/14

---

## 1. Stos i niezmienne zasady

- React 19 + Vite 8 + TypeScript 5.9 + Tailwind 4 + Supabase (JS SDK) + Vitest 5.
- Deploy: **Vercel Hobby** z `main` (auto po merge PR); preview na kazdym PR.
- Jezyki: produkt docelowo wielojezyczny (UI es/en/pl, nauka wzajemna). **Obecnie produkt: Hiszpan uczy sie angielskiego** (es->en); UI po hiszpansku; kody jezykow w kodzie to `en`/`es`/`pl` (BCP-47 dodawane dopiero w `speak/queue.ts`).
- Commity: **Conventional Commits po angielsku** (`feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `test:`, `chore:`); osobny commit per logiczny krok.
- **Bez nowych zaleznosci npm** bez jawnej zgody wlasciciela.
- **Bez naruszania bazy produkcyjnej**: migracje SQL wylacznie addytywne. Stary zly content nadpisuj **nowa** migracja INSERT/UPDATE, nie edycja starych seedow.
- Kazde zadanie konczy sie aktualizacja `docs/PLAN.md`.
- Przed kazdym commitem musi przechodzic pipeline:
  ```bash
  npm run format:check && npm run lint && npm run typecheck && npm run test -- --run && npm run build
  ```
- Merge PR do `main` tylko po recznej akceptacji wlasciciela (nie auto-merguj).
- Komunikacja z wlascicielem: **po polsku**. Kod, nazwy w bazie, dokumentacja techniczna po angielsku.

## 2. Decyzje architektoniczne — nie lam bez dyskusji

Pelne ADR: `docs/adr/0004-tts-architecture.md`. Pozostale ADR w `docs/adr/`.

Najwazniejsze:

- **Brak `voices[0]` fallbacku w TTS**. `src/speak/voices.ts#pickBestVoice` zwraca `null` gdy nie ma glosu dla danego jezyka — UI musi to obsluzyc (Listening pokazuje tekst; ustawienia pokazuja banner).
- **Mieszane jezyki w TTS sa first-class**: `speak([{text:'Como se dice',lang:'es'}, {text:'water',lang:'en'}])` dziala.
- **Auto-cancel przed speak** — nowa interakcja zawsze przerywa poprzednia (policy Duolingo).
- **Fiszki**: angielski front (cel nauki) + hiszpanski tyl; audio gra w jezyku strony karty (EN front / ES tyl).
- **Pytania**: pole `data` w tabeli `questions` to JSONB; wszystkie typy uzywaja `data.correct`, `data.options`, `data.words`, `data.image_emoji`, `data.tts`. TTS w bazie zapisuj jako `data.tts: [{text: '...', lang: 'en'|'es'}]`.
- **`questions.question_text_tts` to kolumna legacy** — nowy kod czyta `Question.tts` z mapowania w `src/utils/question.ts`, ktore uzywa `data.tts` z fallbackami.
- Tresc produkcyjna trzymana jest w `scripts/content_blocks/block_*.json` i generowana do SQL przez `scripts/generate-sql.mjs`. Spojnosc tresci weryfikuja `scripts/content-schema.test.mjs` i `scripts/content-checks.test.mjs`.

## 3. Stan kodu po mergu PR #14 — co dziala

### TTS (Faza 3, F1-F5)

- `src/speak/` — 5 plikow modulu + `__mocks__/speechSynthesis.ts` + 4 pliki testow. Eksportuje `speak()`, `cancelSpeech()`, `useSpeechStatus()`, `useSpeechCapabilities()`.
- `src/services/speechService.ts` — usuniety; wszystkie wywolania ida przez `src/speak/`.
- **FlashCard**: ikona glosnika odtwarza EN front / ES tyl z `ttsVolume`/`speechSpeed`.
- **Listening**: animowane kolo odtwarzania, stan `isPlaying` event-driven, fallback tekstowy gdy brak glosu EN.
- **WordOrder**: autoodtwarzanie zdania przy mount (400 ms delay), przycisk "Escuchar de nuevo", po bledzie czerwony banner + odtworzenie poprawnego zdania. Naglowek bez spojlera z cytatem odpowiedzi (etykieta "Ordena las palabras en ingles").
- **Settings**: dwa przyciski "Test audio" (EN/ES) z badge'ami statusu; suwak TTS i przyciski predkosci **zablokowane** (`opacity-50 pointer-events-none`) podczas `isSpeaking`.
- **FillInBlank / MultipleChoice / Listening / WordOrder**: po zlej odpowiedzi czerwony banner "Respuesta correcta: ..."; FillInBlank pokazuje poprawne slowo w luce na zielono (`bg-[#d7ffb8]`).
- **QuestionRenderer**: keyuje dzieci po `question.id`, wiec stan/efekty resetuja sie miedzy pytaniami.
- **ImageMatch**: pokazuje poprawna odpowiedz wizualnie na zielono (bez dodatkowego banneru).
- Banner "TTS niedostepny" w ustawieniach + automatyczne wykluczanie pytan listening gdy brak glosu EN (w `useGame`).

### Testy

- 14 plikow testowych, 122 testy, wszystkie zielone.
- Mock `SpeechSynthesis` w `src/speak/__mocks__/speechSynthesis.ts` pozwala sterowac odtwarzaniem synchronicznie w testach (`_startUtterance`/`_endUtterance`/`_errorUtterance`).

## 4. Co pozostalo do zrobienia, w kolejnosci priorytetow

### P3 — Krytyczna poprawka tresci fill_blank i word_order (NAJWYZSZY PRIORYTET)

Feedback wlasciciela z przegladu recznego (2026-10-19):

- Obecne `fill_blank` ma formule "ES zdanie + EN slowo do wstawienia" (np. "Bueno, [goodbye]") — **koncepcyjnie zle**. Docelowo:
  - wariant A (preferowany): ES zdanie z luka ES (np. "Buenos ___ (dias)");
  - wariant B: tlumaczenie EN->ES (z podanym poleceniem).
- Obecne `word_order` to ukladanie ANGIELSKICH zdan z EN slow — powinno byc **ukladanie ZDAN HISZPANSKICH** z hiszpanskich slow, z poleceniem "Translate: ..." (es->en kierunek produktu).
- Kazde pytanie musi miec jasna instrukcje na gorze.
- Implementacja:
  1. Wygeneruj na nowo 3 bloki w `scripts/content_blocks/block_*.json` z poprawnymi `fill_blank` i `word_order`.
  2. Uruchom `scripts/generate-sql.mjs` aby wyprodukowac nowy plik migracji w `supabase/migrations/` (timestamp na poczatku nazwy).
  3. Migracja powinna nadpisac (`UPDATE`/`DELETE` + `INSERT`) biegledne wpisy w tabeli `questions` (nie usuwaj calej tabeli!).
  4. Uruchom testy tresci (`npm test -- --run`) — powinny wylapac puste opcje itp.
  5. Po naprawie tresci przelacz `defaultLang` w WordOrder autoodtwarzaniu z 'en' na jezyk zdania. Kazdy wpis `word_order` powinien miec `data.tts: [{text: '...zdanie hiszpanskie...', lang: 'es'}]`.
  6. To jest zmiana w danych, nie w kodzie UI — UI juz obsluguje `data.tts` poprawnie.

### P4 — Fiszki do gruntownej rozbudowy (odlozone do H2 content)

Dubel 'un'/'una' dla 'a', brakujace tlumaczenia, nudne tresci. Wlasciciel zdecydowal ze to osobny kamien, **nie rob teraz**.

### P2b — decyzja do potwierdzenia

Czy Listening ma tez auto-odtwarzac audio na mount (jak WordOrder)? Obecnie nie dodalem — moim zdaniem uczen powinien swiadomie kliknac play zanim zobaczy opcje (blizsze Duolingo Listening). Zapytaj wlasciciela.

### Faza 4 — Auth (G1-G5) — czeka na zielone swiatlo

Szczegoly w `docs/PLAN.md` (G1 schemat auth z RLS, G2 Supabase Auth magic link + Google, G3 ekran konta + modale, G4 synchronizacja gosc->konto, G5 testy). **Nie zaczynaj dopoki wlasciciel nie potwierdzi** (po P3 jest to nastepny kamien).

## 5. Struktura repo (najwazniejsze katalogi)

```
src/
  speak/              # Modul TTS (F3) — NIE USUWAJ!
    __mocks__/speechSynthesis.ts
    capabilities.ts(.test)
    voices.ts(.test)
    segment.ts(.test)
    queue.ts(.test)
    index.ts          # Public API: speak, cancelSpeech, useSpeechStatus, useSpeechCapabilities
  services/           # Pozostale uslugi (speechService zostal usuniety)
  store/              # Zustand stores (settingsStore, gameStore, progressStore)
  hooks/useGame.ts    # Mapuje rows z Supabase na UI Question/Word/Scenario
  components/
    cards/FlashCard.tsx
    questions/        # QuestionRenderer + 5 typow pytan
    ui/               # Button itp.
  pages/              # Ekrany (Home, Map, Game, Cards, Results, Settings, ...)
  utils/              # question.ts (mapowanie rows->Question + selectQuestions), shuffle, cn, sfx
  types/
    index.ts          # UI typy: Question, Word, Scenario
    db.ts             # Wygenerowane z Supabase (`npm run db:types`)
supabase/migrations/  # Migracje SQL w kolejnosci nazwy (timestamp na poczatku)
scripts/
  content_blocks/     # block_*.json — tresci produkcyjne
  generate-sql.mjs    # Generuje migracje z content_blocks
  content-*.test.mjs  # Testy spojnosci tresci
docs/
  PLAN.md             # Glowny plan (aktualizuj po kazdym zadaniu)
  ADR-0001...0004.md  # Decyzje architektoniczne
  HANDOFF.md          # Ten plik
```

## 6. Znane pulapki / lekcje z tej sesji

1. **Nie rob `git reset --hard HEAD` na niezakomitowanych zmianach!** Stracilem w ten sposob caly modul `src/speak/` i musialem odtworzyc go z pamieci.
2. `npm ci` moze zawiesc jesli `package-lock.json` jest niezgodny z zainstalowanym drzewem (`@emnapi/wasi-threads`); wtedy `npm install && npm ci` regeneruje lockfile.
3. React hooks eslint rule `react-hooks/set-state-in-effect` blokuje `setState` bezposrednio w `useEffect` — do resetu lokalnego stanu miedzy pytaniami uzyj `key` na komponencie-rodzicu (jak juz jest w `QuestionRenderer`).
4. Samsung Internet nie wspiera Web Speech API — musi byc godny fallback (tekst w Listening, brak crasha).
5. Gdy dodajesz prop do komponentu pytania, dopisz go tez do `QuestionRendererProps` i przekaz w `QuestionRenderer`.
6. `window.speechSynthesis.cancel()` wywoluje `onerror` z `e.error === 'canceled'` — kod w queue rozroznia to od prawdziwego bledu (nie wywoluje onError, nie ustawia statusu 'error').
7. Sandbox moze zostac zresetowany do stanu zdalnego — commity pusznięte na origin sa bezpieczne, ale lokalne niezakomitowane zmiany moga przepasc.

## 7. Szybkie odpalenie projektu lokalnie

```bash
npm install             # po klonowaniu / po zmianach w package.json
npm run dev             # dev serwer Vite na http://localhost:5173
npm run typecheck
npm run lint
npm run format:check
npm test -- --run
npm run build
npm run db:types        # regeneruje src/types/db.ts z Supabase (wymaga linku)
```

Dostep do Supabase przez zmienne srodowiskowe (`.env.local` nie jest w repo — zobacz `.env.example`).

## 8. Roadmap (z PLAN.md)

- F0 Fundamenty ✅
- F1 Stabilizacja kodu ✅
- F2 Baza danych ✅
- F3 TTS (F1-F5) ✅
- **Nastepny krok: P3 tresci fill_blank/word_order** (poprawa danych, nie kodu UI)
- F4 Auth (G1-G5) — odlozone, czeka na zgode wlasciciela
- F5 UX (Boxi, tresci) — po F4
