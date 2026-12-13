import { buildBody } from "./body-build.js";
import { restJ } from "./anatomy.js";

/* (brief 66) the muscle body built away from the screen, so SHOW ME stays smooth while it's made */
self.onmessage = () => {
  const b = buildBody(restJ());
  self.postMessage(b, [b.pos.buffer, b.nrm.buffer, b.a0.buffer, b.fib.buffer, b.bi.buffer, b.bw.buffer, b.seg.buffer, b.loc.buffer, b.lnrm.buffer, b.index.buffer]);
};
