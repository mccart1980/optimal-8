# The stand-in day: a saved form every build can open

Development agent (Claude) · 1 January 2027 · the owner's instruction of 22:10, and the review findings of 23:18 and
23:20 · invented athletes only

## In five lines

- Before: every older build refused all of an athlete's records once one day held a stand-in (501 of 501).
- Now: a stand-in day is saved as the original planned day, with the stand-in and its sets in a note beside it.
- Older builds open it, train on, save, export and restore. They keep the note. They do NOT show the stand-in: that
  day shows as the planned day, ended early. That is a cut-down history, not full compatibility.
- This build puts the day back together exactly when it reads. If it cannot save a day in that form, it refuses the
  save, leaves the saved copy as it was and says so. It never falls back to a form older builds cannot open.
- Offering a stand-in ("Kit taken?") is switched off. Reading and saving do not depend on the switch.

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
| A note of another version | Reads the record as it stands. Keeps the note untouched, on every save. Says it is there |
| A malformed note | The same. Any whole sets in it are shown apart from the day; the rest is said to be there |
| A note that no longer fits (an older build logged the planned exercise after all) | The day stays as the older build left it. The stand-in's own sets are shown apart, read only |
| A note that reads back into records this build will not accept | That one is not applied, and is shown apart. Every other note is still applied |

A note never locks the records. While a record holds a note this build did not apply, no new stand-in can be made on it.

## No half-moved state

The writer proves each record before changing it: what it is about to save must read back as exactly what is in
memory, and the whole must pass the checker older builds apply. If either fails, **the save is refused before
anything is written**. The saved copy keeps its exact bytes, and the athlete is told: "This change was not saved. …
Your saved records are as they were. Go back to the planned exercise, or carry on without the stand-in."

The move from the first form to the saved form is not a separate step. It happens inside the next ordinary save, which
is one compare-and-set write of the whole of the records.

**One case is carried through.** If the saved copy already holds a stand-in day in the first form that cannot be
converted, and that record is unchanged, it is saved again as it is. Refusing it would lock the athlete out of every
later save. Older builds still cannot open those records: no conversion is claimed for them. The athlete sees: "Older
versions of the app cannot open this workout as it is saved. It is safe in this version. Make a backup before you change
to another version." If that record changes in any way, the save is refused. No released build has ever written the
first form.

## What is shown when a note is not applied

A read-only box, on the workout and in the list of workouts: the exercise, what it stood in for, and its sets exactly as
saved. Below it: "These sets do not match the rest of this workout as it is saved, so they are shown on their own. They
are not in the set count, and no weight advice uses them." No button, nothing merged, nothing worked out. A note of
another version is never guessed at: it is said to be there and kept (`src/adaptive-stand-in-kept.js`).

## Proof against the real code of older builds

`node scripts/audit-stand-in-rollback-proof.mjs <older checkouts> --first-form=<checkout>` at `ec72a38`.
134 invented athletes, 134 plans, 239 days with a stand-in. Each older checkout's own record store, checker, workout
functions and weight advice were run.

**The sparring-day strength switch.** 27 athletes were run twice, once without the switch and once with it. It changed
18 of their plans. 45 stand-in days had it on, 18 of them on the sparring day itself. Builds from before the switch
refuse any plan that has it on, stand-in or not, so those 45 days are not counted for them.

| Older build | What it is | Knows the switch | Stand-in days run |
|---|---|---|---|
| `49d7713` | the signed build before the newest | yes | 239 |
| `a6a9863` | the newest signed candidate | yes | 239 |
| `413eaaa` | short session and fuelling | yes | 239 |
| `6481639` | the frozen joint candidate | no | 194 |
| `c7818d4`, `eafd722`, `23ee967` | earlier candidates | no | 194 each |

| Step, for a finished stand-in day | Each older build, of the days run |
|---|---|
| Opens the records, byte for byte as saved | all |
| Its weight advice runs for the next session | all |
| Trains the next session and saves | all |
| The note is still there after its save | all |
| Export accepted, restored to a clean phone, opened | all |
| Then this build shows the stand-in day exactly as before | all |
| Then this build's records equal never having left | all |
| Then this build saves again and the day is saved the same | all |

| An open stand-in day, and the older build logs the planned exercise (the conflict) | Each older build |
|---|---|
| The older build finishes the day and saves | all |
| This build reads the day as the older build left it | all |
| The stand-in's own sets are still kept in the note, and after this build saves again | all |
| **This build shows those sets, on their own** | all |
| **The weight advice is the same with and without the note** | all |

| This build, on its own | |
|---|---|
| Closed before the write: the saved bytes are unchanged | 239 of 239 |
| Closed straight after the write: opens as the same records | 239 |
| **A day that cannot be converted: refused with a reason, saved bytes unchanged** | 239 |
| **The athlete then carries on without the stand-in and saves** | 239 |
| Another version's note: kept as it is, and said to be there | 239 |

| Records saved in the first form by the real `2012e66` code | |
|---|---|
| This build opens them as they were, and reading writes nothing | 239 of 239 |
| Closed before the write, and closed straight after it: nothing lost | 239 each |
| The next ordinary save writes the saved form | 239 |
| Each older build then opens it | all it was given |

Nothing was lost in any case (`anythingLost: 0`).

## Tests in the repository

- `src/adaptive-stand-in-store.test.js`: 29 tests. The refused save and its exact bytes, recovery from it, the whole
  failing the checker, no first form in any saved copy, the one case carried through; what a kept note shows; What is saved; exact read-back for open, finished, stopped for
  pain, two stand-ins and a practised stand-in; forty invented athletes; records with no stand-in are saved byte for
  byte as before; another version, eighteen malformed or ill-fitting notes; the first form; interrupted saves.
- `src/adaptive-stand-in-backup.test.js`: 4 tests on the phone's real storage code and the real device backup:
  saved, backed up, exported, restored to a clean phone byte for byte; a failed restore and a failed save change nothing.
- `src/adaptive-kit-swap-ui.test.jsx`: with the offer switched off no card asks, and a stand-in day already in the
  records is still shown in full.

- `src/adaptive-hold-ui.test.jsx`: the kept sets on the workout and in the list, read only.

## Before the offer may be switched on

1. A released build that holds this reader and writer, **with the offer off**, is the floor for going back. Anyone could
   then return to that build and see every stand-in day in full.
2. This proof is run again against that exact build.
3. The screens are checked on a real phone.
4. Then, and only then, the switch, in its own release.

## Limits

1. **On an older build a finished stand-in day shows as the planned day, ended early, without the stand-in's sets.**
   That build cannot show an exercise it was not planned. Nothing is lost, and this build shows the day in full again.
   The older builds that are already out cannot be changed.
2. On an older build the weight rules read that day as stopped for time and are careful afterwards. Safe direction.
3. Records already saved in the first form stay closed to older builds until this build has opened the app and saved
   once. Only development builds from `7431ae2` to `2012e66` could have written that form.
4. Restoring a backup writes the file as it is. A file holding the first form moves to the saved form at the next save.
5. Sharing a workout with a coach refuses a stand-in day, because it is not the exact prescribed work. Not changed here.
6. The single-write guarantee rests on the phone storage's compare-and-set, which is not changed here. It is tested
   with the real storage code over an invented disk, not on a real iPhone.
7. The proof runs the older builds' code, not their installed apps on a phone.
