# Cycle 5: how the coach journey was measured

`journey-j7-coach.json` holds the result. The `.txt` files beside it are the exact scripts used, kept as text so nothing here runs in the app or its checks.

They were run in a workspace with esbuild, Playwright and Chromium already installed, outside the app's own dependencies:

1. `genplan.mjs <repo> data/plan.json` builds one real programme with the code under test.
2. `build.sh <repo> j7-entry.jsx <out>` bundles the Coach Mode page with the twelve-athlete stand-in team.
3. `j7.mjs before|after <page> <out>` drives the journey and counts actions, phone taps (a drop-down costs two) and the scrolling the coach must do by hand.
4. `f7.mjs <page>` checks the freshness limit and kept entries with a controlled clock.

Paths inside the scripts are from that workspace. Invented data only.
