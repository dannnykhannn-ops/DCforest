# Feature tour video (English and Urdu)

Published at https://dc-forest-tour.vercel.app (Vercel project `dc-forest-tour`; `#ur` opens Urdu).
The videos themselves are not in git (100+ MB each); rebuild them with these scripts.

| File | What it does |
|---|---|
| `scenes.cjs` | Every scene: page, what to highlight, English caption, how long it stays. |
| `ur.cjs` | Urdu captions, card text and Command Centre lines. |
| `en-cards.cjs`, `encards.cjs`, `urcards.cjs` | Title, chapter, staff-phone and closing cards (rendered with Playwright). |
| `overlay.js` | The gold highlight box, numbered tag and caption card drawn on each page; hides owner-only buttons. |
| `run.cjs` | Records the scenes from the local preview (`cd connector && PORT=8799 node scripts/dev-server.mjs --demo`). `TOUR_LANG=ur` for Urdu. |
| `assemble.sh`, `assemble-ur.sh` | Joins cards and scenes into one silent video. |
| `capdetect.py`, `voice.py`, `voice-ur.py` | Find when each caption appears and place the ElevenLabs voice lines there. |
| `narration.cjs`, `narration-en.md`, `narration-ur-lines.json` | Narration script with timings; the Urdu lines sent to ElevenLabs. |
| `page-build.py`, `site/` | The tour web page (language switch, chapters) and its chapter times. |

Order: record (`node run.cjs`, then `TOUR_LANG=ur node run.cjs`) → assemble → voice → mix with music
(ffmpeg, music ducked under the voice) → split into ~4-minute parts in `site/` → `npx vercel deploy --prod`.
The scripts were written for one machine: update the folder paths at the top of each before use.
Voice: ElevenLabs voice "George" (`JBFqnCBsd6RMkjVDRZzb`), `eleven_multilingual_v2` for English and `eleven_v3` with `language_code: ur` for Urdu.
