/* Bench-only pilot. Local WebGL2, no CDN or external viewer. The scene is a
   compact derivative of the user's rigged GLB, with 60 Hz sampled skin and
   equipment transforms. All lengths/poses are in the source scene's units. */
export const BENCH_ASSETS = (import.meta.env?.BASE_URL || '/optimal-8/') + 'bench-studio/';
const unit = a => { const n=Math.hypot(...a)||1; return a.map(x=>x/n); };
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos; layout(location=1) in vec3 norm;
layout(location=2) in vec2 uv; layout(location=3) in vec4 joints;
layout(location=4) in vec4 weights; layout(location=5) in vec4 tint;
uniform mat4 bones[53]; uniform mat4 model; uniform mat4 camera;
uniform bool skinned; out vec3 P; out vec3 N; out vec2 UV; out vec4 C;
void main(){mat4 m=model; if(skinned) {ivec4 j=ivec4(joints); m=bones[j.x]*weights.x+bones[j.y]*weights.y+bones[j.z]*weights.z+bones[j.w]*weights.w;}
vec4 p=m*vec4(pos,1.);P=p.xyz;N=normalize(mat3(m)*norm); UV=uv;C=tint; gl_Position=camera*p;}`;
const fs=`#version 300 es
precision highp float; in vec3 P; in vec3 N; in vec2 UV; in vec4 C; out vec4 color;
uniform sampler2D albedo;uniform sampler2D normalmap;uniform bool skinned;uniform vec4 base;uniform vec3 eye;uniform float rough;uniform float metal;
void main(){vec3 n=normalize(N), a=base.rgb; if(skinned){a=pow(texture(albedo,UV).rgb,vec3(2.2))*C.rgb;
vec3 dx=dFdx(P),dy=dFdy(P);vec2 u=dFdx(UV),v=dFdy(UV);float det=u.x*v.y-u.y*v.x;
if(abs(det)>1e-9){vec3 t=normalize((dx*v.y-dy*u.y)/det);t=normalize(t-n*dot(n,t));vec3 b=normalize((-dx*v.x+dy*u.x)/det);b=normalize(b-n*dot(n,b)-t*dot(t,b));vec3 nm=texture(normalmap,UV).rgb*2.-1.;n=normalize(n*max(.25,nm.z)+.48*(t*nm.x+b*nm.y));}}
vec3 k=normalize(vec3(.12,1.,-.8)),f=normalize(vec3(-.9,.45,.5)),r=normalize(vec3(-.4,.6,1.)),e=normalize(eye-P);
float diff=.25+1.04*max(0.,dot(n,k))+.38*max(0.,dot(n,f))+.5*max(0.,dot(n,r));
float spec=pow(max(0.,dot(n,normalize(k+e))),8.+65.*(1.-rough))*(.025+.24*metal);
float rim=pow(1.-max(0.,dot(n,e)),3.)*.022;
color=vec4(pow(clamp(a*diff+spec+rim,0.,1.),vec3(1./2.2)),1.);}`;
function program(gl){const sh=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e);}return s;};const p=gl.createProgram(),v=sh(gl.VERTEX_SHADER,vs),f=sh(gl.FRAGMENT_SHADER,fs);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const e=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw Error(e);}return p;}
function camera(yaw,el,zoom,aspect){const target=[-.025,.28,.02], eye=target.map((x,i)=>x+[1.8*Math.cos(yaw)*Math.cos(el),1.8*Math.sin(el),1.8*Math.sin(yaw)*Math.cos(el)][i]);const f=unit(target.map((x,i)=>x-eye[i])),r=unit(cross(f,[0,1,0])),u=cross(r,f),s=1.55*zoom, x=s/Math.max(1,aspect),y=s*Math.min(1,aspect),z=.3;return {eye,m:new Float32Array([r[0]*x,u[0]*y,f[0]*z,0,r[1]*x,u[1]*y,f[1]*z,0,r[2]*x,u[2]*y,f[2]*z,0,-dot(r,target)*x,-dot(u,target)*y,-dot(f,target)*z,1])};}
export function mountBenchStudio(canvas,{onReady=()=>{},onError=()=>{},base=BENCH_ASSETS}={}){
 let gl, p, raf=0, dead=false, ready=false, running=true, slowed=false, t=0,last=0,yaw=-1.05,el=.40,zoom=1,view=0;const resources=[],abort=new AbortController();let timer; const pointers=new Map(); let lastPinch=0;
 const fail=e=>{clearTimeout(timer);if(!dead)onError(e);};
 const own=(obj,deleter)=>{resources.push(()=>deleter.call(gl,obj));return obj;};
 const onLost=e=>{e.preventDefault();fail(Error('3D context lost'));};canvas.addEventListener('webglcontextlost',onLost);
 function pointerDown(e){pointers.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture?.(e.pointerId);lastPinch=0;}
 function pointerMove(e){const old=pointers.get(e.pointerId);if(!old)return;pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2){const [a,b]=[...pointers.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(lastPinch>0)zoom=Math.max(.65,Math.min(2.5,zoom*d/lastPinch));lastPinch=d;}else{yaw+=(e.clientX-old[0])*.012;el=Math.max(.08,Math.min(1.4,el+(e.clientY-old[1])*.008));}}
 function pointerUp(e){pointers.delete(e.pointerId);lastPinch=0;}
 function wheel(e){e.preventDefault();zoom=Math.max(.65,Math.min(2.5,zoom*Math.exp(-e.deltaY*.001)));}
 const listeners=[['pointerdown',pointerDown],['pointermove',pointerMove],['pointerup',pointerUp],['pointercancel',pointerUp],['lostpointercapture',pointerUp],['wheel',wheel]];listeners.forEach(([n,h])=>canvas.addEventListener(n,h,{passive:false}));
 async function start(){try{gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:false});if(!gl)throw Error('WebGL2 unavailable');p=own(program(gl),gl.deleteProgram);const [meta,buf]=await Promise.all([fetch(base+'scene.json',{signal:abort.signal}).then(r=>{if(!r.ok)throw Error('Scene unavailable');return r.json();}),fetch(base+'scene.bin',{signal:abort.signal}).then(r=>{if(!r.ok)throw Error('Geometry unavailable');return r.arrayBuffer();})]);if(dead)return;if(meta.jointCount!==53)throw Error('Unexpected rig');const arr=n=>{const a=meta.arrays[n];return new (a.type==='u2'?Uint16Array:Float32Array)(buf,a.offset,a.count);};
 const texture=async(url,slot)=>{const response=await fetch(url,{signal:abort.signal});if(!response.ok)throw Error('Texture unavailable');const blob=await response.blob();const img=await createImageBitmap(blob);if(dead){img.close();return;}const tex=own(gl.createTexture(),gl.deleteTexture);gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);img.close();gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);};await Promise.all([texture(base+'color.jpg',0),texture(base+'normal.jpg',1)]);if(dead)return;
 const data=meta.meshes.map(m=>{const vao=own(gl.createVertexArray(),gl.deleteVertexArray);gl.bindVertexArray(vao);['POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0','COLOR_0'].forEach((k,i)=>{const a=m.attrs[k];if(!a)return;const b=own(gl.createBuffer(),gl.deleteBuffer);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr(a),gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,[3,3,2,4,4,4][i],gl.FLOAT,false,0,0);});const b=own(gl.createBuffer(),gl.deleteBuffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,arr(m.indices),gl.STATIC_DRAW);return {...m,vao,mat:m.matrices?arr(m.matrices):null};});gl.bindVertexArray(null);
 const un={};['bones[0]','model','camera','skinned','albedo','normalmap','base','eye','rough','metal'].forEach(k=>un[k]=gl.getUniformLocation(p,k));gl.useProgram(p);gl.uniform1i(un.albedo,0);gl.uniform1i(un.normalmap,1);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);gl.disable(gl.CULL_FACE);
 const boneData=arr('bones'),bm=new Float32Array(53*16),mx=new Float32Array(16);function mix(src,out,i,j,k,dim){const a=i*dim,b=j*dim;for(let z=0;z<dim;z++)out[z]=src[a+z]*(1-k)+src[b+z]*k;}
 function draw(now){if(dead)return;const dt=last?Math.min(.08,(now-last)/1000):0;last=now;if(running)t=(t+dt*(slowed?.333:1))%meta.duration;const n=t/meta.duration*(meta.frames-1),i=Math.floor(n),j=Math.min(i+1,meta.frames-1),k=n-i;const w=Math.max(1,Math.round(canvas.clientWidth*Math.min(devicePixelRatio||1,2))),h=Math.max(1,Math.round(canvas.clientHeight*Math.min(devicePixelRatio||1,2)));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const c=camera(yaw,el,zoom,w/h);gl.uniformMatrix4fv(un.camera,false,c.m);gl.uniform3fv(un.eye,c.eye);mix(boneData,bm,i,j,k,53*16);gl.uniformMatrix4fv(un['bones[0]'],false,bm);
 for(const m of data){gl.bindVertexArray(m.vao);gl.uniform1i(un.skinned,m.skin?1:0);if(m.mat)mix(m.mat,mx,i,j,k,16);gl.uniformMatrix4fv(un.model,false,m.mat?mx:identity);gl.uniform4fv(un.base,m.color);gl.uniform1f(un.rough,m.rough);gl.uniform1f(un.metal,m.metal);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);}gl.bindVertexArray(null);if(!ready){ready=true;clearTimeout(timer);onReady();}raf=requestAnimationFrame(draw);}
 raf=requestAnimationFrame(draw);
 }catch(e){if(e.name!=='AbortError')fail(e);}}
 timer=setTimeout(()=>{if(!ready&&!dead){abort.abort();fail(Error("3D loading timed out"));}},15000);
 start();
 return {kind:'3d',play(on){running=!!on;},slow(on){slowed=!!on;},turn(dx){yaw+=dx*.012;},view(){view=(view+1)%4;[yaw,el]=[[-1.05,.4],[Math.PI,.25],[-Math.PI/2,.22],[-1.05,1.35]][view];return ['angle','side','front','above'][view];},stop(){if(dead)return;dead=true;abort.abort();cancelAnimationFrame(raf);clearTimeout(timer);listeners.forEach(([n,h])=>canvas.removeEventListener(n,h));canvas.removeEventListener('webglcontextlost',onLost);resources.reverse().forEach(f=>f());}};
}
