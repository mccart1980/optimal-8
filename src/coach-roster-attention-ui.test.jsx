import React from 'react';
import {it,expect,afterEach,vi} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor,within} from '@testing-library/react';
import {CoachModePanel} from './coach-mode-ui.jsx';
import {clearCoachDraftsExcept,hasCoachDraft} from './coach-drafts.js';
import {twelveAthleteController} from '../coach-gallery-dev/roster12.js';
import {RECHECK_MS,CHECK_TIMEOUT_MS,HARD_LIMIT_MS,TICK_MS} from './coach-freshness.js';
import {holdClock,pass,passUntil} from './test/clock.js';
import {coachFormSteps} from './test/coach-form-steps.js';
afterEach(()=>{cleanup();vi.useRealTimers();delete globalThis.__COACH_FIXTURE__;clearCoachDraftsExcept(null);});

const open=async(props={})=>{
 const calls=[],controller=twelveAthleteController({log:calls});
 render(<CoachModePanel controller={controller} account={{id:'fictional-coach'}} initialMode="coach" {...props}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Fictional Fight Team'}));
 await screen.findByText('Needs you · 3');
 return {controller,calls};
};
// The freshness rules are watched at the app's real times (a minute, fifteen seconds, two minutes) on a clock
// the test moves by hand, with the twelve-athlete roster on screen. `asked` is the time of every roster question.
const ONE=1000;
const openClocked=async()=>{
 holdClock();
 const controller=twelveAthleteController(),asked=[],roster=controller.coachRoster;
 controller.coachRoster=(...a)=>{asked.push(Date.now());return roster(...a);};
 render(<CoachModePanel controller={controller} account={{id:'fictional-coach'}} initialMode="coach"/>);
 fireEvent.click(await passUntil(()=>screen.getByRole('button',{name:'Fictional Fight Team'})));
 await passUntil(()=>screen.getByText('Needs you · 3'));
 return {controller,asked};
};
const nextQuestion=async asked=>{const n=asked.length;await passUntil(()=>expect(asked).toHaveLength(n+1),RECHECK_MS+2*TICK_MS,ONE);return asked[n];};
const sharedShown=()=>screen.queryByTestId('coach-roster')!==null,askedToCheckAgain=()=>screen.queryByRole('button',{name:'CHECK AGAIN'})!==null;

it('a coach with twelve athletes sees who needs them and why on opening the team, with one next step each',async()=>{
 await open();
 expect(screen.getByText('12 athletes · 3 need you · 1 waiting on the athlete · 8 with nothing to act on')).toBeTruthy();
 const needs=within(screen.getByRole('region',{name:'Needs you, 3'}));
 expect(needs.getAllByRole('button',{name:/show details$/}).map(b=>b.getAttribute('aria-label'))).toEqual(['Fictional D, show details','Fictional G, show details','Fictional C, show details']);
 expect(needs.getByText('Reported “not done” at least twice in the last two weeks. Worth a conversation.')).toBeTruthy();
 expect(needs.getByText('Had workouts planned in both of the last two full weeks and shared no report. They may have trained without reporting.')).toBeTruthy();
 expect(needs.getByText('Has no programme on this team. Propose one when you are ready.')).toBeTruthy();
 expect(needs.getByRole('button',{name:'View the week of Fictional D'})).toBeTruthy();
 expect(needs.getByRole('button',{name:'Propose a programme for Fictional C'})).toBeTruthy();
 // Choosing not to share is never a reason to chase someone, and silence is never "missed".
 const fine=within(screen.getByRole('region',{name:'Nothing to act on, 8'}));
 expect(fine.getByRole('button',{name:'Fictional H, show details'})).toBeTruthy();
 expect(fine.getByText('Reports not shared. That is their choice.')).toBeTruthy();
 expect(screen.getByTestId('coach-roster').textContent.toLowerCase()).not.toMatch(/missed|skipped/);
 // Every athlete is on the page exactly once.
 expect(screen.getAllByRole('button',{name:/, show details$/})).toHaveLength(12);
});

it('one row opens for its details; the next step opens the right screen for the right athlete',async()=>{
 await open();
 fireEvent.click(screen.getByRole('button',{name:'Fictional A, show details'}));
 expect(screen.getByRole('button',{name:'Fictional A, hide details'})).toBeTruthy();
 expect(screen.getByText('1 assignments · 3 completed sessions shared')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Fictional B, show details'}));
 expect(screen.queryByRole('button',{name:'Fictional A, hide details'})).toBeNull();   // one open at a time
 fireEvent.click(screen.getByRole('button',{name:'View the week of Fictional D'}));
 const week=within(await screen.findByRole('region',{name:'Selected athlete week'}));
 expect(week.getByRole('heading',{name:'Fictional D'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Propose a programme for Fictional C'}));
 const builder=within(await screen.findByRole('region',{name:'Personalised coach programme'}));
 expect(builder.getByText('For Fictional C')).toBeTruthy();
 expect(builder.getByRole('checkbox',{name:'I confirmed this is an adult athlete'})).toBeTruthy();   // already open: no extra tap
 expect(screen.queryByRole('region',{name:'Selected athlete week'})).toBeNull();
});

it('the builder keeps abilities apart from equipment and words them about the athlete',async()=>{
 await open();
 fireEvent.click(screen.getByRole('button',{name:'Propose a programme for Fictional C'}));
 const builder=within(await screen.findByRole('region',{name:'Personalised coach programme'})),form=coachFormSteps(builder);
 form.open('What the athlete can do');
 const abilities=within(builder.getByRole('group',{name:'What the athlete can already do (optional)'}));
 expect(form.box('The athlete can already perform 6 controlled, pain-free pull-ups')).toBeTruthy();
 expect(abilities.getByRole('checkbox',{name:'The athlete can already perform 6 controlled, pain-free pull-ups'})).toBeTruthy();
 expect(abilities.getByText(/Your tick is not their word/)).toBeTruthy();
 form.open('Equipment');
 expect(form.box('Dumbbells')).toBeTruthy();
 expect(within(builder.getByRole('group',{name:'Available equipment'})).queryByRole('checkbox',{name:/pain-free pull-ups/})).toBeNull();
 // One "usual visit time" fills each day ticked afterwards.
 form.open('Gym days');
 form.set('Usual visit time','60');
 form.tick('Monday gym visit');
 expect(form.field('Monday time').value).toBe('60');
});

it('when the service goes silent the shared information is hidden after fifteen seconds; on return the typed entries are back but the confirmations are not',async()=>{
 const {asked}=await openClocked();
 fireEvent.click(screen.getByRole('button',{name:'Propose a programme for Fictional C'}));
 const builder=within(await passUntil(()=>screen.getByRole('region',{name:'Personalised coach programme'}))),form=coachFormSteps(builder);
 form.tick('I confirmed this is an adult athlete');
 form.set('Athlete experience','some');
 form.next('Gym days');form.tick('Monday gym visit');
 form.next('Equipment');form.tick('Dumbbells');
 globalThis.__COACH_FIXTURE__={stall:true};
 const quiet=await nextQuestion(asked);                     // the minute is up: the screen asks again, and no answer comes
 await pass(10*ONE-(Date.now()-quiet));
 expect(askedToCheckAgain()).toBe(false);expect(screen.getByText('Needs you · 3')).toBeTruthy();   // ten seconds of silence: still shown
 await pass(CHECK_TIMEOUT_MS+ONE-(Date.now()-quiet));       // fifteen: it counts as no answer
 const again=screen.getByRole('button',{name:'CHECK AGAIN'});
 expect(screen.queryByText('Needs you · 3')).toBeNull();
 expect(screen.queryByRole('region',{name:'Personalised coach programme'})).toBeNull();
 expect(screen.getByRole('alert').textContent).toMatch(/shared information is hidden\. Anything you were writing is kept/);
 globalThis.__COACH_FIXTURE__={};
 fireEvent.click(again);
 await passUntil(()=>screen.getByText('Needs you · 3'));
 const back=within(await passUntil(()=>screen.getByRole('region',{name:'Personalised coach programme'}))),kept=coachFormSteps(back);
 expect(back.getByText(/Your unsent entries were kept\. The confirmation ticks and the preview were not/)).toBeTruthy();
 kept.open('The athlete');
 expect(kept.field('Athlete experience').value).toBe('some');
 expect(kept.box('I confirmed this is an adult athlete').checked).toBe(false);
 kept.open('Gym days');expect(kept.box('Monday gym visit').checked).toBe(true);
 kept.open('Equipment');expect(kept.box('Dumbbells').checked).toBe(true);
});

it('with twelve athletes on screen, a quiet re-check runs once the answer is a minute old and not before, and leaves an open row alone; a refused re-check hides the shared information at once',async()=>{
 const {asked}=await openClocked();
 fireEvent.click(screen.getByRole('button',{name:'Fictional A, show details'}));
 const n=asked.length;
 await pass(RECHECK_MS-TICK_MS);
 expect(asked).toHaveLength(n);                              // not asked again inside the minute
 await pass(2*TICK_MS+ONE);
 expect(asked).toHaveLength(n+1);                            // asked once the answer is a minute old
 expect(asked[n]-asked[n-1]).toBeGreaterThanOrEqual(RECHECK_MS);
 expect(asked[n]-asked[n-1]).toBeLessThanOrEqual(RECHECK_MS+TICK_MS+ONE);
 expect(screen.getByRole('button',{name:'Fictional A, hide details'})).toBeTruthy();   // the open row was left alone
 expect(sharedShown()).toBe(true);expect(askedToCheckAgain()).toBe(false);
 // And the same a second time: the rule is every minute, not once.
 const second=await nextQuestion(asked);await pass(ONE);
 expect(second-asked[n]).toBeGreaterThanOrEqual(RECHECK_MS);
 expect(screen.getByRole('button',{name:'Fictional A, hide details'})).toBeTruthy();
 // The next re-check is refused: the shared information goes within a second of the refusal.
 globalThis.__COACH_FIXTURE__={offline:true};
 const refused=await nextQuestion(asked);
 expect(refused-second).toBeGreaterThanOrEqual(RECHECK_MS);
 await pass(ONE);
 expect(askedToCheckAgain()).toBe(true);
 expect(sharedShown()).toBe(false);
 expect(Date.now()-refused).toBeLessThanOrEqual(2*ONE);
});

it('nothing shared outlives two minutes without a fresh answer, even while a refresh the coach asked for is still waiting',async()=>{
 const {asked}=await openClocked();
 const answered=asked[asked.length-1];                      // the last question that was answered
 globalThis.__COACH_FIXTURE__={stall:true};
 fireEvent.click(screen.getByRole('button',{name:'REFRESH ACCESS'}));   // the coach asks; no answer ever comes
 await pass(HARD_LIMIT_MS-2*TICK_MS-(Date.now()-answered));
 expect(sharedShown()).toBe(true);expect(askedToCheckAgain()).toBe(false);   // one minute fifty: still shown
 await pass(HARD_LIMIT_MS+ONE-(Date.now()-answered));
 expect(askedToCheckAgain()).toBe(true);                    // by two minutes (and the second the screen takes to settle): hidden
 expect(sharedShown()).toBe(false);
});

it('entries for an athlete who has left the team are forgotten at the next fresh answer',async()=>{
 const calls=[],controller=twelveAthleteController({log:calls}),roster=controller.coachRoster;let gone=false;
 controller.coachRoster=async()=>{const r=await roster();return gone?{members:r.members.filter(m=>m.alias!=='Fictional C')}:r;};
 render(<CoachModePanel controller={controller} account={{id:'fictional-coach'}} initialMode="coach"/>);
 fireEvent.click(await screen.findByRole('button',{name:'Fictional Fight Team'}));
 fireEvent.click(await screen.findByRole('button',{name:'Propose a programme for Fictional C'}));
 const builder=within(await screen.findByRole('region',{name:'Personalised coach programme'}));
 fireEvent.change(builder.getByLabelText('Athlete experience'),{target:{value:'some'}});
 gone=true;
 fireEvent.click(screen.getByRole('button',{name:'REFRESH ACCESS'}));
 await screen.findByText('11 athletes · 2 need you · 1 waiting on the athlete · 8 with nothing to act on');
 expect(screen.queryByRole('region',{name:'Personalised coach programme'})).toBeNull();
 expect(hasCoachDraft('fictional-coach','t12','00000003-0000-4000-8000-000000000003')).toBe(false);
});

it('switching away and back twice in quick succession still brings the builder back with the typed entries',async()=>{
 let visibility='visible';const getter=vi.spyOn(document,'visibilityState','get').mockImplementation(()=>visibility);
 try{
  await open();
  fireEvent.click(screen.getByRole('button',{name:'Propose a programme for Fictional C'}));
  const builder=within(await screen.findByRole('region',{name:'Personalised coach programme'}));
  const form=coachFormSteps(builder);
  form.set('Athlete experience','some');
  form.next('Gym days');form.tick('Monday gym visit');
  const flip=v=>{visibility=v;fireEvent(document,new Event('visibilitychange'));};
  // The second leave arrives before the first return has been answered.
  flip('hidden');flip('visible');flip('hidden');flip('visible');
  const back=within(await screen.findByRole('region',{name:'Personalised coach programme'},{timeout:4000}));
  const kept=coachFormSteps(back);
  expect(kept.field('Athlete experience').value).toBe('some');
  kept.open('Gym days');expect(kept.box('Monday gym visit').checked).toBe(true);
  expect(back.getByText('For Fictional C')).toBeTruthy();
  // And five more times.
  for(let i=0;i<5;i++){flip('hidden');flip('visible');}
  const again=within(await screen.findByRole('region',{name:'Personalised coach programme'},{timeout:4000}));
  expect(coachFormSteps(again).field('Athlete experience').value).toBe('some');
  // Leaving with a different athlete selected and nothing typed for them does not reopen the first one.
  fireEvent.click(screen.getByRole('button',{name:'View the week of Fictional D'}));
  await screen.findByRole('region',{name:'Selected athlete week'});
  flip('hidden');flip('visible');
  await screen.findByText('Needs you · 3');
  expect(screen.queryByRole('region',{name:'Personalised coach programme'})).toBeNull();
 }finally{getter.mockRestore();}
});

it('the builder opens one step at a time, keeps a closed step out of reach, and shows what each closed step holds',async()=>{
 await open();
 fireEvent.click(screen.getByRole('button',{name:'Propose a programme for Fictional C'}));
 const region=await screen.findByRole('region',{name:'Personalised coach programme'}),builder=within(region);
 const head=n=>builder.getByRole('button',{name:new RegExp('^Step '+n+' of 6 · ')}),body=id=>region.querySelector('#coach-step-'+id);
 expect([1,2,3,4,5,6].map(n=>head(n).getAttribute('aria-expanded'))).toEqual(['true','false','false','false','false','false']);
 expect(body('athlete').hasAttribute('inert')).toBe(false);
 for(const id of ['days','kit','abilities','combat','review'])expect(body(id).hasAttribute('inert')).toBe(true);
 expect(head(1).textContent).toBe('Step 1 of 6 · The athleteNot started');
 fireEvent.click(builder.getByRole('checkbox',{name:'I confirmed this is an adult athlete'}));
 fireEvent.click(builder.getByRole('checkbox',{name:/^Standard training is appropriate/}));
 fireEvent.change(builder.getByLabelText('Athlete experience'),{target:{value:'some'}});
 fireEvent.click(builder.getByRole('button',{name:'Next step: Gym days'}));
 expect(head(1).getAttribute('aria-expanded')).toBe('false');expect(head(2).getAttribute('aria-expanded')).toBe('true');
 expect(body('athlete').hasAttribute('inert')).toBe(true);expect(body('days').hasAttribute('inert')).toBe(false);
 expect(head(1).textContent).toBe('Step 1 of 6 · The athleteDone · Some experience · Balanced performance');
 fireEvent.change(builder.getByLabelText('Usual visit time'),{target:{value:'60'}});
 fireEvent.click(builder.getByRole('checkbox',{name:'Monday gym visit'}));
 fireEvent.click(builder.getByRole('checkbox',{name:'Thursday gym visit'}));
 fireEvent.click(builder.getByRole('button',{name:'Next step: Equipment'}));
 expect(head(2).textContent).toBe('Step 2 of 6 · Gym daysDone · Mon 60, Thu 60');
 // The last step says what is still missing instead of leaving a dead button.
 expect(builder.getByText('Still needed before the preview: Equipment, Combat week.')).toBeTruthy();
 expect(builder.getByRole('button',{name:'PREVIEW THE PROGRAMME'}).disabled).toBe(true);
 // A closed step can be reopened from its heading, and closing the open one leaves all closed.
 fireEvent.click(head(1));expect(head(1).getAttribute('aria-expanded')).toBe('true');expect(head(3).getAttribute('aria-expanded')).toBe('false');
 fireEvent.click(head(1));expect([1,2,3,4,5,6].map(n=>head(n).getAttribute('aria-expanded'))).toEqual(['false','false','false','false','false','false']);
});
