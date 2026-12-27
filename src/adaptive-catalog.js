// Stable catalogue identity; independent of Vite or a browser.
export const equipmentIds=['dumbbells','bench','barbell','rack','trapbar','rings','cable','pullup','bike','treadmill','medball','wall','space'];
const c=(id,name,pattern,gear,kind='strength',clip=null)=>Object.freeze({id,name,pattern,gear,kind,clip});
export const ADAPTIVE_CATALOG=Object.freeze([
 c('goblet','GOBLET SQUAT','squat',['dumbbells']),c('back-squat','BACK SQUAT','squat',['barbell','rack'],'strength','squat'),c('lunge','WALKING LUNGES','squat',['space']),
 c('trap-deadlift','TRAP BAR DEADLIFT','hinge',['trapbar'],'strength','trap_bar'),c('rdl','ROMANIAN DEADLIFT','hinge',['barbell'],'strength','rdl'),c('db-rdl','ROMANIAN DEADLIFT','hinge',['dumbbells'],'strength'),
 c('bench','BENCH PRESS','push',['barbell','bench','rack'],'strength','bench'),c('incline-db','INCLINE DUMBBELL PRESS','push',['dumbbells','bench']),c('pushup','PUSH-UPS','push',[]),
 c('chest-row','CHEST-SUPPORTED DUMBBELL ROW','pull',['dumbbells','bench'],'strength','cs_row'),c('ring-row','RING ROWS','pull',['rings']),c('pulldown','LAT PULLDOWN','pull',['cable']),
 c('deadbug','DEAD BUG','trunk',[],'core','dead_bug'),c('side-plank','FOREARM SIDE PLANK','trunk',[],'hold'),c('suitcase','SUITCASE CARRY','trunk',['dumbbells','space'],'carry','suitcase'),
 c('chest-fly','LOW-TO-HIGH CABLE FLY','chest',['cable'],'accessory'),c('shrug','DUMBBELL SHRUGS','shoulders',['dumbbells'],'accessory'),c('lateral','LATERAL RAISE','shoulders',['dumbbells'],'accessory','lat_raise'),c('calf','STANDING CALF RAISE','legs',[],'accessory'),c('hammer','HAMMER CURLS','arms',['dumbbells'],'accessory'),
 c('ball-chest','MEDICINE-BALL CHEST PASSES','power',['medball','wall'],'power','chest_pass'),c('broad-jump','BROAD JUMPS','power',['space'],'power','broad_jump'),
 c('easy-base','EASY BASE (RIDE OR RUN)','aerobic',[],'aerobic'),c('moderate','MODERATE INTERVALS','aerobic',[],'interval'),c('cat-camel','CAT-CAMEL','mobility',[],'mobility','cat_camel'),c('hip-switch','90/90 HIP SWITCHES','mobility',[],'mobility','s9090'),
]);
