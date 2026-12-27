import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import {AdaptiveProgressPanel} from './adaptive-athlete-ui.jsx';
afterEach(cleanup);
it('shares only a durable completed matching record after explicit confirmation and removes the control after revocation',async()=>{
 const coachSource={assignment:'assignment-one'},plan={id:'local',version:1,coachSource};
 const record={id:'session-one',date:'2026-12-28',status:'completed',plan,dose:{actualDose:'normal'},sets:{a:{completed:true,weight:30}},notes:'private'};
 const ledger={plans:[plan],sessions:{a:record}},controller={coachLocalAvailable:true,coachShareLocalCompletion:vi.fn(async()=>({saved:true}))};
 const {rerender}=render(<AdaptiveProgressPanel ledger={ledger} today="2026-12-28" coachController={controller}/>);
 fireEvent.click(screen.getByRole('button',{name:'SHARE COMPLETION WITH COACH'}));expect(controller.coachShareLocalCompletion).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'CONFIRM SHARE COMPLETION'}));await waitFor(()=>expect(controller.coachShareLocalCompletion).toHaveBeenCalledWith({assignmentId:'assignment-one',sessionId:'session-one',confirmed:true}));
 expect(await screen.findByText('Completion shared.')).toBeTruthy();
 rerender(<AdaptiveProgressPanel ledger={{...ledger,plans:[{...plan,coachEndedFrom:'2026-12-28'}]}} today="2026-12-28" coachController={controller}/>);
 expect(screen.queryByRole('button',{name:'SHARE COMPLETION WITH COACH'})).toBeNull();
});
