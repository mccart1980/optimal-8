import {describe,it,expect} from 'vitest';
import {emptyAdaptiveLedger,appendAdaptivePlan,adaptiveDay,beginAdaptiveSession} from './adaptive-ledger.js';
import {exerciseTitle} from './exercise-how.js';
import {finishTimes,dayHelp} from './adaptive-day-help.js';

/* DAY NOT GOING TO PLAN? (market-research priority 3, first step, Claude, 1 January 2027). Invented athlete.
   Plain help that points at what the app already does. These tests hold that it reads the day's session only, uses
   the plan's own minutes, names no weight and changes nothing. */
const start='2026-12-28',equipment=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'];
const ledger=beginAdaptiveSession(appendAdaptivePlan(emptyAdaptiveLedger(),{id:'help',version:1,start,age:30,days:['mon','wed','fri'],minutes:60,priority:'strength',experience:'experienced',equipment,combat:{}},{today:start,confirmed:true}),start,{today:start,readiness:'G',cleared:true});
const dose=ledger.sessions[adaptiveDay(ledger,start).session.id].dose;

describe('Day not going to plan?',()=>{
 it('how far in each exercise is finished comes from the plan’s own minutes, in the plan’s order',()=>{
  const times=finishTimes(dose);
  expect(times.length).toBe(dose.blocks.length);
  expect(times.map(x=>x.id)).toEqual(dose.blocks.map(b=>b.id));
  let t=dose.warmUpMinutes;
  dose.blocks.forEach((b,i)=>{t+=b.minutes;expect(times[i].by).toBe(Math.ceil(t/5)*5);expect(times[i].name).toBe(exerciseTitle(b));});
  expect(times.every((x,i)=>i===0||x.by>=times[i-1].by)).toBe(true);
 });
 it('a block with no minutes ends the list there, and nothing is made up',()=>{
  expect(finishTimes({warmUpMinutes:8,blocks:[{id:'back-squat',minutes:15},{id:'bench'},{id:'chest-row',minutes:10}]}).map(x=>x.by)).toEqual([25]);
  expect(finishTimes({blocks:[{id:'back-squat',minutes:12}]})[0].by).toBe(15);
  expect(finishTimes(null)).toEqual([]);expect(finishTimes({})).toEqual([]);
 });
 it('four plain answers: short on time, kit taken, worn out, pain or feeling ill',()=>{
  const help=dayHelp(dose);
  expect(help.map(x=>x.title)).toEqual(['Short on time','Kit taken','Worn out','Pain, or feeling ill']);
  const time=help[0].lines;
  expect(time[0]).toBe('Do the list in order. The main work comes first.');
  expect(time[1]).toBe(`${exerciseTitle(dose.blocks[0])}: done by about ${finishTimes(dose)[0].by} minutes in.`);
  expect(time.filter(x=>/done by about/.test(x)).length).toBe(Math.min(4,dose.blocks.length));
  expect(time[time.length-1]).toBe('When your time is up, open “Stopping early”, just below, and choose “Out of time”. Your sets are kept.');
  expect(help[3].lines).toEqual(['Stop. Choose it under “Stopping early”, just below, and follow what the app says there.']);
 });
 it('it never repeats the stop control’s own heading, so that heading is found in one place only',()=>{
  const all=dayHelp(dose).flatMap(x=>[x.title,...x.lines]).join(' ');
  expect(all).not.toMatch(/Stopping early\?/);expect(all).toMatch(/“Stopping early”, just below/);
 });
 it('it names no weight, and it still answers when the session cannot be read',()=>{
  expect(dayHelp(dose).flatMap(x=>x.lines).join(' ')).not.toMatch(/\bkg\b/);
  expect(dayHelp(undefined).map(x=>x.title)).toHaveLength(4);
  expect(dayHelp(undefined)[0].lines).toHaveLength(2);
 });
 it('reading the session changes nothing in it',()=>{
  const before=JSON.stringify(ledger);dayHelp(dose);finishTimes(dose);expect(JSON.stringify(ledger)).toBe(before);
 });
});
