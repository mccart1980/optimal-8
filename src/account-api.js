// Authentication is explicit; no account or backup request at app startup.
export class AccountAPIError extends Error {
  constructor(status,message,revision){super(message);this.status=status;this.revision=revision;}
}
export function createAccountAPI({endpoint,fetcher=fetch,allowLoopback=false}={}){
  const url=new URL(endpoint);
  if(url.username||url.password||url.search||url.hash||url.pathname!=="/")throw Error("Invalid account service URL");
  const loopback=url.protocol==="http:"&&url.hostname==="127.0.0.1"&&allowLoopback;
  if(url.protocol!=="https:"&&!loopback)throw Error("HTTPS required for account service");
  async function call(path,method="GET",body,token,timeoutMS=15000){
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),timeoutMS);
    try{
      const result=await fetcher(url.origin+path,{method,cache:"no-store",credentials:"omit",redirect:"error",signal:controller.signal,headers:{
        ...(body===undefined?{}:{"Content-Type":"application/json"}),
        ...(token?{Authorization:"Bearer "+token}:{})
      },...(body===undefined?{}:{body:JSON.stringify(body)})});
      const data=await result.json();
      if(!result.ok)throw new AccountAPIError(result.status,data.error||"Account request failed",data.revision);
      return data;
    }finally{clearTimeout(timeout);}
  }
  return {
    register:(email,password)=>call("/v1/register","POST",{email,password}),
    login:(email,password)=>call("/v1/login","POST",{email,password}),
    me:token=>call("/v1/me","GET",undefined,token),
    logout:token=>call("/v1/logout","POST",undefined,token),
    analyzeReference:(token,request)=>call("/v1/physique/suggest","POST",request,token,35000),
    getBackup:token=>call("/v1/backup","GET",undefined,token),
    putBackup:(token,request)=>call("/v1/backup","PUT",request,token),
    deleteAccount:(token,password)=>call("/v1/account","DELETE",{password,confirm:"DELETE"},token),
  };
}
