# IDEA · Labkia

Challenge: Supabase Builder Day · Event: Builder Day Mexico City, 10 Dec 2026 (18:48–20:18 UTC−6). Tags: [Decided] · [Recommended] · [To validate]. Every pitch number comes from §10 with a source. §4 → vertical tasks · §6 → contract · §7 → spikes · §8 → acceptance.

## 0. Name and brand (fixed at T0)
Name: **Labkia** [Decided] · repo/domain: `labkia` / `labkia.vercel.app` [Decided] · tagline: **"Te espera a tu ritmo, te sopla si lo pides."** [Recommended]
Renaming after T−50% needs a human uak decision.
Look: Duolingo, Headspace [Recommended] · brand color: `<TODO>` (sugerido morado suave) [To validate].

## 1. One line
For **people who stutter and must present** (class, pitch, interview), who blank under pressure and get no help from tools that treat a block as forgetting, **Labkia** lets them **rehearse their own script out loud with a prompter that respects blocks and only whispers the next word when they ask**, unlike **teleprompters and generic AI speech coaches** that rush or judge. [Decided]
Edge over other teams: most entries will be generic AI apps; we ship a speech-accessibility tool with deterministic logic and real rehearsal data in Supabase. [Recommended]

## 2. Users
| Persona | Moment | Need | Flow step |
|---|---|---|---|
| Ana, 21, student who stutters | Class presentation tomorrow | Rehearse without pressure or judgment | 1–4 |
| Luis, founder who stutters | Pitch in 2 days | Know which sentences trip him up | 4–5 |

## 3. Demo case
Labkia's own pitch, read live on stage by a volunteer from the audience, with a real or simulated block. Why: the room sees the wow on a real voice. [Recommended]

## 4. Demo flow (≤6 steps, ≤3 min)
| # | User does | Sees on screen | API | Prio |
|---|---|---|---|---|
| 1 | Opens link, anonymous sign-in | "Pega tu guion" | Supabase Auth (anon) | P0 |
| 2 | Pastes script | Script split into sentences | insert `scripts` | P0 |
| 3 | Starts rehearsal (mic) | Current sentence highlighted; long pause triggers nothing | Web Speech API | P0 |
| 4 | Taps "ayuda" or says "eh" | **Wow:** next word appears large and is spoken | insert `cues` | P0 |
| 5 | Finishes | Heatmap of sentences where help was asked | select `cues` | P1 |
| 6 | Warm-up | Top 3 hardest sentences to repeat | select `cues` | P2 |

Wow in one sentence: it whispers *your own* next word exactly when you ask for it · seconds until the wow: ≤30.
Plan B (mic/network): prerecorded session behind a "Ver demo" button. [Decided]

## 5. Technical core
Method: word-matching alignment between live transcript and script (current sentence = best token overlap). Cue fires on explicit request (tap / filler word) or silence > 2.5 × user's median pause. Blocks never auto-trigger short of that. [Recommended]
The LLM does not produce the key number: no LLM; logic is deterministic.
Honest validation: heatmap shows real counts from the session only; no invented accuracy metrics.

## 6. Data (contract in app/schemas/)
| Entity | Key fields | Source (license) |
|---|---|---|
| scripts | id, user_id, title, text, sentences[] | User input (theirs) |
| sessions | id, script_id, user_id, started_at, duration_s | Generated |
| cues | id, session_id, sentence_idx, kind (requested/silence), at | Generated |
All tables with RLS: `user_id = auth.uid()`.

## 7. AI and external APIs (each = 30-min spike + recorded fallback)
| Use | Model/API [To validate] | Key owner | Fallback |
|---|---|---|---|
| Speech-to-text | Web Speech API (Chrome) | none | Prerecorded demo session |
| Spoken cue | `speechSynthesis` (browser) | none | Text-only cue |
| Auth, DB, RLS | Supabase | Cris | — |
| Hosting | Vercel | Cris | — |

## 8. Rubric → evidence
| Official criterion | Weight | Step/artifact that proves it |
|---|---|---|
| Functional app built with Supabase | `<TODO>` | Steps 1–5, Auth + Postgres + RLS |
| Deployed, submitted before min 90 | `<TODO>` | Vercel link + public repo |
| Audience votes | — | Live volunteer demo, QR on screen |

## 9. Scope
Out: native mobile app, therapy, diagnosis, audio storage · Simulated with demo_data: the "Ver demo" session · UI language: Spanish · Ethics/data: audio never stored, only events; not a medical or therapy tool.

## 10. Citable facts (verified on `<TODO>`)
| Fact | Source URL |
|---|---|
| About 1% of adults stutter [To validate] | https://www.stutteringhelp.org/faq |

## Open questions for Cris
1. Brand color?
2. ~~Repo name~~ labkia [Decided]
3. Does Web Speech API work on your laptop/Chrome right now?
4. Rubric weights, if the rules list them?
