import {it,expect} from 'vitest';import {actualValue,validWeight,validCount,fixedActualError} from './fixed-set-logging.js';
it('distinguishes untouched actual from explicit blank and validates zero, compound and timed entries',()=>{
expect(actualValue({},'r','8')).toBe('8');expect(actualValue({r:''},'r','8')).toBe('');
for(const v of ['0','2.5','100'])expect(validWeight(v)).toBe(true);
for(const v of ['','-1','Infinity','NaN','1e3','abc'])expect(validWeight(v)).toBe(false);
for(const v of ['1','3+3','2+2+2'])expect(validCount(v)).toBe(true);
for(const v of ['','0','-1','3+0','4.5','Infinity'])expect(validCount(v)).toBe(false);
expect(validCount('2.5','seconds')).toBe(true);expect(validCount('0.5','metres')).toBe(true);
expect(fixedActualError({weight:'',reps:'8',weightEdited:true,loaded:true,kind:'reps'})).toMatch(/weight/);
expect(fixedActualError({weight:'0',reps:'8',weightEdited:true,loaded:true,kind:'reps'})).toBe('');
expect(fixedActualError({weight:'',reps:'',loaded:false,kind:'reps'})).toBe('');
});