import {describe,it,expect} from "vitest";
import {canonicalMeasurement,unitParts,heightUnit,weightUnit} from "./profile-units.js";
import {athleteIdentity,estimateGymDayMaintenance} from "./athlete-identity.js";
describe("profile measurement preferences",()=>{
 it("converts metres, feet/inches, pounds and stone/pounds into the established stored units",()=>{
  expect(canonicalMeasurement("m",["1.70"])).toBe(170);
  expect(canonicalMeasurement("ft-in",["5","7"])).toBe(170.18);
  expect(canonicalMeasurement("lb",["176.37"])).toBeCloseTo(80,2);
  expect(canonicalMeasurement("st-lb",["12","8"])).toBeCloseTo(79.832257,5);
  expect(unitParts("ft-in",170.18)).toEqual(["5","7"]);
  expect(unitParts("st-lb",canonicalMeasurement("st-lb",["12","8"]))).toEqual(["12","8"]);
 });
 it("rejects invalid split values and preserves blanks",()=>{
  expect(canonicalMeasurement("ft-in",["5","12"])).toBeNaN();
  expect(canonicalMeasurement("st-lb",["12","14"])).toBeNaN();
  expect(canonicalMeasurement("ft-in",["5.5","1"])).toBeNaN();
  expect(canonicalMeasurement("kg",["-1"])).toBeNaN();
  expect(canonicalMeasurement("ft-in",["",""])).toBeNull();
  expect(canonicalMeasurement("m",[""])).toBeNull();
 });
 it("keeps old measurements and defaults, and does not infer the calorie equation from gender",()=>{
  const old={age:34,height:180,weight:80};
  expect(heightUnit(old)).toBe("cm");expect(weightUnit(old)).toBe("kg");
  const p=athleteIdentity({...old,gender:"female",heightUnit:"ft-in",weightUnit:"st-lb"});
  expect(p.height).toBe(180);expect(p.weight).toBe(80);expect(p.gender).toBe("female");
  expect(estimateGymDayMaintenance(p,"","1.7")).toBeNull();
  expect(estimateGymDayMaintenance(p,"male","1.7")).toBe(3000);
  expect(athleteIdentity({...p,gender:"invalid",heightUnit:"invalid",weightUnit:"invalid"})).toMatchObject({gender:null,heightUnit:"cm",weightUnit:"kg",height:180,weight:80});
 });
});
