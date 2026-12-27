// Stable catalogue IDs and block identities are backward-compatible. Legacy
// "bench" is a recorded unknown type, never proof of a flat or incline bench.
export const selectableEquipmentIds=['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','outdoor-route','medball','wall','space'];
export const equipmentIds=['dumbbells','bench','bench-flat','bench-adjustable',...selectableEquipmentIds.slice(3)];
export const equipmentNames={dumbbells:'Dumbbells',bench:'Legacy bench — type unknown','bench-flat':'Stable flat bench','bench-adjustable':'Adjustable bench (locks flat and incline)',barbell:'Barbell',rack:'Rack with suitable safety pins',trapbar:'Trap bar',rings:'Secure rings',cable:'Cable / lat-pulldown station',pullup:'Secure pull-up bar',bike:'Exercise bike',treadmill:'Treadmill','outdoor-route':'Safe walking / running route',medball:'Medicine ball',wall:'Suitable throwing wall',space:'Clear exercise and landing space'};
export const equipmentLabel=id=>equipmentNames[id]||id;
export const LEGACY_BENCH_WARNING='Older records list a bench without confirming its type. Verify the required stable flat or adjustable/incline setup before using those older prescriptions; new plans do not infer either capability.';
export const conditioningMode=gear=>['bike','treadmill','outdoor-route'].find(g=>Array.isArray(gear)&&gear.includes(g))||null;
const flatAny=['bench-flat','bench-adjustable'],conditioningAny=['bike','treadmill','outdoor-route'];
const c=(id,name,pattern,gear,kind='strength',clip=null,options={})=>Object.freeze({id,name,pattern,gear,kind,clip,...options});
export const exerciseAvailable=(ex,gear=[])=>!!ex&&Array.isArray(gear)&&ex.gear.every(x=>gear.includes(x))&&(!ex.anyGear||ex.anyGear.some(x=>gear.includes(x)));
export const ADAPTIVE_CATALOG=Object.freeze([
 c('goblet','GOBLET SQUAT','squat',['dumbbells']),c('back-squat','BACK SQUAT','squat',['barbell','rack'],'strength','squat'),c('lunge','WALKING LUNGES','squat',['space']),
 c('bodyweight-squat','BODYWEIGHT SQUAT','squat',[],'strength',null,{unloaded:true,cue:'Use a comfortable depth on level clear floor. Sit back and down, knees follow the toes, then stand smoothly. Stop before balance or form deteriorates.'}),
 c('trap-deadlift','TRAP BAR DEADLIFT','hinge',['trapbar'],'strength','trap_bar'),c('rdl','ROMANIAN DEADLIFT','hinge',['barbell','rack'],'strength','rdl'),c('db-rdl','ROMANIAN DEADLIFT','hinge',['dumbbells'],'strength'),
 c('unloaded-hip-hinge','UNLOADED HIP HINGE','hinge',[],'strength',null,{unloaded:true,cue:'Feet hip-width, knees softly bent. Send hips back with a long neutral back, then stand. Shorten the range if control is lost. No weight needed.'}),
 c('bench','BENCH PRESS','push',['barbell','rack'],'strength','bench',{anyGear:flatAny,cue:'Use a stable flat or securely locked adjustable bench in a rack with correctly set safety pins. Do not improvise supports.'}),
 c('incline-db','INCLINE DUMBBELL PRESS','push',['dumbbells','bench-adjustable'],'strength',null,{cue:'Use a securely locked adjustable bench at about 30 degrees. Do not improvise an incline with plates or furniture.'}),c('pushup','PUSH-UPS','push',[]),
 c('knee-pushup','KNEELING PUSH-UPS','push',[],'strength',null,{unloaded:true,cue:'Knees and hands on a clear, comfortable floor; keep shoulders, hips and knees in a straight line. Lower only as far as controlled and press back up. Stop before form fails.'}),
 c('chest-row','CHEST-SUPPORTED DUMBBELL ROW','pull',['dumbbells','bench-adjustable'],'strength','cs_row',{cue:'Lock the adjustable bench at about 30 degrees; support your chest throughout the row.'}),
 c('one-arm-row','ONE-ARM DUMBBELL ROW','pull',['dumbbells'],'strength',null,{anyGear:flatAny,unilateral:true,cue:'One knee and one hand on a stable flat bench. Row one dumbbell to the hip and lower slowly. Both sides; log the lighter completed side and the weight of the one dumbbell.'}),
 c('ring-row','RING ROWS','pull',['rings']),c('pulldown','LAT PULLDOWN','pull',['cable']),
 c('deadbug','DEAD BUG','trunk',[],'core','dead_bug'),c('side-plank','FOREARM SIDE PLANK','trunk',[],'hold'),c('suitcase','SUITCASE CARRY','trunk',['dumbbells','space'],'carry','suitcase'),
 c('chest-fly','LOW-TO-HIGH CABLE FLY','chest',['cable'],'accessory'),c('shrug','DUMBBELL SHRUGS','shoulders',['dumbbells'],'accessory'),c('lateral','LATERAL RAISE','shoulders',['dumbbells'],'accessory','lat_raise'),c('calf','STANDING CALF RAISE','legs',[],'accessory'),c('hammer','HAMMER CURLS','arms',['dumbbells'],'accessory'),
 c('ball-chest','MEDICINE-BALL CHEST PASSES','power',['medball','wall'],'power','chest_pass'),c('broad-jump','BROAD JUMPS','power',['space'],'power','broad_jump'),
 c('easy-base','EASY BASE (RIDE OR RUN)','aerobic',[],'aerobic',null,{anyGear:conditioningAny}),c('moderate','MODERATE INTERVALS','aerobic',[],'interval',null,{anyGear:conditioningAny}),c('cat-camel','CAT-CAMEL','mobility',[],'mobility','cat_camel'),c('hip-switch','90/90 HIP SWITCHES','mobility',[],'mobility','s9090'),
]);
