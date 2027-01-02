import React from 'react';
import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { YouthPathway, YouthSetup, YouthToday, youthPathwayOn, UNDER_18_LINE } from './youth-ui.jsx';
import { YOUTH_KEY, makePlan, savedYouth, emptyYouth, holdHead, clearHead } from './youth-store.js';
import { HEALTH } from './youth-intake.js';
import { WEEKDAYS, movesFor } from './youth-kit.js';
import App from '../App.jsx';
import { createNativeStorage } from '../native-storage.js';

/* A made-up fighter. */
const kit = ['dumbbells', 'pullupbar'], answers = { age: 16, coachAgrees: true, parentKnows: true, health: Object.fromEntries(HEALTH.map((q) => [q.id, 'no'])), headKnock: 'none',
  combat: Object.fromEntries(WEEKDAYS.map((d) => [d, d === 'tue' ? { effort: 'hard', minutes: 90 } : { effort: 'none', minutes: 0 }])), fight: { rounds: 3, roundSeconds: 120, restSeconds: 60, date: null }, run: { known: false },
  extra: Object.fromEntries(WEEKDAYS.map((d) => [d, d === 'thu' || d === 'sat' ? 45 : 0])), split: false, supervised: ['thu'], space: 'room', route: true, kit, kitConfirmed: true, moves: Object.fromEntries(movesFor(kit).map((m) => [m, m === 'lunge' ? 'learning' : m === 'pullup' ? 'no' : 'yes'])), pushups: 8, pullups: 0, focus: 'all' };
const record = () => savedYouth(emptyYouth(), answers, makePlan(answers, '2027-01-04', '2026-12-30').plan, '2026-12-30');
const disk = (value, fail) => { const box = { [YOUTH_KEY]: value }; return { box, get: async (k) => (box[k] == null ? null : { key: k, value: box[k] }), set: async (k, v) => { if (fail?.on) throw Error('full'); box[k] = v; } }; };
const press = (name, i = 0) => fireEvent.click(screen.getAllByRole('button', { name })[i]);
const allNo = () => [...screen.getByText('Before you start').parentElement.querySelectorAll('[role=group]')].forEach((g) => fireEvent.click(within(g).getByRole('button', { name: /qualified adult/.test(g.getAttribute('aria-label')) ? 'Yes' : 'No' })));
afterEach(() => cleanup());

