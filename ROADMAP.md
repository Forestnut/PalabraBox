# PalabraBox — Roadmapa przebudowy (2026-12 →)

> **Status:** zaakceptowana w zarysie — decyzje właściciela z 2026-11-30 w sekcji „Decyzje” poniżej · **Data audytu:** 2026-11-30 · **Autor:** agent (sesja audytowa)
> **Zastępuje:** `docs/PLAN.md` i `docs/HANDOFF.md` jako dokument nadrzędny (te zostają jako historia faz F0–F3).
> **Wejście:** `CLAUDE.md` (wizja 3×3, EN→ES jako priorytet, Boxik, grywalizacja tematyczna).

Dokument ma dwie części: **A. Audyt** (co dziś jest i co jest zepsute — z dowodami) oraz **B. Plan** (etapy 1–5, branch po branchu, z kryteriami ukończenia). Na końcu: **C. Pytania przed Etapem 1**.

---

## Decyzje właściciela (2026-11-30) — mają pierwszeństwo przed resztą dokumentu

| #   | Decyzja                                                                                                                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Pierwszy kurs: ES→EN** (osoby mówiące po hiszpańsku uczą się angielskiego), tak jak dotąd. `CLAUDE.md` zawierał błąd (priorytet EN→ES) — poprawiony. Docelowo 3×3 (`en`/`es`/`pl`, uczenie dowolnego z dowolnego), w dalekiej przyszłości więcej języków. Kolejne kursy: **PL→EN** i **EN→ES**. |
| 2   | **Hiszpański z Hiszpanii (`es-ES`)**: _coche, ordenador, billete, vosotros_. Dialekt jest polem kursu/leksemu, więc `es-419` da się dodać później bez refaktoru.                                                                                                                                  |
| 3   | **Obecną treść i bazę można wyzerować.** Brak realnych użytkowników ⇒ **bez migracji starych postępów** (usuwamy branch `feat/guest-legacy-migration`). Stare tabele i treść znikają po przełączeniu aplikacji.                                                                                   |
| 4   | **Brak recenzenta językowego.** Kompensujemy: linter pedagogiczny + niezależny drugi przegląd agentem + zawężenie A1 do treści o wysokiej pewności; kurs wychodzi jako `beta`, właściciel robi wyrywkową kontrolę.                                                                                |
| 5   | **Projekt w 100% darmowy.** TTS zostaje na Web Speech API. Audio z lektora (Supabase Storage / ElevenLabs) tylko **przygotowujemy** (pola `audio_path`, interfejs `AudioSource`), niczego nie włączamy do czasu przychodów/użytkowników.                                                          |
| 6   | **Życia zostają** (łagodniej, patrz Etap 4). **Taśma** = seria dni; waluta = **Boxcoiny**; **sklep** z ubrankami/skórkami Boxika.                                                                                                                                                                 |
| 7   | **Darmowy plan Supabase i Vercel** — plan musi się w nim mieścić (ograniczenia niżej).                                                                                                                                                                                                            |
| 8   | **Logo Arrabal** przenosimy do stopki/„O aplikacji” za flagą konfiguracyjną; docelowo do usunięcia.                                                                                                                                                                                               |

### Ograniczenia darmowego planu, które zmieniają plan prac

- **Supabase Free nie ma branchingu** (preview branches są w Pro) ⇒ CI i e2e używają **lokalnego Supabase w Dockerze** (`supabase start`) zamiast brancha na PR. Treść i migracje na produkcję wypychamy ręcznie po merge.
- **Projekt Free usypia się po ~tygodniu bez ruchu** ⇒ darmowy „keep-alive” (zaplanowany workflow GitHub Actions pingujący REST), nic płatnego.
- **Wbudowany SMTP Supabase ma bardzo niski limit maili/h** — magic link na produkcji wymaga własnego SMTP z darmowego progu (np. Resend/Brevo) — dopisane do Etapu 2. Google OAuth, logowanie anonimowe i CAPTCHA Turnstile są darmowe.
- **Limity Free (500 MB DB, 1 GB Storage, 50 tys. MAU)** wystarczają na kurs + pierwszych użytkowników; pre-generowane audio zjadłoby Storage, stąd odłożenie.
- **Vercel Hobby jest tylko do użytku niekomercyjnego** — przy wprowadzeniu reklam/zarobku trzeba będzie zmienić hosting lub plan. Do zapamiętania, nie blokuje obecnych prac.

---

## A. Audyt

### A1. Metoda

| Obszar           | Jak sprawdzone                                                                                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repozytorium     | Przegląd całego `src/`, `scripts/`, `supabase/`, `docs/`, konfiguracji; `lint`, `typecheck`, `vitest`, `content:check`, `build` — **wszystko zielone** (14 plików / 122 testy).                                                                                                 |
| Baza (produkcja) | Supabase MCP na projekcie `PalabraBox` (`vdfgmujjkyhirlfwycwe`, Postgres 17): schemat, FK, indeksy, RLS, historia migracji, advisors (security/performance — 0 uwag), zapytania jakościowe na **realnych danych**.                                                              |
| UI/UX            | `vite dev` + Playwright (Chromium) w 3 viewportach: desktop 1440×900, tablet 820×1180, iPhone 13. Sandbox nie ma ruchu do `*.supabase.co`, więc **realny zrzut danych produkcyjnych** (24 scenariusze, 186 słów, 388 pytań) był podawany aplikacji przez przechwytywanie żądań. |

### A2. Stack i architektura (stan obecny)

- **React 19.3 + Vite 8 (Rolldown) + TS 5.9 + Tailwind 4.3 + Zustand 5 + React Router 7 + motion 14 + dnd-kit + Supabase JS 2.119**, PWA (`vite-plugin-pwa` 2), Vitest 5, ESLint 10, Prettier. Deploy: Vercel Hobby z `main`.
- Routing płaski (`/menu`, `/scenarios`, `/game/:id`, `/cards`, `/results`, `/settings`, `/language`, `/level`), ciężkie ekrany lazy-loaded, `ErrorBoundary` — OK.
- Stan: `settingsStore` (głośność, tempo TTS, `learningLanguage: 'en'` — typ dopuszcza **tylko** `'en'`), `progressStore` (gwiazdki, streak, punkty/„XP”), `gameStore` (sesja), `analyticsService` (statystyki słów w localStorage, nigdzie nieużywane w UI). Migracje stanu lokalnego wersjonowane — dobra baza pod migrację gość → konto.
- TTS: dopracowany moduł `src/speak/` (segmentacja po języku, wybór głosu, kolejka, testy) — **zostaje**.
- Treść: `scripts/content_blocks/*.json` → zod → generator SQL → migracja. Pomysł dobry, wykonanie wymaga zmiany (patrz A3.4).

