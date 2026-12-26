import{ct as e,ft as t,lt as n,ut as r}from"./index-DLwC404n.js";var i=`// Vertical plane A–B and a cut-away volume behind it. The probe is always on the near face.
struct Params {
  line: vec4f,     // centre x,z and unit vector towards B
  shape: vec4f,    // width m, height ASL m, depth m, mode
  view: vec4f,     // projected depth dx,dy and image size
  grids: array<vec4f, 5>, // origin, extent, horizontal spacing (zero disables a grid)
}
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var smp: sampler;
@group(0) @binding(2) var<storage, read_write> image: array<u32>;
@group(0) @binding(3) var w0: texture_3d<f32>;
@group(0) @binding(4) var i0: texture_3d<f32>;
@group(0) @binding(5) var v0: texture_3d<f32>;
@group(0) @binding(6) var h0: texture_2d<f32>;
@group(0) @binding(7) var w1: texture_3d<f32>;
@group(0) @binding(8) var i1: texture_3d<f32>;
@group(0) @binding(9) var v1: texture_3d<f32>;
@group(0) @binding(10) var h1: texture_2d<f32>;
@group(0) @binding(11) var w2: texture_3d<f32>;
@group(0) @binding(12) var i2: texture_3d<f32>;
@group(0) @binding(13) var v2: texture_3d<f32>;
@group(0) @binding(14) var h2: texture_2d<f32>;
@group(0) @binding(15) var w3: texture_3d<f32>;
@group(0) @binding(16) var i3: texture_3d<f32>;
@group(0) @binding(17) var v3: texture_3d<f32>;
@group(0) @binding(18) var h3: texture_2d<f32>;

struct Air {
  water: vec4f,   // liquid cloud, frozen cloud + snow, rain + graupel, hail
  state: vec4f,   // wind along section, vertical wind, terrain ASL, grid spacing
}
@group(0) @binding(19) var w4: texture_3d<f32>;
@group(0) @binding(20) var i4: texture_3d<f32>;
@group(0) @binding(21) var v4: texture_3d<f32>;
@group(0) @binding(22) var h4: texture_2d<f32>;
@group(0) @binding(23) var<storage, read_write> readings: array<Air>;

fn cell(q: vec3f, dx: f32, w: texture_3d<f32>, i: texture_3d<f32>, v: texture_3d<f32>, h: texture_2d<f32>) -> Air {
  let a = textureSampleLevel(w, smp, q, 0.0);
  let b = textureSampleLevel(i, smp, q, 0.0);
  let vel = textureSampleLevel(v, smp, q, 0.0).xyz;
  let bottom = textureSampleLevel(h, smp, q.xz, 0.0).x;
  return Air(max(vec4f(0), vec4f(a.z, b.x + b.y, a.w + b.z, b.w)),
    vec4f(dot(P.line.zw, vel.xz), vel.y, bottom, dx));
}
fn sampleAt(uv: vec2f, depth: f32) -> Air {
  let world = P.line.xy + P.line.zw * (uv.x - 0.5) * P.shape.x + vec2f(P.line.w, -P.line.z) * depth;
  for (var j = 0; j < 5; j++) {
    let grid = P.grids[j];
    let xy = (world - grid.xy) / grid.z;
    let margin = select(2.0 * grid.w / grid.z, 0.0, j == 4);
    if (grid.w == 0.0 || any(xy < vec2f(margin)) || any(xy > vec2f(1.0 - margin))) { continue; }
    let p = vec3f(xy.x, uv.y, xy.y);
    if (j == 0) { return cell(p, grid.w, w0, i0, v0, h0); }
    if (j == 1) { return cell(p, grid.w, w1, i1, v1, h1); }
    if (j == 2) { return cell(p, grid.w, w2, i2, v2, h2); }
    if (j == 3) { return cell(p, grid.w, w3, i3, v3, h3); }
    return cell(p, grid.w, w4, i4, v4, h4);
  }
  return Air(vec4f(0), vec4f(0));
}

fn shade(a: Air, height: f32, d: f32, near: bool) -> vec4f {
  if (a.state.w == 0.0) { return vec4f(0); }
  if (height < a.state.z + 45.0) {
    let rock = mix(vec3f(0.28, 0.25, 0.23), vec3f(0.82, 0.65, 0.43), 0.11 * d + 0.86 * smoothstep(0.0, 2600.0, a.state.z));
    return vec4f(select(rock, rock * 0.58, near), 1.0);
  }
  let q = a.water;
  let cloud = q.x + q.y;
  let rain = q.z + q.w;
  var mass = 1.0 - exp(-3.8 * cloud - 1.9 * rain);
  var rgb = mix(vec3f(0.91, 0.96, 1.0), vec3f(0.56, 0.62, 1.0), q.y / max(0.0001, cloud));
  rgb = mix(rgb, vec3f(0.15, 0.79, 0.80), smoothstep(0.007, 0.34, rain));
  rgb = mix(rgb, vec3f(0.98, 0.73, 0.24), smoothstep(0.002, 0.1, q.w));
  if (P.shape.w > 0.5) {
    let v = a.state.y;
    let strength = smoothstep(0.0, 1.0, 1.0 - exp(-abs(v) / 4.0));
    mass = max(0.16 * mass, strength);
    let motion = select(mix(vec3f(0.27, 0.85, 0.85), vec3f(0.25, 0.45, 1), smoothstep(2.0, 14.0, -v)),
      mix(vec3f(1, 0.78, 0.29), vec3f(1, 0.26, 0.25), smoothstep(2.0, 18.0, v)), v > 0.0);
    rgb = mix(vec3f(0.72, 0.83, 0.88), motion, min(1.0, strength * 2.7));
  }
  let highlight = min(1.0, log2(1.0 + 2.0 * (cloud + rain)) * 0.39);
  let brightness = (1.0 - 0.47 * d + 0.08 * (height / P.shape.y)) *
    select(0.76 + 0.33 * highlight, 1.0, P.shape.w > 0.5);
  let opacity = select(0.065, select(0.95, 0.84, P.shape.z > 0.0), near);
  return vec4f(rgb * brightness, opacity * sqrt(mass));
}

@compute @workgroup_size(8, 8)
fn section(@builtin(global_invocation_id) id: vec3u) {
  let wh = vec2u(P.view.zw);
  if (any(id.xy >= wh)) { return; }
  let pos = (vec2f(vec2u(id.x, wh.y - 1u - id.y)) + 0.5) / P.view.zw;
  var col = vec4f(0);
  let steps = select(0, 48, P.shape.z > 0.0);
  // A depth step can span more than the thickness of the ground. End each ray
  // exactly on the boundary, including the strip between the last sample and sea level.
  let exit = pos / max(P.view.xy, vec2f(0.00001));
  let last = min(1.0, min(exit.x, exit.y));
  for (var i = 0; i <= steps; i++) {
    let d = min(last, f32(i) / 48.0);
    let uv = max(vec2f(0.0), (pos - d * P.view.xy) / (vec2f(1.0) - P.view.xy));
    if (any(uv > vec2f(1))) { continue; }
    let a = sampleAt(uv, P.shape.z * d);
    let c = shade(a, uv.y * P.shape.y, d, i == 0);
    col += (1.0 - col.a) * vec4f(c.rgb * c.a, c.a);
    if (d >= last || col.a >= 0.995) { break; }
  }
  image[id.x + id.y * wh.x] = pack4x8unorm(vec4f(col.rgb / max(0.001, col.a), col.a));
  // Include both ends and the exact selected map coordinate in the probe grid.
  let intervals = wh / 4u;
  if (all(id.xy <= intervals)) {
    readings[id.x + (intervals.x + 1u) * id.y] = sampleAt(vec2f(id.xy) / vec2f(intervals), 0.0);
  }
}
`,a=2e4,o=e=>e.depth?[.154,.195]:[0,0],s=661504,c=337568,l=class{air;pipe;group;uniform;picture;values;reader;constructor(a){this.air=a;let o=a.atmos.device;this.pipe=r(o,t(o,`Storm cross-section`,i),`section`),this.uniform=o.createBuffer({size:128,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});let l=e=>o.createBuffer({size:e,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});this.picture=l(s),this.values=l(c);let u={0:this.uniform,1:o.createSampler({magFilter:`linear`,minFilter:`linear`}),2:this.picture,23:this.values};this.grids.forEach((e,t)=>{let n=3+t*4;u[n]=e.water.createView(),u[n+1]=e.ice.createView(),u[n+2]=e.wind.createView(),u[n+3]=e.structure.createView()}),this.group=n(o,this.pipe,0,u),this.reader=new e(o,999072,1)}get grids(){return[this.air.nest.model,this.air.secondary.model,this.air.atmos,this.air.outer,this.air.synoptic]}request(e,t,n){let r=this.reader.take();if(!r)return!1;let i=this.air.atmos.device,l=this.grids.flatMap((e,t)=>[e.box.ox,e.box.oz,e.box.lx,t<2&&!this.air.nests[t].active?0:e.dx]),u=new Float32Array([e.x,e.z,e.dx,e.dz,e.span,a,e.depth,Number(e.flow),...o(e),544,304,...l]);i.queue.writeBuffer(this.uniform,0,u);let d=i.createCommandEncoder(),f=d.beginComputePass();return f.setPipeline(this.pipe),f.setBindGroup(0,this.group),f.dispatchWorkgroups(68,38),f.end(),d.copyBufferToBuffer(this.picture,0,r,0,s),d.copyBufferToBuffer(this.values,0,r,s,c),i.queue.submit([d.finish()]),this.reader.deliver(r,e=>{let n=new Uint8ClampedArray(e,0,s).slice();t(new ImageData(n,544,304),new Float32Array(e,s).slice())}).catch(n),!0}},u={local:[4,40,1,18],region:[12,144,2,62],oman:[40,760,10,320]},d=47,f=30,p=544+d+21,m=304+f+36,h=e=>Math.min(1,Math.max(0,e)),g=class{parent;update;panel=document.createElement(`div`);section;canvas;picture=document.createElement(`canvas`);bearing;span;domain;previous=``;request=0;u=.5;v=.28;flow=!1;depth=!0;sample;constructor(e,t){this.parent=e,this.update=t;let n=this.panel;n.className=`storm-section`,n.hidden=!0,n.innerHTML=`<div class="cut-head"><b>Storm section</b>
      <button data-mode="water">Water &amp; ice</button><button data-mode="flow">Vertical wind</button>
      <button data-depth title="Show the air behind A–B">3D</button>
      <button data-dismiss title="Close section" aria-label="Close section">×</button></div>
      <canvas width="${p}" height="${m}" tabindex="0" aria-label="Vertical cross-section. Point or use arrow keys to read the A–B face."></canvas>
      <div class="cut-key"></div>
      <p data-probe>Reading the storm…</p>
      <div class="cut-inputs"><label>Bearing <output></output><input data-angle type="range" min="0" max="355" step="5" value="90"></label>
      <label>Width <output></output><input data-width type="range"></label></div>
      <p class="dim" data-how></p>`,e.querySelector(`.map-layout`).append(n),this.picture.width=544,this.picture.height=304,this.canvas=n.querySelector(`canvas`),this.bearing=n.querySelector(`[data-angle]`),this.span=n.querySelector(`[data-width]`);for(let e of n.querySelectorAll(`[data-mode]`))e.onclick=()=>{this.flow=e.dataset.mode===`flow`,this.controls()};this.el(`[data-depth]`).onclick=()=>{this.depth=!this.depth,this.controls()},this.el(`[data-dismiss]`).onclick=()=>this.show(!1),this.bearing.oninput=this.span.oninput=()=>this.controls();let r=e=>{let t=this.canvas.getBoundingClientRect(),n=this.area();this.u=h(((e.clientX-t.left)/t.width*p-d)/n.width),this.v=h((m-36-(e.clientY-t.top)/t.height*m)/n.height),this.paint()};this.canvas.onpointerdown=e=>{this.canvas.setPointerCapture(e.pointerId),r(e)},this.canvas.onpointermove=r,this.canvas.onkeydown=e=>{e.code.startsWith(`Arrow`)&&(e.stopPropagation(),e.preventDefault(),this.u=h(this.u+(+e.code.endsWith(`Right`)-e.code.endsWith(`Left`))/136),this.v=h(this.v+(+e.code.endsWith(`Up`)-e.code.endsWith(`Down`))/76),this.paint())}}el(e){return this.panel.querySelector(e)}get open(){return!this.panel.hidden}show(e){this.open!==e&&(this.panel.hidden=!e,this.parent.classList.toggle(`section-open`,e),this.parent.querySelector(`[data-section]`).setAttribute(`aria-pressed`,String(e)),this.request++,this.previous=``,this.sample=void 0,e&&(this.el(`[data-probe]`).textContent=`Reading the storm…`,this.canvas.getContext(`2d`).clearRect(0,0,p,m),requestAnimationFrame(()=>{this.open&&this.panel.scrollIntoView({block:`nearest`})})),this.update())}controls(){this.bearing.previousElementSibling.textContent=this.bearing.value+`°`,this.span.previousElementSibling.textContent=this.span.value+` km`,this.el(`[data-mode=flow]`).setAttribute(`aria-pressed`,String(this.flow)),this.el(`[data-mode=water]`).setAttribute(`aria-pressed`,String(!this.flow)),this.el(`[data-depth]`).setAttribute(`aria-pressed`,String(this.depth)),this.el(`.cut-key`).innerHTML=this.flow?`<span style="color:#61cbef">Descending</span><span style="color:#ff9d57">Rising</span><span>Arrows show wind along A–B</span>`:`<span style="color:#e5f4ff">Cloud</span><span style="color:#a6aaff">Ice &amp; snow</span><span style="color:#3acdcf">Rain &amp; graupel</span><span style="color:#ffc452">Hail</span>`,this.el(`[data-how]`).textContent=`Select a point on the map. Probe the front face for values.`+(this.depth?` The volume extends `+Math.round(this.span.value*.32)+` km behind A–B.`:``),this.update()}frame(e,t,n){if(!this.open)return;if(t!==this.domain){this.domain=t;let[e,n,r,i]=u[t];Object.assign(this.span,{min:e,max:n,step:r,value:i}),this.controls()}let r=this.bearing.value*Math.PI/180,i=this.span.value*1e3,a={x:n[0],z:n[1],dx:Math.sin(r),dz:-Math.cos(r),span:i,depth:this.depth?i*.32:0,flow:this.flow},o=[e.atmos.time,...Object.values(a)].join(`/`);if(this.previous===o)return a;let s=this.request+1,c=e.history;return this.section??=new l(e),this.section.request(a,(t,n)=>{this.request===s&&e.history===c&&this.open&&(this.picture.getContext(`2d`).putImageData(t,0,0),this.sample={cut:a,probes:n},this.paint())},e=>{console.error(`Storm section readback failed`,e),this.request===s&&(this.el(`[data-probe]`).textContent=`No section available. Select another point.`)})&&(this.request=s,this.previous=o),a}area(){let[e,t]=this.sample?o(this.sample.cut):[0,0];return{width:544*(1-e),height:304*(1-t),dx:544*e,dy:304*t}}paint(){if(!this.sample)return;let{probes:e,cut:t}=this.sample,n=this.canvas.getContext(`2d`),{width:r,height:i,dx:o,dy:s}=this.area(),c=e=>d+r*e,l=e=>f+304-i*e,u=(e,t,r,i)=>{n.beginPath(),n.moveTo(e,t),n.lineTo(r,i),n.stroke()};if(n.fillStyle=`#101b24`,n.fillRect(0,0,p,m),n.fillStyle=`#172c39`,n.fillRect(d+o,f,r,i),n.strokeStyle=`#526674`,n.lineWidth=1,t.depth){n.strokeRect(d+o,f,r,i);for(let e of[0,1])for(let t of[0,1])u(c(e),l(t),c(e)+o,l(t)-s)}n.fillStyle=`#112430`,n.fillRect(d,l(1),r,i),n.drawImage(this.picture,d,f),n.strokeStyle=`#99b5bf8c`,n.strokeRect(d,l(1),r,i),n.font=`14px system-ui`,n.fillStyle=`#bcd3db`,n.textAlign=`left`,n.fillText(`km ASL`,10,19),n.textAlign=`right`,n.strokeStyle=`#9dbfcb44`;for(let e=0;e<=4;e++){let r=l(e/4);n.fillText(String(e*a/4e3),38,r+4),u(d,r,c(1),r),t.depth&&u(c(1),r,c(1)+o,r-s)}n.textAlign=`center`;for(let e=0;e<=4;e++){let r=c(e/4);u(r,l(0),r,l(1));let i=t.span*(e/4-.5)*.001;n.fillText(e===0?`A`:e===4?`B`:i===0?`0 km`:String(+i.toFixed(2)),r,m-12)}if(t.flow){n.lineWidth=1.3,n.strokeStyle=`#f4fbffbf`;for(let n=4;n<77;n+=7)for(let o=4;o<137;o+=8){let s=(n*137+o)*8,d=o/136,f=n/76,p=Math.hypot(e[s+4],e[s+5]);if(f*2e4<=e[s+6]||p<1)continue;let m=e[s+4]*r/t.span,h=-e[s+5]*i/a,g=Math.min(18,5+p*.68)/Math.max(1e-5,Math.hypot(m,h)),_=g*m,v=g*h,y=c(d)+_/2,b=l(f)+v/2;u(y-_,b-v,y,b),u(y,b,y-.28*_-.2*v,b-.28*v+.2*_),u(y,b,y-.28*_+.2*v,b-.28*v-.2*_)}}let h=Math.round(this.u*136),g=Math.round(this.v*76),_=8*(h+g*137),v=h/136,y=g/76,b=c(v),x=l(y),S=a*y;n.strokeStyle=`#ffe59c`,n.lineWidth=1.4,n.beginPath(),n.arc(b,x,5,0,2*Math.PI),n.stroke(),n.setLineDash([3,4]),u(d,x,b,x),u(b,l(0),b,x),n.setLineDash([]);let C=(t.span*(v-.5)/1e3).toFixed(1)+` km · `+(S/1e3).toFixed(1)+` km ASL`,w=` · `+Math.round(e[_+7])+` m grid`,T=t=>e[_+t].toFixed(2);this.el(`[data-probe]`).textContent=C+(e[_+7]?S<e[_+6]?w+` · Below ground`:w+` · `+(e[_+5]>=0?`↑ `:`↓ `)+Math.abs(e[_+5]).toFixed(1)+` m/s
Cloud `+T(0)+` · ice `+T(1)+` · rain + graupel `+T(2)+` · hail `+T(3)+` g/kg`:` · Outside model`)}};export{g as StormSection};