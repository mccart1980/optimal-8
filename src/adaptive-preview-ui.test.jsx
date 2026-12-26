import React from 'react';
import {describe,it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import {AdaptivePreviewPanel} from './adaptive-preview-ui.jsx';
afterEach(cleanup);
describe('synthetic adaptive setup to actual workout preview',()=>{
 it('shows the chosen weekdays, exercises, rest and recovery weeks without applying anything',()=>{
  render(<AdaptivePreviewPanel startDate="2026-12-28"/>);
  fireEvent.click(screen.getByRole('button',{name:'Thursday'}));
  fireEvent.click(screen.getByRole('button',{name:'Wednesday'}));
  fireEvent.change(screen.getByLabelText('Time per gym visit'),{target:{value:'30'}});
  fireEvent.change(screen.getByLabelText('Main training priority'),{target:{value:'engine'}});
  fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY WEEK'}));
  const plan=screen.getByRole('region',{name:'Generated 12-week training plan'});
  expect(within(plan).getAllByRole('article')).toHaveLength(2);
  expect(within(plan).getByText(/Mon,? 28 Dec/)).toBeTruthy();
  expect(within(plan).getByText(/Wed,? 30 Dec/)).toBeTruthy();
  fireEvent.click(within(plan).getAllByRole('button',{name:'View workout'})[0]);
  expect(within(plan).getByText(/Warm up/)).toBeTruthy();
  expect(within(plan).getAllByText(/sets ·/).length).toBeGreaterThan(0);
  fireEvent.change(within(plan).getByLabelText('Preview week'),{target:{value:'4'}});
  expect(within(plan).getByText(/Mon,? 18 Jan/)).toBeTruthy();
  expect(within(plan).queryByText(/Higher training demand/)).toBeNull();
  expect(within(plan).getByText(/existing programme.*unchanged/)).toBeTruthy();
 });
 it('requires a Monday; edited inputs invalidate the old preview',()=>{
  render(<AdaptivePreviewPanel startDate="2026-12-29"/>);
  fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY WEEK'}));
  expect(screen.getByRole('alert').textContent).toMatch(/Monday/);
  fireEvent.change(screen.getByLabelText(/Programme start/),{target:{value:'2026-12-28'}});
  fireEvent.click(screen.getByRole('button',{name:'PREVIEW MY WEEK'}));
  expect(screen.getByRole('region',{name:'Generated 12-week training plan'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Friday'}));
  expect(screen.queryByRole('region',{name:'Generated 12-week training plan'})).toBeNull();
 });
});
