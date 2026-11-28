# ভাই, আমি ইতালি আসতেছি! — Remotion film

A fully **code-based 2D animated short film** (SVG characters, sets, UI and lighting – no AI images / video).
Everything is a pure function of the frame number, driven by the real narration audio.

## What is where
| Path | Purpose |
|---|---|
| `public/audio.wav` | Original narration/dialogue audio (11 min 02 s) |
| `public/final_audio.wav` | Narration + very quiet SFX/ambience (built by `tools/mix_audio.py`, used by the video) |
| `docs/source/` | Source documents: Script, Audio-first Screenplay & Storyboard, Animation Bible, Master Bible, Blueprint |
| `src/data/timeline.json` | **128 shots** from the storyboard, each aligned to the audio (frames @30fps) + caption phrases |
| `src/data/envelope.json` | Per-frame mouth-open / mouth-width curves extracted from the audio → lip-sync |
| `src/shots.tsx` | Every shot's direction (set, actors, emotion keyframes, hands, camera, inserts) |
| `src/art/Character.tsx` | Character rig: blink, breathing, gaze, head-turn, emotion blending, IK arms & hands |
| `src/art/sets1.tsx`, `sets2.tsx` | Naples street/kitchen/flat, Bangladesh tea-stall/rooms/house |
| `src/art/ui.tsx` | Phone call / feed / chat / camera screens, ledger paper, old photo |
| `tools/` | Python scripts that built the timeline & lip-sync data, still-preview helpers |

## Make the video on GitHub (free, parallel)
1. **Actions → "Render full video (parallel)" → Run workflow.**
   It splits the film into 20 frame-ranges and renders them simultaneously on 20 GitHub runners (public repo = 20 concurrent jobs, 4 vCPU / 16 GB each), then merges them with the original audio.
2. Download `bhai-ami-italy-aschi.mp4` from the **Releases** page (or the `final-video` artifact).

**Quick check without rendering the video:** *Actions → "Preview stills"* renders one frame of every shot.

## Editing afterwards
* Change a shot → edit its entry in `src/shots.tsx` (e.g. `SHOTS['05.15']`), commit, re-run the workflow.
* Re-time shots → edit `from`/`dur` in `src/data/timeline.json`.
* Local preview: `npm i && npm run dev` (Remotion Studio).

## Quality tooling
* `node tools/audit.mjs` – who is on screen vs who is speaking, per shot.
* `node tools/frames.mjs out 0.34 speech` + `python3 tools/sheet2.py out sheet 4 4` – contact sheets of every shot.
* `node tools/strip.mjs out startFrame step count` – motion strip.
* See `docs/AUDIT.md` for the audit log.