**Mocne strony, które zachowujemy:** dyscyplina CI/Conventional Commits, moduł TTS, ErrorBoundary/lazy, wersjonowane migracje stanu, Boxik jako komponent SVG z nastrojami (`Mascot.tsx`), generator treści z walidacją.

### A3. Baza danych — znaleziska

#### A3.1. Schemat nie jest 3×3

5 tabel: `scenarios`, `scenario_translations`, `words`, `word_translations`, `questions`. Problemy strukturalne:

1. **Kierunek nauki zaszyty w treści pytania**, nie w modelu. `questions.source_language/target_language` to kolumny nullable z wartością `es/en` w 100% wierszy — ale same pytania (`"¿Cómo se dice 'hola' en inglés?"`) są nieprzenośne. Dodanie pary PL→ES = przepisanie całej treści.
2. **Brak pojęcia kursu** (`course = source × target`), jednostek (unit), lekcji vs. ćwiczeń, wyjaśnień (micro-lessons).
3. **`words` to nie leksykon**: brak części mowy, rodzaju (el/la), liczby mnogiej, przykładowych zdań, IPA, audio, rejestru/dialektu. Klucze w stylu `a_fem`, `the_masc`, `am_ser`, `is_ser`, `i_need` to obejście braku modelu (forma fleksyjna udaje osobne słowo).
4. `level` = `CHECK ('beginner','intermediate')` — brak skali CEFR.
5. `questions.data` (jsonb) bez walidacji po stronie bazy; legacy kolumna `question_text_tts` dalej istnieje.
6. **FK `questions.word_id → words ON DELETE CASCADE`** — usunięcie słowa kasuje pytania (powinno być `SET NULL` albo tabela łącząca).
7. **Zdublowany indeks**: `idx_word_translations_word_lang` = unikalny `word_translations_word_id_language_key`.
8. Brak jakichkolwiek tabel użytkownika (profile, postęp, SRS) — to oczekiwane, ale RLS trzeba projektować od zera.

RLS: 5 polityk `SELECT … USING (true)` dla roli `public` — poprawne dla treści publicznej, ale nie odróżnia treści opublikowanej od szkicu.

#### A3.2. Dryf: produkcja ≠ repozytorium (krytyczne)

Produkcja ma **2 migracje, których nie ma w repo** (zastosowane 2026-11-30 poza Git):

- `20261130185926_p3_repair_fill_blank_word_order` — przepisała 144 `fill_blank` i 144 `word_order` na wersję „hiszpańską”,
- `20261130190407_normalize_word_base_keys`.

Skutek: `scripts/content_blocks/*.json` w repo zawiera **starą** treść (np. `fill_blank` „`___, gracias`” → `yes`), a produkcja nową (→ `sí`). `npm run content:check` przechodzi na treści, której nie ma w bazie. `supabase db reset` lokalnie odtwarza inną bazę niż produkcyjna.

#### A3.3. Jakość treści — realne dane

Liczby: 24 scenariusze (15 beginner + 9 intermediate), 186 słów, 372 tłumaczenia słów (**0 PL**), 388 pytań: `fill_blank` 144, `word_order` 144, `multiple_choice` 48, `image_match` 28, `listening` 24.

**Pomieszany kierunek w jednej lekcji (blokujące).** Po łatce P3 w tej samej lekcji `multiple_choice`/`image_match`/`listening` uczą **angielskiego** hiszpańskojęzycznych („¿Cómo se dice 'pan' en inglés?”), a `fill_blank`/`word_order` uczą **hiszpańskiego** („Traduce al español y ordena: “I want the car””). Wszystkie wiersze dalej mają `source=es, target=en`. To nie jest ani kurs ES→EN, ani EN→ES.

**Niejednoznaczne luki — kilka poprawnych odpowiedzi.** 74% pytań to `fill_blank`/`word_order`, a luki często dopuszczają więcej niż jedną odpowiedź spośród opcji:

| Prompt             | „Poprawna” | Też poprawne wśród opcji |
| ------------------ | ---------- | ------------------------ |
| `___, gracias`     | sí         | **no**                   |
| `Quiero ___.`      | agua       | **café, manzana, pollo** |
| `El ___ es bueno.` | pan        | **café**                 |
| `Yo ___ mucho.`    | comí       | **trabajé**              |
| `Yo ___ ayer.`     | trabajé    | **comí, compré**         |
| `Sí, ___!`         | gracias    | **hola**                 |

Uczeń jest karany za poprawną odpowiedź — najgorszy możliwy sygnał pedagogiczny.

**Dystraktory losowe, z innych lekcji i innej części mowy.** `'hola' →` [hello, **I need to drink**, **I wake up**, **My name is**]; `'pan' →` [bread, **why**, **I am happy**, …]; `'Fui ayer' →` [I went yesterday, **delay**, **gate**, **meeting**]. Odpowiedź zgadywalna po długości/kształcie. `image_match` 🏠 → [house, pen, **the**, **a**]. `fill_blank` „Tengo un ___” → [coche, **el**, **una**, casa].

**Podpowiedzi „za darmo”.** `word_order`: interpunkcja przyklejona do tokenu (`coche.`, `favor.`) zdradza ostatnie słowo, wielka litera zdradza pierwsze. `listening`: opcje „la casa” vs „casa” (obie znaczą to samo), „Jugué la semana pasada” vs pojedyncze słowa (zgadywalne po długości). `fill_blank` TTS czyta samą odpowiedź.

**Instrukcje niezgodne z typem.** `image_match` mówi „Escribe en inglés” (pisz), a jest wyborem z 4 opcji. 24 × identyczny prompt listening. 100% pytań bez `hint`, 0 wyjaśnień.

**Leksykon / fiszki — błędy merytoryczne:**

- Zamienione tłumaczenia: `will → "voy a"`, `going to → "iré a"` (powinno być odwrotnie: _going to_ ≈ _voy a_, _will_ ≈ futuro _iré_).
- Część mowy niezgodna: `believe → "creo que"`, `think → "pienso que"`, `agree → "de acuerdo"`, `guess → "supongo"`, `would → "haría"`.
- Niespójna forma: część czasowników w bezokoliczniku (`querer`, `comer`), część odmieniona (`puedo`, `debo`, `estoy`, `necesito`).
- Kolizje: `home` i `house` → `casa`; `morning` i `tomorrow` → `mañana`; `eat` i `eat lunch` → `comer`; `the`/`a`/`am`/`is` ×2 po stronie EN.
- Mieszanie dialektów bez decyzji: `coche`, `bolígrafo` (Hiszpania) + `boleto`, `enojado` (Ameryka Łacińska).
- 78% słów (146/186) bez emoji/ilustracji, 0 przykładowych zdań, 0 informacji o rodzaju, `happy`/`tired` w intermediate, a używane w lekcji beginner.

