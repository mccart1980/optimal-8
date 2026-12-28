# Optimal Fighter: short physical iPhone checklist (Cycle 7)

**Status: NOT RUN.** Nothing in this file has been tested on a phone. No build is signed or uploaded for it until the owner agrees.

This is the short version for Cycle 7. The full acceptance script is `native-proof/IPHONE_QA.md`; this does not replace it.

## Why it exists

The automated checks run in a desktop browser set to phone sizes. They prove layout, control names, keyboard order and timing. They cannot show what VoiceOver says, the lock screen, sound, Bluetooth, or a real thumb on a real screen. Only a phone can.

## Before you start

- About 20 minutes. Use invented details only.
- **Artifact preflight required:** the ordinary production-mode native web bundle does not expose adaptive/Coach routes (DEV gate) and refuses an account endpoint. A separate approved QA artifact must actually open the relevant entry point, have a distinct verified bundle identity from the existing app and preserve its records. Record the exact source/build identity. Coach network tests require an approved reachable synthetic service. Do not change production gates or install this over the athlete’s existing records; the checklist does not authorize signing or upload.
- Write down: build number, iPhone model, iOS version.
- For every line write **PASS**, **FAIL** or **COULD NOT TEST**. On a fail, one sentence on what happened. A screenshot helps but is not needed.

## A. Setup at ordinary settings (5 minutes)

1. Start a new flexible plan. Pick two gym days and 30 minutes. Carry on to the plan review and confirm it. **Pass if** you get to the end without getting stuck and the plan is there afterwards.
2. Start another. Set hard sparring on two days, with a gym day the day before one of them. On the review screen tap CHECK AN ALTERNATIVE GYM DAY. **Pass if** it names a day, lists what goes up, and says what goes down.
3. Tap I CAN TRAIN THAT DAY — PREVIEW, then GO BACK. **Pass if** the week changes, then returns to your original day, and nothing was saved until you confirmed.

## B. Largest text (3 minutes)

Settings > Accessibility > Display & Text Size > Larger Text, slider to the top.

4. Repeat line 1. **Pass if** no words are cut off or run off the side, and every button can still be tapped.

## C. VoiceOver (5 minutes)

Settings > Accessibility > VoiceOver on.

5. Swipe through the first setup screen. **Pass if** every button, tick box and menu is read with a name that makes sense.
6. Double-tap CONTINUE. **Pass if** VoiceOver reads the new step ("2 of 4 …") and carries on from there, not from the top of the page and not from nowhere.
7. On the review screen, swipe to the "Sets, reps and timings" rows. **Pass if** each one says which day it is for.
8. Tap CHECK AN ALTERNATIVE GYM DAY. **Pass if** VoiceOver reads the answer straight away.

Lines 6 and 7 are expected to **fail** on any build without the setup fixes proposed in Cycle 7. Line 8 should pass.

## D. Poor signal (4 minutes)

Only if Coach Mode is switched on in the build and a test coach target is showing on the Food tab.

9. Open Food. Turn on Flight Mode. **Pass if** the phone shows offline immediately, the recently confirmed coach target is clearly labelled as unchecked while offline, and the personal log and choice are unchanged. Keep offline until the next check fails or the target expires under the existing limit: the coach target must then leave the card without losing the standing choice or log.
10. Turn Flight Mode off. **Pass if** the coach target comes back by itself within a few seconds, without closing the app.
11. Close the app. Turn Flight Mode on. Open Coach Mode. **Pass if** it says it could not check your teams, and does not say "No connected teams".

## E. Things only a real phone can show (5 minutes)

12. Start a rest timer and lock the phone. **Pass if** the lock screen shows the right time and you hear the sound at zero.
13. Do the same with music playing. **Pass if** you can hear the cue over the music and the music carries on.
14. In the middle of a workout, leave the app for a minute and come back. **Pass if** the workout is exactly where you left it.
15. Holding the phone in one hand, use the main buttons with your thumb. **Pass if** you can reach them and never hit the wrong one.
16. Only on a separate artifact containing the actual reviewed sensor integration, if you use a heart-rate strap or watch: connect it, walk out of range, come back. **Pass if** it reconnects by itself. COULD NOT TEST is a fine answer.

## What to send back

The three things you wrote down, then the sixteen answers. That is all.

## What this will and will not prove

A pass on a line proves that line on that phone and that iOS version. It does not prove other phones. Until this is run, every score that depends on a real phone (VoiceOver, lock screen, sound, sensors) stays unproven, and the briefs say so.
