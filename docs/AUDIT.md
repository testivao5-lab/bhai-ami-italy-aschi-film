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

---

# Audit pass 10 — the operator's tagged script

New authority: `docs/source/script_tagged.md` (the operator's `[ন্যারেটর] / [রাফি] / …` TTS script).

| Gate | Command | What it proves |
|------|---------|----------------|
| Tagged script | `python3 tools/audit_tagged.py` | every spoken sentence of the script is in the film, in the script's order, credited to the tagged person; it also lists the sentences that were never recorded |
| Face per frame | `node tools/audit_face.mjs` | for **every voiced frame** the person talking is on screen and is the bigger / more central face — a silent listener can no longer hold the lens |
| Frame geometry | `tools/audit_frame.mjs` | static per-segment version of the same rule (in-frame, no listener bigger, no tiny speaking mouth) |

Findings and fixes:

- **The script and the recording agree, sentence for sentence.** 218 script sentences, 212 in the film; the 6 that are missing are narration/tag lines the recording never contains ("নাঈম কিছুক্ষণ চুপ করে থাকে।", "রাফির ফোনে … ছবিগুলো খোলা।", "রাফি ফোন ধরে।", and the three closing lines of scene 6). Nothing that is spoken is missing and nothing is credited to the wrong person.
- **The real "wrong person is talking" defect was the lens, not the mouth.** New per-frame gate found 8 shots where the voice played over a face that was not the speaker's or was dominated by the listener:
  - `01.17` the cut to Anwar landed 0.7 s before the manager finished shouting → cut moved to 0.93; his head was also cropped by the top of frame → camera pulled to 2.7.
  - `04.10`, `05.05` low "hands in the sink" angles held the speaker's head below the frame for seconds at a time → cameras raised to eye level.
  - `06.04 / 06.05 / 06.06 / 06.07 / 06.09 / 06.10` two-shots: Rafi's head is drawn narrower than Maa's, so at equal scale the listening mother read as the bigger face → the speaker now gets a real size edge (rafi 1.04, maa 0.90) and the listener lighting was dropped to 0.955 / 0.94 opacity.
  - `01.10` dream two-shot: same problem between the brothers (anwar 0.90, rafi 1.12).
  - `03.08 / 07.04 / 07.11 / 08.05` phone-screen lines: the insert used to cut to a silent face while the message was still being read → inserts hold the full read, and `07.11` now ends on Rafi's *reaction* (`speak:false`) instead of a mouth moving under a text.
- Text messages are exempt by design: the words on the screen are the speaker.

---

# Audit pass 11 — lip-sync, frame by frame, against the audio

The complaint ("the words of one person come out of another's mouth") is now tested as a
*property of the frames*, not of the shot list. Everything below is measured on the real
tracks and the real shot table:

| Check | Result |
|-------|--------|
| frames inside a line where `speech.json` credits the mouth to someone else | **0 / 137 lines** (7,379 frames checked) |
| `speech.json` windows that overlap each other (two people talking at once) | **0 of 137** |
| segments where the same character is drawn twice (self-duet) | **0** |
| voiced frames carried by the speaker's own face (size + position) | **2518 / 2518** (`node tools/audit_face.mjs`) |
| lines whose audio is shorter than their text (text spoken by nobody) | **0** |
| silent stretches inside a line window (mouth moving in silence) | **0** (6-point RMS profile of every line against `voice.wav`) |
| envelope vs text length outliers | only genuinely short replies (01.09 "কী বললি?", 02.12 "তোর ছোট ভাই?", 08.11 "ভাই, খাইছস?") |

What this means: under the current cut, a line's voice, the name tag, and the moving mouth
belong to the same person on every single frame. The illusion of "someone else saying it"
now can only come from the *voice itself* — the supplied recording is one synthetic narrator
performing every character (and, being a TTS read of the whole script, it also speaks the
narration). The film cannot re-voice that without replacing the operator's own audio, which
is explicitly not allowed.