#### A3.4. Pipeline treści

- Treść edukacyjna dostarczana **jako migracje schematu** (`content_normalized.sql` = 388 INSERT-ów). Każda poprawka przecinka = nowa migracja; to właśnie doprowadziło do ręcznych łatek na produkcji i dryfu.
- Walidacja (`content-checks.mjs`) sprawdza kształt (opcje, znaczniki luk, kierunek), ale nie semantykę: nie wykrywa niejednoznacznych luk, dystraktorów z innej części mowy, kolizji tłumaczeń.

### A4. Aplikacja — znaleziska

#### Kod / architektura

- **Brak warstwy i18n.** kilkadziesiąt hardkodowanych hiszpańskich tekstów w `pages/` i `components/` (np. `GameScreen` „¡Elige la respuesta correcta!”, `Settings` banner TTS). `<html lang="es">` na sztywno.
- **Języki zaszyte w kodzie:** `TARGET_LANGUAGE = 'en'` (`useGame.ts`), `UI_LANGUAGE = 'es'` (`useScenarios.ts`), `type LearningLanguage = 'en'`, `Word { en; es }` w `types/index.ts`. Każda nowa para języków = refaktor typów.
- **Rozjazd UI ↔ treść (bug widoczny dla użytkownika):** `WordOrder.tsx:280` ma na sztywno „Ordena las palabras en inglés”, a kafelki są hiszpańskie; **prompt z bazy („Traduce al español: “I want the car””) w ogóle się nie wyświetla** — uczeń nie wie, co tłumaczy. `FillInBlank.tsx:70` „Selecciona la palabra en inglés…” przy hiszpańskich opcjach.
- Komponenty pytań duplikują logikę (nagłówek, banner poprawnej odpowiedzi, przycisk „Comprobar”, obsługa TTS) — 5 kopii zamiast jednego „szkieletu ćwiczenia” (łamie DRY).
- **Streak liczy wejście do menu, nie naukę** (`useQuickProgress.ts:26` → `updateStreak()`), świeży użytkownik ma „Racha 1 día” bez żadnej lekcji.
- „XP / Nivel / ⚡” = generyczna grywalizacja, której `CLAUDE.md` każe się pozbyć.
- `analyticsService` zbiera statystyki słów, których nic nie czyta (brak SRS, brak powtórek).
- `useScenarios`: cache modułowy (globalny obiekt), odblokowanie liniowe zależne od gwiazdek liczonych z localStorage — przy wielu urządzeniach rozjedzie się.
- Ikony: Font Awesome (13 plików) + emoji z bazy (🔒 lock, 🌱/🚀 poziomy, emoji scenariuszy i słów). Flagi z zewnętrznego `flagcdn.com` (psuje offline PWA i CSP).
- PWA: w manifeście tylko `favicon.svg` i `favicon-128.png` — brak ikon 192/512 PNG (instalowalność na Androidzie).

#### UI/UX (zrzuty: desktop, tablet, mobile)

- **Desktop/tablet:** cała aplikacja w kolumnie ~460 px na środku 1440 px — 2/3 ekranu puste. Brak nawigacji bocznej, brak paneli kontekstowych (streak, cele, powtórki).
- **Mapa lekcji:** siatka 2×N kart z ogromną emoji kłódki 🔒 na każdej zablokowanej karcie — wizualnie ciężka, monotonna, nie pokazuje ścieżki ani postępu w jednostce. Na mobile pojedyncza kolumna wysokich kart (dużo przewijania).
- **Lekcja:** po błędzie pełnoekranowy przerywnik „¡No pasa nada!” z Boxikiem — wybija z rytmu; brak dolnego panelu feedbacku (wzorzec Duolingo: zielony/czerwony arkusz z poprawną odpowiedzią + „Continuar”). Brak micro-lekcji przed nowym materiałem.
- **Fiszki:** talia 115 kart posortowana alfabetycznie, pierwsza karta to samotne „a” — bez obrazka, przykładu, rodzaju, bez wyboru talii, bez oceny „znam/nie znam”, bez powtórek.
- **Ustawienia:** czytelne; banner braku głosu EN poprawnie się pokazuje (Chromium headless). OK jako baza.
- Splash 1,6 s blokuje start przy każdym wejściu (sztuczne opóźnienie).
- Pozytywy: spójna paleta, przyjemny font Nunito, Boxik ma charakter, przyciski 3D „press” — dobry fundament do rozwinięcia.

### A5. Kierunek produktu (rozstrzygnięte)

Rozbieżność między `CLAUDE.md` (EN→ES) a dotychczasową pracą (ES→EN, UI po hiszpańsku) rozstrzygnięta przez właściciela: **pierwszy kurs to ES→EN**, a architektura ma od początku obsługiwać 3×3 (patrz „Decyzje” wyżej). Produkcyjna hybryda z A3.3 jest do zastąpienia nowym, spójnym kursem.

---

## B. Plan

### Zasady przekrojowe (obowiązują we wszystkich etapach)

- **Separacja języków:** `ui_lang` (język interfejsu), `source_lang` (język ucznia), `target_lang` (język nauki) — osobne pola w bazie, osobne parametry w kodzie, zero hardkodów. Domyślnie `ui_lang = source_lang`, ale niezależnie przełączalne.
- **Treść ≠ schemat.** Migracje SQL = tylko DDL/RLS/funkcje. Treść edukacyjna = dane w repo (`content/`), walidowane i synchronizowane do bazy idempotentnym skryptem. Koniec z ręcznymi łatkami na produkcji.
- **Jedno źródło prawdy dla typów:** schemat bazy → `supabase gen types` → zod (payloady ćwiczeń) → typy UI. Rejestr typów ćwiczeń jako jedyne miejsce, gdzie dodaje się nowy typ (DRY).
- **Każdy branch:** `feat/…`, `fix/…`, `refactor/…`, `chore/…`, `docs/…`; atomowe commity (Conventional Commits, EN); PR z opisem, zrzutami 4 viewportów dla zmian UI; pipeline `format:check → lint → typecheck → test → build` + (od Etapu 5) e2e.
- **Nowe zależności** tylko z uzasadnieniem w PR (lista proponowanych niżej — do akceptacji pakietowo).
- **Dokumentacja aktualizowana w tym samym PR**, co kod, którego dotyczy.

Złożoność: **S** ≤ ½ dnia · **M** ≤ 2 dni · **L** ≤ 1 tydz.

