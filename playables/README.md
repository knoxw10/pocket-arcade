# YouTube Playables builds

These are versions of all six Pocket Arcade games prepared for [YouTube Playables](https://developers.google.com/youtube/gaming/playables). The normal browser versions in the folders above are unchanged and still work as before.

| Game | Upload this zip | Zip size | Page size |
|---|---|---|---|
| Neon Swarm | `zips/neon-swarm.zip` | 23 KB | 62 KB |
| Starforge Merge | `zips/starforge-merge.zip` | 17 KB | 49 KB |
| Prism Blocks | `zips/prism-blocks.zip` | 13 KB | 35 KB |
| Kingdom Keep | `zips/kingdom-keep.zip` | 22 KB | 67 KB |
| Tidecaster | `zips/tidecaster.zip` | 33 KB | 99 KB |
| Paper Fairways | `zips/paper-fairways.zip` | 42 KB | 137 KB |

Each zip holds one file, `index.html`, which is the entry point to pick in the Developer Portal.

## How they are built

`build.py` takes each game's browser version and makes the Playables version:

- It loads the Playables SDK (`https://www.youtube.com/game_api/v1`) first in `<head>`, before any game code.
- It adds `adapter.js`, a small bridge that every game shares:
  - It shows a loading screen, calls `firstFrameReady`, waits for `loadData`, starts the game, and calls `gameReady` once the title screen can be used.
  - Saves go through `saveData` as one blob, after `loadData` has finished. Saving is spaced out a few seconds after progress, and it saves at once on pause.
  - Every Web Audio context goes through a gain that follows YouTube's mute (`isAudioEnabled`, `onAudioEnabledChange`).
  - `onPause` holds animation frames, timers and input, suspends audio and saves. `onResume` picks up where it stopped.
- The game code uses the bridge for saves in place of `localStorage`, and for pausing in place of the Page Visibility API.
- The overall in-game sound buttons are hidden, so YouTube's mute is the only master mute. Tidecaster's vibration is turned off.

Run `python3 playables/build.py` from the repo root to rebuild after changing a game.

## Requirements checklist

Checked against Google's Playables requirements pages on 2026-12-15 by reading the code and with a simulated SDK in tests. The real SDK test suite needs Developer Portal access, so the items marked "Portal" still need that check.

| Requirement | Status |
|---|---|
| SDK loaded before game code (Integration 1.1) | Pass |
| `firstFrameReady` during a loading screen, `gameReady` only when the title screen can be used (2.1 to 2.3) | Pass. The tests confirm the order is first frame, load, ready. |
| Cloud saves only, `loadData` awaited before `saveData`, saves on progress and on pause (4.1 to 4.3, 6.3) | Pass. No `localStorage` in the builds. |
| Older cloud saves load without errors (4.4) | Pass in tests. Every game reloads from a cloud save without errors, and the save blob has a version field for later changes. |
| YouTube mute respected, no sound when muted, no master mute in the game (5.1 to 5.7) | Pass. Paper Fairways keeps separate sound and music switches, which are allowed (5.8). |
| Pause stops the loop, audio, timers and input; no Page Visibility API (6.1, 6.2) | Pass |
| No outside network calls; the SDK is the only outside address (Privacy 3a) | Pass. `build.py` refuses to build if any other address appears. |
| No QR codes, logins or personal data; no clipboard; not obfuscated; single page app | Pass |
| No web language APIs; English supported (i18n 1.1, 2.1) | Pass. All games are in English only. |
| Initial bundle under 30 MiB (15 MiB suggested); each file under 30 MiB (512 KiB suggested); total under 250 MiB | Pass. The largest page is 137 KB. |
| Saved game under 3 MiB (500 KiB suggested) | Pass. Saves are a few KB. |
| Loads and can be played in under 5 seconds | Likely pass, since each game is one small file. Portal |
| Relative paths only, file names letters and `-_.` only, under 8,000 files | Pass |
| Works with touch and mouse; keyboard controls too; any aspect ratio; resizing keeps progress; no orientation lock (Design 1, 2) | Pass. All games use pointer events and resize with the window. |
| No preventDefault on Esc (2.7) | Pass |
| Haptics need an on/off switch (2.8) | Pass. Vibration is turned off in the Playables builds. |
| No outside links, share prompts, extra user agreement, or quit button (6.1 to 6.4) | Pass. Neon Swarm's "Quit run" goes back to its own menu, not out of the game. |
| Sharp graphics at every screen density (3.1) | Pass. All canvases render at the device pixel ratio. |
| `sendScore` and `getLanguage` | Not used. Both are optional. |
| Real SDK test suite, crashes on real devices, Android and iOS YouTube app | Portal |
| IARC age rating, thumbnails and store listing with no logos (Design 4.1) | To do in the Portal |

## What has to happen on YouTube's side

1. Developer access to Playables is invite-only right now. It starts with the [Playables interest form](https://developers.google.com/youtube/gaming/playables).
2. Once a YouTube channel is onboarded, a channel manager signs in to the Playables Developer Portal, adds a new game, uploads the zip and picks `index.html` as the entry point.
3. Then run the SDK test suite from the portal, get an IARC age rating, add thumbnails and a description, and submit for review.
