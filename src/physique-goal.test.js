import {describe,it,expect} from "vitest";
import {cleanPhysiqueGoal,physiqueCalorieTargets,physiqueExercisePicks,physiqueRecommendedProgramme} from "./physique-goal.js";
const g={goal:"muscle",focus:["upper"],kg:80,maintenance:3000,adult:true,useTargets:true};
describe("personal physique goals",()=>{
 it("changes nutrition only from a confirmed adult athlete's own baseline",()=>{
  const x=physiqueCalorieTargets(g,{type:"gym",readiness:"G"});
  expect(x.kcal).toBe(3200);expect(x.p).toBe(144);expect(x.f).toBe(72);
  expect(physiqueCalorieTargets({...g,kg:60},{type:"gym"}).p).toBe(108);
  expect(physiqueCalorieTargets(g,{type:"hard"}).kcal).toBe(3400);
  expect(physiqueCalorieTargets({...g,adult:false},{type:"gym"})).toBeNull();
  expect(physiqueCalorieTargets({...g,useTargets:false},{type:"gym"})).toBeNull();
  expect(physiqueCalorieTargets({...g,maintenance:""},{type:"gym"})).toBeNull();
  expect(physiqueCalorieTargets(g,{type:"gym",blocked:true})).toBeNull();
 });
 it("never sets appearance-driven deficits on hard, unassessed or reduced-readiness days",()=>{
  const lean={...g,goal:"lean"};
  expect(physiqueCalorieTargets(lean,{type:"gym",readiness:"G",allowLeanDeficit:true}).kcal).toBe(2850);
  expect(physiqueCalorieTargets({...lean,maintenanceSource:"estimate"},{type:"gym",readiness:"G",allowLeanDeficit:true}).kcal).toBe(3000);
  expect(physiqueCalorieTargets(lean,{type:"gym",readiness:"Y"}).kcal).toBe(3000);
  expect(physiqueCalorieTargets(lean,{type:"gym"}).kcal).toBe(3000);
  expect(physiqueCalorieTargets(lean,{type:"hard",readiness:"G"}).kcal).toBe(3200);
  expect(physiqueCalorieTargets(lean,{type:"gym",kg:120,readiness:"G"})).toBeNull();
 });
 it("keeps explicit manual macro targets exact on gym and rest days, and fuels hard days",()=>{
  const custom={...g,maintenance:null,maintenanceSource:"custom",customMacros:{p:170,c:350,f:85}};
  expect(physiqueCalorieTargets(custom,{type:"gym"})).toMatchObject({kcal:2845,p:170,c:350,f:85});
  expect(physiqueCalorieTargets(custom,{type:"rest"})).toMatchObject({kcal:2845,p:170,c:350,f:85});
  expect(physiqueCalorieTargets(custom,{type:"hard"})).toMatchObject({kcal:3045,p:170,c:400,f:85});
  expect(physiqueCalorieTargets(custom,{type:"gym",blocked:true})).toBeNull();
  expect(physiqueCalorieTargets({...custom,adult:false},{type:"gym"})).toBeNull();
  expect(physiqueCalorieTargets({...custom,customMacros:{p:1,c:350,f:85}})).toBeNull();
  expect(physiqueCalorieTargets(custom,{type:"gym",kg:100})).toBeNull();
 });
 it("uses different real exercises according to the focus, never inventing or modifying the existing workout",()=>{
  const original=[{n:"Dumbbell lateral raise",kind:"wr"},{n:"Cable crunch",kind:"wr"},{n:"Bench press",kind:"wr"},{n:"Trap bar jump",kind:"wr"},{n:"Chest-supported shrug",kind:"wr"},{n:"Warm-up",kind:"warm"},{kind:"pair",subs:[{n:"EZ-bar curl",kind:"wr"},{n:"Overhead cable triceps extension",kind:"wr"}]}];
  const same=structuredClone(original);
  expect(physiqueExercisePicks(g,original)).toEqual(["Dumbbell lateral raise","Chest-supported shrug"]);
  expect(physiqueExercisePicks({...g,focus:["core"]},original)).toEqual(["Cable crunch"]);
  expect(physiqueExercisePicks({...g,focus:["chest"]},original)).toEqual(["Bench press","EZ-bar curl","Overhead cable triceps extension"]);
  expect(original).toEqual(same);
  expect(physiqueRecommendedProgramme(g)).toBe("spp");
  expect(physiqueRecommendedProgramme({...g,goal:"performance"})).toBe("prep");
  expect(cleanPhysiqueGoal({...g,focus:["core","lower","upper","bad"],photo:"secret"})).not.toHaveProperty("photo");
 });
});

it("withholds instead of forcing above-maintenance fuel targets on any goal when the conservative bounds conflict",()=>{
 for(const [kg,maintenance] of [[130,3350],[95,2450]])for(const goal of ["lean","performance","muscle"])for(const type of ["gym","rest","hard"]){
  expect(physiqueCalorieTargets({goal,kg,maintenance,adult:true,useTargets:true,maintenanceSource:"estimate"},{type,readiness:"G"})).toBeNull();
 }
});