---

### Etap 0 — Higiena przed startem (1 branch, S)

**`chore/sync-prod-drift`** — ✅ **wykonane (2026-11-30)**: obie migracje produkcyjne są w repo; odtworzenie bazy z `supabase/migrations/` na czystym Postgresie 16 daje te same skróty treści co produkcja (pytania, tłumaczenia słów, scenariusze). Dodany keep-alive, README zamrożonych bloków i zasada „zmiana na prod = najpierw migracja w repo” (CONTRIBUTING). Host Supabase dopisany do środowiska agentów.

**Znalezisko z weryfikacji:** `words.id` i `word_translations.id` powstają z `gen_random_uuid()`, więc **każde odtworzenie bazy daje inne UUID-y słów** (generator obiecywał deterministyczne ID tylko dla scenariuszy i pytań). Dlatego w Etapie 1 wszystkie encje dostają deterministyczne UUID z `slug` (tak jak zapisano w 1.2), a porównania treści robimy po kluczach, nie po UUID-ach.

- Zaciągnąć do repo 2 brakujące migracje produkcyjne (dla historii — i tak zostaną zastąpione wyzerowaniem w Etapie 1) (`20261130185926_*`, `20261130190407_*`) 1:1 z `supabase_migrations.schema_migrations`, aby `db reset` = produkcja.
- Oznaczyć `scripts/content_blocks/` jako zamrożone (README: „legacy, nie edytować — zastępowane w Etapie 1”).
- Dodać keep-alive dla darmowego projektu Supabase (zaplanowany workflow GitHub Actions) oraz zasadę „migracje na prod tylko z repo, nigdy ręcznie przez SQL editor/MCP”.
- Dopisać host Supabase do allowlisty środowiska agentów (aby kolejne sesje mogły robić QA na żywej bazie bez obejść).
- Hotfix UX (opcjonalnie, jeśli produkcja ma żyć do końca Etapu 3): `WordOrder`/`FillInBlank` pokazują `question_text` z bazy zamiast hardkodu.

**DoD:** `supabase migration list` lokalnie = zdalnie; zero rozjazdu repo ↔ prod.

---

### Etap 1 — Nowa architektura bazy (3×3) + czysta treść ES→EN (struktura pod PL i EN→ES)

#### 1.1 `feat/db-schema-v2` — schemat (L)

> ✅ **Wykonane** (migracja `20261201090000_schema_v2_courses_lexicon.sql`, 81 testów pgTAP, szczegóły w `docs/DATABASE.md`). **Odstępstwa od szkicu poniżej:** (1) typowane tabele `*_translations` zamiast jednej `localized_texts` — prawdziwe klucze obce; (2) walidacja payloadu funkcją SQL `exercise_payload_valid` zamiast rozszerzenia `pg_jsonschema` (mniej zależności, testowalna lokalnie); (3) dystraktory i podmioty ćwiczeń w tabeli `exercise_lexemes` zamiast `uuid[]` (FK); (4) typy TS (`db:types`) regenerujemy, gdy aplikacja zacznie czytać v2.

Model trójwarstwowy: **języki i kursy → struktura kursu → leksykon/zdania niezależne od kursu**.

```
languages(code PK 'en'|'es'|'pl', name_en, native_name, is_ui_enabled, is_target_enabled)

courses(id, source_lang→languages, target_lang→languages, status draft|beta|live,
        dialect 'es-ES'|'es-419'|…, UNIQUE(source_lang,target_lang), CHECK source≠target)

units(id, course_id, sort, cefr 'A1'..'B2', slug, icon_key)
lessons(id, unit_id, sort, kind 'learn'|'practice'|'review'|'checkpoint'|'story', slug)
localized_texts(entity_type, entity_id, field, lang, text)   -- tytuły/opisy dla ui_lang (jeden mechanizm zamiast N tabel *_translations)

-- Leksykon wspólny dla wszystkich par
lexemes(id, slug, pos 'noun'|'verb'|'adj'|'adv'|'pron'|'det'|'prep'|'conj'|'interj'|'phrase',
        concept_tags text[], cefr, frequency_rank, illustration_key)
lexeme_forms(id, lexeme_id, lang, lemma, gender 'm'|'f'|null, article, plural,
             ipa, audio_path, dialect, register, UNIQUE(lexeme_id, lang, dialect))
inflections(id, lexeme_form_id, features jsonb {tense,person,number}, text)   -- „como, comes, comí”
sentences(id, cefr, tags text[])
sentence_texts(sentence_id, lang, text, audio_path, accepted_variants text[])
sentence_lexemes(sentence_id, lexeme_id)                                       -- do SRS i doboru zdań

-- Nauczanie
explanations(id, lesson_id, sort, kind 'tip'|'rule'|'culture', boxik_mood)     -- micro-lekcje Boxika
explanation_blocks(explanation_id, ui_lang, body_md, examples jsonb)
exercises(id, lesson_id, sort, type exercise_type, payload jsonb, lexeme_ids uuid[],
          difficulty smallint, CHECK (jsonb_matches_schema(…)))                -- pg_jsonschema
confusables(lang, a_form_id, b_form_id, reason 'gender'|'false_friend'|'ser_estar'|…)  -- dystraktory „typowy błąd”
```

- `exercise_type` jako **Postgres ENUM** + JSON Schema per typ (rozszerzenie `pg_jsonschema`); ten sam schemat generuje zod po stronie klienta.
- Ćwiczenia zapisują **intencję** (lexeme/sentence + typ), a nie gotowe stringi w obu językach → ten sam `exercise` działa dla EN→ES i PL→ES, bo prompt w języku ucznia pochodzi z `sentence_texts`/`lexeme_forms` dla `source_lang`. Treść specyficzna dla pary (np. wyjaśnienie „ser vs estar” dla Polaka vs Anglika) siedzi w `explanation_blocks` per `ui_lang`.
- Indeksy: wszystkie FK + `(course_id, sort)`, `(unit_id, sort)`, `(lesson_id, sort)`, GIN na `concept_tags`, `lexeme_forms(lang, lemma)`. Usunięcie zdublowanego indeksu.
- **RLS treści:** `SELECT` tylko dla wierszy należących do kursu `status IN ('beta','live')` (funkcja `is_course_visible(course_id)` STABLE); zapisy wyłącznie `service_role`.
- Widoki/RPC dla klienta: `get_course_tree(course_id, ui_lang)`, `get_lesson(lesson_id, ui_lang)` — jedno zapytanie na ekran, zero N+1, odpowiedź już zlokalizowana.
- **Przygotowanie pod audio bez kosztów:** kolumny `audio_path` (nullable) w `lexeme_forms`/`sentence_texts` i po stronie klienta interfejs `AudioSource` (`webSpeech` dziś; `storage`/`elevenlabs` kiedyś). Zero nowych usług teraz.
- Dialekt jako pole (`courses.source_dialect`, `lexeme_forms.dialect`): `es-ES` dziś, `es-419`/`en-US` później.
- Stare tabele zostają do przełączenia aplikacji (Etap 3), potem `refactor/db-drop-legacy` **wyzerowuje** starą treść (decyzja 3: bez migracji danych).

