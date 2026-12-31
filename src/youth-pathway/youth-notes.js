// Which of a plan's notes only explain its shape, and which set a rule.
//
// Before a plan is agreed, the screen shows the week first, then every rule in full. The notes that only explain why
// the plan has the shape it has ("one strength session a week, because of the days you gave") sit one tap away. They
// hold no limit and nothing the athlete must or must not do. Nothing is removed and no note's words are changed: the
// plan keeps them all, and "About this plan" shows them all once it is saved.
//
// A note is a RULE, shown in full, unless it starts with one of these exactly. A new note added to the plan builder is
// therefore a rule until someone decides otherwise here.
const EXPLAINS = [/^One strength session a week, because /, /^No paces yet\. /, /^Next to learn: /, /^Being taught now: /, /^Fitness check: /, /^The fitness check you asked for doesn’t fit\. /,
  /^Your hard sessions already give you fight-pace rounds\. /, /^No strength session fits yet\. /, /^The harder repeats aren’t run yet\. /];
export const onlyExplains = (note) => EXPLAINS.some((r) => r.test(String(note)));
// Words that mark a limit or an instruction. No note that only explains may hold one (tested over a made-up crowd).
export const RULE_WORDS = /don’t (do|add)|\bnever\b|qualified adult|at most|at or under|treated as a hard|weeks off|eat enough|speak to|\bdoctor\b|\bparent\b/i;
