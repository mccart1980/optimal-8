import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
const f=vi.hoisted(()=>({render:vi.fn(),install:vi.fn(),accounts:vi.fn(),update:vi.fn()}));
vi.mock('react-dom/client',()=>({createRoot:()=>({render:f.render})}));
vi.mock('./App.jsx',()=>({default:function FixtureApp(){return null;}}));
vi.mock('./native-storage.js',()=>({installNativeStorage:f.install}));
vi.mock('./native-account-runtime.js',()=>({initNativeAccountRuntime:f.accounts}));
vi.mock('./update.js',()=>({keepUpToDate:f.update}));
const text=x=>typeof x==='string'?x:Array.isArray(x)?x.map(text).join(' '):x?.props?text(x.props.children):'';
const latest=()=>f.render.mock.lastCall?.[0];
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
beforeEach(()=>{vi.resetModules();vi.clearAllMocks();vi.stubEnv('MODE','native');vi.useFakeTimers();});
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();});
describe('native startup feedback while the record bridge is pending',()=>{
 it('shows a readable opening status immediately, then a safe slow-start notice, and never mounts training before records return',async()=>{
  const d=deferred();f.install.mockReturnValue(d.promise);
  await import('./main.jsx');await settle();
  expect(text(latest())).toMatch(/Opening your training records/);
  expect(latest().props.role).toBe('status');
  await vi.advanceTimersByTimeAsync(12000);
  expect(text(latest())).toMatch(/Still opening your training records/);
  expect(text(latest())).toMatch(/Close and reopen/);
  expect(f.accounts).not.toHaveBeenCalled();
  const store={invented:true};d.resolve(store);await vi.waitFor(()=>expect(f.accounts).toHaveBeenCalledWith(store));
  await vi.waitFor(()=>expect(latest()?.type?.name||String(latest()?.type)).not.toBe('main'));
  const calls=f.render.mock.calls.length;await vi.advanceTimersByTimeAsync(30000);
  expect(f.render.mock.calls.length).toBe(calls);
 });
 it('a definite read failure keeps training unavailable and does not initialize optional accounts or restart the loading timer',async()=>{
  f.install.mockRejectedValue(Error('invented unavailable record store'));
  await import('./main.jsx');
  await vi.waitFor(()=>expect(text(latest())).toMatch(/Training records unavailable/));
  expect(text(latest())).toMatch(/not been replaced/);expect(f.accounts).not.toHaveBeenCalled();
  const calls=f.render.mock.calls.length;await vi.advanceTimersByTimeAsync(30000);expect(f.render.mock.calls.length).toBe(calls);
 });
});