describe('the youth screens', () => {
  it('today: the questions come first, then the session, and finishing it is kept', async () => {
    const s = disk(JSON.stringify(record())); render(<YouthPathway age={16} today="2027-01-07" storage={s} />);
    await screen.findByText('Before you start'); expect(screen.queryByText('FINISH')).not.toBeInTheDocument(); allNo(); expect(screen.getByText('Good to go.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'FINISH' })).toBeDisabled(); fireEvent.click(within(screen.getByRole('group', { name: 'Effort' })).getByRole('button', { name: '5' })); fireEvent.click(within(screen.getByRole('group', { name: 'Pain' })).getByRole('button', { name: 'No' })); press('FINISH');
    await screen.findByText('Done for today'); expect(Object.values(JSON.parse(s.box[YOUTH_KEY]).log)[0]).toMatchObject({ done: true, effort: 5, pain: false });
  });
  it('does not carry yesterday’s answers or practice into a different day or plan', () => {
    const r=record(), onSave=vi.fn();
    const node=(today,rec=r)=><YouthToday record={rec} age={16} today={today} onSave={onSave} onSetup={()=>{}}/>;
    const view=render(node("2027-01-07")); allNo(); expect(screen.getByText('Good to go.')).toBeInTheDocument();
    view.rerender(node("2027-01-09")); expect(screen.getByText('Before you start')).toBeInTheDocument();expect(screen.queryByText('Good to go.')).not.toBeInTheDocument();expect(screen.queryByText('FINISH')).not.toBeInTheDocument();
    allNo(); expect(screen.getByText('Good to go.')).toBeInTheDocument();
    view.rerender(node("2027-01-09",{...r,plan:{...r.plan,id:'new-plan'}}));expect(screen.queryByText('Good to go.')).not.toBeInTheDocument();expect(screen.queryByText('FINISH')).not.toBeInTheDocument();
  });
  it('health screening expiry closes already opened practice', async () => {
    const r=record(),onSave=vi.fn(),node=rec=><YouthToday record={rec} age={16} today="2027-01-06" onSave={onSave} onSetup={()=>{}}/>;
    const view=render(node(r));
    fireEvent.click(screen.getByRole('button',{name:/^Lunges and split squats · step/}));
    expect(screen.getByRole('region',{name:'Before you practise'})).toBeInTheDocument();
    view.rerender(node({...r,screenedOn:'2026-09-01'}));
    expect(screen.getByRole('alert')).toHaveTextContent('On hold');expect(screen.queryByRole('region',{name:'Before you practise'})).not.toBeInTheDocument();expect(screen.queryByText('THAT WAS GOOD')).not.toBeInTheDocument();
  });
  it('a head knock asks once more, a slip can be taken back, and once confirmed it stays on tomorrow and after a restart, with learning shut too', async () => {
    const s = disk(JSON.stringify(record())); render(<YouthPathway age={16} today="2027-01-07" storage={s} />); await screen.findByText('Before you start'); allNo();
    fireEvent.click(within(document.querySelector('[role=group]')).getByRole('button', { name: 'Yes' })); const sure = await screen.findByRole('alertdialog'); expect(JSON.parse(s.box[YOUTH_KEY]).holds).toEqual([]); expect(screen.queryByText('FINISH')).not.toBeInTheDocument(); fireEvent.click(within(sure).getByRole('button', { name: 'NO, GO BACK' })); expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(); expect(screen.queryByText('FINISH')).not.toBeInTheDocument();
    fireEvent.click(within(document.querySelector('[role=group]')).getByRole('button', { name: 'Yes' })); press('YES, SAVE THE KNOCK'); expect((await screen.findByTestId('head-hold')).textContent).toMatch(/No training.*999/); expect(screen.queryByText('FINISH')).not.toBeInTheDocument();
    expect(JSON.parse(s.box[YOUTH_KEY]).holds).toEqual([{ kind: 'head', from: '2027-01-07', clearedOn: null, returned: false, back: [] }]);
    for (const today of ['2027-01-08', '2027-01-27', '2027-04-01']) { cleanup(); render(<YouthPathway age={16} today={today} storage={s} />); await screen.findByTestId('head-hold'); expect(screen.queryByText('Learning now')).not.toBeInTheDocument(); expect(!!screen.queryByRole('button', { name: 'I’VE BEEN CLEARED' })).toBe(today > '2027-01-28'); }
  });
  it('ill or in pain closes the day and learning with it, and stays closed after a restart', async () => {
    const s = disk(JSON.stringify(record())); render(<YouthPathway age={16} today="2027-01-07" storage={s} />); await screen.findByText('Before you start'); allNo(); const q = [...document.querySelectorAll('[role=group]')].find((g) => /feel ill/.test(g.getAttribute('aria-label'))); fireEvent.click(within(q).getByRole('button', { name: 'Yes' }));
    await screen.findByText('No practice today'); expect(JSON.parse(s.box[YOUTH_KEY]).dayCheck).toEqual({ date: '2027-01-07', stop: 'ill' }); cleanup(); render(<YouthPathway age={16} today="2027-01-07" storage={s} />); await screen.findByText('No practice today'); expect(screen.queryByText('Learning now')).not.toBeInTheDocument(); expect(screen.queryByText('FINISH')).not.toBeInTheDocument();
  });
  it('a record that can’t be read opens nothing', async () => { const s = disk('{broken'); render(<YouthPathway age={16} today="2027-01-07" storage={s} />); expect(await screen.findByTestId('youth-unread')).toBeInTheDocument(); expect(screen.queryByText(/Before you start|Learning now/)).not.toBeInTheDocument(); s.box[YOUTH_KEY] = JSON.stringify(record()); press('TRY AGAIN'); await screen.findByText('Before you start'); });
  it('cleared means the way back starts, not training', async () => { const s = disk(JSON.stringify(clearHead(holdHead(record(), '2027-01-07'), '2027-01-28', '2027-01-28'))); render(<YouthPathway age={16} today="2027-01-28" storage={s} />); await screen.findByTestId('head-return'); expect(screen.getByText('Light movement')).toBeInTheDocument(); press('I’VE DONE THIS STEP'); await screen.findByText(/The next one is tomorrow/); expect(screen.queryByText('1 of 6')).not.toBeInTheDocument(); });
  it('the knock button works on a rest day, and a save that fails still stops the day', async () => {
    const fail = { on: false }, s = disk(JSON.stringify(record()), fail); render(<YouthPathway age={16} today="2027-01-06" storage={s} />); fireEvent.click(await screen.findByRole('button', { name: 'I’VE HAD A KNOCK TO THE HEAD' })); fail.on = true; press('YES, SAVE THE KNOCK');
    await screen.findByTestId('head-hold'); expect(screen.getByText(/couldn’t be saved/)).toBeInTheDocument(); fail.on = false; press('SAVE IT AGAIN'); await waitFor(() => expect(JSON.parse(s.box[YOUTH_KEY]).holds).toHaveLength(1));
  });
  it('teach me: the step, what to look out for, and a good practice that is saved once a day', async () => {
    const s = disk(JSON.stringify(record())); render(<YouthPathway age={16} today="2027-01-06" storage={s} />); fireEvent.click(await screen.findByRole('button', { name: /^Lunges and split squats · step 1 of 3/ }));
    const check = within(await screen.findByRole('region', { name: 'Before you practise' })); expect(screen.queryByText('THAT WAS GOOD')).not.toBeInTheDocument(); check.getAllByRole('button', { name: 'No' }).forEach((b) => fireEvent.click(b)); await screen.findByText('THAT WAS GOOD');
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument(); press('THAT WAS GOOD'); await screen.findByText(/Saved for today/); expect(JSON.parse(s.box[YOUTH_KEY]).practices.lunge).toEqual([{ date: '2027-01-06', good: true, adult: false }]);
  });
  it('a save that fails says so and keeps the last record', async () => {
    const fail = { on: false }, s = disk(JSON.stringify(record()), fail); let was; render(<YouthPathway age={16} today="2027-01-06" storage={s} />); fireEvent.click(await screen.findByRole('button', { name: /^Lunges/ })); within(await screen.findByRole('region', { name: 'Before you practise' })).getAllByRole('button', { name: 'No' }).forEach((b) => fireEvent.click(b)); await screen.findByText('NOT YET'); was = s.box[YOUTH_KEY]; fail.on = true; press('NOT YET');
    await screen.findByText(/That didn’t save/); expect(s.box[YOUTH_KEY]).toBe(was);
  });
  it('a new plan: left out isn’t asked again, but can be put back; every choice is offered for the rest', () => {
    render(<YouthSetup age={16} today="2027-01-06" saved={record().answers} onSave={() => {}} />); press('I have read all five and none apply to me'); for (let i = 0; i < 5; i++) press('NEXT');
    expect(screen.queryByRole('group', { name: 'Pull-ups' })).not.toBeInTheDocument(); expect(screen.getByText('Left out (1)')).toBeInTheDocument();
    const group = within(screen.getByRole('group', { name: 'Lunges and split squats' })); for (const name of ['I do this well', 'Teach me', 'Use another for now', 'Leave it out']) expect(group.getByRole('button', {name, exact: true})).toBeInTheDocument(); expect(group.getByRole('button', {name:'Teach me'})).toHaveAttribute('aria-pressed','true');
  });
  it('a missing answer is named immediately on its own page, and no plan is shown', () => { render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={() => {}} />); press('NEXT'); expect(screen.getByRole('alert').textContent).toMatch(/sport/i); expect(screen.getByText('1 of 6')).toBeInTheDocument(); expect(screen.queryByRole('button',{name:'SEE MY PLAN'})).toBeNull(); });
  it('a knock given in the questions is saved with its day once it’s confirmed', async () => { const s = disk(null); render(<YouthPathway age={16} today="2027-01-20" storage={s} />); const q = await screen.findByRole('group', { name: 'Head knock' }); fireEvent.click(within(q).getByRole('button', { name: 'Yes' })); fireEvent.change(screen.getByLabelText('When was it?'), { target: { value: '2027-01-12' } });
    press('NEXT'); fireEvent.click(await screen.findByRole('button', { name: 'YES, SAVE THE KNOCK' })); await screen.findByTestId('head-hold'); expect(JSON.parse(s.box[YOUTH_KEY]).holds[0]).toMatchObject({ from: '2027-01-12', clearedOn: null }); });
  it('a plan can’t be used until it’s been read, and it says a specialist hasn’t checked it', async () => { const saved = vi.fn(); render(<YouthSetup age={16} today="2027-01-06" saved={{ ...record().answers }} onSave={saved} />); [...document.querySelectorAll('[role=group]')].forEach((g) => { const no = within(g).queryByRole('button', { name: 'No' }); if (no) fireEvent.click(no); }); for (let i = 0; i < 5; i++) press('NEXT'); press('SEE MY PLAN');
    expect(await screen.findByText(/specialist hasn’t checked these plans yet/)).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'USE THIS PLAN' })).toBeDisabled(); fireEvent.click(screen.getByLabelText(/My coach and a parent or carer have read this plan/)); press('USE THIS PLAN'); expect(saved.mock.calls[0][1].agreedOn).toBe('2027-01-06'); });
  it('no sport asks for no coach and no rounds; the check is a choice', () => { render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={() => {}} />); fireEvent.click(screen.getByRole('button', { name: 'No club or sport right now' })); expect(screen.queryByText(/My coach agrees/)).not.toBeInTheDocument(); fireEvent.click(screen.getByLabelText(/A parent or carer knows/)); press('I have read all five and none apply to me'); fireEvent.click(within(screen.getByRole('group',{name:'Head knock'})).getByRole('button',{name:'No'})); press('NEXT'); expect(screen.queryByText('Rounds in your fights')).not.toBeInTheDocument(); press('Choose a check'); fireEvent.click(screen.getByRole('button', { name: '3 × 3 min, 1 min rest' })); expect(screen.getByText(/^11 min in all/)).toBeInTheDocument(); });
  it('the all-five health shortcut cannot overwrite an affirmative answer, and selected choices are explicit',()=>{
    render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={()=>{}}/>);
    press('No club or sport right now');fireEvent.click(screen.getByLabelText(/A parent or carer knows/));
    const first=within(screen.getByRole('group',{name:HEALTH[0].ask}));fireEvent.click(first.getByRole('button',{name:'Yes'}));
    const shortcut=screen.getByRole('button',{name:'I have read all five and none apply to me'});expect(shortcut).toBeDisabled();expect(first.getByRole('button',{name:'Yes'})).toHaveAttribute('aria-pressed','true');expect(first.getByRole('button',{name:'Yes'}).textContent).toContain('✓');expect(first.getByRole('button',{name:'Yes'})).toHaveStyle({backgroundColor:'#9AC6D4',color:'#0C0D10'});
    fireEvent.click(within(screen.getByRole('group',{name:'Head knock'})).getByRole('button',{name:'No'}));press('NEXT');expect(screen.getByRole('alert')).toBeInTheDocument();expect(first.getByRole('button',{name:'Yes'})).toHaveAttribute('aria-pressed','true');
    fireEvent.click(first.getByRole('button',{name:'No'}));expect(shortcut).not.toBeDisabled();fireEvent.click(shortcut);
    for(const q of HEALTH)expect(within(screen.getByRole('group',{name:q.ask})).getByRole('button',{name:'No'})).toHaveAttribute('aria-pressed','true');
    press('NEXT');expect(screen.getByText('2 of 6')).toBeInTheDocument();
  });
  it('no-kit and conservative unanswered movements form a short honest route; zero works and unconfirmed kit stops locally',()=>{
    const save=vi.fn();render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={save}/>);
    press('No club or sport right now');fireEvent.click(screen.getByLabelText(/A parent or carer knows/));press('I have read all five and none apply to me');fireEvent.click(within(screen.getByRole('group',{name:'Head knock'})).getByRole('button',{name:'No'}));press('NEXT');press('NEXT');
    for(const d of ['Tuesday','Saturday'])fireEvent.click(within(screen.getByRole('group',{name:d+' extra time'})).getByRole('button',{name:'20 min'}));
    fireEvent.click(within(screen.getByRole('group',{name:'Mornings'})).getByRole('button',{name:'No'}));fireEvent.click(within(screen.getByRole('group',{name:'Focus'})).getByRole('button',{name:'A bit of everything'}));press('NEXT');
    fireEvent.click(within(screen.getByRole('group',{name:'Space'})).getAllByRole('button')[0]);fireEvent.click(within(screen.getByRole('group',{name:'Safe place to run'})).getByRole('button',{name:'No'}));
    press('NEXT');expect(screen.getByRole('alert').textContent).toMatch(/choose no equipment/i);expect(screen.getByText('4 of 6')).toBeInTheDocument();press('Choose equipment');fireEvent.click(screen.getByLabelText('Dumbbells'));press('NEXT');expect(screen.getByText('5 of 6')).toBeInTheDocument();press('BACK');
    press('No equipment');expect(screen.getByRole('button',{name:'No equipment'})).toHaveAttribute('aria-pressed','true');press('NEXT');
    fireEvent.click(within(screen.getByRole('group',{name:'Keep my own runs'})).getByRole('button',{name:'No'}));fireEvent.click(within(screen.getByRole('group',{name:'Running'})).getByRole('button',{name:'Use another for now'}));press('NEXT');
    press('Use simpler options for unanswered movements');fireEvent.change(screen.getByLabelText('Good push-ups in a row, from your toes'),{target:{value:'0'}});press('SEE MY PLAN');
    expect(screen.getByText('Your first week is ready to review')).toBeInTheDocument();expect(screen.getByRole('button',{name:'USE THIS PLAN'})).toBeDisabled();fireEvent.click(screen.getByLabelText(/A parent or carer has read this plan/));press('USE THIS PLAN');
    expect(save.mock.calls[0][0]).toMatchObject({kit:[],kitConfirmed:true,pushups:0,moves:{running:'other',pushup:'other',lunge:'other',landing:'other'}});
  });
  it('sport duration can be cleared without defaulting back to 60; invalid stays on the sport page',()=>{
    render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={()=>{}}/>);press('Boxing, kickboxing, Muay Thai, K1 or MMA');fireEvent.click(screen.getByLabelText(/My coach agrees/));fireEvent.click(screen.getByLabelText(/A parent or carer knows/));press('I have read all five and none apply to me');fireEvent.click(within(screen.getByRole('group',{name:'Head knock'})).getByRole('button',{name:'No'}));press('NEXT');
    const group=screen.getByRole('group',{name:'Tuesday fight training'});fireEvent.click(within(group).getByRole('button',{name:'Hard'}));const input=within(group.parentElement).getByLabelText('Minutes');expect(input).toHaveValue(null);press('NEXT');expect(screen.getByRole('alert').textContent).toMatch(/15 to 240/);fireEvent.click(within(screen.getByRole('group',{name:'Tuesday session duration'})).getByRole('button',{name:'60',exact:true}));expect(input).toHaveValue(60);
    fireEvent.change(input,{target:{value:'6'}});expect(input).toHaveValue(6);fireEvent.change(input,{target:{value:''}});expect(input).toHaveValue(null);press('NEXT');expect(screen.getByRole('alert').textContent).toMatch(/15 to 240/);expect(screen.getByText('2 of 6')).toBeInTheDocument();
    fireEvent.change(input,{target:{value:'9'}});expect(input).toHaveValue(9);fireEvent.change(input,{target:{value:'90'}});expect(input).toHaveValue(90);expect(input).not.toHaveAttribute('aria-invalid');
  });
  it('existing runs discard stale recent-run details and clearing/re-adding an own run starts at not sure',()=>{
    const saved={...record().answers,ownRuns:Object.fromEntries(WEEKDAYS.map(d=>[d,d==='wed'?40:0])),ownRunEffort:{wed:'easy'},run:{known:true,km:5,minutes:30,felt:'easy',perWeek:3,weekKm:15,longestKm:6,weeks:8}};
    const onSave=vi.fn();render(<YouthSetup age={16} today="2027-01-06" saved={saved} onSave={onSave}/>);press('I have read all five and none apply to me');for(let i=0;i<4;i++)press('NEXT');
    const minutes=screen.getByLabelText('Wednesday, minutes');expect(minutes).toHaveValue(40);fireEvent.change(minutes,{target:{value:''}});fireEvent.change(minutes,{target:{value:'40'}});
    const effort=within(screen.getByRole('group',{name:'Wednesday run'}));expect(effort.getByRole('button',{name:'Not sure'})).toHaveAttribute('aria-pressed','true');expect(effort.getByRole('button',{name:'Easy: I could chat'})).toHaveAttribute('aria-pressed','false');
    fireEvent.click(within(screen.getByRole('group',{name:'Keep my own runs'})).getByRole('button',{name:'No'}));fireEvent.click(within(screen.getByRole('group',{name:'Keep my own runs'})).getByRole('button',{name:'Yes'}));fireEvent.change(screen.getByLabelText('Wednesday, minutes'),{target:{value:'30'}});
    expect(within(screen.getByRole('group',{name:'Wednesday run'})).getByRole('button',{name:'Not sure'})).toHaveAttribute('aria-pressed','true');
    expect(screen.queryByLabelText('How far, in kilometres?')).toBeNull();press('NEXT');press('SEE MY PLAN');expect(screen.getByRole('button',{name:'USE THIS PLAN'})).toBeDisabled();fireEvent.click(screen.getByLabelText(/My coach and a parent or carer have read this plan/));press('USE THIS PLAN');
    expect(onSave.mock.calls[0][0].run).toEqual({known:false});expect(onSave.mock.calls[0][0].ownRunEffort.wed).toBe('unsure');
  });
});

