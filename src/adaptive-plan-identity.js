// A programme's original Monday remains its prescription calendar. A coach
// assignment can become active later without shifting or regenerating it.
export const adaptiveActiveFrom=p=>p.activeFrom||p.effective;
export const adaptivePlanIdentity=p=>({id:p.id,version:p.version,effective:p.effective,...(p.activeFrom?{activeFrom:p.activeFrom}:{}),...(p.coachSource?{coachSource:JSON.parse(JSON.stringify(p.coachSource))}:{})});
export const adaptivePlanForDate=(ledger,date)=>[...ledger.plans].reverse().find(p=>adaptiveActiveFrom(p)<=date)||null;

export const emptyAdaptiveLedger=()=>({schema:1,plans:[],sessions:{}});
