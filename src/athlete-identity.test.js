import {describe,it,expect} from "vitest";
import {athleteIdentity,adultForGoal,competitionLimit,profileWeight,estimateGymDayMaintenance,leanDeficitAllowed} from "./athlete-identity.js";
describe("athlete identity and competition context",()=>{
 it("keeps optional, actual athlete information without assuming boxing or a fight",()=>{
  expect(athleteIdentity({})).toEqual({gender:null,heightUnit:"cm",weightUnit:"kg",age:null,height:null,weight:null,discipline:null,experience:null,compete:false,category:"",limit:null});
  const p=athleteIdentity({age:"31",height:"181",weight:"87.5",discipline:"mma",experience:"some",compete:true,category:"middleweight",limit:"84"});
  expect(profileWeight(p)).toBe(87.5);expect(competitionLimit(p)).toBe(84);
  expect(p).not.toHaveProperty("booked");expect(p).not.toHaveProperty("fight");
  expect(athleteIdentity({...p,compete:false}).limit).toBeNull();
 });
 it("rejects invalid measurements rather than setting adult targets or weight cuts",()=>{
  expect(()=>athleteIdentity({age:16.5})).toThrow(/Age/);
  expect(()=>athleteIdentity({height:-10})).toThrow(/Height/);
  expect(()=>athleteIdentity({weight:"no"})).toThrow(/Weight/);
  const p=athleteIdentity({age:16,compete:true,limit:60});
  expect(adultForGoal(p)).toBe(false);expect(competitionLimit(p)).toBeNull();
  expect(estimateGymDayMaintenance({age:16,height:170,weight:60},"male","1.7")).toBeNull();
  expect(estimateGymDayMaintenance({age:34,height:180,weight:80},"male","1.7")).toBe(3000);
  expect(estimateGymDayMaintenance({age:34,height:180,weight:80},"","1.7")).toBeNull();
  expect(leanDeficitAllowed({age:34,height:180,weight:80})).toBe(true);
  expect(leanDeficitAllowed({age:34,height:180,weight:50})).toBe(false);
  expect(leanDeficitAllowed({age:34,weight:80})).toBe(false);
 });
});

it("does not infer adult eligibility from an absent, null, fractional, or string age",()=>{
 for(const p of [{},{age:null},{age:""},{age:"30"},{age:17},{age:18.5}])expect(adultForGoal(p)).toBe(false);
 expect(adultForGoal({age:18})).toBe(true);
});
