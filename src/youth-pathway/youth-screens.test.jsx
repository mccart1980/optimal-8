import React from 'react';
import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { YouthPathway, YouthSetup, YouthToday, youthPathwayOn, UNDER_18_LINE } from './youth-ui.jsx';
import { YOUTH_KEY, makePlan, savedYouth, emptyYouth, holdHead, clearHead, logSession } from './youth-store.js';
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
    expect(screen.getByRole('button', { name: 'SAVE NOT DONE' })).toBeDisabled();fireEvent.click(screen.getByLabelText(/I completed the whole session as written/)); fireEvent.click(within(screen.getByRole('group', { name: 'Effort' })).getByRole('button', { name: '5' })); fireEvent.click(within(screen.getByRole('group', { name: 'Pain' })).getByRole('button', { name: 'No' })); press('FINISH');
    await screen.findByText('Done for today');expect(screen.getByTestId('youth-finish-win')).toHaveTextContent('First session done.');await waitFor(()=>expect(screen.getByTestId('youth-session-result')).toHaveFocus());expect(Object.values(JSON.parse(s.box[YOUTH_KEY]).log)[0]).toMatchObject({ done: true, effort: 5, pain: false });
  });
  it.each([['none',0,'SAVE NOT DONE',false],['partial',1,'SAVE PARTIAL',false],['partial',-2,'SAVE PARTIAL',false],['all',-1,'FINISH',true]])('logs only %s reported exercises; unknown duration and backup reopen',async(mode,ticks,button,done)=>{
    const d=disk(JSON.stringify(record()));render(<YouthPathway age={16} today="2027-01-07" storage={d}/>);await screen.findByText('Before you start');allNo();
    const buttons=screen.getAllByRole('button',{name:'DONE',exact:true});expect(buttons.length).toBeGreaterThan(1);
    const n=ticks===-2?Math.ceil(buttons.length/2):ticks===-1?buttons.length:ticks;for(const b of buttons.slice(0,n))fireEvent.click(b);
    pick('Pain','No');if(done)pick('Effort','5');press(button);await waitFor(()=>expect(Object.keys(JSON.parse(d.box[YOUTH_KEY]).log)).toHaveLength(1));
    await waitFor(()=>expect(screen.getByTestId('youth-session-result')).toHaveFocus());const entry=Object.values(JSON.parse(d.box[YOUTH_KEY]).log)[0];expect(entry).toMatchObject({done,reported:mode,minutes:null});expect(entry.did).toHaveLength(n);expect(entry.planned).toHaveLength(buttons.length);expect(entry.plannedMinutes).toBeGreaterThan(0);const trained=done||mode==='partial'&&n>=Math.ceil(buttons.length/2);await screen.findByText(new RegExp('^'+(trained?1:0)+' of \\d+ extra sessions trained this week\\.$'));if(mode==='partial'){expect(screen.getByText(trained?n+' of '+buttons.length+' exercises done. That counts as training.':'That’s fine. Don’t make it up.')).toBeInTheDocument();}fireEvent.click(screen.getByText('What you’ve done ('+(trained?1:0)+' trained)',{exact:true}));if(mode==='partial'&&trained)expect(screen.getByText(/Partly completed · counts as training/)).toBeInTheDocument();
    cleanup();render(<YouthPathway age={16} today="2027-01-07" storage={d}/>);expect(await screen.findByText(done?'Done for today':mode==='partial'?'Partly completed today':'Left out today')).toBeInTheDocument();expect(screen.getByTestId('youth-session-result')).not.toHaveFocus();
  });
  it('a pain stop is saved without effort or whole completion',async()=>{
    const d=disk(JSON.stringify(record()));render(<YouthPathway age={16} today="2027-01-07" storage={d}/>);await screen.findByText('Before you start');allNo();press('DONE');pick('Pain','Yes');press('SAVE AND STOP');await waitFor(()=>expect(JSON.parse(d.box[YOUTH_KEY]).dayCheck?.stop).toBe('pain'));expect(Object.values(JSON.parse(d.box[YOUTH_KEY]).log)[0]).toMatchObject({done:false,reported:'partial',pain:true,effort:null,minutes:null});expect(await screen.findByText(/Pain recorded. Stop today/)).toBeInTheDocument();expect(screen.getByText(/^0 of \d+ extra sessions trained this week\.$/)).toBeInTheDocument();
  });
  it('a failed finish never displays or focuses a saved result; explicit retry does',async()=>{
    const fail={on:false},d=disk(JSON.stringify(record()),fail);render(<YouthPathway age={16} today="2027-01-07" storage={d}/>);await screen.findByText('Before you start');allNo();fireEvent.click(screen.getByLabelText(/I completed the whole session as written/));pick('Pain','No');pick('Effort','5');fail.on=true;press('FINISH');await screen.findByText(/That didn’t save/);expect(screen.queryByTestId('youth-session-result')).toBeNull();expect(JSON.parse(d.box[YOUTH_KEY]).log).toEqual({});fail.on=false;press('FINISH');await waitFor(()=>expect(screen.getByTestId('youth-session-result')).toHaveFocus());
  });
  it('shows one true first win, and never calls a week of credited partial work wholly done',async()=>{
    let r=record(),[first,second]=r.plan.weeks[0].sessions;
    const n=Math.ceil(first.blocks.length/2),blocks=first.blocks.slice(0,n).map((b,index)=>({index,name:b.name,target:b.target}));expect(n).toBeLessThan(first.blocks.length);
    r=logSession(r,first,{done:false,whole:false,reportedBlocks:blocks,effort:5,pain:false});
    r=logSession(r,second,{done:true,whole:true,reportedBlocks:[],effort:5,pain:false});
    const d=disk(JSON.stringify(r));render(<YouthPathway age={16} today={second.date} storage={d}/>);const win=await screen.findByTestId('youth-finish-win');expect(win).toHaveTextContent('All 2 extra sessions trained this week.');expect(screen.queryByText('All 2 extra sessions done this week.')).toBeNull();expect(JSON.parse(d.box[YOUTH_KEY]).log).toEqual(r.log);
  });
  it('same-day other plan history prevents a misleading first-session win',async()=>{
    let r=record(),session=r.plan.weeks[0].sessions[0];r=logSession(r,session,{done:true,whole:true,reportedBlocks:[],effort:5,pain:false});r={...r,log:{...r.log,other:{...r.log[session.id]}}};const d=disk(JSON.stringify(r));render(<YouthPathway age={16} today={session.date} storage={d}/>);await screen.findByText('Done for today');expect(screen.queryByText('First session done.')).toBeNull();expect(JSON.parse(d.box[YOUTH_KEY]).log).toEqual(r.log);
  });
  it('legacy completed entry is displayed as trained without rewriting prior records',async()=>{
    const r=record(),session=r.plan.weeks[0].sessions.find(s=>s.date==='2027-01-07'),legacy=logSession(r,session,{done:true,effort:5,pain:false}),d=disk(JSON.stringify(legacy));render(<YouthPathway age={16} today="2027-01-07" storage={d}/>);await screen.findByText('Done for today');expect(screen.getByText(/^1 of \d+ extra sessions trained this week\.$/)).toBeInTheDocument();fireEvent.click(screen.getByText('What you’ve done (1 trained)',{exact:true}));expect(screen.getByText(session.minutes+' min · effort 5')).toBeInTheDocument();expect(JSON.parse(d.box[YOUTH_KEY]).log).toEqual(legacy.log);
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
  const pick=(name,value)=>fireEvent.click(within(screen.getByRole('group',{name,exact:true})).getByRole('button',{name:value,exact:true}));
  const noHealth=()=>{for(const q of HEALTH)pick(q.ask,'No');pick('Head knock','No');};
  const toKit=()=>{pick('Sport','No club or sport right now');press('NEXT');pick('Keep my own runs','No');press('NEXT');pick('Focus','A bit of everything');pick('Extra training days','Tuesday');pick('Extra training days','Saturday');pick('Usual extra duration','20 min');press('NEXT');};
  const chooseNoKit=()=>{fireEvent.click(within(screen.getByRole('group',{name:'Space'})).getAllByRole('button')[0]);pick('Safe place to run','No');press('No equipment');press('NEXT');};
  const toHealth=()=>{toKit();chooseNoKit();press('Use simpler options for unanswered movements');expect(screen.queryByRole('group',{name:'Good push-ups'})).toBeNull();press('NEXT');};
  it('a new plan: left out is not asked again but can be put back, and other choices remain available',()=>{
    render(<YouthSetup age={16} today="2027-01-06" saved={record().answers} onSave={()=>{}}/>);for(let i=0;i<4;i++)press('NEXT');
    expect(screen.queryByRole('group',{name:'Pull-ups'})).not.toBeInTheDocument();expect(screen.getByText('Left out (1)')).toBeInTheDocument();
    const g=within(screen.getByRole('group',{name:'Lunges and split squats'}));for(const name of ['I do this well','Teach me','Use another for now','Leave it out'])expect(g.getByRole('button',{name,exact:true})).toBeInTheDocument();
    expect(g.getByRole('button',{name:'Teach me'})).toHaveAttribute('aria-pressed','true');
  });
  it('no extra day asks locally, adds an actual suggested twenty-minute day, and never advances until it fits',()=>{
    render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={()=>{}}/>);pick('Sport','No club or sport right now');press('NEXT');pick('Keep my own runs','No');press('NEXT');press('NEXT');
    const alert=screen.getByRole('alert');expect(alert).toHaveTextContent(/Choose at least one day/);expect(screen.getByText('3 of 6')).toBeInTheDocument();const add=within(alert).getAllByRole('button',{name:/^Add .*20 min/})[0];fireEvent.click(add);expect(within(screen.getByRole('group',{name:'Usual extra duration'})).getByRole('button',{name:'20 min'})).toHaveAttribute('aria-pressed','true');press('NEXT');expect(screen.getByText('4 of 6')).toBeInTheDocument();
  });
  it('names missing sport on its own page',()=>{
    render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={()=>{}}/>);press('NEXT');expect(screen.getByRole('alert').textContent).toMatch(/sport/i);expect(screen.getByText('1 of 6')).toBeInTheDocument();
  });
  it('a confirmed head knock stops the fresh route before any plan is available',async()=>{
    const s=disk(null);render(<YouthPathway age={16} today="2027-01-20" storage={s}/>);await screen.findByRole('group',{name:'Sport'});toHealth();pick('Head knock','Yes');fireEvent.change(screen.getByLabelText('When was it?'),{target:{value:'2027-01-12'}});press('SEE MY PLAN');expect(screen.queryByRole('button',{name:'SEE MY PLAN'})).toBeNull();fireEvent.click(await screen.findByRole('button',{name:'YES, SAVE THE KNOCK'}));await screen.findByTestId('head-hold');expect(JSON.parse(s.box[YOUTH_KEY]).holds[0]).toMatchObject({from:'2027-01-12',clearedOn:null});
  });
  it('a preview cannot save without separate coach and parent approvals; specialist warning stays',async()=>{
    const save=vi.fn();render(<YouthSetup age={16} today="2027-01-06" saved={record().answers} onSave={save}/>);for(let i=0;i<5;i++)press('NEXT');noHealth();press('SEE MY PLAN');
    expect(await screen.findByText(/specialist hasn’t checked these plans yet/)).toBeInTheDocument();const use=screen.getByRole('button',{name:'USE THIS PLAN'});expect(use).toBeDisabled();expect(screen.getByText('Tick the boxes above once you have read it together.')).toBeInTheDocument();fireEvent.click(screen.getByLabelText(/A parent or carer has read this plan/));expect(use).toBeDisabled();expect(save).not.toHaveBeenCalled();fireEvent.click(screen.getByLabelText(/My coach has read this plan/));expect(use).toBeEnabled();press('USE THIS PLAN');expect(save.mock.calls[0][0]).toMatchObject({parentKnows:true,coachAgrees:true});expect(save.mock.calls[0][1].agreedOn).toBe('2027-01-06');
  });
  it('the no-club route has no coach or rounds; a fitness check stays optional',()=>{
    render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={()=>{}}/>);toKit();chooseNoKit();expect(screen.queryByText('Your actual fight rounds')).not.toBeInTheDocument();fireEvent.click(screen.getByText('Other training details (optional)'));pick('Fitness check','3 × 3 min, 1 min rest');expect(screen.getByText(/^11 min in all/)).toBeInTheDocument();
  });
  it('each safety answer is explicit, a YES is not masked, and a local hold stops preview',()=>{
    const save=vi.fn();render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={save}/>);toHealth();
    expect(screen.queryByRole('button',{name:/none apply/i})).toBeNull();for(const q of HEALTH)pick(q.ask,'No');pick(HEALTH[0].ask,'Yes');pick('Head knock','No');
    const yes=within(screen.getByRole('group',{name:HEALTH[0].ask})).getByRole('button',{name:'Yes'});expect(yes).toHaveAttribute('aria-pressed','true');expect(yes.textContent).toContain('✓');expect(yes).toHaveStyle({backgroundColor:'#9AC6D4',color:'#0C0D10'});
    press('SEE MY PLAN');expect(screen.getByRole('alert')).toBeInTheDocument();expect(screen.queryByRole('button',{name:'USE THIS PLAN'})).toBeNull();expect(save).not.toHaveBeenCalled();
  });
  it('a kit choice is explicit, no-kit zero and simpler movement route are honest',()=>{
    const save=vi.fn();render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={save}/>);toKit();
    fireEvent.click(within(screen.getByRole('group',{name:'Space'})).getAllByRole('button')[0]);pick('Safe place to run','No');press('NEXT');expect(screen.getByRole('alert').textContent).toMatch(/choose no equipment/i);expect(screen.getByText('4 of 6')).toBeInTheDocument();
    press('Choose equipment');fireEvent.click(screen.getByLabelText('Dumbbells'));press('NEXT');expect(screen.getByText('5 of 6')).toBeInTheDocument();press('BACK');press('No equipment');press('NEXT');expect(screen.getByRole('group',{name:'Running'})).toBeInTheDocument();expect(screen.queryByRole('group',{name:'Good push-ups'})).toBeNull();press('Use simpler options for unanswered movements');pick('Push-ups from the toes','I do this well');expect(within(screen.getByRole('group',{name:'Good push-ups'})).getByRole('button',{name:'0',exact:true})).toHaveAttribute('aria-pressed','false');press('NEXT');expect(screen.getByRole('alert')).toHaveTextContent(/Tap how many good push-ups/);pick('Good push-ups','0');press('NEXT');noHealth();press('SEE MY PLAN');
    expect(screen.getByRole('heading',{name:'Your first week'})).toBeInTheDocument();expect(screen.getByRole('button',{name:'USE THIS PLAN'})).toBeDisabled();fireEvent.click(screen.getByLabelText(/A parent or carer has read this plan/));press('USE THIS PLAN');expect(save.mock.calls[0][0]).toMatchObject({kit:[],kitConfirmed:true,pushups:0,moves:{running:'other',pushup:'yes',lunge:'other',landing:'other'}});
  });
  it('sport effort alone cannot fabricate minutes; per-day entry clears, types and retains 90',()=>{
    render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={()=>{}}/>);pick('Sport','Boxing, kickboxing, Muay Thai, K1 or MMA');press('NEXT');pick('Sport days','Tuesday');expect(within(screen.getByRole('group',{name:'Tuesday fight training'})).getByRole('button',{name:'Not sure'})).toHaveAttribute('aria-pressed','false');press('NEXT');expect(screen.getByRole('alert')).toHaveTextContent(/how hard/);pick('Tuesday fight training','Hard');press('Different on some days');const input=screen.getByLabelText('Tuesday sport minutes');expect(input).toHaveValue(null);press('NEXT');expect(screen.getByRole('alert').textContent).toMatch(/15 to 240/);
    pick('Usual sport duration','60');expect(input).toHaveValue(60);fireEvent.change(input,{target:{value:'6'}});expect(input).toHaveValue(6);fireEvent.change(input,{target:{value:''}});expect(input).toHaveValue(null);press('NEXT');expect(screen.getByRole('alert').textContent).toMatch(/15 to 240/);
    fireEvent.change(input,{target:{value:'9'}});expect(input).toHaveValue(9);fireEvent.change(input,{target:{value:'90'}});expect(input).toHaveValue(90);expect(input).not.toHaveAttribute('aria-invalid');
    pick('Schedule','Same days');pick('Fight round format','3 × 3 min');pick('Keep my own runs','No');press('NEXT');expect(screen.getByText('3 of 6')).toBeInTheDocument();
  });
  it('morning availability is explicit only for overlapping days; a real No gives useful free-day guidance',()=>{
    render(<YouthSetup age={16} today="2027-01-06" saved={null} onSave={()=>{}}/>);pick('Sport','Boxing, kickboxing, Muay Thai, K1 or MMA');press('NEXT');pick('Sport days','Tuesday');pick('Tuesday fight training','Medium');pick('Usual sport duration','90');pick('Schedule','Same days');pick('Fight round format','3 × 3 min');pick('Keep my own runs','No');press('NEXT');pick('Extra training days','Tuesday');pick('Usual extra duration','20 min');
    const g=within(screen.getByRole('group',{name:'Mornings'}));expect(g.getByRole('button',{name:'No'})).toHaveAttribute('aria-pressed','false');expect(g.getByRole('button',{name:'Yes'})).toHaveAttribute('aria-pressed','false');press('NEXT');expect(screen.getByRole('alert')).toHaveTextContent(/morning/);pick('Mornings','No');expect(screen.queryByText(/Otherwise keep your answers/)).toBeNull();press('NEXT');expect(screen.getByRole('alert')).toHaveTextContent(/Extra training doesn’t fit/);const add=within(screen.getByRole('alert')).getAllByRole('button',{name:/^Add /})[0];expect(add.textContent).toMatch(/20 min/);fireEvent.click(add);expect(g.getByRole('button',{name:'No'})).toHaveAttribute('aria-pressed','true');press('NEXT');expect(screen.getByText('4 of 6')).toBeInTheDocument();
  });
  it('clearing and re-adding own runs resets stale intensity and recent-run pace',()=>{
    const saved={...record().answers,ownRuns:Object.fromEntries(WEEKDAYS.map(d=>[d,d==='wed'?40:0])),ownRunEffort:{wed:'easy'},run:{known:true,km:5,minutes:30,felt:'easy',perWeek:3,weekKm:15,longestKm:6,weeks:8}};
    const onSave=vi.fn();render(<YouthSetup age={16} today="2027-01-06" saved={saved} onSave={onSave}/>);press('NEXT');const minutes=screen.getByLabelText('Wednesday, minutes');expect(minutes).toHaveValue(40);fireEvent.change(minutes,{target:{value:''}});fireEvent.change(minutes,{target:{value:'40'}});expect(within(screen.getByRole('group',{name:'Wednesday run'})).getByRole('button',{name:'Not sure'})).toHaveAttribute('aria-pressed','true');
    pick('Keep my own runs','No');pick('Keep my own runs','Yes');fireEvent.change(screen.getByLabelText('Wednesday, minutes'),{target:{value:'30'}});expect(within(screen.getByRole('group',{name:'Wednesday run'})).getByRole('button',{name:'Not sure'})).toHaveAttribute('aria-pressed','true');for(let i=0;i<4;i++)press('NEXT');noHealth();press('SEE MY PLAN');fireEvent.click(screen.getByLabelText(/A parent or carer has read this plan/));fireEvent.click(screen.getByLabelText(/My coach has read this plan/));press('USE THIS PLAN');expect(onSave.mock.calls[0][0].run).toEqual({known:false});expect(onSave.mock.calls[0][0].ownRunEffort.wed).toBe('unsure');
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
