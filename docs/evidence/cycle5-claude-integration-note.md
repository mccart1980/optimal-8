# Cycle 5: joining Claude's and ChatGPT's candidates

Checked on a local trial merge only. Nothing was pushed to either candidate branch.

- Claude: `fighter-coach-cycle-5` (this branch).
- ChatGPT: `fighter-cycle5-engine` at `2e48f0c66674c5ae7a7a6e927b0ed53b58d771ce`.

## The one conflict

`git merge` stops in one place: the Food tab line in `src/App.jsx`. Both branches changed the same line.

- ChatGPT's side replaces the target calculation with `adaptivePersonalFuel` and adds a one-line reason.
- Claude's side replaces the small card with `TodayTargetCard` (source, reason, cause when there is none, coach target beside the athlete's own).

Resolution: keep ChatGPT's calculation lines exactly as they are, and use this line for the Food tab. The only addition to Claude's card is the `"check"` cause, so that ChatGPT's new pause (today's readiness check not cleared) is explained as that and not as a set-up problem.

```jsx
            {!coachRoleOnly&&tab==="food"&&adaptiveActive?<section aria-label="Flexible training nutrition"><TodayTargetCard trainingType={adaptiveDayNow.trainingType} type={adaptiveFoodType} target={adaptiveFoodTarget} goal={st.physiqueGoal} kg={bodyKg(weights,dayIso)} blockedBy={[...(!Number.isInteger(st.athleteProfile?.age)||st.athleteProfile.age<18?["age"]:[]),...(st.season?.booked?["fight-camp"]:[]),...(wDay(dayIso)?["weight-making"]:[]),...(headOpenOn(season,st.head,dayIso)?["head"]:[]),...(adaptiveLedger?.checks?.[dayIso]?.cleared===false?["check"]:[])]} age={st.athleteProfile?.age} today={dayIso} guidanceBlocked={!!st.season?.booked||!!wDay(dayIso)||!!headOpenOn(season,st.head,dayIso)||adaptiveLedger?.checks?.[dayIso]?.cleared===false} coachController={coachController} onSetup={()=>{setTab("more");setMoreSub("physique");}}/><NutritionGuidanceCard age={st.athleteProfile?.age} today={dayIso} type={adaptiveFoodType} blocked={!!st.season?.booked||!!wDay(dayIso)||!!headOpenOn(season,st.head,dayIso)||adaptiveLedger?.checks?.[dayIso]?.cleared===false} activeBudget={!!adaptiveFoodTarget}/>{<FoodToday fighter bud={{type:adaptiveFoodType,t:adaptiveFoodTarget,mode:"physique",adj:0,step:null,planDay:null,surplus:false,physique:st.physiqueGoal}} entries={eatToday} setEntries={setEatToday} mine={eat.foods||[]} setMine={xs=>setEat({...eat,foods:xs})} cook={cook} meals={mealList} now={nowM} recent={recentEats} usual={eat.usual||{}}/>}</section>:null}
```

Both imports stay: `adaptivePersonalFuel` from `./adaptive-fuel-target.js` and `TodayTargetCard` from `./today-target-ui.jsx`.

`compareCoachFuelTarget` is not wired in by this line. The card reads the athlete's own coach targets through `coachNutritionMine` and `coachNutritionDay` for today's date and shows them beside the athlete's own number. If `compareCoachFuelTarget` is used later, `coachDate` must be the day the service answered for, not the day the target started, or a target accepted last week would never show.

## What was run on the trial merge

- The combined `src/App.jsx` compiles into one bundle.
- Service tests: 38 of 38 that can run without the app's installed packages pass, including the three new ability tests and ChatGPT's changed authoring test. `native-device.test.mjs` needs an installed package and was not run.
- The twelve-athlete coach journey completes with the same counts as on Claude's branch (21 actions, 25 phone taps, 5.6 screens of hand scrolling).
- The freshness and kept-entries checks all pass.
- Claude's logic tests for the roster reasons, kept entries and food wording pass.

Not run on the trial merge: the full screen-test suite and the build checks. Those need the automated run on the combined commit.