**DoD:** migracje przechodzą `supabase db reset` i `db lint`; pgTAP: RLS (anon widzi tylko live/beta), constrainty (source≠target, jsonschema); typy wygenerowane; `docs/DATABASE.md` przepisany (ERD mermaid).

#### 1.2 `feat/content-pipeline-v2` — pipeline treści (M)

> ✅ **Wykonane** (`scripts/content/`, `content/`, `docs/CONTENT_GUIDE.md`). **Odstępstwa od szkicu:** (1) format **JSON** zamiast YAML — zero nowych zależności (loader jest wydzielony, zmiana formatu to kilka linijek; `yaml` czeka na Twoją zgodę); (2) `content:sync` nie łączy się z bazą sam — generuje jeden idempotentny skrypt SQL i przekazuje go do `psql` (prod: `SUPABASE_DB_URL` ze środowiska + `--yes`); (3) sprawdzenie niejednoznaczności luk opiera się na **tagach semantycznych** (`blank_slot`) — uczciwe tagowanie jest obowiązkiem autora; (4) treść startowa to 12 słów i 2 lekcje powitań (ES→EN) — dowód działania pipeline'u, pełne A1 to 1.3.

```
content/
  lexicon/*.yaml          # lexemes + formy w en/es/pl (+ rodzaj, l.mn., IPA, przykład)
  sentences/*.yaml
  courses/es-en/course.yaml, units/01-saludos.yaml …   # source-target; pierwszy kurs
  courses/pl-en/…          # kolejny: szkielet + tłumaczenia UI/explanations
  courses/en-es/…          # kolejny (es-ES)
```

- YAML (czytelny dla autora) → zod → **linter pedagogiczny** (`npm run content:lint`):
  - każda luka `fill_blank`: żaden dystraktor po wstawieniu nie daje zdania z `accepted_variants` (wykrywa „Quiero ___”);
  - dystraktory: ta sama część mowy i ten sam `cefr` lub z tabeli `confusables`; nie z innych jednostek ponad limit;
  - brak kolizji tłumaczeń bez `disambiguation` (casa: house/home);
  - `word_order`: interpunkcja jako osobny token stały, brak wielkiej litery jako podpowiedzi;
  - każda nowa leksema ma przykład zdania + audio/TTS + ilustrację lub `illustration: none` świadomie;
  - spójność dialektu kursu.
- `npm run content:sync -- --target local|preview|prod` — idempotentny upsert przez service role (deterministyczne UUID z `slug`), z dry-run i raportem diffu. W CI: sync do **lokalnego** Supabase (Docker, `supabase start`) + testy; na produkcję tylko ręcznie po merge (Free nie ma branchingu).
- Raport pokrycia: słowa per jednostka, typy ćwiczeń per lekcja, % z audio/ilustracją.

**DoD:** sync na pustą bazę i ponowny sync = 0 zmian; linter łapie wszystkie przypadki z A3.3 (testy na fiksturach z obecnych błędów).

#### 1.3 `feat/content-es-en-a1` — kurs ES→EN, A1 → A2 (L, iteracyjnie)

