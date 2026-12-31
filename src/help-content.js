/* INFORMATION & HELP: every explanation in the app, written once.
   A screen people use every day never carries these words. It carries a small "?" that opens the right topic here.
   Safety that has to be seen at the time (a hold, a stop, a warning on an exercise) stays on its own screen as well.
   Plain English. Nothing here may claim a sensor is more accurate than it has been shown to be. */

export const HELP_GROUPS = [
  ["start", "Getting started"],
  ["train", "Your training"],
  ["measure", "Heart rate, HRV and other measurements"],
  ["fix", "Fixing a problem"],
  ["safe", "Training safely"],
  ["data", "Your records"],
];

/* [id, group, title, one line for the list, the words: a string is a paragraph, a list is a bullet list] */
export const HELP_TOPICS = [
  /* ---------- getting started ---------- */
  { id: "day", group: "start", title: "A normal training day", line: "What to do, in order", body: [
    ["Today shows what’s next.", "Train has your session. Answer the readiness questions, then work down the exercises.",
      "Log each set as you finish it. The app keeps the numbers and shows them next time.", "Food and Progress are there when you want them."],
  ] },
  { id: "card", group: "start", title: "Reading an exercise", line: "Sets, reps, weight, rest and effort", body: [
    "“3 × 8” means 3 sets of 8 reps. The weight is what goes on the bar, or in each hand for dumbbells.",
    "Rest is the time between sets. Take all of it: the next set depends on it.",
    "“Last time” is what you did when you last had this exercise.",
    "Show me plays the movement. How to do it gives you the points that matter.",
  ] },
  { id: "logging", group: "start", title: "Logging a set", line: "Tap once when it’s done", body: [
    "Tap Log set when you finish. If you did a different weight or number of reps, tap the numbers first and change them.",
    "Logged the wrong thing? Tap the set again to correct it, or use Undo.",
    "Only log what you really did. Progress depends on it.",
  ] },
  { id: "timers", group: "start", title: "Timers and sounds", line: "Rest, rounds and intervals", body: [
    "Logging a set starts your rest countdown, if automatic rest is on in Settings. You can start, pause, add 15 seconds or skip.",
    "The clacker sounds with 10 seconds left. The bell is time.",
    "On an interval session, press Start once. The timer runs the work and the rest for you. It doesn’t log anything by itself.",
    "The timer can carry on with the phone locked if you allow timer alerts in Settings. Silent mode and Focus can still mute it.",
  ] },

  /* ---------- your training ---------- */
  { id: "readiness", group: "train", title: "Readiness", line: "Why the app asks before you train", body: [
    "A few quick questions decide whether today’s session is right for you today. Hard training only works if you can recover from it.",
    ["Nothing wrong: the session as written.", "Some signs you’re tired: lighter, or less of it.", "Clear signs you’re run down: the hard work comes off.", "Ill, or a new injury: no training."],
    "Answer honestly. An easier day costs you very little. Training hard when you’re run down can cost you weeks.",
  ] },
  { id: "recovery", group: "train", title: "Recovery", line: "When you actually get fitter", body: [
    "Training is the push. Getting stronger and fitter happens afterwards, while you rest, eat and sleep.",
    "That’s why the plan spaces out hard days and has easier weeks in it. They’re part of the programme, not a break from it.",
  ] },
  { id: "targets", group: "train", title: "Training targets", line: "Where your weights come from", body: [
    "If you’ve entered working maxes, the main lifts are a percentage of them. A working max is a weight you can lift cleanly for 3 with one or two reps left, times 1.08. It’s never a best single.",
    "For everything else, the app starts from what you did last time.",
    "If there’s no number yet, start light, build up in small steps, and log the weight that felt right.",
  ] },
  { id: "effort", group: "train", title: "Reps left in you", line: "How hard a set should be", body: [
    "“Leave 3 reps in you” means you stop when you could still do 3 more good ones.",
    "It keeps your technique sharp and lets you recover for the next session. If you couldn’t have done one more clean rep, it was too heavy.",
    "Conditioning uses a 0 to 10 scale instead. 0 is rest and 10 is everything you have.",
  ] },
  { id: "progress", group: "train", title: "How you progress", line: "When the weight goes up", body: [
    "Reps come first, then weight. When you reach the top of the rep range on every set, with reps still left in you, the app suggests the smallest step up.",
    "One bad day doesn’t move anything. Two in a row and it suggests going lighter.",
    "It’s a suggestion. If today’s weight doesn’t feel right, use less.",
  ] },
  { id: "movement", group: "train", title: "Movement tests", line: "The fifteen standards and the four range tests", body: [
    "The fifteen standards check how well you move. You test them on the Sunday weekly check in Move weeks 1, 5, 9 and 13, then every eight weeks.",
    "Green means a standard is met. If a joint simply won’t go any further, mark that as your end and it counts as met.",
    "The daily range work stays at about 20 minutes until the range standards are all met or marked as your end. Then it drops to 10 minutes, enough to keep what you’ve gained.",
    "The four range tests are done on day one, then in weeks 5, 9 and 13. They’re measured in centimetres, and lower is better. If nothing has moved by week 5, hold the positions for longer and breathe out fully before you add anything.",
  ] },
  { id: "tempo", group: "train", title: "Tempo", line: "How fast to lift", body: [
    "If an exercise gives a speed, such as “3 seconds down”, that’s part of the work. Don’t rush it.",
    "If it doesn’t, lower under control and lift with intent.",
  ] },
  { id: "easy", group: "train", title: "Easy sessions", line: "Slow enough to talk", body: [
    "On easy work you should be able to speak in full sentences. If you can’t, slow down.",
    "Easy sessions build the engine that lets you recover between hard rounds. Going harder doesn’t make them better.",
  ] },
  { id: "comeback", group: "train", title: "Coming back after time off", line: "The lighter first week", body: [
    "After a week or more away, the app offers a lighter way back: about half the sets, a little less weight, and nothing flat out.",
    "You don’t lose much in a week or two. Most people who get hurt coming back do too much on day one.",
    "If you were off because of an injury, illness or a doctor’s advice, follow that advice first.",
  ] },

  /* ---------- measurements ---------- */
  { id: "hr", group: "measure", title: "Heart rate", line: "What the number tells you", body: [
    "Heart rate is how many times your heart beats in a minute (bpm).",
    "Resting heart rate is best taken in the morning before you get up and about. Over months it often falls as you get fitter. A morning that’s five or more above your own normal can mean you’re tired, stressed or getting ill.",
    "During training it shows how hard your heart is working. It’s normal for it to lag behind short bursts.",
  ] },
  { id: "hrv", group: "measure", title: "Heart rate variability (HRV)", line: "What it is and why it matters", body: [
    "The gaps between your heartbeats aren’t all the same length. HRV measures how much they vary, in thousandths of a second (ms).",
    "It tends to drop when you’re tired, stressed, ill or short of sleep. That makes it a useful early sign that you need an easier day.",
    "Compare it only with your own normal. One low morning means very little. Several in a row is worth noticing.",
    "Somebody else’s number tells you nothing about yours.",
  ] },
  { id: "morning", group: "measure", title: "The morning check", line: "One minute to settle, two to measure", body: [
    ["Do it at about the same time each day, before coffee or training.", "Sit or lie still and breathe normally.", "Press Start scan. The first minute lets your heart settle. The next two are measured.", "Your heart rate and HRV are filled in for you."],
    "Moving or talking spoils the reading. If it isn’t good enough, the app says so and saves nothing.",
  ] },
  { id: "sources", group: "measure", title: "Strap, Watch or Apple Health", line: "Which to use", body: [
    "A chest strap measures each heartbeat directly. It’s the one to use for a live HRV reading in this app.",
    "Apple Watch can record heart rate in your workouts, and bar speed.",
    "Apple Health passes on readings your Watch has already saved. Its HRV is worked out in a different way (SDNN) from the strap’s (RMSSD), so the two numbers can’t be compared. The app keeps them on separate lines.",
    "Pick one and stay with it. You can train without any of them.",
  ] },
  { id: "workout-hr", group: "measure", title: "Heart rate in a workout", line: "Recording without typing", body: [
    "Choose your strap or Watch once in Settings, Measurements, and turn on automatic recording. It starts and stops with your workout.",
    "Your average and highest heart rate appear in the workout summary.",
    "Keep the app open in the background. If the phone closes it, that recording may be lost. Your sets are always kept.",
  ] },
  { id: "bar-speed", group: "measure", title: "Bar speed", line: "What it shows, and what it doesn’t", body: [
    "Bar speed is how fast the weight moves. When the same weight moves slower than usual, you’re more tired than usual.",
    "The Watch works it out from the movement of your wrist. It’s still being tested and hasn’t been checked against laboratory equipment.",
    ["Compare it only with your own sets of the same lift.", "Pause for a moment at the top of each rep so it can tell them apart.", "Very slow reps can be missed."],
    "It never changes your weights.",
  ] },
  { id: "limits", group: "measure", title: "What these measurements can’t do", line: "Read this once", body: [
    "They show patterns in your training. They don’t diagnose anything and can’t tell you that you’re well.",
    "Readings from a strap, Watch or Apple Health are for you to see. They don’t change your session. Your answers to the readiness questions do.",
    "If a number looks fine and you feel ill, go by how you feel.",
  ] },

  /* ---------- fixing a problem ---------- */
  { id: "fix-strap", group: "fix", title: "My strap won’t connect", line: "Wet it, wear it, free it up", body: [
    ["Wet the pads and put it on. Most straps only switch on against skin.", "Close any other app that uses it. A strap may only talk to one app at a time.", "Check Bluetooth is on, and allowed for this app in your iPhone’s Settings.", "Press Start again and pick your strap from the list."],
    "Still nothing? Try a new battery.",
  ] },
  { id: "fix-reading", group: "fix", title: "My reading wasn’t good enough", line: "Contact and keeping still", body: [
    ["Tighten the strap a little and wet the pads again.", "Lie or sit still, with your arms relaxed.", "Leave it a minute, then try again."],
    "The app doesn’t save a poor reading, because a wrong number is worse than none.",
  ] },
  { id: "fix-watch", group: "fix", title: "My Watch isn’t recording", line: "Open the app on the Watch", body: [
    ["Open this app on the Watch and leave it on screen while it starts.", "Say yes when it asks for permission.", "Check the Watch and phone are close together and connected."],
    "A recording made while they’re apart is sent across when they’re back together.",
  ] },
  { id: "fix-health", group: "fix", title: "Apple Health shows nothing", line: "Permission and today’s readings", body: [
    ["In the Health app, tap your picture, then Apps, and allow this app to read heart rate and HRV.", "Wear the Watch overnight, or use Mindfulness on it in the morning, so there’s a reading from today."],
    "The app only uses today’s readings.",
  ] },
  { id: "fix-timer", group: "fix", title: "The timer made no sound", line: "Silent mode, Focus and alerts", body: [
    ["Check the sound is on in Settings, Sound.", "Choose the loud setting there to hear the bell in silent mode.", "Allow timer alerts in Settings for when the phone is locked."],
    "Focus and low power modes can still hold a sound back. For the surest bell, leave the app open.",
  ] },
  { id: "recordings", group: "fix", title: "Sensor recordings", line: "The raw recordings saved on this phone", body: [
    "These are the full recordings behind your heart rate readings. You don’t need them for training. They’re here in case a reading looks wrong and you want to share one.",
  ], panel: "recordings" },

  /* ---------- training safely ---------- */
  { id: "stop", group: "safe", title: "When to stop", line: "Signs to act on straight away", body: [
    "Stop and get urgent medical help for chest pain or pressure, fainting or nearly fainting, severe breathlessness that doesn’t settle, a racing or uneven heartbeat with feeling unwell, or sudden weakness or confusion. In an emergency in the UK, call 999.",
    "Stop the exercise if a joint, muscle or tendon hurts more than 3 out of 10, or if it’s sharp or getting worse. If it’s still there after two weeks, see a physio.",
  ] },
  { id: "head", group: "safe", title: "Knocks to the head", line: "No training until you’re cleared", body: [
    "After a knockout, a knockdown or any symptoms, stop training and see a doctor. Symptoms include headache, fogginess, dizziness, feeling slowed down, and light or noise bothering you.",
    "A severe or worsening headache, repeated vomiting, confusion or drowsiness is A&E, straight away.",
    "The app keeps training closed until you say a doctor has cleared you. A medical suspension overrides anything the app says.",
  ] },
  { id: "who", group: "safe", title: "Who should check with a doctor first", line: "Before you start", body: [
    "Speak to a doctor before you start if you have a heart, circulation, kidney or metabolic condition, get chest pain or faint, are pregnant or recently gave birth, are recovering from surgery, or have been told to limit exercise.",
    "This app gives general strength and conditioning programmes. It isn’t medical advice, and it isn’t a coach watching you lift. If you’re new to a lift, have a qualified coach check it.",
  ] },
  { id: "young", group: "safe", title: "Athletes under 18", line: "16 and 17-year-olds", body: [
    "16 and 17-year-olds get their own programme. It puts good technique first, asks about other sport, and needs a parent or carer and a coach to read it.",
    "A youth training specialist hasn’t checked it yet. The app says so before the plan is used.",
  ] },

  /* ---------- your records ---------- */
  { id: "backup", group: "data", title: "Backing up", line: "Keep a copy somewhere safe", body: [
    "Your records live on this phone. If you delete the app, they go with it.",
    "Make a backup in Settings, Backup. It creates a file: save it to iCloud Drive or send it to yourself. Load it on a new phone from the first screen, or from Settings.",
    "Sensor recordings aren’t in the backup file. Your results are.",
  ] },
  { id: "where", group: "data", title: "Where your records are kept", line: "On this phone", body: [
    "What you enter stays on this phone unless you make a backup file or choose to share something.",
    "Reading from Apple Health is optional. You can turn it off in the Health app at any time.",
    "The full wording is in Privacy, in the More tab.",
  ] },
];

