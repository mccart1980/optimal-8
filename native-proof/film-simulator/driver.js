/* CI only: actual native WKWebView, production components and assets; no synthetic media API. */
(() => {
  const realDate = globalThis.Date;
  const wallOffset = new realDate("2026-12-28T09:00:00Z").getTime() - realDate.now();
  // An invented Monday. Preserve ticking time, Date.parse/UTC and native media clocks.
  function ProofDate(...args) {
    if (!new.target) return new realDate(realDate.now() + wallOffset).toString();
    return args.length ? new realDate(...args) : new realDate(realDate.now() + wallOffset);
  }
  ProofDate.prototype = realDate.prototype;
  Object.setPrototypeOf(ProofDate, realDate);
  ProofDate.now = () => realDate.now() + wallOffset;
  globalThis.Date = ProofDate;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const visible = e => !!(e && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && getComputedStyle(e).display !== "none");
  const normalize = v => String(v || "").replace(/\s+/g, " ").trim();
  const buttons = (root = document) => [...root.querySelectorAll("button")].filter(visible);
  const named = (name, root = document) => buttons(root).find(e => [e.getAttribute("aria-label"), e.textContent].some(v => normalize(v) === name));
  const find = (selector, root = document) => [...root.querySelectorAll(selector)].find(visible);
  const waitFor = async (fn, description, timeout = 15000) => {
    const start = performance.now();
    while (performance.now() - start < timeout) {
      const x = fn();
      if (x) return x;
      await sleep(100);
    }
    throw Error("Timed out: " + description);
  };
  const tap = async e => { e.scrollIntoView({block:"center",behavior:"instant"}); e.click(); await sleep(300); };
  const traces = [];
  const progress = (stage, detail=null) => { globalThis.__FIGHTER_FILM_PROOF_PROGRESS__=JSON.stringify({stage,detail}); };
  progress("driver loaded");
  const result = { platform: "iPhone simulator / actual Capacitor WKWebView", source: null, appEntry: "Train → start workout → session list → exercise card → Show Me", inventedDate: "2026-12-28", tapMethod: "DOM button click via proof-only script, not hardware tap or trusted fallback gesture", stages: traces, inline: null, showMe: null, error: null };
  const describe = (v) => ({
    at: performance.now(),
    currentTime: v.currentTime,
    duration: Number.isFinite(v.duration) ? v.duration : null,
    paused: v.paused, ended: v.ended, readyState: v.readyState, networkState: v.networkState,
    decodedFrames: typeof v.getVideoPlaybackQuality === "function" ? v.getVideoPlaybackQuality().totalVideoFrames : null,
    dimensions: [v.videoWidth, v.videoHeight], playbackRate: v.playbackRate,
    error: v.error ? {code:v.error.code,message:v.error.message} : null,
    // retain local path or blob scheme, never user records
    source: v.currentSrc.startsWith("blob:") ? "blob:" : v.currentSrc
  });
  async function observe(v, label) {
    const frames = [];
    let callbackId = null, done = false;
    const frameCallback = (now, metadata) => {
      if (done) return;
      frames.push({mediaTime:metadata.mediaTime,presentedFrames:metadata.presentedFrames});
      callbackId = v.requestVideoFrameCallback(frameCallback);
    };
    if (typeof v.requestVideoFrameCallback === "function") callbackId = v.requestVideoFrameCallback(frameCallback);
    const samples = [];
    for (let i = 0; i <= 14; i++) {
      samples.push(describe(v));
      if (i < 14) await sleep(350);
    }
    done = true;
    if (callbackId !== null && typeof v.cancelVideoFrameCallback === "function") v.cancelVideoFrameCallback(callbackId);
    const forward = samples.slice(1).reduce((sum,x,i) => sum + Math.max(0,x.currentTime - samples[i].currentTime), 0);
    const distinctFrameTimes = new Set(frames.map(x=>x.mediaTime.toFixed(3))).size;
    const decodedDelta = samples.at(-1).decodedFrames === null || samples[0].decodedFrames === null ? null : samples.at(-1).decodedFrames - samples[0].decodedFrames;
    const framesProven = distinctFrameTimes >= 2 || (decodedDelta !== null && decodedDelta >= 2);
    return {label, elapsedMs:Math.round(samples.at(-1).at-samples[0].at), forwardSeconds:Math.round(forward*1000)/1000, distinctFrameTimes, decodedDelta, frameCallbacks:frames.length, samples, passed:forward >= .5 && framesProven && samples.some(x=>x.dimensions[0]>0 && !x.paused && !x.error)};
  }
  async function observeOrRecord(root, selector, label) {
    const begin=performance.now();
    let v = null;
    while (performance.now()-begin<8000) { v=find(selector,root); if (v) break; await sleep(100); }
    if (!v) return {label, passed:false, reason:"No visible HTML video element", visibleText:normalize(root.textContent).slice(0,500)};
    v.scrollIntoView({block:"center",behavior:"instant"});
    return observe(v,label);
  }
  async function run() {
    try {
      // storage.js installs a temporary localStorage wrapper before the native
      // bridge completes. The real native store alone has atomic snapshot().
      progress("waiting for native record store");
      await waitFor(()=>typeof globalThis.storage?.snapshot==="function","native record store",30000);
      progress("native store ready");
      const fixture=await globalThis.storage.get("o8s-film-proof-fixture");
      if (fixture?.value !== "true") { progress("fixture missing",fixture?.value??null); return; }
      progress("fixture verified");
      const marker = await fetch("/fighter-product.json").then(r=>r.json());
      result.source = marker.commit;
      await waitFor(()=>find(".o8-root"),"native app ready",30000);
      progress("app ready");
      // First app launch creates the disposable record store; only the seeded run can navigate.
      const ageGate=find('[data-testid="age-gate"]');
      if (ageGate) {
        const age=ageGate.querySelector("input");
        if (age) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(age,"35"); age.dispatchEvent(new Event("input",{bubbles:true})); age.dispatchEvent(new Event("change",{bubbles:true})); }
        const next=named("CONTINUE",ageGate); if(next) await tap(next);
      }
      const train=await waitFor(()=>named("Train",document.querySelector("nav")||document),"Train in normal navigation");
      await tap(train); traces.push("Train"); progress("Train");
      const later=named("NOT NOW"); if(later) await tap(later);
      await tap(await waitFor(()=>find('[data-testid="hero-go"]'),"Start session"));
      traces.push("workout entry"); progress("workout entry");
      await waitFor(()=>named("None apply - confirm")||find('[data-testid="now-card"]'),"readiness/card");
      const none=named("None apply - confirm"); if(none) await tap(none);
      for(const name of ["TRAIN AS PLANNED","CONTINUE TO WORKOUT"]) { const b=named(name); if(b)await tap(b); }
      await waitFor(()=>find('[data-testid="now-card"]'),"first exercise");
      result.clips = [];
      async function selectExercise(pattern) {
        const list=await waitFor(()=>named("SESSION LIST"),"session list control"); await tap(list);
        const menu=await waitFor(()=>find('[data-testid="session-list"]'),"session list menu");
        const options=buttons(menu);
        result.session=options.map(x=>normalize(x.textContent));
        const chosen=options.find(x=>pattern.test(normalize(x.textContent)));
        if(!chosen)throw Error("Missing exact session exercise "+pattern);
        const name=normalize(chosen.textContent);
        await tap(chosen);
        const card=await waitFor(()=>find('[data-testid="now-card"]'),"selected exercise card");
        traces.push("exercise: "+name); progress("exercise",name);
        return {card,name};
      }
      for (const target of [
        {pattern:/^Back Squat\d*$/i, figure:"squat", side:true},
        {pattern:/^Kneeling Jump into Box Jump\d*$/i, figure:"kneel_box"},
        {pattern:/^Single-leg calf raise, slow\d*$/i, figure:"calf_smith"}
      ]) {
        const {card,name}=await selectExercise(target.pattern);
        const proof={name,figure:target.figure};
        result.clips.push(proof);
        proof.inline=await observeOrRecord(card,'video[data-testid="inline-studio"]',"inline");
        const showButton=await waitFor(()=>find('[data-testid="showme-open"]',card)||find('[data-testid="showme-row"]',card),"Show Me button");
        await tap(showButton);
        const dialog=await waitFor(()=>find('[data-testid="showme"]'),"Show Me dialog");
        proof.showMeFigure=dialog.getAttribute("data-figure");
        proof.showMeKind=dialog.getAttribute("data-kind");
        traces.push("Show Me: "+proof.showMeFigure); progress("Show Me",proof.showMeFigure);
        proof.showMe=await observeOrRecord(dialog,'video[data-testid="showme-picture"]',"Show Me");
        if(target.side){
          await tap(await waitFor(()=>find('[data-testid="studio-angle-side"]',dialog),"side view"));
          proof.side=await observeOrRecord(dialog,'video[data-testid="showme-picture"]',"Show Me side");
          proof.sidePath=proof.side.samples?.[0]?.source?.endsWith("/side.mp4")||proof.side.samples?.at(-1)?.source?.endsWith("/side.mp4")||false;
        }
        proof.passed=!!(proof.inline.passed&&proof.showMe.passed&&proof.showMeKind==="studio"&&proof.showMeFigure===target.figure&&(!target.side||proof.side.passed&&proof.sidePath));
        await tap(await waitFor(()=>find('[data-testid="showme-close"]',dialog),"return to workout"));
        await waitFor(()=>!find('[data-testid="showme"]'),"Show Me closed");
      }
      const missing=await selectExercise(/^Single-leg leg extension, slow\d*$/i);
      const warning=find('[data-testid="no-video"]',missing.card);
      result.missing={name:missing.name,warning:normalize(warning?.textContent),hasInlineFilm:!!find('video[data-testid="inline-studio"]',missing.card),hasCoaching:!!find('[data-testid="workout-coaching"]',missing.card)};
      result.missing.passed=/no video/i.test(result.missing.warning)&&!result.missing.hasInlineFilm&&result.missing.hasCoaching;
      result.passed=result.clips.length===3&&result.clips.every(c=>c.passed)&&result.missing.passed;
    } catch(e) {
      result.error=String(e);
      result.passed=false;
      result.visibleText=normalize(document.body.textContent).slice(0,700);
    }
    globalThis.__FIGHTER_FILM_PROOF_RESULT__=JSON.stringify(result);
    progress("complete",result.error);
    document.documentElement.dataset.fighterFilmProof="done";
  }
  // This code is loaded before the application's own entry point. Do not mount substitute components.
  if(document.readyState==="loading") window.addEventListener("DOMContentLoaded",()=>run(),{once:true});
  else run();
})();