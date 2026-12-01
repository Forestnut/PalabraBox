# Curriculum — English for Spanish speakers (course `es-en`, A1 → A2)

Plan for stage 1.3. Each unit: 4–6 lessons (Boxik explanation(s) → 8–15 exercises of 3+ types). A1 ships first, A2 follows;
B1 can be added later as new units without a schema change. Estimates: ~16 units, ~70 lessons, ~700 lexemes.
Every unit calls out the typical Spanish-speaker pitfalls that the explanations and distractors target.

| #   | Unit                              | Grammar focus                                   | Vocabulary                   | Spanish-speaker pitfalls                              |
| --- | --------------------------------- | ----------------------------------------------- | ---------------------------- | ----------------------------------------------------- |
| 1   | Greetings & politeness (A1, seed) | chunks, polite requests                         | greetings, thanks, apologies | the English **h** is pronounced                       |
| 2   | To be + pronouns                  | am/is/are, subject pronouns, plural -s          | people, feelings, jobs       | subject is **mandatory**; ser/estar = _to be_         |
| 3   | Things around you                 | a/an/the, plurals, this/that/these/those        | objects, colours, classroom  | no gender for nouns/adjectives; plural spelling       |
| 4   | Family & have                     | have/has, my/your/his/her, 's                   | family members               | _she have_ ✗ → _has_; his ≠ her (es: su); 's not _of_ |
| 5   | My day                            | present simple, do/does, time                   | routine, days, hours         | auxiliary **do** in questions/negatives               |
| 6   | Food & drink                      | countable/uncountable, some/any, I'd like       | food, restaurant             | _I am hungry_ (not _I have hunger_); polite requests  |
| 7   | Places & directions               | there is/are, in/on/at/under, imperatives       | town, house, directions      | _there is_ vs _it is_; prepositions                   |
| 8   | Numbers, money & shopping         | how much/many, age with _to be_                 | numbers, clothes, prices     | _I am 20_ (not _I have 20 years_); _much/many_        |
| 9   | Can & requests (A2)               | can/can't, could, would you                     | abilities, hobbies           | modals take no -s, no _to_                            |
| 10  | Right now                         | present continuous vs simple, adverbs of freq.  | weather, activities          | _I am working_ ≠ _I work_; Spanish uses simple tense  |
| 11  | Yesterday                         | past simple: was/were + regular -ed             | past time expressions        | -ed pronunciation (/t/ /d/ /ɪd/)                      |
| 12  | Last weekend                      | past simple irregular, did/didn't               | free time, stories           | _did_ carries the tense in questions                  |
| 13  | Plans & travel                    | going to, will, prepositions of movement        | transport, hotel, airport    | _going to_ ≈ _voy a_; _will_ for decisions            |
| 14  | Comparing                         | comparatives & superlatives, as…as              | health, body, places         | _more big_ ✗ → _bigger_; _than_                       |
| 15  | Experiences                       | present perfect basics, ever/never/already/just | life experiences             | present perfect ≠ Spanish _he comido_ everywhere      |
| 16  | Advice & rules + checkpoint       | should/must/have to, first conditional          | work, study, phone           | _must_ vs _have to_; _if_ + present                   |

Sources for scope: CEFR A1–A2 descriptors and the public Cambridge A2 Key syllabus; ordering follows frequency and
transfer difficulty for Spanish speakers (false friends are tracked in `confusables`/notes: _actually_, _embarrassed_,
_library_, _sensible_, _carpet_ …).

Quality gate per unit: `npm run content:lint` clean (strict) → agent second-pass review against the audit checklist
(ROADMAP A3.3) → owner spot check → status `beta`; the course becomes `live` after A1 is reviewed end to end.