> 🚧 **W toku.** Decyzja właściciela (2026-11-30): zakres **A1/A2** („od początku do końca"), najpierw próbka, potem reszta. Program 16 jednostek: `docs/CURRICULUM.md`. Gotowe (lint ścisły czysty): jednostki 1–8 = **cały poziom A1** (powitania, to be, rzeczy wokół, rodzina i have, mój dzień, jedzenie i picie, miejsca i kierunki, liczby/wiek/pieniądze/ubrania); 1–5 są na produkcji (`beta`). Dalej: niezależny drugi przegląd językowy, kontrola właściciela, potem A2 (9–16). Schemat v2 jest już na produkcji (wdrożony przez integrację Supabase po merge); treść trafia na produkcję workflowem `content-sync.yml` po dodaniu sekretu `SUPABASE_DB_URL`. Poniżej pierwotny szkic A1 (zastąpiony programem w CURRICULUM.md).

Uczeń: hiszpańskojęzyczny (`es-ES`), cel: angielski A1. Treść pisana pod **typowe problemy Hiszpanów**: obowiązkowy podmiot (_I am_, nie _am_), `do/does`, szyk przymiotnika, _there is/are_, wymowa samogłosek i _th_, **false friends** (_embarazada ≠ embarrassed, actually ≠ actualmente, library ≠ librería_) — trafiają do tabeli `confusables` i do dystraktorów.

- **8 jednostek × 4–6 lekcji** (~35 lekcji, ~350 leksemów, ~400 zdań): 1 Greetings & politeness · 2 To be + pronouns · 3 Things, a/an/the, plurals · 4 Food & drink (want / I'd like, some/any) · 5 Family & descriptions (adjective before noun, my/your/'s) · 6 Where is…? (there is/are, in/on/at, ser/estar ↔ _to be_) · 7 My day (present simple, do/does, time, days) · 8 Shopping & restaurant (numbers, prices, polite requests).
- Każda lekcja: 1–2 micro-wyjaśnienia Boxika (po hiszpańsku) → 10–15 ćwiczeń → mini-powtórka błędów. Osobne mikro-lekcje wymowy.
- Każde słowo: lemat, część mowy, zdanie przykładowe (EN + tłumaczenie ES), ilustracja/ikona, TTS; w tłumaczeniach ES forma z Hiszpanii.
- Angielski: wariant **brytyjski jako domyślny** (publiczność z Hiszpanii; moja decyzja, łatwa do zmiany polem `dialect`); TTS wybiera dowolny głos `en-*` z preferencją `en-GB`.
- **Proces bez recenzenta (decyzja 4):** draft → `content:lint` → niezależny drugi przegląd agentem (osobna sesja, checklista błędów z A3.3) → status `beta` → wyrywkowa kontrola właściciela → `live`. Zakres A1 ograniczony do treści o wysokiej pewności.
- **Szkielet kolejnych kursów:** te same leksemy z formami `pl` i `en`; przetłumaczone `explanation_blocks` dla jednostek 1–2 w PL (PL→EN) — dowód, że 3×3 działa bez refaktoru. Pełne PL→EN i EN→ES to osobne iteracje po Etapie 3.

**DoD:** kurs ES→EN A1 w statusie `beta`; `content:lint` 0 błędów; drugi przegląd 100% jednostek 1–2.

#### 1.4 `feat/db-user-schema` — tabele użytkownika (M, przygotowanie pod Etap 2/3)

```
profiles(id = auth.users.id, display_name, avatar_key, ui_lang, timezone, daily_goal, created_at)
enrollments(user_id, course_id, started_at, current_lesson_id, PRIMARY KEY(user_id, course_id))
lesson_progress(user_id, lesson_id, stamp 'bronze'|'silver'|'gold', best_accuracy, completions, last_completed_at)
srs_cards(user_id, lexeme_form_id | sentence_id, fsrs_state jsonb, due_at, reps, lapses)   -- FSRS
review_log(id, user_id, card_ref, rating, reviewed_at, elapsed_ms)
daily_activity(user_id, local_date, tape_cm, lessons_done, reviews_done)                     -- streak = taśma
wallet_ledger(id, user_id, delta, reason, ref, created_at)                                   -- Boxcoiny (append-only)
achievements(id, key) / user_achievements(user_id, achievement_id, earned_at)
shop_items(id, key, kind 'outfit'|'hat'|'scarf'|'background', price_boxcoins) / user_items(user_id, item_id, equipped)   -- sklep Boxika
```

- RLS: `user_id = auth.uid()` dla SELECT/INSERT/UPDATE; `wallet_ledger`, `lesson_progress`, `daily_activity` zapisywane **wyłącznie przez RPC** (`complete_lesson(lesson_id, results jsonb)`, `record_review(...)`) `SECURITY DEFINER` z walidacją — klient nie może dopisać sobie 1000 Boxików.
- Indeksy: `srs_cards(user_id, due_at)`, `daily_activity(user_id, local_date desc)`.
- Trigger `on auth.users insert → profiles`.

**DoD:** pgTAP: użytkownik A nie widzi/nie zmienia danych B; RPC odrzuca niespójne wyniki.

---

### Etap 2 — Supabase Auth + Guest Mode + profile

**Decyzja architektoniczna:** gość = **anonimowy użytkownik Supabase** (`signInAnonymously()`), a nie tylko localStorage. Postęp od pierwszej sekundy leży w bazie pod jego `auth.uid()`; rejestracja to **podpięcie tożsamości do tego samego użytkownika** (`linkIdentity` Google / `updateUser({ email })` + magic link) — bez kopiowania danych i bez ryzyka utraty postępu. localStorage zostaje jako **kolejka offline** (PWA) synchronizowana przy powrocie sieci.

| Branch                 | Zakres                                                                                                                                                                                                                                                                                                                                                                                      | Rozmiar |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `feat/auth-foundation` | `AuthProvider` (sesja, `onAuthStateChange`), anonimowe logowanie przy pierwszym starcie, CAPTCHA (Cloudflare Turnstile) dla anon sign-in, polityki RLS rozróżniające `is_anonymous` tam, gdzie trzeba (np. limity), konfiguracja Google OAuth + redirect URL-e (prod/Vercel preview/local); **własny SMTP z darmowego progu** dla magic linków (wbudowany SMTP Supabase ma za niski limit). | M       |
| `feat/auth-ui`         | Ekran/arkusz „Zapisz postęp”: Google, magic link (e-mail), „Continuar sin cuenta”; delikatne zachęty po 1. lekcji, po 3-dniowej taśmie i przed wyczyszczeniem danych przeglądarki; ekran sprawdzania skrzynki, obsługa błędów, deep link powrotu.                                                                                                                                           | M       |
| `feat/profile`         | Profil: nazwa, avatar Boxika (skórki), język UI, cel dzienny, strefa czasowa, wybór kursu (enrollments), eksport/usunięcie konta (RODO), wylogowanie.                                                                                                                                                                                                                                       | M       |
| `feat/offline-sync`    | Kolejka zdarzeń (ukończone lekcje, oceny SRS) w IndexedDB, retry z backoffem, rozwiązywanie konfliktów (serwer wygrywa dla walut, „max” dla pieczątek).                                                                                                                                                                                                                                     | M       |

**DoD:** e2e: gość robi lekcję → loguje się Google → ten sam postęp na drugim urządzeniu; brak migracji starych danych (decyzja 3) — nowy stan zaczyna od zera; testy RLS dla anon i zalogowanego.

---

### Etap 3 — Silnik lekcji, nowe ćwiczenia, fiszki z SRS

#### 3.1 `refactor/exercise-engine` — rdzeń (L)

> 🟡 **Pierwsza wersja wykonana (2026-12-01, `src/course/`, `/learn`, `/lesson/:id`)**: aplikacja czyta kurs z `get_course_tree`/`get_lesson`, ścieżka jednostek z odblokowywaniem lekcji, mikro-lekcje Boxika, 6 typów ćwiczeń z A1 (`translate_choice`, `listen_choice`, `fill_blank`, `word_bank`, `type_translation`, `listen_type`), dolny arkusz feedbacku, powtórka błędów na końcu lekcji, podsumowanie, ocenianie z tolerancją akcentu i literówki, skróty 1–4/Enter, cache + prefetch następnej lekcji. Postęp lekcji lokalnie (`courseProgressStore`) do czasu Etapu 2. **Jeszcze nie:** rejestr typów jako osobne moduły (na razie jeden `buildExercise` + 3 komponenty), tryb offline poza cache w pamięci, test komponentów (brak `@testing-library/react` — wymaga zgody), e2e. Stary przepływ (`/language` → scenariusze) zostaje w kodzie do `refactor/db-drop-legacy`, „JUGAR” prowadzi już do nowego kursu.

- **Rejestr ćwiczeń** (DRY): każdy typ to moduł `{ type, schema (zod), Component, grade(answer, payload, ctx), describe(ui_lang) }`. Wspólny `ExerciseShell` (instrukcja, audio, Boxik, dolny arkusz feedbacku, przycisk Sprawdź/Dalej, skróty klawiaturowe 1–4/Enter) — usuwa 5 zduplikowanych implementacji.
- **Maszyna stanów lekcji** (czysty reducer TS + zustand, testowalna bez DOM): `intro → exercise → feedback → … → mistakes-review → summary`. Błędne ćwiczenia wracają na koniec lekcji (jak Duolingo).
- **Ocenianie odpowiedzi tekstowych:** normalizacja (wielkość liter, spacje, interpunkcja ¿¡), tolerancja akcentów z komunikatem „Uważaj na akcent: _está_”, Levenshtein ≤1 dla literówek („prawie!”), lista `accepted_variants`.
- **Dolny arkusz feedbacku** (zielony/czerwony) z poprawną odpowiedzią, tłumaczeniem, przyciskiem audio i „Dlaczego?” (link do wyjaśnienia) — zamiast pełnoekranowego przerywnika.
- Dane z RPC `get_lesson(lesson_id, ui_lang)`; prefetch następnej lekcji; działanie offline z cache.

#### 3.2 `feat/boxik-micro-lessons` (M)

Karty wyjaśnień przed nowym materiałem: Boxik w odpowiednim nastroju, 1 zasada + 2–3 przykłady z audio, mini-interakcja (np. przeciągnij _el/la_ do rzeczownika). Dostępne ponownie z „Dlaczego?” i z mapy jednostki („Notatki Boxika”).

#### 3.3 `feat/exercise-types` — typy ćwiczeń (L, możliwy podział na kilka PR)

| Typ                  | Opis                                                                               | Status         |
| -------------------- | ---------------------------------------------------------------------------------- | -------------- |
| `translate_choice`   | Wybierz tłumaczenie (zastępuje `multiple_choice`), dystraktory z `confusables`/POS | przebudowa     |
| `picture_choice`     | 4 ilustracje SVG (zamiast emoji), słowo z artykułem + audio                        | przebudowa     |
| `listen_choice`      | Posłuchaj i wybierz; przycisk „wolniej” (żółw)                                     | przebudowa     |
| `listen_type`        | Dyktando — wpisz, co słyszysz                                                      | **nowy**       |
| `word_bank`          | Ułóż tłumaczenie z kafelków (zastępuje `word_order`), interpunkcja stała           | przebudowa     |
| `type_translation`   | Wpisz tłumaczenie (z tolerancją akcentów/literówek), klawiatura znaków ñ á é ¿ ¡   | **nowy**       |
| `fill_blank`         | Luka z kontekstem i tłumaczeniem zdania; jednoznaczna (linter)                     | przebudowa     |
| `match_pairs`        | Dopasuj pary (5×2), na czas w trybie powtórki                                      | **nowy**       |
| `gender_sort`        | Przeciągnij rzeczowniki do _el_ / _la_                                             | **nowy**       |
| `conjugate`          | Uzupełnij formę czasownika (tabela osób)                                           | **nowy**       |
| `speak` (opcjonalny) | Powiedz zdanie (Web Speech Recognition, feature-detect, łatwe pominięcie)          | **nowy**       |
| `dialogue`           | Mini-scenka: wybierz kwestię w rozmowie (kelner, lotnisko) z Boxikiem              | **nowy** (A1+) |

#### 3.4 `feat/srs-flashcards` (L)

- **FSRS** (`ts-fsrs`) na `srs_cards`; karty tworzone automatycznie dla każdej leksemy poznanej w lekcji.
- Fiszka: przód — słowo docelowe z artykułem (kolor rodzaju), ilustracja, audio; tył — tłumaczenie, **zdanie przykładowe z wyróżnionym słowem**, notka (np. „false friend”), odmiana. Odwracanie (motion 3D), ocena _Again / Hard / Good / Easy_ (przyciski + gesty swipe + klawiatura).
- Talie: „Do powtórki dziś”, per jednostka, „Trudne słowa”, kierunek (rozpoznawanie ↔ produkcja).
- „Trening” na ekranie głównym: sesja z kart zaległych + słabych ćwiczeń (z `review_log`), licznik powtórek na dziś.

**DoD (Etap 3):** każdy typ ma testy `grade()` i test komponentu; e2e: pełna lekcja z błędami → powtórka błędów → podsumowanie; fiszki planują `due_at` zgodnie z FSRS (testy na stałym zegarze).

---

### Etap 4 — Odświeżenie UI/UX, Boxik, grywalizacja, responsywność

| Branch                      | Zakres                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Rozmiar |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `feat/i18n`                 | `i18next` + `react-i18next` z ICU (polska odmiana liczebników: _1 dzień / 2 dni / 5 dni_), pliki `locales/{es,en,pl}/*.json`, wykrywanie języka, `<html lang>` dynamiczne, lint zakazujący stringów w JSX (`eslint-plugin-i18next`). Wszystkie hardkody przeniesione.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | M       |
| `feat/design-tokens`        | Tokeny (kolor, typografia, spacing, radius, cienie, motion durations/easing) jako CSS variables + Tailwind theme; **tryb ciemny**; `prefers-reduced-motion`; kontrast WCAG AA. Aktualizacja `docs/DESIGN_SYSTEM.md`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | M       |
| `refactor/icons-lucide`     | `lucide-react` zamiast Font Awesome (usunięcie 3 pakietów FA), zero emoji w chromie UI (kłódka, poziomy, flagi). Własne SVG flag w repo (koniec `flagcdn.com`). Ilustracje słów/scenariuszy: spójny zestaw SVG w stylu Boxika (zamiast emoji z bazy).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | M       |
| `feat/boxik-states`         | Boxik jako system: SVG z nastrojami _happy, thinking, cheering, sad, sleeping, surprised, proud_ + mikroanimacje (mruganie, podskok, przechył przy hover, „taśma” na wieczku); `useBoxikReaction()` reagujący na serię, błąd, powrót po przerwie, porę dnia. Skórki (kapelusz, szalik, naklejki) za Boxiki.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | L       |
| `feat/app-shell-responsive` | Layout adaptacyjny: **mobile** — dolny tab bar (Ścieżka, Fiszki, Trening, Profil); **tablet** — rail ikon + szersza treść; **laptop/desktop ≥1024** — 3 kolumny: nawigacja boczna · treść (max ~720 px) · prawy panel (taśma, cel dnia, powtórki, paczka dnia). Kontener `max-w` i siatki adaptacyjne — koniec z kolumną 460 px na 1440 px. Ekran lekcji na desktopie: większe karty, skróty klawiaturowe widoczne.                                                                                                                                                                                                                                                                                                                                                                                                   | L       |
| `feat/learning-path`        | Mapa kursu jako kręta ścieżka pudełek-lekcji w jednostkach (sekcje z kolorem i ilustracją), zamknięte = przyciemnione pudełko z kłódką lucide, aktualne = pulsujące z Boxikiem obok, checkpoint = duża paczka. Pieczątki widoczne na ukończonych.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | L       |
| `feat/gamification`         | **Taśma (streak):** rolka taśmy rośnie z każdym dniem nauki (min. 1 lekcja lub 10 powtórek — nie samo wejście), „zapasowa rolka” = freeze (kupowana za Boxcoiny). **Combo-taśma** w lekcji (seria poprawnych → pasek się okleja, bonus). **Pieczątki** brąz/srebro/złoto za lekcje (zastępują gwiazdki). **Boxcoiny** (waluta) za lekcje, cele, osiągnięcia → **sklep Boxika** (ubranka, czapki, szaliki, tła), rolki zapasowe, odnowienie żyć. **Życia zostają**: serca w lekcji, utrata przy błędzie; po wyczerpaniu nie blokujemy nauki — można je odnowić powtórką błędów (za darmo) lub Boxcoinami, a tryb powtórek/fiszek nie zużywa żyć. **Paczki dnia** (3 dzienne zadania). Osiągnięcia-naklejki. Usunięcie XP/⚡/„Nivel”; waluta i streak to osobne mechaniki (Taśma ≠ Boxcoiny), żeby nie mieszać znaczeń. | L       |
| `feat/motion-polish`        | Przejścia między ekranami (shared layout), animacja odwracania fiszki, wciskanie przycisków, wypełnianie paska postępu sprężyną, celebracja ukończenia (pieczątka „stempluje” ekran, taśma się rozwija) zamiast generycznego confetti, haptyka (`navigator.vibrate`) i dźwięki z wyciszeniem. Splash tylko przy pierwszym uruchomieniu.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | M       |
| `fix/pwa-install`           | Ikony 192/512 + maskable PNG, screenshots w manifeście, `lang`, theme-color light/dark, prompt instalacji, offline fallback dla lekcji z cache.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | S       |

**DoD (Etap 4):** zrzuty Playwright 4 viewportów (390, 820, 1280, 1920) dla każdego głównego ekranu w PR; axe bez błędów krytycznych; Lighthouse PWA/Accessibility ≥ 95; zero `fontawesome` i emoji w chromie UI (grep w CI).

---

### Etap 5 — Jakość kodu, testy, dokumentacja

| Branch                  | Zakres                                                                                                                                                                                                                                                                                                                                                    | Rozmiar |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `test/e2e-playwright`   | Playwright: ścieżki krytyczne (onboarding → lekcja → wynik; fiszki; logowanie gościa → konta), **wizualna regresja** w 4 viewportach, fixtury danych (mechanizm przechwytywania REST z tego audytu → wspólny helper), axe w każdym teście ekranu.                                                                                                         | M       |
| `test/db-pgtap`         | `supabase test db`: RLS, RPC (`complete_lesson`, `record_review`, `import_legacy_progress`), constrainty, JSON Schema ćwiczeń.                                                                                                                                                                                                                            | M       |
| `chore/ci-hardening`    | CI: `supabase db lint`, kontrola dryfu typów (`gen types` vs commit), `content:lint`, e2e na Vercel preview + **lokalny Supabase w Dockerze** (Free nie ma preview branchy), Lighthouse CI z budżetami (JS initial < 180 kB gz), keep-alive projektu, Dependabot dla Actions.                                                                             | M       |
| `refactor/code-quality` | Ścisłe reguły ESLint (import/order, no-restricted-syntax dla hardkodów języka), progi pokrycia (logika ≥ 80%), usunięcie martwego kodu (`analyticsService`, legacy hooki), struktura katalogów feature-first (`features/lesson`, `features/cards`, `features/auth`, `shared/ui`).                                                                         | M       |
| `docs/consolidation`    | Konsolidacja 13 dokumentów: `README` (quick start), `ARCHITECTURE`, `DATABASE`, `CONTENT_GUIDE` (jak pisać treść, zasady dystraktorów, linter), `DESIGN_SYSTEM`, `GAMIFICATION`, ADR-y dla decyzji z tej roadmapy (anon auth, FSRS, i18next, treść-poza-migracjami, lucide). Przeniesienie nieaktualnych (`PLAN`, `HANDOFF`, `AUDIT`) do `docs/archive/`. | S/M     |

**Opcjonalnie później (poza darmowym zakresem):** pre-generowane audio lektora (Storage/ElevenLabs), reklamy (wymaga zmiany planu Vercel), Storybook/Ladle dla `shared/ui`, Sentry (błędy) + analityka produktowa (retencja D1/D7, ukończenia lekcji), A/B testy grywalizacji, ranking tygodniowy („Ligi Paczkowe”), historie/dialogi audio (B1), pre-generowane neuronowe audio w Supabase Storage.

---

### Kolejność i zależności

```
E0 sync-prod-drift
 └─ E1.1 schema-v2 ──┬─ E1.2 content-pipeline ── E1.3 content es-en A1 (iteracyjnie, równolegle z E2–E3)
                     └─ E1.4 user-schema ── E2 auth (foundation → ui → profile → offline)
                                               └─ E3 engine → micro-lessons → exercise-types → srs-flashcards
E4 i18n + tokens + icons  (mogą ruszyć równolegle z E2; reszta E4 po E3.1)
E5 e2e/pgTAP narastająco w każdym etapie; consolidation na końcu
```

Szacunek (1 agent + recenzja właściciela): E0 ½ dnia · E1 ~2–3 tyg. (z treścią A1) · E2 ~1–1,5 tyg. · E3 ~2–3 tyg. · E4 ~2–3 tyg. · E5 ~1 tydz. + narastająco.

### Proponowane nowe zależności (do akceptacji pakietowo)

`lucide-react` (ikony) · `i18next`, `react-i18next`, `i18next-icu` (i18n z polską odmianą) · `ts-fsrs` (SRS) · `yaml` (dev, treść) · `@playwright/test`, `@axe-core/playwright` (dev) · `@testing-library/react`, `@testing-library/user-event` (dev) · `idb-keyval` (kolejka offline) · rozszerzenie Postgres `pg_jsonschema`. Usuwane: `@fortawesome/*` (3), `canvas-confetti`.

---

## C. Pytania (stan po odpowiedziach właściciela)

Zamknięte: kierunek kursu (1), dialekt (2), wyzerowanie treści (3), brak recenzenta (4), audio (5), grywalizacja i życia (6), plan Supabase (7), logo (8) — patrz „Decyzje” na górze.

Otwarte, drobne (mam domyślne ustawienia, wystarczy sprzeciw):

1. **Angielski brytyjski jako domyślny** dla kursu ES→EN (publiczność z Hiszpanii) — czy wolisz amerykański?
2. **Nazwy mechanik w UI:** Taśma (seria), Boxcoiny (waluta), Pieczątki (ukończenie lekcji) — czy zostawiamy te nazwy (w kodzie `tape`, `boxcoins`, `stamps`, w UI tłumaczone per język)?
3. **Zgoda na dopisanie hosta `vdfgmujjkyhirlfwycwe.supabase.co` do allowlisty środowiska agentów** (QA na żywych danych) — Etap 0.