describe('who sees it', () => {
  const kept = window.storage;
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2027, 0, 6, 12)); });
  afterEach(() => { cleanup(); window.storage = kept; vi.unstubAllEnvs(); vi.useRealTimers(); localStorage.clear(); });
  async function app(age, on) { vi.stubEnv('MODE', 'native'); vi.stubEnv('VITE_FIGHTER_NATIVE_PROGRAMMES', 'true'); vi.stubEnv('VITE_FIGHTER_YOUTH_PATHWAY', on ? 'true' : 'false');
    const store = { 'o8s-migrated': 'true', 'o8s-settings': JSON.stringify({ welcome: false, v12: true, v16: true, start: '2026-12-28', colours: 'fighter', sound: false, athleteProfile: { age, experience: 'new' }, season: { booked: false, spp: true }, plans: [{ from: '2026-12-28', made: '2026-12-28', inputs: { booked: false, spp: true } }] }) };
    window.storage = createNativeStorage({ async write() {} }, store); render(<App />); await waitFor(() => expect(screen.queryByText('LOADING…')).not.toBeInTheDocument()); }
  it('off unless the build asks for it', () => { expect(youthPathwayOn({ MODE: 'native' })).toBe(false); expect(youthPathwayOn({ MODE: 'native', VITE_FIGHTER_YOUTH_PATHWAY: 'true' })).toBe(true); expect(youthPathwayOn({ MODE: 'production', DEV: false, VITE_FIGHTER_YOUTH_PATHWAY: 'true' })).toBe(false); });
  it('16 with it on: the questions, and none of the adult programme', async () => { await app(16, true); expect(await screen.findByText('1 of 6')).toBeInTheDocument(); expect(document.querySelector('[data-day-shortcut]')).toBe(null); });
  it('under 18 with it off, or 15 with it on: the adult programme stays shut and says why', async () => { await app(16, false); expect(await screen.findByText(UNDER_18_LINE)).toBeInTheDocument(); expect(document.querySelector('[data-day-shortcut]')).toBe(null); cleanup(); await app(15, true); expect(await screen.findByText(UNDER_18_LINE)).toBeInTheDocument(); });
  it('age comes before the welcome page and everything after it; under 18 there is no way to any of it', async () => {
    const fresh = () => { vi.stubEnv('MODE', 'native'); vi.stubEnv('VITE_FIGHTER_NATIVE_PROGRAMMES', 'true'); vi.stubEnv('VITE_FIGHTER_YOUTH_PATHWAY', 'true'); window.storage = createNativeStorage({ async write() {} }, { 'o8s-migrated': 'true' }); render(<App />); };
    fresh(); expect(await screen.findByTestId('age-gate')).toBeInTheDocument(); expect(screen.queryByText(/physique/i)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Your age'), { target: { value: '16' } }); press('CONTINUE'); expect(await screen.findByTestId('youth-shell')).toBeInTheDocument(); expect(document.querySelector('nav')).toBe(null); expect(screen.queryByText(/physique|calorie|photo/i)).not.toBeInTheDocument();
    cleanup(); fresh(); fireEvent.change(await screen.findByLabelText('Your age'), { target: { value: '30' } }); press('CONTINUE'); await waitFor(() => expect(screen.queryByTestId('age-gate')).not.toBeInTheDocument()); expect(screen.queryByTestId('youth-shell')).not.toBeInTheDocument();
  });
  it('a knock reported before 18 is still on after a birthday', async () => { vi.stubEnv('MODE', 'native'); vi.stubEnv('VITE_FIGHTER_NATIVE_PROGRAMMES', 'true'); vi.stubEnv('VITE_FIGHTER_YOUTH_PATHWAY', 'true');
    window.storage = createNativeStorage({ async write() {} }, { 'o8s-migrated': 'true', 'o8s-settings': JSON.stringify({ welcome: true, ageGiven: 18, sound: false }), [YOUTH_KEY]: JSON.stringify(holdHead(record(), '2027-01-02')) }); render(<App />); expect(await screen.findByTestId('kept-hold')).toBeInTheDocument(); });
  it('an adult whose saved head-injury record can’t be read is stopped before the first page; with none, nothing changes', async () => { vi.stubEnv('MODE', 'native'); vi.stubEnv('VITE_FIGHTER_NATIVE_PROGRAMMES', 'true');
    const open = (extra) => { window.storage = createNativeStorage({ async write() {} }, { 'o8s-migrated': 'true', 'o8s-settings': JSON.stringify({ welcome: true, ageGiven: 30, sound: false }), ...extra }); render(<App />); };
    open({ [YOUTH_KEY]: '{broken' }); expect((await screen.findByTestId('kept-hold')).textContent).toMatch(/can’t be read/); expect(screen.queryByTestId('welcome')).not.toBeInTheDocument(); cleanup(); open({}); await screen.findByTestId('welcome'); expect(screen.queryByTestId('kept-hold')).not.toBeInTheDocument(); });
  it('it’s on in the iPhone app’s own settings, and never in the web app', () => { const env = readFileSync('.env.native', 'utf8'); expect(env).toMatch(/^VITE_FIGHTER_YOUTH_PATHWAY=true$/m); expect(youthPathwayOn({ MODE: 'production', DEV: false, VITE_FIGHTER_YOUTH_PATHWAY: 'true' })).toBe(false); });
  it('an adult sees what they always did', async () => { await app(30, true); await waitFor(() => expect(document.querySelector('[data-day-shortcut]')).not.toBe(null)); expect(screen.queryByText(UNDER_18_LINE)).not.toBeInTheDocument(); });
});
