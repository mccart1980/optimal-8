import {hasSensorMorningField,morningNumericValue,validMorningSensorField,morningSourceLabel} from './native-morning-observation.js';
const dayOK=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day);
function visibleMorningFields(rec,fields,day){
 return (Array.isArray(fields)?fields:[]).flatMap(f=>{
  if(!f||!['rhr','hrv'].includes(f.id))return [];
  if(hasSensorMorningField(rec,f.id)){
   const valid=dayOK(day)?validMorningSensorField(rec,f.id,day):null;
   return valid?[{...f,value:valid.value,source:valid.tag.source,tag:valid.tag}]:[];
  }
  const value=morningNumericValue(rec?.[f.id],f.id);
  return value===null?[]:[{...f,value,source:'manual'}];
 });
}
export function morningRowState(rec,fields,ticked,day){
 const visible=visibleMorningFields(rec,fields,day),sources=[...new Set(visible.map(f=>f.source))];
 if(sources.length>1)return {kind:'mixed',saved:true,line:'Mixed readings'};
 if(sources.length===1)return sources[0]==='manual'?{kind:'manual',saved:true,line:'Manual'}:{kind:'recorded',saved:true,line:'Recorded · '+morningSourceLabel(visible[0].tag)};
 return ticked?{kind:'skipped',saved:false,line:'Skipped · no reading saved'}:{kind:'none',saved:false,line:''};
}
export const morningRowValues=(rec,fields,day)=>visibleMorningFields(rec,fields,day).map(f=>f.n+' '+String(f.value)).join(' · ');
