import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {CoachModePanel} from './coach-mode-ui.jsx';
import {NativePrivacyPanel} from './native-privacy.jsx';
import {YouthShell} from './youth-pathway/youth-shell.jsx';
afterEach(cleanup);

const team={id:'fictional-team',name:'Fictional team'};
const athlete={athlete:'fictional-athlete',alias:'Synthetic alias',assignments:[],completion:[]};
const basic=()=>({
 coachTeams:vi.fn(async()=>({coaching:[team],athlete:[]})),
 coachAssignments:vi.fn(async()=>({assignments:[]})),
 coachPlans:vi.fn(async()=>({plans:[]}))
});

it('joining consents to roster and proposals only, never automatic workout or food sharing',async()=>{
 const c={...basic(),coachAccept:vi.fn(async()=>({team:team.id}))};
 render(<CoachModePanel controller={c} account={{id:'fictional-athlete'}}/>);
 await waitFor(()=>expect(screen.getByRole('button',{name:'REFRESH ACCESS'})).not.toBeDisabled());
 const box=screen.getByRole('checkbox',{name:/join this team's roster/});
 expect(box.labels[0].textContent).toMatch(/Workout reports and results are shared only when I choose each time/);
 expect(box.labels[0].textContent).toMatch(/Food targets need separate permission/);
 expect(box.labels[0].textContent).toMatch(/individual sets, health data, notes and photos stay private/);
 fireEvent.change(screen.getByLabelText('Private invitation code'),{target:{value:'synthetic-token'}});
 expect(screen.getByRole('button',{name:'ACCEPT INVITATION'})).toBeDisabled();
 expect(c.coachAccept).not.toHaveBeenCalled();
 fireEvent.click(box);
 fireEvent.click(screen.getByRole('button',{name:'ACCEPT INVITATION'}));
 await waitFor(()=>expect(c.coachAccept).toHaveBeenCalledWith({invitation:'synthetic-token',consent:true}));
});

it('a visible coaching view removes shared data after a bounded recheck refuses access',async()=>{
 const c={...basic(),coachRoster:vi.fn().mockResolvedValueOnce({members:[athlete]}).mockRejectedValue(new Error('Membership unavailable'))};
 render(<CoachModePanel controller={c} account={{id:'fictional-coach'}} initialMode="coach" freshness={{recheck:100,timeout:100,hard:400,tick:20}}/>);
 fireEvent.click(await screen.findByRole('button',{name:team.name}));
 expect(await screen.findByText(athlete.alias)).toBeTruthy();
 await waitFor(()=>expect(c.coachRoster).toHaveBeenCalledTimes(2));
 await waitFor(()=>expect(screen.queryByText(athlete.alias)).toBeNull());
 expect(screen.getByRole('button',{name:'CHECK AGAIN'})).toBeTruthy();
});

it('a stalled access recheck hides the old roster and ignores a late response',async()=>{
 let finish;
 const c={...basic(),coachRoster:vi.fn().mockResolvedValueOnce({members:[athlete]}).mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;})).mockRejectedValue(new Error('Unexpected retry'))};
 render(<CoachModePanel controller={c} account={{id:'fictional-coach'}} initialMode="coach" freshness={{recheck:100,timeout:80,hard:400,tick:20}}/>);
 fireEvent.click(await screen.findByRole('button',{name:team.name}));
 expect(await screen.findByText(athlete.alias)).toBeTruthy();
 await waitFor(()=>expect(c.coachRoster).toHaveBeenCalledTimes(2));
 await waitFor(()=>expect(screen.queryByText(athlete.alias)).toBeNull());
 expect(finish).toBeTypeOf('function');
 await act(async()=>{finish({members:[athlete]});await new Promise(r=>setTimeout(r,100));});
 expect(c.coachRoster).toHaveBeenCalledTimes(2);
 expect(screen.queryByText(athlete.alias)).toBeNull();
 expect(screen.getByRole('button',{name:'CHECK AGAIN'})).toBeTruthy();
});

it('privacy distinguishes Apple Health reading, private workout measurements and optional Watch Fitness writes',()=>{
 render(<NativePrivacyPanel accountConfigured={false}/>);
 const copy=screen.getByTestId('native-privacy-panel').textContent;
 expect(copy).toMatch(/Viewing your Apple Health readings is optional and read-only/);
 expect(copy).toMatch(/workout measurements may be saved privately/);
 expect(copy).toMatch(/separately choose to save a completed, linked Apple Watch workout to Apple Fitness/);
 expect(copy).toMatch(/off by default and unavailable in the test app/);
 expect(copy).toMatch(/Apple controls Fitness ring credit/);
 expect(copy).toMatch(/No account service is connected/);
});

it('youth backup entry warns about private content without opening adult records or a coach link',async()=>{
 const onBackup=vi.fn(async()=> 'downloaded');
 render(<YouthShell age={15} open={false} today="2027-01-02" onBackup={onBackup} onRestore={vi.fn()} onWrongAge={vi.fn()}/>);
 fireEvent.click(screen.getByText('Backup and age'));
 expect(screen.getByText(/A backup can contain private information, including a saved head-injury record/)).toBeTruthy();
 expect(screen.queryByTestId('coach-mode-panel')).toBeNull();
 expect(onBackup).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'SAVE A BACKUP'}));
 expect(await screen.findByText('Backup saved.')).toBeTruthy();
 expect(onBackup).toHaveBeenCalledTimes(1);
});

