# The day's reason, and a started workout that may not go on

Development agent (Claude) · 1 January 2027 · invented athletes only · commits `5162211`, `732fb08`

## In five lines

- A fighter's short, easy or jump-free day now says why, on Today and above the workout. It was only said at set-up.
- It gives a cause only where the programme builder recorded that cause for that day. Otherwise it states what the day is.
- While training is on hold, only the hold's own reason is shown.
- A started workout that may not go on says REVIEW WORKOUT, not CARRY ON, and nothing on it tells the athlete to train.
- No programme, weight, readiness or Rule B decision is changed by any of this.

## What the day may say (two lines at most)

| The builder recorded | The athlete reads |
|---|---|
| The planned lighter week | This is a planned lighter week. You do less on purpose, so you recover. |
| Hard combat that day, or "close to hard combat" on that day | Today is easy on purpose, or kept lighter: you have hard combat training tomorrow. |
| An easy day, no cause recorded | Today is an easy day in your plan. (Then the fact, if hard combat is next to it. No "because".) |
| The week's hard training is used up | Today is kept moderate: your week already has enough hard training in it. |
| Room made for jumps or throws | Jumps or throws go first today … To make room, today leaves out … |
| Power held back beside hard combat, that day | No jumps or throws today: … Don't add them on another day. |
| No jumps or throws that week; one main reason for the whole plan | No jumps or throws this week. The main reason in your plan: … |
| The athlete's own sparring-day strength choice | Today has a small strength dose, because you chose that … at least six hours … hard knock … leave it out. |
| A visit made shorter than the time given | Today is shorter than the time you gave, on purpose, to protect your recovery. |

**A gap this closed.** The sparring-day strength choice carries a safety line (six hours from sparring; sore, tired or a
hard knock, leave it out). It was written into the plan and shown at set-up, but not on the day. It is now.

Checked over 76,800 invented days. With three hard combat days a week, every gym day of 30,720 has a line.

## A started workout that may not go on

Today and the workout now read one rule (`src/adaptive-resume.js`). It is the rule the workout already used: a test
compares the two over all 336 combinations of check, level, return, day and start, and they agree every time.

| On hold, or a check worse than at the start | |
|---|---|
| Today | The reason, "What you've logged is kept", and REVIEW WORKOUT in the quiet style |
| The workout | The reason and "Stop here". Exercises and logged sets can be opened to read |
| Gone | Resume, finish, warm-up, pairing instructions, cool-down, the short session's banner |
| Still there, opened ready | "Close this workout and keep what you did", with STOP AND KEEP PARTIAL RECORD |

## Times

The short session's minutes cover the warm-up and the exercises. The line now says so and adds the plan's own minutes
for changing kit and cooling down. An eased day reads "60 min planned" before it starts, and the easier session's own
time and exercises once it has.

## Limits

1. Screens were looked at in a phone-size browser. They have not been seen on a phone by this agent.
2. The plan's main reason for missing jumps covers its normal weeks as a whole. The line says so.
