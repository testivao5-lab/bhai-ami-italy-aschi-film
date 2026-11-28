# Audit log (audio ⇄ picture ⇄ bibles)

Sources checked: Script, Audio-first Screenplay & Storyboard, Master Bible, Illusion-of-Life Animation Bible, Blueprint (all in `docs/source/`) and the 11:02 narration `public/audio.wav`.

## Verified OK
* `envelope.json` lines up with the audio at offset 0 (frame-level correlation 0.92, best at 0 frames).
* All 137 script lines sit on real voiced audio in `tools/align.json`; no line starts/ends inside another speaker's speech.
* Every dialogue shot shows the speaker (`node tools/audit.mjs`).

## Found → fixed
| # | Flaw | Fix |
|---|------|-----|
| 1 | Anwar, Rafi, Naim, Sohel had the *same face / body type* | Per-character face model: head width, jaw, eye size, brow weight, nose, hair style (fringe / wavy / crop / short), full beard (Naim), round glasses (Sohel); Rafi now wears olive, Sohel orange, Naim grey, Anwar charcoal apron |
| 2 | Name-tag caption of line A stayed on screen over speaker B's face (e.g. 05.03→05.04) | captions are clipped to the end of their own shot and never run into the next line |
| 3 | Reaction cut-aways showed the listener while the speaker talked (01.17, 05.15) | speaker stays on screen for most of the line |
| 4 | Tears began at 04.13 although narration says he breaks at 04.15 | `wet` eyes first, tears at 04.15 |
| 5 | 05.14 "his face hardens" was drawn as wide-eyed shock | `hurt → firm` |
| 6 | Phone-to-ear / wipe-eyes arms flared out like chicken wings | elbow-down, foreshortened arm IK |
| 7 | 06.11 mother's arm covered Rafi's face | she leans in behind him, hand on his head |
| 8 | Characters were stiff between lip movements | see below |

## Added motion ("illusion of life")
* Audio-driven nods, head tilt, eyebrow accents, shoulder shrugs and **hand gestures** (energy / phrase / beat extracted from the real envelope).
* Listeners nod, shift weight, make eye saccades; double-speed blinks; torso counter-rotation and breathing.
* Lip-sync: 1-frame anticipation, viseme-like width/height (ee ↔ oo), silence-gated closed mouth.
* Camera: stronger hand-held drift + slow breathing zoom, drifting dust motes, faint light flicker.

## Audio
`python3 tools/mix_audio.py` → `public/final_audio.wav` = narration + procedural SFX/ambience.
Ambience ≈ −43 dBFS RMS, one-shots peak ≈ −26 dBFS, everything ducked ~60 % under the voice, 1 s cross-fades between locations. The render workflow now muxes `final_audio.wav`.
