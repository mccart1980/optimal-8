/* Local storage is synchronous and network-independent. Volatile values are
   retained for export after a failure, but the caller MUST receive the error. */
const mem=new Map(), deleted=new Set();
function local(){try{return typeof window!=="undefined"?window.localStorage:null}catch{return null}}
const storage={
  async get(key){
    if(deleted.has(key))return null;
    if(mem.has(key))return {key,value:mem.get(key)};
    let value=null;try{value=local()?.getItem(key)??null}catch{}
    return value==null?null:{key,value};
  },
  async set(key,value){
    const v=String(value);deleted.delete(key);
    try{const ls=local();if(!ls)throw Error("Local storage unavailable");ls.setItem(key,v);mem.delete(key)}
    catch(e){mem.set(key,v);throw e}
  },
  async delete(key){
    mem.delete(key);try{const ls=local();if(!ls)throw Error("Local storage unavailable");ls.removeItem(key);deleted.delete(key)}
    catch(e){deleted.add(key);throw e}
  },
  async list(prefix){
    let keys=[];try{keys=Object.keys(local()||{})}catch{}
    return {keys:[...new Set([...keys,...mem.keys()])].filter(k=>!deleted.has(k)&&k.startsWith(prefix||""))};
  }
};
if(typeof window!=="undefined"&&!window.storage)window.storage=storage;
export default storage;
