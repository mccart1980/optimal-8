# The stand-in day: a saved form every build can open

Development agent (Claude) · 1 January 2027 · the owner's instruction of 22:10 · invented athletes only

## In five lines

- Before: every older build refused all of an athlete's records once one day held a stand-in (501 of 501).
- Now: a stand-in day is saved as the original planned day, with the stand-in and its sets in a note beside it.
- Older builds open it, train on, save, export and restore. They keep the note. Nothing is lost.
- This build puts the day back together exactly when it reads.
- Offering a stand-in ("Kit taken?") was switched off while this was proven. On this branch it is switched on again, in one commit of its own. Reading and saving do not depend on the switch.

## The saved form (version 1)

| In memory (unchanged) | Saved |
|---|---|
| The stand-in is in the day's dose | The dose is the plan's own session again |
| The stand-in's sets are among the day's sets | They are in the note. No set is invented for the planned exercise |
| A finished day is "completed" | "stopped" for time. Older builds refuse a finished day with an unlogged exercise |
| `swaps: [{from, to}]` | `standIn: {v: 1, done?, swaps: [{from, to, sets, practice?}]}` |

An open day stays open. A day stopped for pain, illness or any other reason keeps its own reason.

Only the record store changed (`src/adaptive-storage.js`, in two places: after reading and before writing). The form
is in `src/adaptive-stand-in-store.js`. Export, the device backup and restore already carry the saved copy as it is,
so they needed no change. The weight rules and the plan builder are byte-identical to `4e9c064`.

## The reader is versioned

| What is in the record | What this build does |
|---|---|
| No note | Reads the record as it is. This includes the first form, where the stand-in was saved straight in the dose |
| A version 1 note that fits its record | Puts the day back together exactly |
| A note of another version | Reads the record as it stands. Keeps the note untouched, on every save |
| A malformed note | The same |
| A note that no longer fits (an older build logged the planned exercise after all) | The same. The day stays as the older build left it |
| A note that reads back into records this build will not accept | Not applied. The athlete still gets their records |

A note never locks the records. While a record holds a note this build did not apply, no new stand-in can be made on it.

## No half-moved state

The writer proves each record before changing it: what it is about to save must read back as exactly what is in
memory. If not, that record is saved as it is. The move from the first form to the saved form is not a separate
step. It happens inside the next ordinary save, which is one compare-and-set write of the whole of the records.

## Proof against the real code of older builds

`node scripts/audit-stand-in-rollback-proof.mjs <older checkouts> --first-form=<checkout>` at `47cd371`.
80 invented athletes, 80 plans, 167 days with a stand-in. Each older checkout's own record store, checker, workout
functions and weight advice were run: `6481639` (the frozen joint candidate), `c7818d4`, `eafd722`, `23ee967`,
`413eaaa`, `2012e66`.

| Step, for a finished stand-in day | Each of the six older builds |
|---|---|
| Opens the records | 167 of 167, none refused |
| Opens them byte for byte | 167 |
| Its weight advice runs for the next session | 167 |
| Trains the next session and saves | 167 |
| The note is still there after its save | 167 |
| Export accepted, restored to a clean phone, opened | 167 |
| Then this build shows the stand-in day exactly as before | 167 |
| Then this build's records equal never having left | 167 |
| Then this build saves again and the day is saved the same | 167 |

| An open stand-in day, and the older build logs the planned exercise | Each of the six |
|---|---|
| The older build finishes the day and saves | 167 |
| This build reads the day as the older build left it | 167 |
| The stand-in's own sets are still kept in the note | 167 |
| Still kept after this build saves again | 167 |

| Records saved in the first form by the real `2012e66` code | |
|---|---|
| This build opens them as they were | 167 of 167 |
| Reading writes nothing | 167 |
| Closed before the write: saved copy untouched and opens | 167 |
| Closed straight after the write: new copy opens as the same records | 167 |
| The next ordinary save writes the saved form | 167 |
| Each of the six older builds then opens it | 167 each |

Nothing was lost in any case (`anythingLost: 0`).

## Tests in the repository

- `src/adaptive-stand-in-store.test.js`: 18 tests. What is saved; exact read-back for open, finished, stopped for
  pain, two stand-ins and a practised stand-in; forty invented athletes; records with no stand-in are saved byte for
  byte as before; another version, eighteen malformed or ill-fitting notes; the first form; interrupted saves.
- `src/adaptive-stand-in-backup.test.js`: 4 tests on the phone's real storage code and the real device backup:
  saved, backed up, exported, restored to a clean phone byte for byte; a failed restore and a failed save change nothing.
- `src/adaptive-kit-swap-ui.test.jsx`: with the offer switched off no card asks, and a stand-in day already in the
  records is still shown in full.

## Limits

1. **On an older build a finished stand-in day shows as the planned day, ended early, without the stand-in's sets.**
   That build cannot show an exercise it was not planned. Nothing is lost, and this build shows the day in full again.
2. On an older build the weight rules read that day as stopped for time and are careful afterwards. Safe direction.
3. If the athlete logs the planned exercise on an older build in an open stand-in day, the day stays as that build
   left it. The stand-in's own sets stay in the note and are not shown.
4. Records already saved in the first form stay closed to older builds until this build has opened the app and saved
   once. Only builds from `7431ae2` to `2012e66` could have written that form.
5. The single-write guarantee rests on the phone storage's compare-and-set, which is not changed here. It is tested
   with the real storage code over an invented disk, not on a real iPhone.
6. The proof runs the older builds' code, not their installed apps on a phone.
7. Offering a stand-in is on in this branch only. The branch `fighter-iphone-beta-claude-stand-in-compat` is the same code with it off.
