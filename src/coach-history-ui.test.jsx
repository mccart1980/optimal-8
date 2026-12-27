import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {CoachHistoryPanel} from './coach-history-ui.jsx';
afterEach(cleanup);
it('shows meaningful change details without exposing a former coach identity and reads older entries',async()=>{
 const record={id:'a',relationship:'scope',team:null,role:'coach',action:'assignment-proposed',at:Date.parse('2026-12-28T12:00:00Z'),detail:{ref:'plan-v1',priority:'strength',effective:'2026-12-28',days:['mon','thu'],minutes:45,sessionCount:24}};
 const controller={coachHistoryMine:vi.fn().mockResolvedValueOnce({entries:[record],nextCursor:'a'}).mockResolvedValueOnce({entries:[{...record,id:'b',action:'membership-accepted',detail:{},role:'athlete'}],nextCursor:null})};
 render(<CoachHistoryPanel controller={controller}/>);
 expect(controller.coachHistoryMine).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'VIEW CHANGE HISTORY'}));
 expect(await screen.findByText('Proposed programme')).toBeTruthy();
 expect(screen.getByText(/Former team/)).toBeTruthy();
 expect(screen.getByText(/strength.*Monday, Thursday.*24 visits/)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'LOAD EARLIER CHANGES'}));
 expect(await screen.findByText('Connected to team')).toBeTruthy();
 expect(controller.coachHistoryMine).toHaveBeenLastCalledWith('a');
 fireEvent.click(screen.getByRole('button',{name:'HIDE HISTORY'}));
 expect(screen.queryByText('Proposed programme')).toBeNull();
});
it('uses only team-scoped history on coach view and clears data when the athlete changes',async()=>{
 const controller={coachHistoryMember:vi.fn().mockResolvedValue({entries:[{id:'a',team:'Team A',role:'athlete',action:'membership-accepted',at:1}],nextCursor:null})};
 const {rerender}=render(<CoachHistoryPanel controller={controller} team="a" athlete="one"/>);
 fireEvent.click(screen.getByRole('button',{name:'VIEW CHANGE HISTORY'}));
 expect(await screen.findByText('Connected to team')).toBeTruthy();
 expect(controller.coachHistoryMember).toHaveBeenCalledWith({team:'a',athlete:'one',cursor:null});
 rerender(<CoachHistoryPanel controller={controller} team="a" athlete="two"/>);
 await waitFor(()=>expect(screen.queryByText('Connected to team')).toBeNull());
});
