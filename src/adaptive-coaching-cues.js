// The adaptive plan controls technique/variant, reps, effort and timing.
// Never import Ian's historical programme-specific pauses, fixed weights,
// explosive prescriptions, HR zones or interval schedules as generic advice.
const cues={
 goblet:'Hold a dumbbell securely at the chest, brace and sit between the hips. Knees follow toes; use a comfortable depth and stand smoothly.',
 'back-squat':'Use a rack and correctly set safeties. Brace, control the descent and stand without bouncing. Start with a light load and appropriate depth.',
 lunge:'Take a controlled step, bend both knees within a comfortable range, stand and reset before the next step. Both sides; maintain balance.',
 'trap-deadlift':'Stand centered in the trap bar; grip evenly, brace, push the floor away and stand tall. Lower under control and reset each repetition.',
 rdl:'Keep the bar close to your legs, knees soft, hips moving back and spine neutral. Stop before losing control and stand smoothly.',
 bench:'Use a stable bench, secure setup and correctly adjusted safeties or appropriate spotter. Feet planted; lower the bar with control and press without bouncing.',
 pushup:'Hands under shoulders, body long and controlled. Lower within a comfortable range, press up with no sagging; stop before form deteriorates.',
 'ring-row':'Verify the rings are secure. Keep body in line, pull chest towards handles and lower with control. Make the angle easier by standing more upright.',
 pulldown:'Adjust the machine and thigh pad. Pull the bar toward the upper chest, elbows down; avoid swinging or pulling behind the neck.',
 deadbug:'Lie on your back with ribs gently down and knees bent. Extend opposite arm and leg only while the trunk stays steady; breathe and switch sides.',
 'side-plank':'Elbow under shoulder; lift the hips into a comfortable straight line. Use the knees if needed, breathe normally and stop before posture fails.',
 suitcase:'Stand upright with the weight by one side. Walk steadily without leaning, turn safely and change sides; keep the route clear.',
 'chest-fly':'Choose light resistance, soft elbows and a comfortable arc. Bring your hands together in front without shrugging; return slowly.',
 shrug:'Stand tall with dumbbells at your sides. Lift shoulders comfortably without neck rolling, lower slowly.',
 lateral:'Use light dumbbells, soft elbows; raise out slightly forward of your body to a comfortable height, then lower without swinging.',
 hammer:'Keep elbows close, neutral grip and steady torso. Curl and lower smoothly without swinging.',
 calf:'Older prescription: verify the prescribed machine or step and load before beginning. Do not improvise an elevated surface.',
 'ball-chest':'Use a light medicine ball and suitable wall, with clear space. Practise a comfortable chest-height push/throw, retrieve safely and reset. No forced rebound catch.',
 'broad-jump':'Use a clear non-slip landing area. Only if comfortable with controlled landings: small controlled jump, land softly on both feet, hold balance and reset.',
 'hip-switch':'Sit on the floor and rotate the knees gently from side to side within a comfortable range. Use support if needed.',
 'cat-camel':'On hands and knees, slowly round and gently extend the back through a comfortable range; breathe without forcing the end positions.'
};
const conditioning={bike:'Use an exercise bike at a controlled pace.',treadmill:'Walk or jog on a treadmill at a comfortable controllable speed.', 'outdoor-route':'Walk or jog on a confirmed safe route.','space':'Use low-impact marching or side steps on clear, non-slip indoor floor; no jumping, running or rapid direction changes.',skierg:'Use the SkiErg at a comfortable, even pull. Stand tall, hands high, and fold at the waist as you pull down.'};
export function adaptiveCoachingCue(block,catalogue){
 if(block.kind==='interval'){const mode=block.conditioningMode,where={bike:'Ride the exercise bike',treadmill:'Walk or jog on the treadmill', 'outdoor-route':'Walk or jog on the confirmed safe route',space:'March or side-step on the clear non-slip floor',skierg:'Use the SkiErg','battle-ropes':'Make small, steady waves with the battle ropes, one arm then the other, knees soft,'}[mode]||'Use the confirmed safe conditioning option';return where+' at the stated '+(block.effort?.method==='rpe'?block.effort.target+'–'+block.effort.ceiling+'/10 effort':'effort')+'. Keep every round repeatable, not all-out. Follow the prescribed work and recovery; no sprinting.';}
 if(block.kind==='aerobic')return conditioning[block.conditioningMode]||'Use only the confirmed safe conditioning option. Follow this plan’s stated time and effort.';
 return block.cue||catalogue?.cue||cues[block.id]||'Use the prescribed controlled technique; stop if symptoms or posture worsen.';
}
export function adaptiveEffortLabel(block){
 const e=block.effort;
 if(e?.method==='rir')return 'Leave '+e.min+'–'+e.max+' reps in reserve (that many more clean reps still possible). Do not train to failure.';
 if(e?.method==='rpe')return 'Effort '+e.target+'/10 (ceiling '+e.ceiling+'/10). 0 is rest; 10 is all-out. Keep efforts repeatable.';
 if(e?.method==='talk')return 'Keep a conversational pace; you should be able to speak in sentences.';
 return null;
}