export const helpTopic = (id) => HELP_TOPICS.find((t) => t.id === id) || null;

/* THE FIRST OPENING: the few things worth knowing before you start, a line each, taught once.
   `needs`: only shown to someone who has chosen a heart-rate monitor or Apple Watch. */
export const FIRST_LESSONS = [
  { icon: "check", topic: "readiness", title: "Readiness", line: "A few questions before you train. On a tired day the session gets lighter, so you recover and keep improving." },
  { icon: "bar", topic: "targets", title: "Training targets", line: "Every exercise gives you the sets, reps, weight or effort, and rest. Do those and you’ve done the job." },
  { icon: "progress", topic: "progress", title: "Progression", line: "Log what you lift. When every set is comfortable at the top of the range, the app suggests a small step up." },
  { icon: "moon", topic: "recovery", title: "Recovery", line: "You get stronger while you rest. Easy days and lighter weeks are part of the plan." },
  { icon: "heart", topic: "hr", title: "Heart rate", line: "How hard your heart is working. A higher resting number than your normal can mean you need an easier day.", needs: "sensor" },
  { icon: "heart", topic: "hrv", title: "HRV", line: "Small changes in the gaps between heartbeats. Several low mornings in a row can mean you’re not recovering.", needs: "sensor" },
];

export const TERMS = [
  ["About these terms", "This is a test version. These terms are in plain English and will be reviewed by a solicitor before any public release."],
  ["What the app is", "Optimal Fighter gives general strength, conditioning and nutrition guidance. It isn’t medical advice, diagnosis or treatment, and it doesn’t replace a coach or a healthcare professional who can see you in person."],
  ["Your part", "Give honest answers. Train within your ability. Use equipment that’s safe and set up properly. Stop if you’re unwell, in pain or have been advised not to train."],
  ["Age", "The adult programmes are for people aged 18 and over. 16 and 17-year-olds have their own programme, which a parent or carer and a coach must read first."],
  ["Measurements", "Heart rate, HRV and bar speed readings are for general fitness use. They can be wrong and must not be used to make medical decisions."],
  ["Results", "Results depend on your training, recovery, food, health and circumstances. No particular result, weight or appearance is guaranteed."],
  ["Cost", "Nothing is sold in this test version."],
];