it('hard access lease hides a roster even before a slow request times out, and its late answer cannot restore it',async()=>{
 let finish;
 const c={...basic(),coachRoster:vi.fn().mockResolvedValueOnce({members:[athlete]}).mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;})).mockRejectedValue(new Error('Unexpected retry'))};
 render(<CoachModePanel controller={c} account={{id:'fictional-coach'}} initialMode="coach" freshness={{recheck:160,timeout:700,hard:360,tick:20}}/>);
 fireEvent.click(await screen.findByRole('button',{name:team.name}));
 expect(await screen.findByText(athlete.alias)).toBeTruthy();
 await waitFor(()=>expect(c.coachRoster).toHaveBeenCalledTimes(2));
 await waitFor(()=>expect(screen.queryByText(athlete.alias)).toBeNull());
 expect(screen.getByRole('button',{name:'CHECK AGAIN'})).toBeTruthy();
 await act(async()=>{finish({members:[athlete]});await new Promise(r=>setTimeout(r,80));});
 expect(c.coachRoster).toHaveBeenCalledTimes(2);
 expect(screen.queryByText(athlete.alias)).toBeNull();
});

it('a fresh team check expires the child progress projection even when roster identity has not changed',async()=>{
 let shared=true;
 const progress=()=>({weeks:[],today:'2027-01-01',members:shared?[{athlete:athlete.athlete,alias:athlete.alias,weeks:[],flags:[]}]:[]});
 const c={...basic(),coachRoster:vi.fn(async()=>({members:[athlete]})),coachRosterProgress:vi.fn(async()=>progress())};
 render(<CoachModePanel controller={c} account={{id:'fictional-coach'}} initialMode="coach" freshness={{recheck:350,timeout:150,hard:900,tick:20}}/>);
 fireEvent.click(await screen.findByRole('button',{name:team.name}));
 fireEvent.click(await screen.findByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'}));
 expect(await screen.findByRole('article',{name:'Progress for '+athlete.alias})).toBeTruthy();
 shared=false;
 await waitFor(()=>expect(c.coachRoster).toHaveBeenCalledTimes(2),{timeout:1500});
 await waitFor(()=>expect(screen.queryByRole('article',{name:'Progress for '+athlete.alias})).toBeNull());
 expect(screen.getByRole('button',{name:'SHOW FOUR-WEEK PROGRESS'})).toBeTruthy();
 expect(screen.getByText(athlete.alias)).toBeTruthy(); // membership is still authorised
});

it('a late old-team response cannot repaint another authorised team',async()=>{
 let finish,first=0;
 const other={id:'other-fictional-team',name:'Other fictional team'},member={athlete:'other-fictional-athlete',alias:'Other synthetic alias',assignments:[],completion:[]};
 const c={...basic(),coachTeams:vi.fn(async()=>({coaching:[team,other],athlete:[]})),coachRoster:vi.fn(id=>id===team.id?(++first===1?Promise.resolve({members:[athlete]}):new Promise(resolve=>{finish=resolve;})):Promise.resolve({members:[member]}))};
 render(<CoachModePanel controller={c} account={{id:'fictional-coach'}} initialMode="coach" freshness={{recheck:220,timeout:400,hard:900,tick:20}}/>);
 fireEvent.click(await screen.findByRole('button',{name:team.name}));
 expect(await screen.findByText(athlete.alias)).toBeTruthy();
 await waitFor(()=>expect(finish).toBeTypeOf('function'));
 fireEvent.click(screen.getByRole('button',{name:other.name}));
 expect(await screen.findByText(member.alias)).toBeTruthy();
 await act(async()=>{finish({members:[athlete]});await new Promise(r=>setTimeout(r,50));});
 expect(screen.queryByText(athlete.alias)).toBeNull();
 expect(screen.getByText(member.alias)).toBeTruthy();
});

it('backgrounding and unmount invalidate the old lease before any outstanding reply',async()=>{
 let finish,visibility='visible';
 const get=vi.spyOn(document,'visibilityState','get').mockImplementation(()=>visibility);
 const c={...basic(),coachRoster:vi.fn().mockResolvedValueOnce({members:[athlete]}).mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;})).mockRejectedValue(new Error('Unexpected retry'))};
 try{
  const app=render(<CoachModePanel controller={c} account={{id:'fictional-coach'}} initialMode="coach" freshness={{recheck:220,timeout:500,hard:900,tick:20}}/>);
  fireEvent.click(await screen.findByRole('button',{name:team.name}));
  expect(await screen.findByText(athlete.alias)).toBeTruthy();
  await waitFor(()=>expect(finish).toBeTypeOf('function'));
  visibility='hidden';fireEvent(document,new Event('visibilitychange'));
  expect(screen.queryByText(athlete.alias)).toBeNull();
  app.unmount();
  await act(async()=>{finish({members:[athlete]});await new Promise(r=>setTimeout(r,50));});
  expect(screen.queryByText(athlete.alias)).toBeNull();
  expect(c.coachRoster).toHaveBeenCalledTimes(2);
 }finally{get.mockRestore();}
});
