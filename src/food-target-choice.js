// The athlete's own standing choice of which target the food log counts
// against: their own, or one coach's. Kept privately on this phone, like the
// dietitian reference. It is a preference, not a target: today-target.js
// decides each day whether the chosen coach target can actually be used.
import {useEffect,useState,useCallback} from 'react';

export const FOOD_TARGET_CHOICE_KEY='optimal-fighter:food-target-choice:v1';
export const OWN_CHOICE=Object.freeze({source:'own'});
// `name` is the team's name as it was when the athlete chose it, so the card can still say which coach it means
// when that team is no longer in the answer. It is shown only on this phone.
export const cleanFoodTargetChoice=v=>v&&typeof v==='object'&&v.source==='coach'&&typeof v.team==='string'&&v.team.length>0&&v.team.length<=80?{source:'coach',team:v.team,...(typeof v.name==='string'&&v.name.trim()?{name:v.name.trim().slice(0,120)}:{})}:{source:'own'};

export function useFoodTargetChoice(){
 const [choice,setChoice]=useState(OWN_CHOICE),[loaded,setLoaded]=useState(false);
 useEffect(()=>{let live=true;
  const read=async()=>{try{const r=await window.storage?.get(FOOD_TARGET_CHOICE_KEY);if(live){setChoice(r?.value?cleanFoodTargetChoice(JSON.parse(r.value)):OWN_CHOICE);setLoaded(true);}}catch{if(live){setChoice(OWN_CHOICE);setLoaded(true);}}};
  read();const unsub=window.storage?.subscribe?.(keys=>{if(keys.includes(FOOD_TARGET_CHOICE_KEY))read();});return()=>{live=false;unsub?.();};
 },[]);
 // The screen changes at once; if the phone cannot save it, the choice goes back to the athlete's own target next time.
 const choose=useCallback(async next=>{const c=cleanFoodTargetChoice(next);setChoice(c);try{await window.storage?.set(FOOD_TARGET_CHOICE_KEY,JSON.stringify(c),false);}catch{}},[]);
 return {choice,choose,loaded};
}
