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

---

# Audit pass 3 (root-cause fixes)

| # | Flaw | Root cause → fix |
|---|------|------------------|
| 1 | **Anwar's mouth never moved when he talked**; the other person's mouth (roommate Naim, Rafi in PIP, Maa) seemed to ask *and* answer | `speakerOf()` compared the speaker name with a *different Unicode spelling* of "আনোয়ার" (য + ় vs. য়) – it never matched, so every Anwar line was lip-synced to nobody. Now NFC-normalised. |
| 2 | Mouth was driven by the **shot's** speaker, so when a cut landed a few frames off, the wrong face talked | New `src/data/speech.json` (who speaks at each frame, from the audio). `Stage.tsx` → `speakerAtFrame(f)`: the mouth that moves is always the person whose voice is on the track; listeners never move their lips. |
| 3 | Rafi's "কও" (05.04) was a 0-length blip → Anwar's face spoke Rafi's word; Maa's line (04.02) ran 1 s into Anwar's reply; manager line 01.12 / photo narration 07.07→07.08 mis-timed | Line edges re-measured against the voiced chunks of `audio.wav`; neighbouring shots re-cut in the silence between lines (`tools/retime.py`). |
| 4 | Quiet lines (e.g. Anwar's 02.13) barely opened the mouth because lip-sync used one global gain | Per-line normalised envelope. |
| 5 | Tiny caption fragments ("হ।") flashed for 2 frames; ultra-short lines were unreadable | Fragments are glued to the next phrase; captions stay ≥ 1 s when the next line allows. |
| 6 | Anwar (home) and Naim wore the same dark-grey clothes | Anwar at home: navy tee, at work: charcoal apron, in the "photo": blue shirt. Naim: mustard tee + beard. |
| 7 | Characters stiff between gestures | Whole-body weight shift, speech-driven lean/bounce, micro brow/smile/lid drift on every actor. |
| 8 | SFX | `tools/mix_audio.py` re-run on the new cut points (ambience ≈ −43 dBFS, one-shots peak ≈ −26 dBFS). |

Note: the supplied audio is a single TTS voice, and a few lines are very short in the recording (e.g. 02.12 "তোর ছোট ভাই?" ≈ 0.3 s). Lip-sync follows what is actually on the track.

---

# Audit pass 9 (screenplay alignment + framing)

The supplied screenplay (`docs/source/screenplay.md`) is now the reference the film is checked against.

| Gate | Command | What it proves |
|------|---------|----------------|
| Script | `python3 tools/audit_script.py` | all 128 shots carry the screenplay's speaker and its exact words (08.19 `সমাপ্ত` is printed on screen, not spoken) |
| Cast | `node tools/audit_cast.mjs` | the mouth that moves is the speaker's, alone — no MISSING / SHUT / WRONG / DOUBLE |
| Framing | `node tools/audit_frame.mjs` | the speaker's face is in frame and is not the smaller of the two faces; a silent listener parked on the axis is flagged |
| Film | `python3 tools/audit_film.py` | 19,966 frames, envelope aligned, mouth-open 0.505 speaking / 0.007 silent |

`tools/speaker_sheet.mjs` renders one mid-line still per speaking shot into `out/speakers/` — the contact sheet used to eyeball every line at once.

Framing fixes found by the new gate:
- **01.10** the dream two-shot had the listening brother further from camera and framed larger than the talking one → camera re-centred on Rafi, Anwar set back and lit down.
- **01.17** the manager's head was cropped by the top of frame → camera pulled to a 2.7 end zoom.
- **06.10** the middle segment was a reverse on Maa while Rafi's line was still playing (a silent face held the axis) → recut over Rafi's shoulder, so the face on screen is the face talking.
