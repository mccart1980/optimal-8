// A spoken demonstration only: the ten-metre build-up and twenty-metre
// sprint distances are fixed example cue words, not measured movement.
export const SPRINT_VOICE_PREVIEW_STYLES=[
 ['conversational','Conversational'],
 ['motivational','Motivational'],
 ['intense','Aggressive / intense coach'],
];
export const SPRINT_VOICE_PREVIEW_SAMPLES={
 conversational:'Five metres. Build smoothly. Ten metres. Sprint now. Five metres gone. Ten metres, halfway. Fifteen metres, five to go. Finish. Ease down and walk.',
 motivational:'Five metres, build! Ten metres, sprint! Five metres gone, great start. Ten metres, halfway! Keep driving. Fifteen metres, five to go. Finish strong! Ease down.',
 intense:'Five metres. Build! Ten metres. Sprint! Five metres gone. Drive! Ten metres, halfway. Push! Fifteen metres, five to go! Finish! Ease down.',
};

// A paced practice demonstration: the lowering phase starts at 2 s,
// reaches the hold at 5 s, and cues the controlled rapid lift at 6 s.
// This is deliberately not a prescription, rep sensor or workout timer.
export const TEMPO_VOICE_PREVIEW_CUES=[
 {at:0,text:'Ready. Lower on three.'},
 {at:2000,text:'Three'},
 {at:3000,text:'Two'},
 {at:4000,text:'One'},
 {at:5000,text:'Hold'},
 {at:6000,text:'Drive'},
 {at:7500,text:'Ease and reset'},
];
export const TEMPO_PREVIEW_END_MS=9500;
export function workoutSpeechAllowed({native=false,bellsOn=false,spokenCues=false,startFinish=true,phaseCalls=true,kind='phase'}={}){
 return spokenCues===true&&(native||bellsOn===true)&&(kind==='start-end'?startFinish!==false:kind==='phase'?phaseCalls!==false:false);
}
