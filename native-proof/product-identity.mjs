// Offline product profile used by unsigned proofs and, only after approval,
// a separately protected signer. Personal is the existing installed identity.
export const PRODUCTS = Object.freeze({
  personal:Object.freeze({
    variant:"personal",
    phone:"com.optimalfighter.training",
    widget:"com.optimalfighter.training.TimerWidget",
    watch:"com.optimalfighter.training.watchkitapp",
    watchExtension:"com.optimalfighter.training.watchkitapp.watchkitextension",
    name:"Optimal Fighter",widgetName:"Fighter Timer",watchName:"Fighter Watch"
  }),
  beta:Object.freeze({
    variant:"beta",
    phone:"com.optimalfighter.training.beta",
    widget:"com.optimalfighter.training.beta.TimerWidget",
    watch:"com.optimalfighter.training.beta.watchkitapp",
    watchExtension:"com.optimalfighter.training.beta.watchkitapp.watchkitextension",
    name:"Fighter BETA",widgetName:"Fighter BETA Timer",watchName:"Fighter BETA Watch"
  })
});
export function product(variant) {
  if (!Object.hasOwn(PRODUCTS,variant)) throw Error("Choose personal or beta explicitly.");
  return PRODUCTS[variant];
}
export function assertOfflineEnvironment(env) {
  // Do not inspect or print values of secrets. Reject any configured
  // account/remote URL, StoreKit catalogue, or development-only coach panel.
  const prohibited=Object.keys(env).filter(key=>
    (/^VITE_FIGHTER_.*(?:ENDPOINT|URL|HOST)$/.test(key) || key==="VITE_FIGHTER_STORE_PRODUCTS")
      ? String(env[key]??"").trim()!==""
      : ["VITE_FIGHTER_COACH_DEV","VITE_FIGHTER_ADAPTIVE_DEV"].includes(key)
        && !["","false","0"].includes(String(env[key]??"").trim())
  );
  if(prohibited.length) throw Error("Offline proof refuses configured features: "+prohibited.sort().join(", "));
}
export function productEnvironment(variant,loaded,env) {
  const p=product(variant);
  assertOfflineEnvironment({...loaded,...env});
  return {...env,FIGHTER_PRODUCT_VARIANT:p.variant,VITE_FIGHTER_PRODUCT_VARIANT:p.variant};
}
export function generatedProductConfig(config,variant) {
  const p=product(variant);
  // Only generated native config from an expected local personal sync may
  // be retagged. Refuse remote WebViews or live-update configuration.
  if (config?.appId!==PRODUCTS.personal.phone ||
      config?.appName!==PRODUCTS.personal.name ||
      config?.webDir!=="dist-native" ||
      config?.server?.url ||
      config?.plugins?.LiveUpdates) throw Error("Expected a fresh local Capacitor sync; no remote web app permitted.");
  return {...config,appId:p.phone,appName:p.name};
}
