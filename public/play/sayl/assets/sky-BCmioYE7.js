import{A as e,B as t,D as n,E as r,G as i,I as a,L as o,N as s,P as c,R as l,W as u,X as d,Y as f,ct as p,dt as m,et as h,ft as g,j as _,k as v,lt as y,ot as b,pt as x,ut as S}from"./index-DLwC404n.js";import{r as C,t as w}from"./history-b9qNpt5W.js";var T=896,E=23.3,D=57.6,O=111195,k=O*Math.cos(E*Math.PI/180),A=e=>Math.min(894.999,Math.max(0,e)),j=class e{data;x0;z0;box;view;constructor(e,t,n){this.data=e,this.x0=t,this.z0=n;let r=1e3*T;this.box={ox:t-r/2,oz:n-r/2,lx:r,ly:2e4,lz:r},this.view={ox:t-384e3,oz:n-384e3,lx:768e3,ly:2e4,lz:768e3}}static async load(t,n,r){let i=await fetch(`/play/sayl/lands/oman.i16`);if(!i.ok)throw Error(`Oman terrain could not load (${i.status})`);let a=await i.arrayBuffer();if(a.byteLength!==T*T*2)throw Error(`Incomplete Oman terrain`);return new e(new Int16Array(a),n+(D-(t.lon??57.3))*k,r+(t.lat-E)*O)}map(e,t){return[this.x0+(t-D)*k,this.z0+(E-e)*O]}degrees(e,t){return[E-(t-this.z0)/O,D+(e-this.x0)/k]}height(e,t){let n=A((e-this.x0)*.001+447.5),r=A((t-this.z0)*.001+447.5),i=Math.floor(n),a=Math.floor(r),o=n-i,s=r-a,c=a*T+i,l=this.data;return(1-s)*((1-o)*l[c]+o*l[c+1])+s*((1-o)*l[c+T]+o*l[c+T+1])}columns(e,t,n){let{ox:r,oz:i,lx:a,lz:o}=this.box,s=a/e,c=o/t,l=new Float32Array(4*e*t),u=new Float32Array(e*t);for(let a=0;a<t;a++)for(let t=0;t<e;t++){let o=0,d=0;for(let e=0;e<5;e++)for(let n=0;n<5;n++){let l=this.height(r+s*(t+.1+e/5),i+c*(a+.1+n/5));d+=Math.max(0,l),l<=0&&o++}let f=t+a*e,p=d/25,m=Math.min(1,p/1300);u[f]=p,l.set(o>=13?[28,1,0,0]:[.88+.42*m,.04+.016*o,.8-.7*m,Math.round(p/n)],4*f)}return{data:l,ground:u}}},M=e=>Math.min(1,Math.max(0,e)),N=e=>Math.cos(2*Math.PI*(e-203)/365),P=e=>Math.tanh(2*N(e)),F=class{model;atlas;doy;temperature;normal;evaporation;last=0;sea=[];constructor(e,t,n,r,i=0,a=0){this.model=e,this.atlas=t,this.doy=n;let o=e;this.temperature=new Float32Array(o.NC),this.normal=new Float32Array(o.NC),this.evaporation=new Float32Array(o.NC);let s=N(n),c=Math.exp(-i/4.5);for(let e=0;e<o.NC;e++){if(o.colData[4*e+1]<.9)continue;this.sea.push(e);let[n,i]=t.degrees(o.box.ox+(e%o.nx+.5)*o.dx,o.box.oz+(Math.floor(e/o.nx)+.5)*o.dz),l=M((n-24.3)/1.5)*M(57.3-i),u=M((23.6-n)/2)*M((i-57.8)/1.5)*Math.max(0,s),d=27.6-.32*(n-23.5)+(3.1+2.4*l)*s-3.8*u;this.normal[e]=d,this.temperature[e]=Math.max(18,Math.min(35,d+a+(r?c*(r.temperature[e]-r.normal[e]):0)))}}cell(e,t){let n=this.model,r=Math.floor((e-n.box.ox)/n.dx),i=Math.floor((t-n.box.oz)/n.dz);return r>=0&&i>=0&&r<n.nx&&i<n.nz?r+n.nx*i:-1}upload(e){let t=!1;for(let n=0;n<e.NC;n++){if(e.colData[n*4+1]<.9)continue;let r=e===this.model?n:this.cell(e.box.ox+(n%e.nx+.5)*e.dx,e.box.oz+(Math.floor(n/e.nx)+.5)*e.dz);e.colData[n*4]=this.temperature[r]||27.6+3.1*N(this.doy),t=!0}t&&e.updateSurface()}step(e,t){if(!t||e-this.last<300)return!1;let n=e-this.last,r=this.model;this.last=e;let i=Math.max(0,Math.cos(Math.PI*(r.hour-12)/12));for(let e of this.sea){let r=e*4,a=this.temperature[e],o=Math.hypot(t.flow[r],t.flow[r+1]),s=3.81*Math.exp(17.67*a/(a+243.5)),c=Math.min(65e-5,145e-8*(2+o)*Math.max(0,s-t.surface[r+2]));this.evaporation[e]=c*3600;let l=i*710*(.18+.82*Math.exp(-t.cols[r+3]/230))-92-25e5*c-1.42*(o+2)*(a-t.flow[r+3]),u=Math.max(0,o-13)**2*15e-8*M((a-this.normal[e]+5)/4);this.temperature[e]=Math.max(18,Math.min(35,a+n*(l/205e5-u+(this.normal[e]-a)/388800)))}return!0}},I=class{initial;village;x;z;u;w;t;phase;pressure;sea=0;sst=0;peak;closest=1/0;closestHour=0;path=[];wind;nextFix=0;constructor(e,t,n){this.initial=e,this.village=n,[this.x,this.z]=e.centre(t),[this.u,this.w]=e.at(t).v,this.t=t,this.phase=e.spin*(t-e.tc),this.wind=e.at(t),this.pressure=this.peak=this.wind.set.pressure,this.record()}get name(){return i(this.wind.set)}centre(e){return[this.x+this.u*(e-this.t),this.z+this.w*(e-this.t)]}record(){let e=Math.hypot(this.x-this.village[0],this.z-this.village[1])/1e3;e<this.closest&&(this.closest=e,this.closestHour=6+this.t/3600),this.t<this.nextFix||(this.path.push({x:this.x,z:this.z,t:this.t,pressure:this.pressure,speed:Math.hypot(this.u,this.w)}),this.nextFix=this.t+300)}step(e,t,n,r){let i=e-this.t;if(i<60)return;let a=n.model,o=0,s=0,c=0,l=0,d=0,f=0;for(let e=0;e<32;e++){let t=e*Math.PI/16,i=Math.cos(t),a=Math.sin(t),u=this.wind.rw*(e%2?1.2:.55),p=n.cell(this.x+i*u,this.z+a*u),m=n.temperature[p];if(m&&(s+=m,o++),!r)continue;p>=0&&(c+=M(r.cols[4*p+3]/1200));let h=n.cell(this.x+i*138e3,this.z+a*138e3);h>=0&&(l+=r.flow[h*4],d+=r.flow[h*4+1],f++)}if(this.sea=o/32,this.sst=o?s/o:0,this.initial.set.path){let t=this.initial.at(e);[this.x,this.z]=t.centre(e),[this.u,this.w]=t.v,this.wind=t,this.pressure=t.set.pressure,this.peak=Math.min(this.peak,this.pressure),this.phase+=t.spin*i,this.t=e,this.record();return}let p=M((t.air.shear-7)/23),m=3+89*(M((this.sst-25.3)/5.5)*this.sea*M(t.air.aloft/.8)*(1-.76*p))*(.64+.36*c/32),h=1010-this.pressure,g=h<m?17:9+13*this.sea;this.pressure-=(m-h)*(1-Math.exp(-i/(3600*g))),this.peak=Math.min(this.peak,this.pressure),this.wind=new u({...this.initial.set,pressure:this.pressure},this.village,t.ground.lat);let _=Math.min(a.ny-1,Math.floor(3900/a.dy)),v=a.levels,y=r?r.mean[_*8+2]:v.u[_],b=r?r.mean[_*8+3]:v.w[_],x=Math.exp(-i/21600),S=.36*this.initial.v[0]+.42*y+.13*(f>24?l/f:y)-.25,C=.36*this.initial.v[1]+.42*b+.13*(f>24?d/f:b)-.36-.55*this.sea;this.u=x*this.u+(1-x)*S,this.w=x*this.w+(1-x)*C,this.x+=this.u*i,this.z+=this.w*i,this.phase+=this.wind.spin*i*(.4+this.wind.vmax/57),this.t=e,this.record()}},L=`// Exchange takes place before the destination pressure projection. Both grids share sea level.
struct Exchange {
  shape: vec4f,      // destination nx, ny, nz, feedback weight
  delta: vec4f,      // position of destination origin relative to source in source UV, taper
  size: vec4f,       // destination cell in source UV
  offset: vec4f,       // offset into previous fine volume in fine UV, overlap enabled
  tile: vec4f,       // first and last destination columns to visit
}
@group(0) @binding(0) var<uniform> E: Exchange;
@group(0) @binding(1) var terrain: texture_2d<f32>;
@group(0) @binding(2) var<storage, read_write> motion: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> liquid: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> frozen: array<vec4f>;
@group(0) @binding(5) var linear: sampler;
@group(0) @binding(6) var wind: texture_3d<f32>;
@group(0) @binding(7) var water: texture_3d<f32>;
@group(0) @binding(8) var ice: texture_3d<f32>;
@group(0) @binding(9) var oldWind: texture_3d<f32>;
@group(0) @binding(10) var oldWater: texture_3d<f32>;
@group(0) @binding(11) var oldIce: texture_3d<f32>;
@group(0) @binding(12) var<storage, read_write> ground: array<vec4f>;
@group(0) @binding(13) var<storage, read> oldGround: array<vec4f>;
@group(0) @binding(14) var<storage, read> parentGround: array<vec4f>;

fn edgeWeight(uv: vec3f) -> f32 {
  let d = 0.5 - max(abs(uv.x - 0.5), abs(uv.z - 0.5));
  return smoothstep(0.025, E.delta.w, d);
}

fn faces(v: vec4f, g: vec3u) -> vec4f {
  let n = vec2u(E.shape.xz);
  let west = (g.xz + n - vec2u(1, 0)) % n;
  let north = (g.xz + n - vec2u(0, 1)) % n;
  let here = textureLoad(terrain, g.xz, 0).w;
  let h = vec3f(textureLoad(terrain, west, 0).w, here + 1.0, textureLoad(terrain, north, 0).w);
  return vec4f(select(vec3f(0), v.xyz, vec3f(f32(g.y)) >= max(h, vec3f(here))), v.w);
}

// Average eight samples over the coarse control volume. Blend only inside the fine grid's free interior.
// The destination owns its precipitation ledger. Importing surface totals here would count the rain twice.
@compute @workgroup_size(4, 4, 4)
fn feedback(@builtin(global_invocation_id) gid: vec3u) {
  let g = gid + vec3u(u32(E.tile.x), 0, u32(E.tile.y));
  if (g.x >= u32(E.tile.z) || g.z >= u32(E.tile.w) || g.y >= u32(E.shape.y)) { return; }
  let c = g.x + u32(E.shape.x) * g.z;
  if (f32(g.y) < textureLoad(terrain, g.xz, 0).w) { return; }
  let q = c + g.y * u32(E.shape.x * E.shape.z);
  let uv = E.delta.xyz + (vec3f(g) + 0.5) * E.size.xyz;
  let a = E.shape.w * edgeWeight(uv);
  if (a <= 0.0) { return; }
  var v = vec4f(0); var s = vec4f(0); var f = vec4f(0);
  for (var i = 0u; i < 8u; i++) {
    let d = vec3f(vec3u(i & 1u, (i >> 1u) & 1u, i >> 2u)) * 0.5 - 0.25;
    let p = uv + d * E.size.xyz;
    let w = textureSampleLevel(wind, linear, p, 0.0);
    // Bias the velocities toward the west, lower and north faces.
    v += w * vec4f(1.0 - 3.0 * d, 1.0);
    s += textureSampleLevel(water, linear, p, 0.0);
    f += textureSampleLevel(ice, linear, p, 0.0);
  }
  motion[q] = faces(mix(motion[q], v * 0.125, a), g);
  liquid[q] = mix(liquid[q], s * 0.125, a);
  frozen[q] = mix(frozen[q], f * 0.125, a);
}

fn column(uv: vec3f, n: vec2u) -> u32 {
  let p = vec2u(clamp(uv.xz * vec2f(n), vec2f(0), vec2f(n) - 1.0));
  return p.x + p.y * n.x;
}

// A moving nest retains its overlapping solution and only imports newly exposed air from the coarser grid.
@compute @workgroup_size(4, 4, 4)
fn recenter(@builtin(global_invocation_id) g: vec3u) {
  if (any(g >= vec3u(E.shape.xyz))) { return; }
  let c = g.x + u32(E.shape.x) * g.z;
  let q = c + g.y * u32(E.shape.x * E.shape.z);
  let uv = E.delta.xyz + (vec3f(g) + 0.5) * E.size.xyz;
  let prev = (vec3f(g) + 0.5) / E.shape.xyz + E.offset.xyz;
  let a = E.offset.w * edgeWeight(prev);
  let u = mix(textureSampleLevel(wind, linear, uv, 0.0), textureSampleLevel(oldWind, linear, prev, 0.0), a);
  motion[q] = faces(u, g);
  liquid[q] = mix(textureSampleLevel(water, linear, uv, 0.0), textureSampleLevel(oldWater, linear, prev, 0.0), a);
  frozen[q] = mix(textureSampleLevel(ice, linear, uv, 0.0), textureSampleLevel(oldIce, linear, prev, 0.0), a);
  if (g.y == 0u) {
    let w = parentGround[column(uv, textureDimensions(wind).xz)];
    ground[c] = mix(w, oldGround[column(prev, vec2u(E.shape.xz))], a);
  }
}
`,R=class{device;params;returnAir;seed;smp;groups=new Map;shifts=new Map;oldGround;constructor(e){this.device=e;let t=g(e,`Two-way nesting`,L);this.returnAir=S(e,t,`feedback`),this.seed=S(e,t,`recenter`),this.params=e.createBuffer({size:80,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.smp=e.createSampler({magFilter:`linear`,minFilter:`linear`})}resources(e,t,n){let r=n?this.shifts:this.groups,i=n?t:e,a=r.get(i);if(a)return a;let o=n?this.seed:this.returnAir;n&&(this.oldGround??=this.device.createBuffer({size:t.wet.size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}));let s=n?{9:t.wind.createView(),10:t.water.createView(),11:t.ice.createView(),12:t.wet,13:this.oldGround,14:e.wet}:{},c=[0,1].map(n=>y(this.device,o,0,{0:this.params,1:t.col,2:t.vel[n],3:t.s0[n],4:t.s1[n],5:this.smp,6:e.wind.createView(),7:e.water.createView(),8:e.ice.createView(),...s}));return r.set(i,c),c}feedback(e,t){this.transfer(e,e.parent,t)}move(e,t,n){this.transfer(e.parent,e,1,[t[0]/e.box.lx,0,t[1]/e.box.lz,Number(n)]),e.refresh()}transfer(e,t,n,r){let i=this.device,a=e.box,o=t.box,s=this.resources(e,t,!!r)[t.cur],c=Math.max(0,Math.floor((a.ox-o.ox)/t.dx)),l=Math.max(0,Math.floor((a.oz-o.oz)/t.dz)),u=Math.min(t.nx,Math.ceil((a.ox+a.lx-o.ox)/t.dx)),d=Math.min(t.nz,Math.ceil((a.oz+a.lz-o.oz)/t.dz));i.queue.writeBuffer(this.params,0,new Float32Array([t.nx,t.ny,t.nz,n,(o.ox-a.ox)/a.lx,0,(o.oz-a.oz)/a.lz,r?.1:.21,t.dx/a.lx,t.dy/a.ly,t.dz/a.lz,0,...r??[0,0,0,0],c,l,u,d]));let f=i.createCommandEncoder();r&&f.copyBufferToBuffer(t.wet,0,this.oldGround,0,t.wet.size);let p=f.beginComputePass();p.setPipeline(r?this.seed:this.returnAir),p.setBindGroup(0,s),p.dispatchWorkgroups(Math.ceil((u-c)/4),Math.ceil(t.ny/4),Math.ceil((d-l)/4)),p.end(),i.queue.submit([f.finish()])}},z=e=>Math.min(1,Math.max(0,e)),B=class{set;span;start;duration;events=[];vx;vz;pulse=0;strength;spots=[];constructor(e,t){this.set=e,this.span=t,this.start=e.delay*60,this.duration=r[e.kind],this.vx=Math.sin(Math.PI*e.bearing/180),this.vz=-Math.cos(Math.PI*e.bearing/180),this.strength=e.power/100}step(e,t,r,i){let a=e.time-this.start,o=this.set.kind;if(a<0||a>this.duration+180){this.events.length=0;return}let s=o===`burst`,c=o===`spout`,l=o===`outbreak`,u=o===`haboob`;this.events.length=0;let d=l?2:c||s?1:0;for(let t=0;t<d;t++){let o=a-t*168;if(o<0||o>this.duration)continue;let l=n(this.set,this.span,o,t),u=r(l.x,l.z)<0,d=z((o-18)/(s?70:142))*z((this.duration-o)/154),f=z(d*1.16*Math.sqrt(this.strength)),p=(s?38:c?34:t?43:59)*this.strength,m=s?Math.min(1560,216+o*4.35):(c?70:t?83:128)*(.88+.16*Math.sin(o*.022)),h=s?1500:c?760:t?1370:1210,g=this.spots[t];g||(g={id:i.length+1,kind:s?`outflow`:`vortex`,...l,born:e.time,sustained:e.time,last:e.time,radius:m,depth:f,speed:0,sign:1,peak:p,base:h,track:[],touchdown:!1,controlled:!0,water:u},this.spots[t]=g,i.push(g));let _=p*d*(.94+.06*Math.sin(o*.039));Object.assign(g,{...l,last:e.time,sustained:e.time,depth:f,speed:_,radius:m,water:u}),(!g.track.length||g.last-g.track[g.track.length-1].t>=12)&&g.track.push({...l,t:g.last}),this.events.push(g)}if(a<this.pulse||a>this.duration)return;this.pulse=a+24;let f=(e,t,n,r,i,a,o,s=0,c=0,l=0)=>{let u=t-e.box.ox,d=r-e.box.oz;Math.min(u,d,e.box.lx-u,e.box.lz-d)<0||e.inject(u,n,d,i,a,o,s,c,l)},p=n(this.set,this.span,a),m=this.strength*z((this.duration-a)/160),h=Math.max(0,r(p.x,p.z)),g=[e,...t.filter(e=>e.active).map(e=>e.model)];for(let t of g){let{x:n,z:i}=p;if(u)for(let e=-4;e<=4;e++){let a=n-this.vz*e*900,o=i+this.vx*e*900,s=Math.max(0,r(a,o));s>0&&f(t,a,s+280,o,1250,900,[-.92*m,0,.5*m,1680*m])}else if(o===`hail`){let r=Math.min(e.ny-1,Math.floor((h+2600)/e.dy)),a=e.levels,o=n-a.u[r]*178,s=i-a.w[r]*178;f(t,o,h+4050,s,2060,2110,[.36*m,.48*m,2.1*m,0],.54*m,.085*m,.47*m),f(t,o,h+6490,s,2450,2890,[.32*m,.12*m,2.5*m,0],.42*m,0,.15*m)}else if(s)f(t,n,h+2160,i,1520,1790,[-2.25*m,-.39*m,-6*m,0],.06*m,1.1*m);else for(let e of this.events){let n=Math.max(0,r(e.x,e.z));f(t,e.x,n+e.base+870,e.z,c?1380:1810,1210,[.22*m,.33*m,1.15*m,0],.48*m,.018*m),f(t,e.x,n+e.base+3160,e.z,c?1900:2670,2360,[.27*m,.11*m,1.9*m,0],.29*m)}}}},V=`// The air over the land: the cloud model of Muzn (D:\\\\random shit\\\\muzn, wgsl/sim.wgsl), with its light volume and\r
// a large-scale forcing that follows the weather of the day.\r
// Anelastic dynamics on a staggered (MAC) grid, periodic in x and z.\r
// vel = east, up, south and dust. s0 = theta anomaly, vapour anomaly, liquid cloud and rain.\r
// s1 = cloud ice, snow, graupel and hail. Moisture uses g/kg.\r
// Index: i + nx * (k + nz * j); j is the level, j = 0 at sea level.\r
\r
struct Params {\r
  dims: vec4u,   // nx, ny, nz, step\r
  cell: vec4f,   // dx, dy, dz, dt\r
  inv: vec4f,    // 1/dx, 1/dy, 1/dz, time (s)\r
  sun: vec4f,    // direction, daylight = max(sin elevation, 0)\r
  flux: vec4f,   // sensible W/m2 at full sun, latent W/m2 over the sea, heat-flux patchiness (0-1), heating factor\r
  sponge: vec4f, // lid sponge base (m), lid rate (1/s), edge width (m), edge rate (1/s)\r
  misc: vec4f,   // inversion height, wind nudge time (s), maritime flow strength, dust gust threshold (m/s)\r
  sor: vec4f,    // omega, ly, lx, lz (m)\r
  turb: vec4f,   // background eddy diffusivity horizontal, vertical (m2/s); Smagorinsky constant\r
  kx: vec4f,     // extinction coefficients\r
  region: vec4f, // origin x,z, inner/outer ratio (zero on the parent), environmental ascent m/s\r
  centre: vec4f, // centre x,z, maximum wind, radius of maximum wind\r
  storm: vec4f,  // shape, eyewall radius, phase, kind\r
  track: vec4f,  // track u,w, strength, ascent\r
  station: vec4f,// radar x,z, elevation above sea level, inversion strength\r
  front: vec4f,  // propagation direction x,z, wind jump (m/s), seconds since passage\r
  nest: vec4f,   // offset of this grid within its parent, in UV\r
  eddies: array<vec4f,3>, // x,z, signed tangential speed and core radius\r
  burst: vec4f,  // x,z, radial speed and outflow radius\r
}\r
struct Inject { c: vec4f, r: vec4f, a: vec4f }   // centre (m); radii (horizontal, vertical); dtheta K, dqv g/kg, dw m/s, dust\r
\r
const G = 9.81;\r
const CP = 1004.0;\r
const LV = 2.5e6;\r
const LF = 3.34e5;\r
\r
@group(0) @binding(0) var<uniform> P: Params;\r
// [2j] th0 K, qv0 g/kg, exner, p Pa; [2j+1] rho, u env, w env, T0;\r
// [2 ny + j] the level mean the day pushes towards, as theta' K and qv' g/kg, and the rate of each push (1/s).\r
@group(0) @binding(1) var<uniform> base: array<vec4f, 384>;\r
@group(0) @binding(2) var col: texture_2d<f32>;  // land heat factor or sea °C, evaporation, dust, first air level j0\r
@group(0) @binding(3) var<storage, read_write> mean: array<vec4f>; // [2j] means of th', qv', u, w; [2j+1] max up, mean cloud, mean precip, count\r
@group(0) @binding(4) var<storage, read> velA: array<vec4f>;\r
@group(0) @binding(5) var<storage, read> s0A: array<vec4f>;\r
@group(0) @binding(6) var<storage, read> s1A: array<vec4f>;\r
@group(0) @binding(7) var<storage, read_write> velB: array<vec4f>;\r
@group(0) @binding(8) var<storage, read_write> s0B: array<vec4f>;\r
@group(0) @binding(9) var<storage, read_write> s1B: array<vec4f>;\r
@group(0) @binding(10) var<storage, read_write> s0H: array<vec4f>;\r
@group(0) @binding(11) var<storage, read_write> back: array<vec4f>;\r
@group(0) @binding(12) var<storage, read_write> aux: array<vec4f>;   // buoyancy (m/s2), eddy diffusivity (m2/s)\r
@group(0) @binding(13) var<storage, read_write> phi: array<f32>;\r
@group(0) @binding(14) var<storage, read_write> dvg: array<f32>;\r
@group(0) @binding(15) var<storage, read_write> wet: array<vec4f>;   // wetness mm, liquid equivalent mm/h, total mm, hail mm/h\r
@group(0) @binding(16) var<storage, read_write> cstat: array<vec4f>; // rain mm/h, charging, cloud top m, cloud water g/m2\r
@group(0) @binding(17) var<uniform> J: Inject;\r
@group(0) @binding(18) var dens: texture_storage_3d<rgba16float, write>;\r
@group(0) @binding(19) var shade: texture_3d<f32>;                 // z = log2(1 + optical depth to the sun)\r
@group(0) @binding(20) var<storage, read_write> dg: array<vec4f>;\r
@group(0) @binding(21) var densT: texture_3d<f32>;\r
@group(0) @binding(22) var smp: sampler;                            // wraps in x and z\r
@group(0) @binding(23) var volOut: texture_storage_3d<rgba16float, write>;\r
\r
override COLOR: u32 = 0u;\r
\r
fn NX() -> i32 { return i32(P.dims.x); }\r
fn NY() -> i32 { return i32(P.dims.y); }\r
fn NZ() -> i32 { return i32(P.dims.z); }\r
fn wrapi(a: i32, n: i32) -> i32 { return ((a % n) + n) % n; }\r
fn ix(i: i32, j: i32, k: i32) -> u32 { return u32(i + NX() * (k + NZ() * j)); }\r
fn ixw(i: i32, j: i32, k: i32) -> u32 { return ix(wrapi(i, NX()), clamp(j, 0, NY() - 1), wrapi(k, NZ())); }\r
fn gnd(i: i32, k: i32) -> i32 { return i32(textureLoad(col, vec2i(wrapi(i, NX()), wrapi(k, NZ())), 0).w); }\r
fn isWall(i: i32, j: i32, k: i32) -> bool { return j < 0 || j >= NY() || j < gnd(i, k); }\r
fn outside(g: vec3u) -> bool { return g.x >= P.dims.x || g.y >= P.dims.y || g.z >= P.dims.z; }\r
fn clampY(p: vec3f) -> vec3f { return vec3f(p.x, clamp(p.y, 0.5, f32(NY()) - 0.5), p.z); }\r
\r
fn bth(j: i32) -> f32 { return base[2 * clamp(j, 0, NY() - 1)].x; }\r
fn bqv(j: i32) -> f32 { return base[2 * clamp(j, 0, NY() - 1)].y; }\r
fn bthf(y: f32) -> f32 { let q = y - 0.5; let j = i32(floor(q)); return mix(bth(j), bth(j + 1), q - floor(q)); }\r
fn bqvf(y: f32) -> f32 { let q = y - 0.5; let j = i32(floor(q)); return mix(bqv(j), bqv(j + 1), q - floor(q)); }\r
\r
fn iceFrac(T: f32) -> f32 { return clamp((268.15 - T) / 30.0, 0.0, 1.0); }\r
fn esat(T: f32, fi: f32) -> f32 {\r
  let a = mix(17.67, 21.875, fi);\r
  let b = mix(29.65, 7.66, fi);\r
  return 611.2 * exp(a * (T - 273.15) / (T - b));\r
}\r
// Precipitation fall speed (m/s) for q g/kg at level j: Kessler rain law.\r
fn vtRain(q: f32, j: i32) -> f32 {\r
  let rho = base[2 * j + 1].x;\r
  let rr = max(q, 1e-6) * 1e-6 * rho;\r
  return min(36.34 * pow(rr, 0.1364) * sqrt(base[1].x / rho), 12.0);\r
}\r
fn hash3(a: u32, b: u32, c: u32) -> f32 {\r
  var h = (a * 73856093u) ^ (b * 19349663u) ^ (c * 83492791u);\r
  h = (h ^ (h >> 13u)) * 1274126177u;\r
  h = h ^ (h >> 16u);\r
  return f32(h & 0xffffffu) / 16777216.0;\r
}\r
fn bad(x: f32) -> bool { return (bitcast<u32>(x) & 0x7fffffffu) >= 0x7f800000u; }\r
\r
struct Tri { id: array<u32, 8>, w: array<f32, 8>, ja: i32, jb: i32 }\r
fn tri(p: vec3f) -> Tri {\r
  let q = p - vec3f(0.5);\r
  let fl = floor(q);\r
  let f = q - fl;\r
  let ia = wrapi(i32(fl.x), NX()); let ib = wrapi(i32(fl.x) + 1, NX());\r
  let ka = wrapi(i32(fl.z), NZ()); let kb = wrapi(i32(fl.z) + 1, NZ());\r
  let ja = clamp(i32(fl.y), 0, NY() - 1); let jb = clamp(i32(fl.y) + 1, 0, NY() - 1);\r
  var t: Tri;\r
  t.ja = ja; t.jb = jb;\r
  t.id[0] = ix(ia, ja, ka); t.id[1] = ix(ib, ja, ka); t.id[2] = ix(ia, ja, kb); t.id[3] = ix(ib, ja, kb);\r
  t.id[4] = ix(ia, jb, ka); t.id[5] = ix(ib, jb, ka); t.id[6] = ix(ia, jb, kb); t.id[7] = ix(ib, jb, kb);\r
  let g = vec3f(1.0) - f;\r
  t.w[0] = g.x * g.y * g.z; t.w[1] = f.x * g.y * g.z; t.w[2] = g.x * g.y * f.z; t.w[3] = f.x * g.y * f.z;\r
  t.w[4] = g.x * f.y * g.z; t.w[5] = f.x * f.y * g.z; t.w[6] = g.x * f.y * f.z; t.w[7] = f.x * f.y * f.z;\r
  return t;\r
}\r
fn sS0(p: vec3f) -> vec4f { var t = tri(p); var r = vec4f(0.0); for (var n = 0; n < 8; n++) { r += s0A[t.id[n]] * t.w[n]; } return r; }\r
fn sS1(p: vec3f) -> vec4f { var t = tri(p); var r = vec4f(0.0); for (var n = 0; n < 8; n++) { r += s1A[t.id[n]] * t.w[n]; } return r; }\r
fn sS0H(p: vec3f) -> vec4f { var t = tri(p); var r = vec4f(0.0); for (var n = 0; n < 8; n++) { r += s0H[t.id[n]] * t.w[n]; } return r; }\r
\r
// Staggered (MAC) wind: vel[i,j,k] holds u on the west face (x = i), v on the bottom face (y = j)\r
// and w on the north face (z = k), in grid units. A face is open only between two air cells.\r
fn openU(i: i32, j: i32, k: i32) -> bool { return j >= 0 && j < NY() && j >= gnd(i - 1, k) && j >= gnd(i, k); }\r
fn openV(i: i32, j: i32, k: i32) -> bool { return j > gnd(i, k) && j < NY(); }\r
fn openW(i: i32, j: i32, k: i32) -> bool { return j >= 0 && j < NY() && j >= gnd(i, k - 1) && j >= gnd(i, k); }\r
\r
// Trilinear sample of one wind component (c: 0 u, 1 v, 2 w) of state A at p (grid units).\r
fn sampC(p: vec3f, c: i32) -> f32 {\r
  var off = vec3f(0.0, 0.5, 0.5);\r
  if (c == 1) { off = vec3f(0.5, 0.0, 0.5); }\r
  if (c == 2) { off = vec3f(0.5, 0.5, 0.0); }\r
  let q = p - off;\r
  let fl = floor(q); let f = q - fl;\r
  let i0 = wrapi(i32(fl.x), NX()); let i1 = wrapi(i32(fl.x) + 1, NX());\r
  let k0 = wrapi(i32(fl.z), NZ()); let k1 = wrapi(i32(fl.z) + 1, NZ());\r
  var ja = i32(fl.y); var jb = ja + 1;\r
  var za = 1.0; var zb = 1.0;\r
  if (c == 1) {   // v is zero at the ground and under the lid\r
    if (ja < 0 || ja >= NY()) { za = 0.0; }\r
    if (jb < 0 || jb >= NY()) { zb = 0.0; }\r
  }\r
  ja = clamp(ja, 0, NY() - 1); jb = clamp(jb, 0, NY() - 1);\r
  let a = mix(mix(velA[ix(i0, ja, k0)][c], velA[ix(i1, ja, k0)][c], f.x), mix(velA[ix(i0, ja, k1)][c], velA[ix(i1, ja, k1)][c], f.x), f.z);\r
  let b = mix(mix(velA[ix(i0, jb, k0)][c], velA[ix(i1, jb, k0)][c], f.x), mix(velA[ix(i0, jb, k1)][c], velA[ix(i1, jb, k1)][c], f.x), f.z);\r
  return mix(a * za, b * zb, f.y);\r
}\r
fn sampV(p: vec3f) -> vec3f { return vec3f(sampC(p, 0), sampC(p, 1), sampC(p, 2)); }\r
fn clampV(p: vec3f) -> vec3f { return vec3f(p.x, clamp(p.y, 0.0, f32(NY())), p.z); }\r
// RK2 back trace over one time step.\r
fn traceBack(p: vec3f) -> vec3f {\r
  let iv = P.inv.xyz; let dt = P.cell.w;\r
  let pm = clampV(p - 0.5 * dt * sampV(p) * iv);\r
  return clampV(p - dt * sampV(pm) * iv);\r
}\r
// Wind at a cell centre, from its faces.\r
fn cvelA(i: i32, j: i32, k: i32) -> vec3f {\r
  let a = velA[ix(i, j, k)];\r
  let vt = select(0.0, velA[ix(i, min(j + 1, NY() - 1), k)].y, j + 1 < NY());\r
  return 0.5 * vec3f(a.x + velA[ix(wrapi(i + 1, NX()), j, k)].x, a.y + vt, a.z + velA[ix(i, j, wrapi(k + 1, NZ()))].z);\r
}\r
fn cvelB(i0: i32, j: i32, k0: i32) -> vec3f {\r
  let i = wrapi(i0, NX()); let k = wrapi(k0, NZ());\r
  let a = velB[ix(i, j, k)];\r
  let vt = select(0.0, velB[ix(i, min(j + 1, NY() - 1), k)].y, j + 1 < NY());\r
  return 0.5 * vec3f(a.x + velB[ix(wrapi(i + 1, NX()), j, k)].x, a.y + vt, a.z + velB[ix(i, j, wrapi(k + 1, NZ()))].z);\r
}\r
\r
// Sponge strength under the lid and near the side edges (fraction per step).\r
fn lid(z: f32) -> f32 {\r
  if (z <= P.sponge.x) { return 0.0; }\r
  let q = sin(1.5707963 * min((z - P.sponge.x) / (P.sor.y - P.sponge.x), 1.0));\r
  return min(P.sponge.y * q * q * P.cell.w, 0.5);\r
}\r
fn edge(x: f32, z: f32) -> f32 {\r
  let de = min(min(x, P.sor.z - x), min(z, P.sor.w - z));\r
  if (de >= P.sponge.z) { return 0.0; }\r
  let q = 1.0 - max(de, 0.0) / P.sponge.z;\r
  return min(P.sponge.w * q * q * P.cell.w, 0.5);\r
}\r
// Eddy diffusion of state A, with no flux through the ground or the lid. The diffusivity is a small\r
// background plus the Smagorinsky value from the last step (aux.y). Semi-Lagrangian advection adds almost\r
// no smoothing in calm air, so without this the updrafts collapse to one cell wide.\r
fn openF(c: i32, i: i32, j: i32, k: i32) -> bool {\r
  if (c == 0) { return openU(i, j, k); }\r
  if (c == 1) { return openV(i, j, k); }\r
  return openW(i, j, k);\r
}\r
fn nbr(n: i32) -> vec3i {\r
  var o = array<vec3i, 6>(vec3i(1, 0, 0), vec3i(-1, 0, 0), vec3i(0, 0, 1), vec3i(0, 0, -1), vec3i(0, 1, 0), vec3i(0, -1, 0));\r
  return o[n];\r
}\r
fn kWeight(n: i32, ke: f32) -> f32 {\r
  if (n < 2) { return (P.turb.x + ke) * P.inv.x * P.inv.x; }\r
  if (n < 4) { return (P.turb.x + ke) * P.inv.z * P.inv.z; }\r
  return (P.turb.y + ke) * P.inv.y * P.inv.y;\r
}\r
fn kEddy(i: i32, j: i32, k: i32) -> f32 { return aux[ixw(i, j, k)].y; }\r
fn diffFace(i: i32, j: i32, k: i32, c: i32) -> f32 {\r
  let v0 = velA[ix(i, j, k)][c];\r
  var o2 = vec3i(-1, 0, 0);\r
  if (c == 1) { o2 = vec3i(0, -1, 0); }\r
  if (c == 2) { o2 = vec3i(0, 0, -1); }\r
  let ke = 0.5 * (kEddy(i, j, k) + kEddy(i + o2.x, j + o2.y, k + o2.z));\r
  var s = 0.0;\r
  for (var n = 0; n < 6; n++) {\r
    let o = nbr(n);\r
    let a = i + o.x; let b = j + o.y; let e = k + o.z;\r
    if (b < 0 || b >= NY() || !openF(c, a, b, e)) { continue; }\r
    s += (velA[ix(wrapi(a, NX()), b, wrapi(e, NZ()))][c] - v0) * kWeight(n, ke);\r
  }\r
  return s * P.cell.w;\r
}\r
fn diffCell(i: i32, j: i32, k: i32) -> vec3f {\r
  let v0 = s0A[ix(i, j, k)].xyz;\r
  let k0 = kEddy(i, j, k);\r
  var s = vec3f(0.0);\r
  for (var n = 0; n < 6; n++) {\r
    let o = nbr(n);\r
    let a = i + o.x; let b = j + o.y; let e = k + o.z;\r
    if (b < 0 || b >= NY() || b < gnd(a, e)) { continue; }\r
    s += (s0A[ix(wrapi(a, NX()), b, wrapi(e, NZ()))].xyz - v0) * kWeight(n, 0.5 * (k0 + kEddy(a, b, e)));\r
  }\r
  return s * P.cell.w;\r
}\r
\r
// Patchy surface heating, smooth over 2.5 and 5 km and changing every 10 minutes: it starts thermals at\r
// the scale of real ones. Value noise in [-1, 1], periodic like the box.\r
fn vnoise(i: i32, k: i32, L: i32, e: u32) -> f32 {\r
  let nI = max(NX() / L, 1); let nK = max(NZ() / L, 1);\r
  let fx = (f32(i) + 0.5) / f32(L); let fz = (f32(k) + 0.5) / f32(L);\r
  let I = i32(floor(fx)); let K = i32(floor(fz));\r
  var ax = fx - floor(fx); var az = fz - floor(fz);\r
  ax = ax * ax * (3.0 - 2.0 * ax); az = az * az * (3.0 - 2.0 * az);\r
  let h00 = hash3(u32(wrapi(I, nI)), u32(wrapi(K, nK)), e);\r
  let h10 = hash3(u32(wrapi(I + 1, nI)), u32(wrapi(K, nK)), e);\r
  let h01 = hash3(u32(wrapi(I, nI)), u32(wrapi(K + 1, nK)), e);\r
  let h11 = hash3(u32(wrapi(I + 1, nI)), u32(wrapi(K + 1, nK)), e);\r
  return mix(mix(h00, h10, ax), mix(h01, h11, ax), az) * 2.0 - 1.0;\r
}\r
fn patchy(i: i32, k: i32) -> f32 {\r
  let ep = P.inv.w / 600.0;\r
  let e = u32(floor(ep)); let f = smoothstep(0.0, 1.0, fract(ep));\r
  let a = 0.7 * vnoise(i, k, 8, e * 2u) + 0.3 * vnoise(i, k, 16, e * 2u + 1u);\r
  let b = 0.7 * vnoise(i, k, 8, e * 2u + 2u) + 0.3 * vnoise(i, k, 16, e * 2u + 3u);\r
  return mix(a, b, f);\r
}\r
\r
// Base density at the bottom face of level j.\r
fn rhoF(j: i32) -> f32 { return 0.5 * (base[2 * clamp(j - 1, 0, NY() - 1) + 1].x + base[2 * clamp(j, 0, NY() - 1) + 1].x); }\r
\r
// 1. Semi-Lagrangian advection of wind faces and scalars with RK2 back traces.\r
@compute @workgroup_size(4, 4, 4)\r
fn advect(@builtin(global_invocation_id) g: vec3u) {\r
  if (outside(g)) { return; }\r
  let i = i32(g.x); let j = i32(g.y); let k = i32(g.z);\r
  let id = ix(i, j, k);\r
  let x = vec3f(g) + 0.5;\r
  var nv = vec4f(0.0);\r
  if (openU(i, j, k)) { nv.x = sampC(traceBack(vec3f(f32(i), f32(j) + 0.5, f32(k) + 0.5)), 0) + diffFace(i, j, k, 0); }\r
  if (openV(i, j, k)) { nv.y = sampC(traceBack(vec3f(f32(i) + 0.5, f32(j), f32(k) + 0.5)), 1) + diffFace(i, j, k, 1); }\r
  if (openW(i, j, k)) { nv.z = sampC(traceBack(vec3f(f32(i) + 0.5, f32(j) + 0.5, f32(k))), 2) + diffFace(i, j, k, 2); }\r
  if (j < gnd(i, k)) {\r
    velB[id] = nv;\r
    s0H[id] = s0A[id]; s1B[id] = s1A[id]; back[id] = vec4f(x, 0.0);\r
    return;\r
  }\r
  let xb = clampY(traceBack(x));\r
  var stencil = tri(xb);\r
  for (var n = 0; n < 8; n++) { nv.w += velA[stencil.id[n]].w * stencil.w[n]; }\r
  velB[id] = nv;\r
  let s = sS0(xb);\r
  let thp = s.x + bthf(xb.y) - bthf(x.y);\r
  let qvp = s.y + bqvf(xb.y) - bqvf(x.y);\r
  s0H[id] = vec4f(thp, qvp, s.z, max(s.w, 0.0));\r
  s1B[id] = max(sS1(xb), vec4f(0.0));\r
  back[id] = vec4f(xb, 0.0);\r
}\r
\r
// 2. MacCormack correction of theta', qv' and cloud, limited to the range of the source cells.\r
@compute @workgroup_size(4, 4, 4)\r
fn maccormack(@builtin(global_invocation_id) g: vec3u) {\r
  if (outside(g)) { return; }\r
  let i = i32(g.x); let j = i32(g.y); let k = i32(g.z);\r
  let id = ix(i, j, k);\r
  let h = s0H[id];\r
  if (j < gnd(i, k)) { s0B[id] = h; return; }\r
  let o = s0A[id];\r
  let bk = back[id];\r
  let x = vec3f(g) + 0.5;\r
  let xf = clampY(x + P.cell.w * cvelA(i, j, k) * P.inv.xyz);\r
  let r = sS0H(xf);\r
  let rt = vec3f(r.x + bthf(xf.y) - bthf(x.y), r.y + bqvf(xf.y) - bqvf(x.y), r.z);\r
  var c = h.xyz + 0.5 * (o.xyz - rt);\r
  var t = tri(bk.xyz);\r
  let da = vec2f(bth(t.ja) - bth(j), bqv(t.ja) - bqv(j));\r
  let db = vec2f(bth(t.jb) - bth(j), bqv(t.jb) - bqv(j));\r
  var lo = vec3f(1e30); var hi = vec3f(-1e30);\r
  for (var n = 0; n < 8; n++) {\r
    let a = s0A[t.id[n]];\r
    let d = select(da, db, n >= 4);\r
    let v = vec3f(a.x + d.x, a.y + d.y, a.z);\r
    lo = min(lo, v); hi = max(hi, v);\r
  }\r
  c = clamp(c, lo, hi) + diffCell(i, j, k);\r
  s0B[id] = vec4f(c.x, c.y, max(c.z, 0.0), h.w);\r
}\r
\r
// 3. Microphysics, surface exchange and scalar sponges (in place on B). Buoyancy goes to aux.x.\r
@compute @workgroup_size(4, 4, 4)\r
fn forces(@builtin(global_invocation_id) g: vec3u) {\r
  if (outside(g)) { return; }\r
  let i = i32(g.x); let j = i32(g.y); let k = i32(g.z);\r
  let ci = u32(i + NX() * k);\r
  let c = textureLoad(col, g.xz, 0);\r
  let j0 = i32(c.w);\r
  if (j < j0) { return; }\r
  let id = ix(i, j, k);\r
  let s = s0B[id];\r
  let pos = (vec3f(g) + 0.5) * P.cell.xyz;\r
  let z = pos.y;\r
  let bA = base[2 * j]; let rho = base[2 * j + 1].x;\r
  let pii = bA.z;\r
  let dt = P.cell.w; let dy = P.cell.y;\r
  let outgoing = s0H[id];\r
  let neighbour = ix(i, min(j + 1, NY() - 1), k);\r
  let incoming = select(vec4f(0.0), s0H[neighbour], j + 1 < NY());\r
  let flux = (incoming - outgoing) * (dt / (rho * dy));\r
  let iceFlux = (select(0.0, back[neighbour].w, j + 1 < NY()) - back[id].w) * dt / (rho * dy);\r
  let frozen = max(s1B[id] + vec4f(iceFlux, flux.yzw), vec4f(0.0));\r
  var th = bA.x + s.x;\r
  var q = max(bA.y + s.y, 0.0);\r
  let motion = cvelB(i, j, k);\r
  var dust = velB[id].w;\r
  var front = vec3f(0.0);\r
  if (P.front.z > 0.0) { front = boundary(P.region.xy + pos.xz); }\r
  if (j == j0) {\r
    let day = P.sun.w;\r
    var w = wet[ci];\r
    let sea = c.y > 0.9;\r
    let vis = 0.12 + 0.88 * exp(1.0 - exp2(textureLoad(shade, vec3i(g), 0).z));\r
    let wetf = min(w.x / 3.0, 1.0);\r
    let solar = P.flux.x * pow(day, 1.25) * vis * (1.0 - 0.65 * wetf) * (1.0 + P.flux.z * patchy(i, k));\r
    var hs = P.flux.w * c.x * (solar - 34.0 * (1.0 - min(day * 8.0, 1.0)));\r
    let moist = max(c.y, 0.7 * min(w.x / 2.0, 1.0));\r
    var le = P.flux.y * moist * (0.3 + 0.7 * day * vis);\r
    if (sea) {\r
      let skin = 273.15 + c.x;\r
      let transfer = 0.00122 * rho * (2.0 + length(motion.xz));\r
      hs = clamp(transfer * CP * (skin - th * pii), -350.0, 450.0);\r
      le = min(1625.0, transfer * LV * 0.001 * max(0.0, saturation(skin, bA.w, 0.0) - q));\r
    }\r
    th += hs * dt / (rho * CP * dy * pii);\r
    q += le / LV * dt * 1000.0 / (rho * dy);\r
    // Equivalent liquid depth, including meltwater. Only mass crossing the bottom face can flood the valley.\r
    let rr = (dot(outgoing, vec4f(1.0)) + back[id].w) * 0.001;\r
    w.x = select(max(0.0, w.x + rr * dt - (le / LV + 0.4 / 3600.0) * dt), 0.0, sea);\r
    w.y = rr * 3600.0; w.z += rr * dt; w.w = outgoing.w * 3.6;\r
    let speed = length(vec3f(motion.xz, front.z));\r
    let gust = min(22.0, max(speed - P.misc.w * mix(0.66, 1.0, min(q / 12.0, 1.0)), 0.0));\r
    let humidity = q / max(saturation(th * pii, bA.w, 0.0), 0.01);\r
    let dry = (1.0 - smoothstep(0.32, 0.71, humidity)) * (1.0 - smoothstep(0.05, 0.8, w.x));\r
    let maritime = max(P.misc.z, max(0.0, textureLoad(driver, vec2i(i, k), 0).w));\r
    dust = min(dust + c.z * 0.022 * gust * gust * gust * dt * dry * (1.0 - smoothstep(0.1, 0.52, maritime)), 2200.0);\r
    wet[ci] = w;\r
    // A second plane exposes the bottom fluxes directly, without inferring\r
    // surface snowfall from the overhead radar echo. Temperatures extrapolate\r
    // to sea level here and back to each fine terrain height in the water grid.\r
    let seaT = th * pii - 273.15 + .0065*z;\r
    let bulb = seaT - 5.1*clamp(1.0-humidity,0.0,.9);\r
    let solid = (outgoing.y + outgoing.z + back[id].w) * 3.6;\r
    wet[ci+P.dims.x*P.dims.z] = vec4f(solid,outgoing.z*3.6,bulb,seaT);\r
  }\r
  var flow = textureLoad(driver, vec2i(i, k), 0);\r
  if (P.storm.w>1.5) {flow=wallForcing(pos,flow);}\r
  let transport = background(j, z, flow, th, q);\r
  th += transport.x; q += transport.y;\r
  if (front.y > 0.0) {\r
    // Incoming air has a finite temperature and humidity deficit. Do not keep cooling\r
    // a column once it has already adjusted to the post-frontal air mass.\r
    let weight = front.y * (dt / 860.0) * (1.0 - smoothstep(0.0, 1450.0, z - f32(j0) * dy));\r
    let cold = bA.xy + base[2 * NY() + j].xy - vec2f(0.42, 0.063) * P.front.z;\r
    th -= weight * max(0.0, th - cold.x); q -= weight * max(0.0, q - cold.y);\r
  }\r
  let water = phaseChanges(Water(th, max(q, 0.0), s.z, max(s.w + flux.x, 0.0), frozen), bA.w, pii, rho, motion.y);\r
  th = water.theta; q = water.vapour;\r
  let load = water.cloud + water.rain + dot(water.frozen, vec4f(1.0));\r
  let m = mean[2 * j]; let m2 = mean[2 * j + 1];\r
  let thm = bA.x + m.x; let qvm = bA.y + m.y;\r
  let buoy = G * ((th - thm) / thm + (0.608 * (q - qvm) - (load - m2.y - m2.z)) * 0.001);\r
  dust *= exp(-dt * (0.000095 + 0.004 * min(load, 4.0) + select(0.0, 0.00025, j == j0)));\r
\r
  // Smagorinsky eddy diffusivity from the strain of the advected wind, for the next step's mixing\r
  let jd = select(j - 1, j, j - 1 < j0); let ju = min(j + 1, NY() - 1);\r
  let vf = velB[id];\r
  let ux = (velB[ixw(i + 1, j, k)].x - vf.x) * P.inv.x;\r
  let vy = (select(0.0, velB[ix(i, ju, k)].y, j + 1 < NY()) - vf.y) * P.inv.y;\r
  let wz = (velB[ixw(i, j, k + 1)].z - vf.z) * P.inv.z;\r
  let gx = (cvelB(i + 1, j, k) - cvelB(i - 1, j, k)) * 0.5 * P.inv.x;\r
  let gy = (cvelB(i, ju, k) - cvelB(i, jd, k)) / (max(f32(ju - jd), 1.0) * dy);\r
  let gz = (cvelB(i, j, k + 1) - cvelB(i, j, k - 1)) * 0.5 * P.inv.z;\r
  let sxy = gy.x + gx.y; let sxz = gz.x + gx.z; let syz = gz.y + gy.z;\r
  let s2 = 2.0 * (ux * ux + vy * vy + wz * wz) + sxy * sxy + sxz * sxz + syz * syz;\r
  let lm = P.turb.z * pow(P.cell.x * P.cell.y * P.cell.z, 1.0 / 3.0); // Deardorff grid scale\r
  let ke = min(lm * lm * sqrt(s2), min(1500.0, 0.115 * dy * dy / dt));\r
  let tg = base[2 * NY() + j];\r
  let cap = smoothstep(2.5, 6.0, P.station.w) * (1.0 - smoothstep(250.0, 850.0, abs(z - P.misc.x)));\r
  th -= (m.x - tg.x) * min((tg.z + 0.0016 * cap) * dt, 0.5);\r
  q -= (m.y - tg.y) * min(tg.w * dt, 0.5);\r
  let al = lid(z);\r
  var next = vec4f(mix(th, thm, al) - bA.x, max(q, 0.0) - bA.y, water.cloud * (1.0 - 0.2 * al), water.rain);\r
  var ice = water.frozen;\r
  let be = edge(pos.x, pos.z);\r
  if (be > 0.0) {\r
    if (P.region.z > 0.0) {\r
      let uv = parentUV(pos);\r
      next = mix(next, textureSampleLevel(parentWater, smp, uv, 0.0), be);\r
      ice = mix(ice, textureSampleLevel(parentIce, smp, uv, 0.0), be);\r
    } else {\r
      next = mix(next, vec4f(m.xy, 0.0, 0.0), be);\r
      ice *= 1.0 - be;\r
    }\r
  }\r
  aux[id] = vec4f(buoy, ke, dust, 0.0);\r
  s0B[id] = next;\r
  s1B[id] = ice;\r
}\r
\r
// 4. Wind forcing on the faces: buoyancy, environment nudging, surface drag, sponges.\r
@compute @workgroup_size(4, 4, 4)\r
fn momentum(@builtin(global_invocation_id) g: vec3u) {\r
  if (outside(g)) { return; }\r
  let i = i32(g.x); let j = i32(g.y); let k = i32(g.z);\r
  let id = ix(i, j, k);\r
  var v = velB[id];\r
  let m = mean[2 * j];\r
  let env = base[2 * j + 1];\r
  let dt = P.cell.w;\r
  let pos = (vec3f(g) + 0.5) * P.cell.xyz;\r
  let dy = P.cell.y;\r
  let al = lid(pos.y);\r
  let be = edge(pos.x, pos.z);\r
  let forcing = textureLoad(driver, vec2i(i, k), 0);\r
  let sea = textureLoad(col, g.xz, 0).y > 0.9;\r
  let cd = select(0.0024, 0.0012, sea) * dt / dy;\r
  let height = pos.y - f32(gnd(i, k)) * dy;\r
  let ambient = env.yz + vortexCurrent(pos,forcing.xy);\r
  let system = smoothstep(0.0, 3.0, length(forcing.xy));\r
  let nud = mix((ambient - m.zw) / P.misc.y, (ambient - v.xz) / 540.0, system);\r
  var accel = nud + slopeWind(i, k, height);\r
  if (P.front.z > 0.0 && height < 3000.0) {\r
    let front = boundary(P.region.xy + pos.xz);\r
    let wind = front.x * P.front.xy;\r
    let weight = (1.0 - smoothstep(500.0, 3000.0, height)) / mix(450.0, 170.0, smoothstep(0.0, 14.0, front.z));\r
    accel += (ambient + wind - v.xz) * weight;\r
  }\r
  // Replicate only the portion of a small vortex that this grid resolves.\r
  // The instrument and the surface damage model retain the full sub-cell peak.\r
  if (height < 2200.0 && (P.eddies[0].w > 0.0 || P.burst.w > 0.0)) {\r
    let here = P.region.xy + pos.xz;\r
    for (var index=0;index<3;index++) {\r
      let vortex=P.eddies[index];\r
      if (vortex.w<=0.0) {break;}\r
      let d = here - vortex.xy;\r
      let r = max(vortex.w, 1.1 * P.cell.x);\r
      let q = dot(d, d) / (r * r);\r
      let tangential = vec2f(d.y, -d.x) * sign(vortex.z) - 0.23 * d;\r
      let core = abs(vortex.z) * (2.0 / (1.0 + q)) * vortex.w / (r * r);\r
      let weight = (1.0 - smoothstep(1.0, 29.0, q)) * (1.0 - smoothstep(900.0, 2200.0, height));\r
      accel += (ambient + tangential * core - v.xz) * (weight / 10.0);\r
    }\r
    if (P.burst.w > 0.0 && height < 1150.0) {\r
      let d = (here - P.burst.xy) / P.burst.w;\r
      let q = dot(d, d);\r
      let spread = d * P.burst.z * exp(0.5 - 0.5 * q);\r
      let weight = (1.0 - smoothstep(1.0, 8.0, q)) * (1.0 - smoothstep(150.0, 1150.0, height));\r
      accel += (ambient + spread - v.xz) * (weight / 22.0);\r
    }\r
  }\r
  var outer = vec4f(m.z, 0.0, m.w, 0.0);\r
  if (be > 0.0 && P.region.z > 0.0) { outer = textureSampleLevel(parentWind, smp, parentUV(pos), 0.0); }\r
  if (openU(i, j, k)) {\r
    var u = v.x + accel.x * dt;\r
    if (j == max(gnd(i - 1, k), gnd(i, k))) { u *= 1.0 - min(cd * abs(u) * 1.3, 0.5); }\r
    v.x = mix(mix(u, m.z, al), outer.x, be);\r
  } else { v.x = 0.0; }\r
  if (openV(i, j, k)) {\r
    // A five-kilometre column cannot lift its whole mass at a plume's core speed.\r
    // Unresolved entrainment dilutes buoyancy and acts as quadratic drag on the grid mean.\r
    let unresolved = smoothstep(1000.0, 4800.0, P.cell.x);\r
    let plume = 0.5 * (aux[ix(i, j - 1, k)].x + aux[id].x);\r
    let w = (v.y + dt * plume * (1.0 - 0.54 * unresolved)) / (1.0 + dt * unresolved * abs(v.y) / 1150.0);\r
    v.y = mix(w * (1.0 - lid(f32(j) * dy)), outer.y, be);\r
  } else { v.y = 0.0; }\r
  if (openW(i, j, k)) {\r
    var u = v.z + accel.y * dt;\r
    if (j == max(gnd(i, k - 1), gnd(i, k))) { u *= 1.0 - min(cd * abs(u) * 1.3, 0.5); }\r
    v.z = mix(mix(u, m.w, al), outer.z, be);\r
  } else { v.z = 0.0; }\r
  v.w = mix(aux[id].z, outer.w, be);\r
  velB[id] = v;\r
}\r
\r
// 6. Anelastic divergence, div(rho0 u), from the faces of each cell.\r
fn uF(i: i32, j: i32, k: i32) -> f32 { return select(0.0, velB[ixw(i, j, k)].x, openU(i, j, k)); }\r
fn vF(i: i32, j: i32, k: i32) -> f32 { return select(0.0, velB[ixw(i, j, k)].y, openV(i, j, k)); }\r
fn wF(i: i32, j: i32, k: i32) -> f32 { return select(0.0, velB[ixw(i, j, k)].z, openW(i, j, k)); }\r
@compute @workgroup_size(4, 4, 4)\r
fn divergence(@builtin(global_invocation_id) g: vec3u) {\r
  if (outside(g)) { return; }\r
  let i = i32(g.x); let j = i32(g.y); let k = i32(g.z);\r
  let id = ix(i, j, k);\r
  if (j < gnd(i, k)) { dvg[id] = 0.0; return; }\r
  let r = base[2 * j + 1].x;\r
  dvg[id] = r * (uF(i + 1, j, k) - uF(i, j, k)) * P.inv.x\r
          + (rhoF(j + 1) * vF(i, j + 1, k) - rhoF(j) * vF(i, j, k)) * P.inv.y\r
          + r * (wF(i, j, k + 1) - wF(i, j, k)) * P.inv.z;\r
}\r
\r
// 7. Red-black SOR for div(rho0 grad phi) = div(rho0 u); closed faces drop out (Neumann). Dispatch nx/2 x ny x nz.\r
@compute @workgroup_size(4, 4, 4)\r
fn sor(@builtin(global_invocation_id) g: vec3u) {\r
  let j = i32(g.y); let k = i32(g.z);\r
  let i = 2 * i32(g.x) + ((j + k + i32(COLOR)) & 1);\r
  if (i >= NX() || j >= NY() || k >= NZ()) { return; }\r
  if (j < gnd(i, k)) { return; }\r
  let id = ix(i, j, k);\r
  let r = base[2 * j + 1].x;\r
  let wx = r * P.inv.x * P.inv.x; let wz = r * P.inv.z * P.inv.z;\r
  let wu = rhoF(j + 1) * P.inv.y * P.inv.y; let wd = rhoF(j) * P.inv.y * P.inv.y;\r
  var sum = 0.0; var ws = 0.0;\r
  if (openU(i + 1, j, k)) { sum += wx * phi[ixw(i + 1, j, k)]; ws += wx; }\r
  if (openU(i, j, k)) { sum += wx * phi[ixw(i - 1, j, k)]; ws += wx; }\r
  if (openV(i, j + 1, k)) { sum += wu * phi[ix(i, j + 1, k)]; ws += wu; }\r
  if (openV(i, j, k)) { sum += wd * phi[ix(i, j - 1, k)]; ws += wd; }\r
  if (openW(i, j, k + 1)) { sum += wz * phi[ixw(i, j, k + 1)]; ws += wz; }\r
  if (openW(i, j, k)) { sum += wz * phi[ixw(i, j, k - 1)]; ws += wz; }\r
  if (ws <= 0.0) { return; }\r
  phi[id] = mix(phi[id], (sum - dvg[id]) / ws, P.sor.x);\r
}\r
\r
// 8. Projection of the faces, and ghost values inside the ground for the next advection.\r
@compute @workgroup_size(4, 4, 4)\r
fn project(@builtin(global_invocation_id) g: vec3u) {\r
  if (outside(g)) { return; }\r
  let i = i32(g.x); let j = i32(g.y); let k = i32(g.z);\r
  let id = ix(i, j, k);\r
  let j0 = gnd(i, k);\r
  if (j < j0) {\r
    velB[id] = vec4f(0.0);\r
    // ghosts hold the same total theta and qv as the first air cell, so a back trace into the ground finds no extra heat or water\r
    let src = ix(i, j0, k);\r
    s0B[id] = s0B[src] + vec4f(bth(j0) - bth(j), bqv(j0) - bqv(j), 0.0, 0.0);\r
    s1B[id] = s1B[src];\r
    return;\r
  }\r
  let pc = phi[id];\r
  var v = velB[id];\r
  v.x = select(0.0, v.x - (pc - phi[ixw(i - 1, j, k)]) * P.inv.x, openU(i, j, k));\r
  v.y = select(0.0, v.y - (pc - phi[ix(i, max(j - 1, 0), k)]) * P.inv.y, openV(i, j, k));\r
  v.z = select(0.0, v.z - (pc - phi[ixw(i, j, k - 1)]) * P.inv.z, openW(i, j, k));\r
  velB[id] = v;\r
}\r
\r
// 9. Level means (one workgroup per level) on the current state A.\r
var<workgroup> r0: array<vec4f, 256>;\r
var<workgroup> r1: array<vec4f, 256>;\r
@compute @workgroup_size(256)\r
fn reduce(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) t: u32) {\r
  let j = i32(wg.x);\r
  let n = NX() * NZ();\r
  var a = vec4f(0.0);\r
  var b = vec4f(-1e9, 0.0, 0.0, 0.0);\r
  for (var c = i32(t); c < n; c += 256) {\r
    if (j >= i32(textureLoad(col, vec2i(c % NX(), c / NX()), 0).w)) {\r
      let id = u32(c + n * j);\r
      let s = s0A[id]; let v = velA[id];\r
      a += vec4f(s.x, s.y, v.x, v.z);\r
      let ice = s1A[id];\r
      b = vec4f(max(b.x, v.y), b.y + s.z + ice.x, b.z + s.w + ice.y + ice.z + ice.w, b.w + 1.0);\r
    }\r
  }\r
  r0[t] = a; r1[t] = b;\r
  workgroupBarrier();\r
  for (var st = 128u; st > 0u; st = st >> 1u) {\r
    if (t < st) {\r
      r0[t] += r0[t + st];\r
      let o = r1[t + st];\r
      r1[t] = vec4f(max(r1[t].x, o.x), r1[t].y + o.y, r1[t].z + o.z, r1[t].w + o.w);\r
    }\r
    workgroupBarrier();\r
  }\r
  if (t == 0u) {\r
    let cnt = max(r1[0].w, 1.0);\r
    mean[2 * j] = r0[0] / cnt;\r
    mean[2 * j + 1] = vec4f(select(0.0, r1[0].x, r1[0].w > 0.0), r1[0].y / cnt, r1[0].z / cnt, r1[0].w);\r
  }\r
}\r
\r
// 12. A player-placed source in the air. Sedimentation, drift and evaporation are unchanged.\r
@compute @workgroup_size(4, 4, 4)\r
fn inject(@builtin(global_invocation_id) g: vec3u) {\r
  if (outside(g)) { return; }\r
  let i = i32(g.x); let j = i32(g.y); let k = i32(g.z);\r
  if (j < gnd(i, k)) { return; }\r
  var d = (vec3f(g) + 0.5) * P.cell.xyz - J.c.xyz;\r
  d.x -= P.sor.z * round(d.x / P.sor.z);\r
  d.z -= P.sor.w * round(d.z / P.sor.w);\r
  let q = length(vec3f(d.x / J.r.x, d.y / J.r.y, d.z / J.r.x));\r
  if (q >= 1.0) { return; }\r
  let w = cos(1.5707963 * q);\r
  let w2 = w * w;\r
  let id = ix(i, j, k);\r
  let b = base[2 * j];\r
  var s = s0B[id] + vec4f(J.a.xy, J.r.zw / base[2 * j + 1].x) * w2;\r
  if (J.r.z > 0.0) {\r
    let T = b.z * (b.x + s.x);\r
    let moist = 0.98 * saturation(T, b.w, iceFrac(T));\r
    s.y += max(0.0, moist - b.y - s.y) * 0.54 * w2;\r
  }\r
  s0B[id] = s;\r
  if (J.c.w > 0.0) { s1B[id].w += J.c.w*w2/base[2*j+1].x; }\r
  velB[id] += vec4f(0.0, J.a.z * w2, 0.0, J.a.w * w2);\r
}\r
\r
// 13. Diagnostics per level: [2j] sum |div|, max |div|, bad numbers, water (rho * g/kg);\r
// [2j+1] max |horizontal wind|, max |up|, max theta', min theta'.\r
var<workgroup> r2: array<vec4f, 256>;\r
var<workgroup> r3: array<vec4f, 256>;\r
@compute @workgroup_size(256)\r
fn diag(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) t: u32) {\r
  let j = i32(wg.x);\r
  let n = NX() * NZ();\r
  let rho = base[2 * j + 1].x;\r
  var a = vec4f(0.0);\r
  var b = vec4f(0.0, 0.0, -1e30, 1e30);\r
  for (var c = i32(t); c < n; c += 256) {\r
    if (j >= i32(textureLoad(col, vec2i(c % NX(), c / NX()), 0).w)) {\r
      let id = u32(c + n * j);\r
      let dv = abs(dvg[id]) / rho;\r
      let s = s0A[id];\r
      let v = velA[id];\r
      let nb = select(0.0, 1.0, bad(s.x) || bad(s.y) || bad(s.z) || bad(s.w) || bad(dv) || bad(v.x) || bad(v.y) || bad(v.z) || bad(v.w) || bad(dot(s1A[id], vec4f(1.0))));\r
      a = vec4f(a.x + dv, max(a.y, dv), a.z + nb, a.w + rho * (base[2 * j].y + s.y + s.z + s.w + dot(s1A[id], vec4f(1.0))));\r
      b = vec4f(max(b.x, length(v.xz)), max(b.y, abs(v.y)), max(b.z, s.x), min(b.w, s.x));\r
    }\r
  }\r
  r2[t] = a; r3[t] = b;\r
  workgroupBarrier();\r
  for (var st = 128u; st > 0u; st = st >> 1u) {\r
    if (t < st) {\r
      let o = r2[t + st]; r2[t] = vec4f(r2[t].x + o.x, max(r2[t].y, o.y), r2[t].z + o.z, r2[t].w + o.w);\r
      let q = r3[t + st]; r3[t] = vec4f(max(r3[t].x, q.x), max(r3[t].y, q.y), max(r3[t].z, q.z), min(r3[t].w, q.w));\r
    }\r
    workgroupBarrier();\r
  }\r
  if (t == 0u) { dg[2 * j] = r2[0]; dg[2 * j + 1] = r3[0]; }\r
}\r
\r
// 14. The light volume, from the packed state: cloud and precip (g/kg), the optical depth up the sun ray and straight up.\r
// The renderer draws from it, and the next step reads the shade on the ground from it.\r
fn extAt(p: vec3f) -> f32 {\r
  let d = textureSampleLevel(densT, smp, p / vec3f(P.sor.z, P.sor.y, P.sor.w), 0.0);\r
  return P.kx.x * d.x + P.kx.y * d.y + P.kx.z * d.z;\r
}\r
@compute @workgroup_size(4, 4, 4)\r
fn light(@builtin(global_invocation_id) g: vec3u) {\r
  if (outside(g)) { return; }\r
  let cs = P.cell.xyz;\r
  let p0 = (vec3f(g) + 0.5) * cs;\r
  var tau = 0.0;\r
  if (P.sun.y > -0.12) {\r
    let dir = normalize(vec3f(P.sun.x, max(P.sun.y, 0.035), P.sun.z));\r
    var st = 0.6 * cs.x;\r
    var t = 0.5 * st;\r
    for (var s = 0; s < 36; s++) {\r
      let p = p0 + dir * t;\r
      if (p.y > P.sor.y || any(p.xz < vec2f(0.0)) || any(p.xz > P.sor.zw)) { break; }\r
      tau += extAt(p) * st;\r
      t += st;\r
      st *= 1.1;\r
    }\r
  }\r
  var up = 0.0;\r
  let sy = (P.sor.y - p0.y) / 10.0;\r
  for (var s = 0; s < 10; s++) { up += extAt(vec3f(p0.x, p0.y + (f32(s) + 0.5) * sy, p0.z)) * sy; }\r
  let d = textureLoad(densT, vec3i(g), 0);\r
  // Interpolate log depth so a very opaque core cannot black out a whole neighbouring cell.\r
  textureStore(volOut, vec3i(g), vec4f(d.xy, log2(vec2f(tau, up) + 1.0)));\r
}\r
`,H=`// Bulk one-moment scheme. All species are g per kg of dry air. Each transfer debits its donor.
// The sedimentation pass precedes local phase changes, so both neighbours use the same face flux.
@compute @workgroup_size(4, 4, 4)
fn settle(@builtin(global_invocation_id) g: vec3u) {
  if (outside(g)) { return; }
  let j = i32(g.y); let id = ix(i32(g.x), j, i32(g.z));
  let r = s0B[id].w; let f = s1B[id];
  let rho = base[2 * j + 1].x;
  let lift = sqrt(base[1].x / rho);
  let maxSpeed = 0.95 * P.cell.y / P.cell.w;
  // Faster falls for larger, denser pellets. Fluxes in g/m²/s.
  let speed = min(vec4f(vtRain(r, j), (0.95 + 0.32 * min(f.y, 2.0)) * lift,
    (3.8 + 1.55 * sqrt(f.z)) * lift, (13.0 + 4.8 * sqrt(f.w)) * lift), vec4f(maxSpeed));
  s0H[id] = rho * vec4f(r, f.yzw) * speed;
  back[id] = vec4f(0.0, 0.0, 0.0, rho * f.x * 0.28 * lift);
}

struct Water { theta: f32, vapour: f32, cloud: f32, rain: f32, frozen: vec4f }
fn saturation(T: f32, pr: f32, fraction: f32) -> f32 {
  let e = min(esat(T, fraction), 0.8 * pr);
  return 622.0 * e / (pr - e);
}
fn phaseChanges(input: Water, pr: f32, ex: f32, rho: f32, up: f32) -> Water {
  let dt = P.cell.w;
  var th = input.theta; var q = input.vapour;
  var c = input.cloud; var r = input.rain;
  var ice = input.frozen.x; var snow = input.frozen.y;
  var graupel = input.frozen.z; var hail = input.frozen.w;
  let fusion = LF * 0.001 / (CP * ex);
  let vap = LV * 0.001 / (CP * ex);
  var T = th * ex;
  let fi = smoothstep(0.0, 1.0, iceFrac(T));
  let qs = saturation(T, pr, fi);
  // Linearised saturation adjustment, including feedback of the released heat on saturation.
  let latent = LV + LF * fi;
  let adjust = 1.0 + qs * 0.001 * latent * latent / (461.5 * CP * T * T) * (1.0 + qs / 622.0);
  let change = clamp((q - qs) / adjust, -c - ice, q);
  let frozenChange = clamp(change * fi, -ice, change + c);
  q -= change; c = max(c + change - frozenChange, 0.0); ice = max(ice + frozenChange, 0.0);
  th += change * vap + frozenChange * fusion;

  T = th * ex;
  let cold = max(273.15 - T, 0.0);
  if (cold > 0.0) {
    // A mixed-phase cloud retains supercooled water. Ice grows at its expense.
    // In a mixed layer, supercooled drops evaporate as vapour deposits on ice.
    // Transfer the mass directly. Only the net heat of fusion remains.
    let mixed = smoothstep(2.0, 13.0, cold) * (1.0 - smoothstep(19.0, 33.0, cold));
    let freeze = min(c, c * dt * (0.0018 * smoothstep(6.0, 24.0, cold) * min(ice + 0.2, 2.5)
      + 0.22 * smoothstep(28.0, 39.0, cold) + mixed * (.0014 + .006 * min(ice + snow, 1.0))));
    ice += freeze; c -= freeze;
    let agg = min(ice, dt * (0.0032 * max(ice - 0.009, 0.0) + 0.004 * ice * min(2.0, snow)));
    ice -= agg; snow += agg;
    let pellets = min(r, r * dt * (0.013 * smoothstep(3.0, 16.0, cold) + 0.12 * smoothstep(22.0, 35.0, cold)));
    r -= pellets; graupel += pellets;
    // A flake that collects a few droplets stays snow. Partition by collector
    // first, so pellets never strip all the snow just by passing through it.
    let collector = vec3f(.006, .012, .02) * vec3f(snow, graupel, hail);
    let rate = dot(collector, vec3f(1.0));
    let rimed = min(c, c * dt * min(.1, rate * smoothstep(0.0, 5.0, cold)));
    let onSnow = rimed * collector.x / max(rate, 1e-9);
    let heavy = smoothstep(.22, 1.12, c + .06 * max(up, 0.0));
    let dense = onSnow * mix(.035, .85, heavy);
    let captured = min(snow, dense * .72);
    snow += onSnow - dense - captured;
    c -= rimed; graupel += (rimed - onSnow) + dense + captured;
    // Hail needs sustained lift, supercooled drops and a supply of frozen embryos.
    let growth = min(graupel, max(graupel - 0.45, 0.0) * dt * 0.0033
      * smoothstep(11.0, 28.0, up) * smoothstep(0.14, 1.25, c + r) * smoothstep(4.0, 12.0, cold));
    graupel -= growth; hail += growth;
    th += (freeze + pellets + rimed) * fusion;
  } else {
    // Large hail can survive the melting layer. Limit melting to the available sensible heat.
    let warm = T - 273.15;
    var melt = min(vec4f(1.0), warm * dt * vec4f(0.012, 0.0022, 0.001, 0.00052))
      * vec4f(ice, snow, graupel, hail);
    melt *= min(1.0, warm / max(dot(melt, vec4f(fusion * ex)), 1e-7));
    ice -= melt.x; snow -= melt.y; graupel -= melt.z; hail -= melt.w;
    c += melt.x; r += melt.y + melt.z + melt.w;
    th -= dot(melt, vec4f(fusion));
  }
  // Drop collisions compete with the growth of ice in a cold cloud.
  let liquidShare = 1.0 - .95 * smoothstep(1.0, 9.0, cold);
  let convert = min(c, liquidShare * dt * (0.00028 * max(c - 0.095, 0.0) + 0.00125 * max(c - 0.48, 0.0) + 0.0052 * c * pow(max(r, 0.0), 0.875)));
  c -= convert; r += convert;

  // Evaporation and sublimation cool the descending air, making a spreading cold pool.
  T = th * ex;
  let sat = max(0.001, saturation(T, pr, iceFrac(T)));
  if (q < sat && r + snow + graupel + hail > 1e-7) {
    let dry = 1.0 - q / sat;
    let deficit = max((sat - q) / adjust - c - ice, 0.0);
    let rq = rho * r * 1e-6;
    let er = min(min(r, deficit), dt * (1.6 + 124.9 * pow(rq, 0.2046)) * pow(rq, 0.525)
      / (2.55e8 / max(pr * sat * 1e-3, 1.0) + 5.4e5) * dry * 1e6 / rho);
    var sub = vec3f(snow, graupel, hail) * dry * dt * vec3f(0.006, 0.0012, 0.00036);
    sub *= min(1.0, (deficit - er) / max(dot(sub, vec3f(1.0)), 1e-8));
    snow -= sub.x; graupel -= sub.y; hail -= sub.z;
    let lost = dot(sub, vec3f(1.0));
    r -= er; q += er + lost; th -= er * vap + lost * (vap + fusion);
  }
  return Water(th, max(q, 0.0), max(c, 0.0), max(r, 0.0), max(vec4f(ice, snow, graupel, hail), vec4f(0.0)));
}
`,ee=`// The parent predicts the state at the sides of the inner grid. Both grids use the same vertical extent.
@group(0) @binding(24) var windOut: texture_storage_3d<rgba16float, write>;
@group(0) @binding(25) var waterOut: texture_storage_3d<rgba16float, write>;
@group(0) @binding(26) var iceOut: texture_storage_3d<rgba16float, write>;
@group(0) @binding(27) var parentWind: texture_3d<f32>;
@group(0) @binding(28) var parentWater: texture_3d<f32>;
@group(0) @binding(29) var parentIce: texture_3d<f32>;
@group(0) @binding(30) var driverOut: texture_storage_2d<rgba16float, write>;
@group(0) @binding(31) var driver: texture_2d<f32>;

fn parentUV(p: vec3f) -> vec3f {
  return p / vec3f(P.sor.z, P.sor.y, P.sor.w) * vec3f(P.region.z, 1.0, P.region.z) + vec3f(P.nest.x, 0.0, P.nest.y);
}

// A translating wind shift. Faster, colder air catches the warm sector and forces it upwards.
// Only horizontal momentum and air properties are imposed. The pressure solve produces the lift.
fn boundary(pos: vec2f) -> vec3f {
  let p = pos - P.station.xy;
  let cross = dot(p, vec2f(-P.front.y, P.front.x));
  let x = dot(p, P.front.xy) - P.front.w * 4.2 + 1150.0 * sin(cross * 0.00021) + 380.0 * sin(cross * 0.00082);
  let flank = 1.0 - smoothstep(-2100.0, 2100.0, x);
  let reach = 1.0 - smoothstep(13000.0, 43000.0, abs(x));
  // The sharpest change in wind is where turbulence mixes fast air down to the surface.
  let gust = 3.6 * flank * (1.0 - flank) * P.front.z;
  return vec3f((flank - 0.27) * P.front.z * reach, flank * reach, gust);
}

// Compute a spatially varying circulation once per column. A moving low supplies momentum,
// convergence and moisture transport, never a surface rain rate. The eye has sinking, drying air.
@compute @workgroup_size(8, 8)
fn circulation(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= P.dims.x || g.y >= P.dims.z) { return; }
  let pos = P.region.xy + (vec2f(g.xy) + 0.5) * P.cell.xz;
  var wind = vec2f(0.0);
  var ascent = P.region.w;
  var influence = 0.0;
  if (P.storm.w > 0.0) {
    let d = pos - P.centre.xy;
    let r = max(1000.0, length(d));
    let n = d / r;
    let h = min(80.0, pow(P.centre.w / r, P.storm.x));
    let v = P.centre.z * sqrt(h * exp(1.0 - h));
    let tangential = vec2f(n.y, -n.x);
    wind = v * (0.94 * tangential - 0.34 * n) + P.track.xy * 0.5;
    let rr = r / P.storm.y;
    let angle = atan2(-d.y, d.x + 0.0001) - P.storm.z;
    let bands = pow(0.5 + 0.5 * cos(2.0 * angle + 7.0 * log(max(rr, 0.2)) + 0.32 * sin(angle * 5.0 + rr)), 3.0);
    let shield = exp(-r / 185000.0);
    if (P.storm.w > 1.5) {
      // A weak depression has scattered rainbands. Only an organized circulation
      // sustains subsidence over a clear eye and a closed eyewall.
      let organized = smoothstep(15.5, 26.0, P.centre.z);
      let inflow = dot(n, P.track.xy) / max(1.0, length(P.track.xy));
      let sector = 0.83 + 0.29 * inflow + 0.16 * cos(3.0 * angle - 0.54 * rr);
      let roll = 0.07 * sin(2.0 * angle + rr) + 0.035 * sin(5.0 * angle - rr);
      let ring = exp(-pow(abs(rr - 1.0 - roll) * 3.6, 2.0)) * mix(0.17, 1.0, organized);
      let eye = (1.0 - smoothstep(0.3, 0.78, rr - roll)) * organized;
      let supply = shield * (1.0 - smoothstep(145000.0, 390000.0, r)) * sector;
      influence = supply * (0.34 + 1.23 * bands + 0.82 * ring) * (1.0 - eye) - 0.92 * eye;
      ascent += P.track.w * (supply * (0.48 + 4.7 * bands) * (1.0 - eye) + 6.0 * ring - 3.7 * eye);
    } else {
      influence = 0.8 * shield;
      ascent += P.track.w * shield * (1.15 + 2.0 * bands);
    }
    influence *= P.track.z;
  }
  textureStore(driverOut, vec2i(g.xy), vec4f(wind, ascent, influence));
}

// Tilt the annulus of rising air outwards with height. Inflow in the marine
// boundary layer feeds it. Vent the warm, moist air outwards near the tropopause.
fn wallForcing(pos:vec3f, column:vec4f) -> vec4f {
  let delta=P.region.xy+pos.xz-P.centre.xy;
  let scale=smoothstep(23.0,55.0,P.centre.z);
  let r=max(900.0,length(delta));
  if (scale<=0.0 || r>2.35*P.storm.y) {return column;}
  let spread=smoothstep(650.0,13000.0,pos.y);
  let rr=r / (mix(P.centre.w,P.storm.y,.45)*(1.0+.265*spread));
  let strength=scale*(1.0-smoothstep(1.32,1.82,rr));
  let ring=exp(-pow(abs(rr-1.0)*5.2,2.0))*strength;
  let eye=(1.0-smoothstep(.54,.85,rr))*strength;
  let lift=column.z+P.track.w*(7.3*ring-(3.8+2.7*spread)*eye);
  return vec4f(column.xy,lift,column.w+1.36*ring-1.45*eye);
}

fn vortexCurrent(pos:vec3f,driverWind:vec2f) -> vec2f {
  let taper=1.0-smoothstep(1300.0,12500.0,pos.y);
  if (P.storm.w<1.5) {return driverWind*taper;}
  let d=P.region.xy+pos.xz-P.centre.xy;
  let n=d/max(1200.0,length(d));
  let jet=driverWind-P.track.xy*.5;
  let speed=length(jet);
  let deep=smoothstep(800.0,3400.0,pos.y);
  let outflow=smoothstep(7400.0,12300.0,pos.y)*(1.0-smoothstep(13200.0,17000.0,pos.y));
  let radial=.306*deep*taper+.28*outflow;
  return driverWind*taper+n*speed*radial;
}

// Unresolved vertical transport of the background profile, sufficient for a stratiform deck to grow.
// Resolved plumes and downdrafts still advect the full local state in the 3-D solver.
fn background(j: i32, z: f32, forcing: vec4f, theta: f32, vapour: f32) -> vec2f {
  let lo = max(0, j - 1); let hi = min(NY() - 1, j + 1);
  let a = base[2 * lo].xy + base[2 * NY() + lo].xy;
  let b = base[2 * hi].xy + base[2 * NY() + hi].xy;
  let grad = (b - a) / (f32(hi - lo) * P.cell.y);
  let vigorous=smoothstep(0.46,1.21,forcing.z)*step(1.5,P.storm.w);
  let core=step(1.5,P.storm.w)*smoothstep(.6,1.7,-forcing.w);
  let deep=max(vigorous,core);
  let layer = smoothstep(300.0, 1900.0, z) * (1.0 - smoothstep(8600.0+deep*1680.0,13500.0+deep*1850.0,z));
  var delta = -forcing.z * layer * clamp(grad, vec2f(0.0, -0.0045), vec2f(0.0075, 0.0));
  if (abs(forcing.w) > 0.001) {
    let T = theta * base[2 * j].z;
    let sat = saturation(T, base[2 * j].w, iceFrac(T));
    let ambient = select(.52-.16*core, .99, forcing.w > 0.0) * sat;
    let exchange = select(min(0.0, ambient - vapour), max(0.0, ambient - vapour), forcing.w > 0.0);
    // Subsiding upper air erodes the cirrus transported across an intense eye.
    let dry=core*smoothstep(2100.0,8100.0,z);
    let response=mix(mix(1300.0,790.0,vigorous),241.0,dry);
    let top=1.0-smoothstep(9000.0+dry*3900.0,13200.0+dry*2900.0,z);
    delta.y += clamp(exchange,-6.0,4.5)*abs(forcing.w)*top/response;
  }
  if (P.misc.z > 0.0 && P.storm.w < 0.5 && z < 7500.0) {
    let T = theta * base[2 * j].z;
    let qsat = saturation(T, base[2 * j].w, iceFrac(T));
    let rh = mix(0.88, 1.0, smoothstep(400.0, 2100.0, z));
    delta.y += P.misc.z * max(rh * qsat - vapour, 0.0) / 1550.0;
  }
  return P.cell.w * delta;
}

// Solar heating drives an upslope component in the surface layer. At night it reverses.
// The resolved pressure gradient across the sea and land supplies the breeze.
fn slopeWind(i: i32, k: i32, agl: f32) -> vec2f {
  if (agl > 1050.0) { return vec2f(0.0); }
  let delta = vec2f(f32(gnd(i + 2, k) - gnd(i - 2, k)), f32(gnd(i, k + 2) - gnd(i, k - 2)));
  let slope = clamp(delta * P.cell.y / (4.0 * P.cell.xz), vec2f(-0.45), vec2f(0.45));
  return slope * (0.013 * P.sun.w - 0.002) * (1.0 - smoothstep(0.0, 1050.0, agl));
}
`,te=`@group(0) @binding(32) var structure: texture_storage_2d<rgba16float, write>;

// Synthetic instruments. Radar uses a bulk reflectivity proxy and a low, tilted beam.
// Satellite brightness is the temperature seen through successive infrared-absorbing layers.
fn reflectivity(s: vec4f, f: vec4f, rho: f32, T: f32) -> f32 {
  let wet = 1.0 + 2.6 * exp(-abs(T - 274.0) * 0.58);
  let liquid = 23000.0 * pow(rho * s.w, 1.75);
  let snow = 1900.0 * pow(rho * f.y, 1.7);
  let pellets = 36000.0 * pow(rho * f.z, 1.7) + 210000.0 * pow(rho * f.w, 1.6);
  return liquid + wet * (snow + pellets);
}
fn dbz(power: f32) -> f32 { return clamp(3.0103 * log2(max(power, 0.01)), -20.0, 84.0); }

@compute @workgroup_size(8, 8)
fn columns(@builtin(global_invocation_id) g: vec3u) {
  let i = i32(g.x); let k = i32(g.y);
  if (i >= NX() || k >= NZ()) { return; }
  let ci = u32(i + NX() * k); let n = P.dims.x * P.dims.z;
  let j0 = i32(textureLoad(col, g.xy, 0).w);
  let bottom = ix(i, j0, k);
  let near = cvelA(i, j0, k);
  let surface = (base[2 * j0].x + s0A[bottom].x) * base[2 * j0].z;
  let offset = P.region.xy + (vec2f(g.xy) + 0.5) * P.cell.xz - P.station.xy;
  let range = length(offset);
  let station = all(vec2i(g.xy) == vec2i(floor((P.station.xy - P.region.xy) / P.cell.xz)));
  let beam = P.station.z + 0.01745 * range + range * range / 16988000.0;
  let tilt = 0.01745 + range / 8494000.0;
  var top = 0.0; var cwp = 0.0; var chg = 0.0; var strongest = 0.0; var chgZ = 0.0;
  var composite = 0.0; var vr = 0.0; var signal = 0.0; var hail = 0.0;
  var layers = vec3u(0u);
  var cb = 0.0; var rotation = 0.0; var sink = 0.0; var inflow = 0.0;
  var ir = surface; var up = 0.0; var down = 0.0; var spin = 0.0;
  for (var j = j0; j < NY(); j++) {
    let id = ix(i, j, k); let s = s0A[id]; let f = s1A[id]; let w = velA[id].y;
    let b = base[2 * j]; let rho = base[2 * j + 1].x;
    let T = (b.x + s.x) * b.z; let z = (f32(j) + 0.5) * P.cell.y;
    if (station) {
      cstat[9u * n + u32(j)] = vec4f(T, b.y + s.y, cvelA(i, j, k).xz);
    }
    let cloud = s.z + f.x + 0.22 * f.y;
    if (rho * (cloud + 0.11 * s.w) > 0.032) {
      let a = u32(f32(j) * 60.0 / f32(NY()));
      let b = min(59u, u32((f32(j + 1) - 0.001) * 60.0 / f32(NY())));
      for (var l = a; l <= b; l++) { layers[l / 20u] |= 1u << (l % 20u); }
    }
    if (cloud > 0.034) {
      top = z + 0.5 * P.cell.y;
      if (cb == 0.0) { cb = max(1.0, z - 0.5 * P.cell.y); }
    }
    let agl = z - f32(j0) * P.cell.y;
    if (agl < 2450.0) {
      sink = min(sink, w);
      if (w > 0.5 && agl < 1900.0) {
        let curl = (velA[ixw(i, j, k + 1)].x - velA[ixw(i, j, k - 1)].x) * 0.5 * P.inv.z
                 - (velA[ixw(i + 1, j, k)].z - velA[ixw(i - 1, j, k)].z) * 0.5 * P.inv.x;
        let convergence = (velA[id].x - velA[ixw(i + 1, j, k)].x) * P.inv.x
                        + (velA[id].z - velA[ixw(i, j, k + 1)].z) * P.inv.z;
        let low = curl * smoothstep(0.5, 4.0, w);
        if (abs(low) > abs(rotation)) { rotation = low; }
        inflow = max(inflow, convergence * min(w, 15.0));
      }
    }
    let path = rho * cloud * P.cell.y;
    cwp += path;
    ir = mix(T, ir, exp(-0.018 * path));
    up = max(up, w); down = min(down, w);
    hail = max(hail, f.w);
    if (T < 268.15 && T > 233.15) {
      let charge = rho * max(w - 1.5, 0.0) * min(f.z + f.w, 5.0) * min(cloud + 0.3 * f.y, 5.0) * P.cell.y;
      if (charge > strongest) { strongest = charge; chgZ = z; }
      chg += charge;
    }
    if (s.w + f.y + f.z + f.w > 0.0001) {
      let power = reflectivity(s, f, rho, T);
      composite = max(composite, power);
      if (abs(z - beam) < max(0.56 * P.cell.y, 0.009 * range) && power > signal) {
        let vel = cvelA(i, j, k);
        signal = power;
        vr = dot(vel.xz, offset) / max(range, 1.0) + tilt * (vel.y - vtRain(s.w, j));
      }
    }
    if (w > 1.0 && z > 1800.0 && z < 5500.0) {
      // Positive vertical vorticity is counterclockwise as seen from above.
      let curl = (velA[ixw(i, j, k + 1)].x - velA[ixw(i, j, k - 1)].x) * 0.5 * P.inv.z
               - (velA[ixw(i + 1, j, k)].z - velA[ixw(i - 1, j, k)].z) * 0.5 * P.inv.x;
      spin += curl * w * P.cell.y;
    }
  }
  cstat[ci] = vec4f(wet[ci].y, chg, top, cwp);
  cstat[ci + n] = vec4f(near.xz, velA[bottom].w, surface - 273.15);
  cstat[ci + 2u * n] = vec4f(dbz(composite), vr, dbz(signal), hail);
  cstat[ci + 3u * n] = vec4f(ir, up, down, spin);
  cstat[ci + 4u * n] = vec4f(s0A[bottom].xy, wet[ci].w, chgZ);
  let above = cvelA(i, min(j0 + 1, NY() - 1), k);
  let gust = max(length(vec3f(near.xz, boundary(offset + P.station.xy).z)),
    length(above.xz) + 0.64 * max(-above.y, 0.0));
  let cloudBase = select(0.0, cb, cb > 0.0);
  let front = smoothstep(7.0, 23.0, gust) * max(smoothstep(2.0, 10.0, -sink), smoothstep(0.002, 0.045, inflow));
  let spinBase = clamp(rotation * 74.0, -1.0, 1.0) * smoothstep(3.0, 13.0, up);
  textureStore(structure, vec2i(g.xy), vec4f(f32(j0) * P.cell.y, cloudBase, spinBase, front));
  cstat[ci + 7u * n] = vec4f(vec3f(layers), front);
  // The gauge is at the lowest air level. Apply the same melting curve as the
  // ground solver there. Individual streets can be colder than this column.
  let phase = wet[ci+n];
  let bulb = phase.z - phase.w + surface - 273.15;
  let flakes = phase.xy * (1.0 - smoothstep(1.1,5.3,bulb));
  cstat[ci + 8u * n] = vec4f(flakes,bulb,surface-273.15);
  cstat[ci + 6u * n] = vec4f(cb, rotation, sink, inflow);
  cstat[ci + 5u * n] = vec4f(wet[ci].zx, base[2 * j0].y + s0A[bottom].y, gust);
}

@compute @workgroup_size(4, 4, 4)
fn pack(@builtin(global_invocation_id) g: vec3u) {
  if (outside(g)) { return; }
  let i = i32(g.x); let j = i32(g.y); let k = i32(g.z);
  let id = ix(i, j, k); let at = vec3i(g);
  let s = s0A[id]; let f = s1A[id]; let dust = velA[id].w;
  let air = j >= gnd(i, k);
  // Extinction scales with mass per volume. A gram per kg in thin air at
  // the tropopause must not cast the same shadow as it would near the sea.
  let rho = base[2 * j + 1].x;
  let ice = 0.48 * f.x + 0.11 * f.y;
  let drop = s.w + 0.58 * f.z + 0.34 * f.w;
  let optical = vec4f((s.z + ice) * rho, drop * rho, dust, ice / max(s.z + ice, 1e-6));
  textureStore(dens, at, select(vec4f(0.0), optical, air));
  textureStore(windOut, at, vec4f(cvelA(i, j, k), dust));
  textureStore(waterOut, at, s);
  textureStore(iceOut, at, f);
}
`,U=e=>Math.max(0,Math.min(1,e));function W(e,t,n,r,i){let{nx:o,nz:s,ny:c,dx:u,dz:d,dy:f,box:p,colData:m}=e,h=new Float32Array(i.length),g=n.wind,_=U((g.vmax-15)/20),v=t.T.map((e,n)=>1e3*l(e,t.p[n],a(e))),y=t.T.map(a);for(let e=0;e<s;e++)for(let a=0;a<o;a++){let l=p.ox+(a+.5)*u-n.x,b=p.oz+(e+.5)*d-n.z,x=Math.hypot(l,b);if(x>395e3)continue;let S=Math.atan2(-b,l)-n.phase,C=x/g.rm,w=.07*Math.sin(2*S+C)+.035*Math.sin(5*S-C),T=(.5+.5*Math.cos(2*S+7*Math.log(Math.max(.2,C))+.32*Math.sin(S*5+C)))**3,E=a+e*o,D=Math.sin(l*29e-5+Math.sin(b*18e-5)*2)+Math.sin(b*52e-5+l*35e-5),O=U((395e3-x)/125e3),k=Math.exp(-((x/133e3)**2)),A=(.2+.8*_)*O,j=U(.48+.21*D+.22*Math.cos(7*S+C)+.12*Math.sin(19*S-C*2)),M=k*(.36+.29*j+.18*T),N=U((C-1.13)/1.25),P=390+650*(1-M)+152*D,F=.55*g.rw+.45*g.rm,I=U((395e3-x)/145e3),L=Math.min(80,(g.rw/Math.max(1200,x))**g.b),R=.81*I*g.vmax*Math.sqrt(L*Math.exp(1-L))/Math.max(1200,x),z=m[4*E+3];for(let n=z;n<c;n++){let c=(n+.5)*f;if(c>17e3)break;let u=4*(E+o*s*n),d=U((14100-c)/11600),p=U((c-7400)/4900)*U((17e3-c)/3800),g=(.306*U((c-800)/2600)-.34)*d+.28*p;n>=m[4*((a+o-1)%o+e*o)+3]&&(r[u]+=R*(.94*d*b+g*l)),n>=m[4*(a+(e+s-1)%s*o)+3]&&(r[u+2]+=R*(-.94*d*l+g*b));let C=x/(F*(1+.265*U((c-650)/12350)))-w,O=U((.86-C)/.32)*_,I=Math.exp(-(((C-1)*4.5)**2)),L=U(M+.94*I+.71*T-.22*N+.038*D)*A*(1-O),B=2600+5900*k+2900*T+I*(3850+2900*j)+710*D,V=U(L*(.22+1.13*I+.97*T)),H=U((B-c)/1300)*U((c-P)/510),ee=U(H*L*(1+.17*Math.sin(S*5+c*.0012)));n>z&&(r[u+1]=A*H*((1.38+3.3*j)*I-.6*O));let te=U(L*1.48*U((B+1100-c)/1600))*(1-O),W=y[n];i[u]+=O*3.2*Math.exp(-(((c-6200)/3900)**2)),i[u+1]+=Math.max(0,v[n]-t.qv[n])*te-O*.34*t.qv[n];let G=ee*(.095+.31*V);i[u+2]=G*(1-W),h[u]=G*W;let K=(.011+.119*V)*L*U((B-c)/3e3);i[u+3]=(1-W)*K,h[u+1]=W*K}}return h}var G={nx:168,ny:32,nz:168,dt:18,iters:24},K={regional:{nx:112,ny:40,nz:112,dt:9,iters:24},normal:{nx:128,ny:64,nz:128,dt:3,iters:32},high:{nx:192,ny:96,nz:192,dt:2,iters:36},ultra:{nx:256,ny:128,nz:256,dt:1.5,iters:40}},ne=9,re=[`circulation`,`settle`,`advect`,`maccormack`,`forces`,`momentum`,`divergence`,`project`,`reduce`,`columns`,`pack`,`light`,`inject`,`diag`],ie=(e,t,n)=>e+(t-e)*n;function ae(e,t,n){let r=t*Math.PI/180,i=23.44*Math.PI/180*Math.sin(2*Math.PI*(284+n+1)/365),a=(e-12)/12*Math.PI,o=Math.sin(r)*Math.sin(i)+Math.cos(r)*Math.cos(i)*Math.cos(a),s=-Math.cos(i)*Math.sin(a),c=Math.cos(r)*Math.sin(i)-Math.sin(r)*Math.cos(i)*Math.cos(a),l=o<-.06?[-.35,.8,.45]:[s,o,-c],u=Math.hypot(l[0],l[1],l[2]);return{dir:[l[0]/u,l[1]/u,l[2]/u],up:o}}var oe=class{device;box;colData;parent;nx;ny;nz;N;NC;dx;dy;dz;dt;iters;omega=1.7;track=null;cyclone=null;severe=null;shift=0;lift=0;marine=0;cap=0;capHeight=0;front=[0,0,0];frontTime=27e3;radar=[0,0,0];steps=0;time=0;cur=0;hour0=10;doy=181;lat=23;env={heat:1,moist:0,sensible:420,latent:260,patchy:.5,kh:10,kv:5,cs:.175,dustGust:9,lidRate:1/120,edgeWidth:3500,edgeRate:1/60,cloudK:.045,rainK:.0022,dustK:62e-8};levels=null;push;vel;s0;s1;wet;structure;dens;wind;water;ice;driver;residue=null;saved=[null,null];vol;s0H;back;aux;phi;dvg;columns;col;cstat;mean;dg;params;base;inj;wetKeep;reader;pipe;G=[];settle=0;constructor(e,t,n,r,i){this.device=e,this.box=t,this.colData=n,this.parent=i;let{nx:a,ny:o,nz:s}=r;this.dt=r.dt,this.iters=r.iters,i?(this.env.edgeWidth=Math.min(.13*t.lx,Math.max(1650,t.lx*.1)),this.env.edgeRate=1/Math.max(18,r.dt*12)):(this.env.kh=2800,this.env.cs=.2,this.env.edgeWidth=45e3,this.env.edgeRate=1/245),this.nx=a,this.ny=o,this.nz=s,this.N=a*o*s,this.NC=a*s,this.dx=t.lx/a,this.dy=t.ly/o,this.dz=t.lz/s;let c=GPUBufferUsage,l=e,u=this.N,d=this.NC,f=(e,t,n)=>l.createBuffer({label:e,size:t,usage:n}),m=u*16,h=c.STORAGE|c.COPY_DST|c.COPY_SRC;this.vel=[f(`velA`,m,h),f(`velB`,m,h)],this.s0=[f(`s0A`,m,h),f(`s0B`,m,h)],this.s1=[f(`s1A`,m,h),f(`s1B`,m,h)],this.s0H=f(`s0H`,m,c.STORAGE|c.COPY_SRC),this.back=f(`back`,m,c.STORAGE),this.aux=f(`aux`,m,c.STORAGE|c.COPY_DST),this.phi=f(`phi`,u*4,c.STORAGE|c.COPY_DST),this.dvg=f(`dvg`,u*4,c.STORAGE),this.columns=l.createTexture({label:`Atmospheric surface`,size:[a,s],format:`rgba32float`,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),this.col=this.columns.createView(),this.wet=f(`wet + precipitation phases`,d*32,h),this.wetKeep=f(`wet kept`,2*d*32,c.COPY_DST|c.COPY_SRC),this.cstat=f(`cstat`,d*16*ne+o*16,h),this.mean=f(`mean`,o*32,h),this.dg=f(`diag`,o*32,c.STORAGE|c.COPY_SRC),this.params=f(`atmos params`,352,c.UNIFORM|c.COPY_DST),this.base=f(`atmos base`,6144,c.UNIFORM|c.COPY_DST),this.inj=f(`inject`,48,c.UNIFORM|c.COPY_DST);let g=GPUTextureUsage,_=e=>l.createTexture({label:e,size:[a,o,s],dimension:`3d`,format:`rgba16float`,usage:g.STORAGE_BINDING|g.TEXTURE_BINDING|g.COPY_SRC});this.dens=_(`dens`),this.vol=_(`sky volume`),this.wind=_(`wind and dust`),this.water=_(`parent water`),this.ice=_(`parent ice`),this.structure=l.createTexture({label:`Storm bases`,size:[a,s],format:`rgba16float`,usage:g.STORAGE_BINDING|g.TEXTURE_BINDING}),this.driver=l.createTexture({label:`synoptic forcing`,size:[a,s],format:`rgba16float`,usage:g.STORAGE_BINDING|g.TEXTURE_BINDING}),this.push=new Float32Array(o*4),this.reader=new p(l,o*48+d*16*ne,3),this.updateSurface()}updateSurface(){this.device.queue.writeTexture({texture:this.columns},this.colData,{bytesPerRow:this.nx*16},[this.nx,this.nz])}async init(){if(this.parent){this.pipe=this.parent.pipe,this.groups();return}let e=this.device,t=g(e,`atmos`,V,H,ee,te),n=(n,r)=>e.createComputePipelineAsync({label:`atmos ${n}`,layout:`auto`,compute:{module:t,entryPoint:n,constants:r}}),r={};await Promise.all(re.map(async e=>{r[e]=await n(e)})),r.sor0=await n(`sor`,{COLOR:0}),r.sor1=await n(`sor`,{COLOR:1}),this.pipe=r,this.groups()}groups(){let e=this.device,t=this.pipe,n=e.createSampler({magFilter:`linear`,minFilter:`linear`,addressModeU:`clamp-to-edge`,addressModeV:`clamp-to-edge`,addressModeW:`clamp-to-edge`}),r=(n,r)=>y(e,t[n],0,r);for(let e=0;e<2;e++){let t=1-e,i={0:this.params,1:this.base},a={0:this.params,2:this.col},o={4:this.vel[e],5:this.s0[e],6:this.s1[e]},s={7:this.vel[t],8:this.s0[t],9:this.s1[t]},c=this.parent??this;this.G[e]={circulation:r(`circulation`,{0:this.params,30:this.driver.createView()}),settle:r(`settle`,{...i,8:s[8],9:s[9],10:this.s0H,11:this.back}),advect:r(`advect`,{...i,2:this.col,...o,7:s[7],9:s[9],10:this.s0H,11:this.back,12:this.aux}),maccormack:r(`maccormack`,{...i,2:this.col,4:o[4],5:o[5],8:s[8],10:this.s0H,11:this.back,12:this.aux}),forces:r(`forces`,{...i,2:this.col,3:this.mean,...s,10:this.s0H,11:this.back,12:this.aux,15:this.wet,19:this.vol.createView(),22:n,28:c.water.createView(),29:c.ice.createView(),31:this.driver.createView()}),momentum:r(`momentum`,{...i,2:this.col,3:this.mean,7:s[7],12:this.aux,22:n,27:c.wind.createView(),31:this.driver.createView()}),divergence:r(`divergence`,{...i,2:this.col,7:s[7],14:this.dvg}),sor0:r(`sor0`,{...i,2:this.col,13:this.phi,14:this.dvg}),sor1:r(`sor1`,{...i,2:this.col,13:this.phi,14:this.dvg}),project:r(`project`,{...i,2:this.col,...s,13:this.phi}),reduce:r(`reduce`,{...a,3:this.mean,4:s[7],5:s[8],6:s[9]}),columns:r(`columns`,{...i,2:this.col,4:s[7],5:s[8],6:s[9],15:this.wet,16:this.cstat,32:this.structure.createView()}),pack:r(`pack`,{...i,...a,4:s[7],5:s[8],6:s[9],18:this.dens.createView(),24:this.wind.createView(),25:this.water.createView(),26:this.ice.createView()}),light:r(`light`,{0:this.params,21:this.dens.createView(),22:n,23:this.vol.createView()}),inject:r(`inject`,{...a,1:this.base,7:this.vel[e],8:this.s0[e],9:this.s1[e],17:this.inj}),divNow:r(`divergence`,{...i,2:this.col,7:this.vel[e],14:this.dvg}),diag:r(`diag`,{...i,2:this.col,4:this.vel[e],5:this.s0[e],6:this.s1[e],14:this.dvg,20:this.dg})}}}get hour(){return this.hour0+this.time/3600}writeBase(){let e=this.levels;if(!e)return;let t=this.ny,n=new Float32Array(1536);for(let r=0;r<t;r++)n.set([e.th[r],e.qv[r],e.ex[r],e.p[r]],8*r),n.set([e.rho[r],e.u[r],e.w[r],e.T[r]],8*r+4);n.set(this.push,8*t),this.device.queue.writeBuffer(this.base,0,n)}reset(e,t,n,r,i,a){let o=this.device,{nx:s,ny:c,nz:l,N:u}=this;this.levels=e,this.push.fill(0);for(let e=0;e<c;e++)this.push.set([0,0,1/21600,1/21600],4*e);this.writeBase();let d=new Float32Array(u*4),f=new Float32Array(u*4),p=i>>>0||12345,m=()=>(p=Math.imul(p,1664525)+0x3c6ef35f>>>0)/4294967296,h=(e,t)=>this.colData[4*((e+s)%s+s*((t+l)%l))+3];for(let t=0;t<c;t++){let n=(t+.5)*this.dy;for(let r=0;r<l;r++)for(let i=0;i<s;i++){let a=4*(i+s*(r+l*t));d[a]=t<Math.max(h(i-1,r),h(i,r))?0:e.u[t],d[a+1]=0,d[a+2]=t<Math.max(h(i,r-1),h(i,r))?0:e.w[t];let o=n-h(i,r)*this.dy;if(o>=0&&o<1800){let e=1-o/1800;if(f[a]=(m()-.5)*.35*e,this.residue){let t=(i+s*r)*4;f[a]+=e*this.residue[t],f[a+1]=e*this.residue[t+1],d[a+3]=e*this.residue[t+2]}}}}let g=a?W(this,e,a,d,f):null;this.cur=0,o.queue.writeBuffer(this.vel[0],0,d),o.queue.writeBuffer(this.s0[0],0,f);let _=o.createCommandEncoder();g?o.queue.writeBuffer(this.s1[0],0,g):_.clearBuffer(this.s1[0]);for(let e of[this.phi,this.mean,this.aux,this.cstat])_.clearBuffer(e);o.queue.submit([_.finish()]),this.steps=0,this.time=0,this.hour0=t,this.doy=n,this.lat=r,this.settle=400,this.refresh()}prepareNest(e){this.time=e,this.steps=0,this.settle=72,this.updateSurface();let t=this.device.createCommandEncoder();for(let e of[this.phi,this.mean,this.aux,this.cstat])t.clearBuffer(e);this.device.queue.submit([t.finish()])}keepWet(e){this.saved[e]=this.residue?.slice()??null;let t=this.device.createCommandEncoder(),n=this.wet.size;t.copyBufferToBuffer(this.wet,0,this.wetKeep,e*n,n),this.device.queue.submit([t.finish()])}backWet(e){this.residue=this.saved[e]?.slice()??null;let t=this.device.createCommandEncoder(),n=this.wet.size;t.copyBufferToBuffer(this.wetKeep,e*n,this.wet,0,n),this.device.queue.submit([t.finish()])}saveReport(){let e=this.device,{cur:t,steps:n,time:r,levels:i,hour0:a,track:o,shift:s,cyclone:c,doy:l,lat:u}=this,d=this.push.slice(),f=[this.vel[t],this.s0[t],this.s1[t],this.mean,this.cstat],p=e.createCommandEncoder(),m=f.map(t=>{let n=e.createBuffer({label:`Report air`,size:t.size,usage:GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST});return p.copyBufferToBuffer(t,0,n,0,t.size),n});return e.queue.submit([p.finish()]),()=>{let p=e.createCommandEncoder();f.forEach((e,t)=>p.copyBufferToBuffer(m[t],0,e,0,e.size)),e.queue.submit([p.finish()]),m.forEach(e=>e.destroy()),Object.assign(this,{cur:t,steps:n,time:r,levels:i,hour0:a,track:o,shift:s,cyclone:c,doy:l,lat:u}),this.push.set(d),this.writeBase(),this.refresh()}}retain(e){if(!e)return;let t=new Float32Array(this.NC*4),n=0,r=0;for(let i=0;i<t.length;i+=4)n+=e.lower[i],r+=e.lower[i+1];for(let i=0;i<t.length;i+=4)t[i]=Math.min(4,Math.max(-6,e.lower[i]-n/this.NC)),t[i+1]=Math.min(3,Math.max(-3,e.lower[i+1]-r/this.NC)),t[i+2]=e.flow[i+2];this.residue=t}async saveMorning(){return{wet:await m(this.device,this.wet),residue:this.residue?.slice()??null}}loadMorning(e){x(this.device,this.wet,e.wet),this.residue=e.residue}async dry(e){let t=new Float32Array(await m(this.device,this.wet)),n=Math.exp(-e/1.5);if(this.residue){let t=Math.exp(-e/.38),n=Math.exp(-e/.8),r=Math.exp(-e/.22);for(let e=0;e<this.residue.length;e+=4)this.residue[e]*=t,this.residue[e+1]*=n,this.residue[e+2]*=r}for(let e=0;e<this.NC;e++)t[4*e]*=n,t[4*e+1]=0,t[4*e+2]=0,t[4*e+3]=0;t.fill(0,this.NC*4),this.device.queue.writeBuffer(this.wet,0,t)}writeParams(){let e=new ArrayBuffer(352),t=new Uint32Array(e),n=new Float32Array(e),r=this.env,i=ae(this.hour%24,this.lat,this.doy);t.set([this.nx,this.ny,this.nz,this.steps>>>0],0),n.set([this.dx,this.dy,this.dz,this.dt],4),n.set([1/this.dx,1/this.dy,1/this.dz,this.time],8),n.set([...i.dir,Math.max(i.up,0)],12),n.set([r.sensible,r.latent,r.patchy,r.heat],16),n.set([this.box.ly-3650,r.lidRate,r.edgeWidth,r.edgeRate],20),n.set([this.capHeight,3600,this.marine,r.dustGust],24),n.set([this.omega,this.box.ly,this.box.lx,this.box.lz],28),n.set([r.kh,r.kv,r.cs,0],32),n.set([r.cloudK,r.rainK,r.dustK,0],36),n.set([this.box.ox,this.box.oz,this.parent?this.box.lx/this.parent.box.lx:0,this.lift],40);let a=this.track,o=this.time+this.shift,s=this.cyclone;if(s){let e=s.wind,t=Math.min(1,(1010-s.pressure)/22);n.set([...s.centre(o),e.vmax,e.rw],44),n.set([e.b,e.rm,s.phase,2],48),n.set([s.u,s.w,t,e.ascent],52)}else if(a){let e=a.fade(o);n.set([...a.centre(o),a.vmax*e,a.rw],44),n.set([a.b,a.rm,(o-a.tc)*a.spin,a.set.kind===`tropical`?2:1],48),n.set([...a.v,e,a.ascent*e],52)}n.set([...this.radar,this.cap],56),n.set([...this.front,o-this.frontTime],60);let c=this.parent?.box;if(c&&n.set([(this.box.ox-c.ox)/c.lx,(this.box.oz-c.oz)/c.lz],64),this.severe){this.severe.vortices.forEach((e,t)=>n.set([e.x,e.z,e.sign*e.speed*e.depth,e.radius],68+4*t));let e=this.severe.outflow;e&&n.set([e.x,e.z,e.speed,e.radius],80)}this.device.queue.writeBuffer(this.params,0,e)}refresh(){this.writeParams();let e=this.device.createCommandEncoder(),t=e.beginComputePass(),n=this.w3();t.setPipeline(this.pipe.columns),t.setBindGroup(0,this.G[1-this.cur].columns),t.dispatchWorkgroups(Math.ceil(this.nx/8),Math.ceil(this.nz/8)),t.setPipeline(this.pipe.pack),t.setBindGroup(0,this.G[1-this.cur].pack),t.dispatchWorkgroups(...n),t.setPipeline(this.pipe.light),t.setBindGroup(0,this.G[0].light),t.dispatchWorkgroups(...n),t.end(),this.device.queue.submit([e.finish()])}blank(){let e=this.device.createCommandEncoder();e.clearBuffer(this.s0[this.cur]),e.clearBuffer(this.s1[this.cur]),e.clearBuffer(this.vel[this.cur]),this.device.queue.submit([e.finish()]),this.refresh()}w3(){return[Math.ceil(this.nx/4),Math.ceil(this.ny/4),Math.ceil(this.nz/4)]}run(e){let t=this.device,n=this.pipe,r=this.w3(),i=[Math.ceil(this.nx/8),Math.ceil(this.ny/4),Math.ceil(this.nz/4)];for(let a=0;a<e;a++){this.writeParams();let e=this.G[this.cur],a=t.createCommandEncoder(),o=a.beginComputePass(),s=(t,r,i=e[t])=>{o.setPipeline(n[t]),o.setBindGroup(0,i),o.dispatchWorkgroups(...r)};s(`circulation`,[Math.ceil(this.nx/8),Math.ceil(this.nz/8),1]),s(`advect`,r),s(`maccormack`,r),s(`settle`,r),s(`forces`,r),s(`momentum`,r),s(`divergence`,r);let c=Math.max(this.iters,this.settle);this.settle=0;for(let e=0;e<c;e++)s(`sor0`,i),s(`sor1`,i);s(`project`,r),s(`reduce`,[this.ny,1,1]),s(`columns`,[Math.ceil(this.nx/8),Math.ceil(this.nz/8),1]),s(`pack`,r),s(`light`,r,this.G[0].light),o.end(),t.queue.submit([a.finish()]),this.cur^=1,this.steps++,this.time+=this.dt}}inject(e,t,n,r,i,a,o=0,s=0,c=0){let l=this.device;l.queue.writeBuffer(this.inj,0,new Float32Array([e,t,n,c,r,i,o,s,...a])),this.writeParams();let u=l.createCommandEncoder(),d=u.beginComputePass();d.setPipeline(this.pipe.inject),d.setBindGroup(0,this.G[this.cur].inject),d.dispatchWorkgroups(...this.w3()),d.end(),l.queue.submit([u.finish()])}copyReading(e){let t=this.device.createCommandEncoder();t.copyBufferToBuffer(this.mean,0,e,0,this.mean.size),t.copyBufferToBuffer(this.cstat,0,e,this.mean.size,this.cstat.size),this.device.queue.submit([t.finish()])}unpack(e,t){let n=new Float32Array(e.slice(0)),r=this.NC*4,i=this.ny*8,a=e=>n.subarray(i+e*r,i+(e+1)*r);return{t,mean:n.subarray(0,i),cols:a(0),flow:a(1),echo:a(2),sat:a(3),lower:a(4),surface:a(5),base:a(6),mask:a(7),phases:a(8),profile:n.subarray(i+ne*r)}}read(e){let t=this.reader.take();if(!t)return!1;let n=this.time;return this.copyReading(t),this.reader.deliver(t,t=>e(this.unpack(t,n))),!0}async finalRead(){if(this.steps===0)return null;let e=this.device.createBuffer({size:this.reader.size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),t=this.time;this.copyReading(e);try{return await e.mapAsync(GPUMapMode.READ),this.unpack(e.getMappedRange(),t)}finally{e.destroy()}}async diagnose(){let e=this.device,t=this.ny,n=t*32,r=e.createBuffer({size:n,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}),i=e.createCommandEncoder(),a=i.beginComputePass();a.setPipeline(this.pipe.diag),a.setBindGroup(0,this.G[this.cur].diag),a.dispatchWorkgroups(t),a.end(),i.copyBufferToBuffer(this.dg,0,r,0,n),e.queue.submit([i.finish()]),await r.mapAsync(GPUMapMode.READ);let o=new Float32Array(r.getMappedRange().slice(0));r.destroy();let s=0,c=0,l=0,u=0,d=-1e9,f=1e9;for(let e=0;e<t;e++)s+=o[8*e+2],c+=o[8*e+3],l=Math.max(l,o[8*e+4]),u=Math.max(u,o[8*e+5]),d=Math.max(d,o[8*e+6]),f=Math.min(f,o[8*e+7]);return{bad:s,waterKg:c*.001*this.dx*this.dy*this.dz,wind:l,up:u,thMax:d,thMin:f}}freezing(){let e=this.levels;if(!e)return[5e3,9500];let t=t=>{for(let n=1;n<e.T.length;n++)if(e.T[n]<t&&e.T[n-1]>=t)return ie(e.z[n-1],e.z[n],(e.T[n-1]-t)/(e.T[n-1]-e.T[n]));return t>250?5e3:9500};return[t(268.15),t(238.15)]}};function se(e,n,r,i){let[a,o,s,c]=e,l=1280,u=10400,d=(s-a+2*u)/l,f=new Float32Array(l*l),p=new t(i+658),m=e=>Math.max(a-e,e-s),g=e=>Math.max(o-e,e-c);for(let e=0;e<l;e++){let t=o-u+(e+.5)*d;for(let i=0;i<l;i++){let o=a-u+(i+.5)*d,s=Math.max(m(o),g(t)),c=e*l+i;if(s<-3*d)continue;if(s<=0){f[c]=n(o,t);continue}let _=r(o,t),v=(o-.37*t)/1150,y=(t+.37*o)/1560,x=p.at(v*.65,y*.65),S=p.at(y+351,-v+7);if(s<460){let e=s*.46,r=n(o+x*e,t+S*e);_=h(r,_,b(0,460,s))}let C=v+.38*S,w=y+.27*x,T=1,E=0,D=p.at(C*.54+67,w*.54-110),O=b(.025,.27,Math.abs(D));for(let e=0;e<5;e++){let e=.34-Math.abs(p.at(C,w));E+=T*e,T*=.53;let t=1.96*C+.61*w,n=1.96*w-.61*C;C=t+11.9,w=n-.46*e+3.3}let k=b(0,360,s)*(1-b(3200,u-2*d,s)),A=b(30,480,_)*(.62+.52*b(360,1150,_));f[c]=_+k*A*(E*(69+168*O)+55*(O-.6)+45*x)}}return{data:f,n:l,surface:function(e,t){let i=Math.max(m(e),g(t));if(i<=0)return n(e,t);if(i>=u-d)return Math.max(0,r(e,t));let s=(e-a+u)/d-.5,c=(t-o+u)/d-.5,p=Math.floor(s),_=Math.floor(c),v=_*l+p,y=s-p,x=h(h(f[v],f[v+1],y),h(f[v+l],f[v+l+1],y),c-_),S=i>9600?h(x,r(e,t),b(9600,10200,i)):x;return i>=82?Math.max(0,S):h(n(e,t),Math.max(0,S),b(0,82,i))}}}var q=640,ce=e=>e*e*e*(e*(e*6-15)+10);function J(e,t,n,r){let i=e*n,a=t*n,o=Math.floor(i),s=Math.floor(a),c=i-o,l=a-s,u=(e,t,i,a)=>{let o=function(e,t,n){let r=Math.imul(e,374761393)^Math.imul(t,668265263)^Math.imul(n,0x55fdc781);return(((r=Math.imul(r^r>>>13,0x4bf19f61))^r>>>16)>>>0)/4294967296}((e%n+n)%n,(t%n+n)%n,r)*6.2831853;return Math.cos(o)*i+Math.sin(o)*a},d=ce(c),f=ce(l),p=u(o,s,c,l)+(u(o+1,s,c-1,l)-u(o,s,c,l))*d;return(p+(u(o,s+1,c,l-1)+(u(o+1,s+1,c-1,l-1)-u(o,s+1,c,l-1))*d-p)*f)*1.4}function le(e,t,n,r,i){let a=0,o=.5,s=0;for(let c=0;c<r;c++)a+=o*J(e,t,n<<c,i+c),s+=o,o*=.5;return a/s}function ue(e,t,n,r,i){let a=0,o=.5,s=1,c=0;for(let l=0;l<r;l++){let r=1-Math.abs(J(e,t,n<<l,i+17+l));r*=r*s,s=Math.min(1,r*1.6),a+=o*r,c+=o,o*=.5}return a/c}var Y=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},de=e=>e-Math.round(e),et=[[0,-70],[.09,-30],[.135,4],[.25,70],[.4,260],[.5,520],[.62,520],[.76,400],[.9,230],[.955,18],[.985,-30],[1,-70]];function tt(e){e=(e%1+1)%1;for(let t=1;t<et.length;t++){let[n,r]=et[t-1],[i,a]=et[t];if(e<=i){let t=(e-n)/(i-n);return r+(a-r)*(t*t*(3-2*t))}}return et[0][1]}var nt=e=>.505+.035*Math.sin(6.2831853*e)+.015*Math.sin(18.849556*e+1.3),rt=[.11,.37,.63,.86],it=[.5,.42];function at(e){let t=new Float32Array(q*q),n=new Float32Array(q*q*4);for(let r=0;r<q;r++){let i=(r+.5)/q;for(let a=0;a<q;a++){let o=(a+.5)/q,s=.025*le(o,i,4,3,e+3),c=tt(i+s),l=de(i-nt(o)),u=Math.exp(-((l/.085)**2)),d=ue(o+.3*s,i,6,6,e),f=0;for(let t of rt){let n=de(o-t-.012*Math.sin(i*40+t*9)-.02*J(o,i,8,e+11));f=Math.max(f,Math.exp(-((n/.012)**2)))}let p=2750*u*(.32+.68*d)*(1-.55*f*u),m=24*le(o,i,32,4,e+5),h=Y(.66,.72,i)*(1-Y(.9,.95,i)),g=h*45*(.5+.5*Math.sin(6.2831853*24*(o+.02*J(o,i,6,e+9))))**2,_=c+p+g+m*(c>0?1:.3)-25*f*(1-u)*Y(.14,.2,i);t[r*q+a]=_;let v=u*Y(-.1,.25,J(o,i,5,e+21)),y=u*(1-v)*Y(.25,.6,d),b=(Y(.14,.16,i)*(1-Y(.24,.3,i))*Y(.1,.45,J(o,i,24,e+31))+f*(1-Y(500,1100,_))*.8)*(_>2);n.set([Math.min(1,h*(1-u)),Math.min(1,v),Math.min(1,b),Math.min(1,y)],(r*q+a)*4)}}return{h:t,land:n}}function X(e,t,n,r,i){let a=r*q-.5,o=i*q-.5,s=Math.floor(a),c=Math.floor(o),l=a-s,u=o-c,d=(r,i)=>e[((i%q+q)%q*q+(r%q+q)%q)*t+n];return(d(s,c)*(1-l)+d(s+1,c)*l)*(1-u)+(d(s,c+1)*(1-l)+d(s+1,c+1)*l)*u}function ot(e,t,n,r,i=7,a=!1){let o=at(i),s=(e,n)=>Math.hypot(Math.max(t[0]-e,0,e-t[2]),Math.max(t[1]-n,0,n-t[3])),c=e=>(e-n.ox)/n.lx+it[0]-.5,l=e=>(e-n.oz)/n.lz+it[1]-.5,u=0,d=0;for(let n=0;n<=64;n++){let r=n/64;for(let[n,i]of[[t[0]+(t[2]-t[0])*r,t[1]],[t[0]+(t[2]-t[0])*r,t[3]],[t[0],t[1]+(t[3]-t[1])*r],[t[2],t[1]+(t[3]-t[1])*r]])u+=e(n,i)-X(o.h,1,0,c(n),l(i)),d++}u/=d;let f=(t,n)=>{let d=s(t,n);if(!d)return e(t,n);if(a&&r){if(d>=1600)return r(t,n);let i=Y(0,1600,d);return(1-i)*e(t,n)+i*r(t,n)}let f=1-Y(0,4800,d),p=1-Y(0,12e3,d),m=c(t),h=l(n),g=X(o.h,1,0,m,Math.max(h,.01))+u*p;if(!f){let e=r?Y(8500,23e3,d):0;return e>0?g*(1-e)+r(t,n)*e:g}let _=Math.min(1400,d*.65);return f*((e(t,n)*2+e(t+_,n)+e(t-_,n)+e(t,n+_)+e(t,n-_))/6+128*(ue(m+h*.14,h,42,4,i+37)-.5)*Y(0,1200,d))+(1-f)*g},p=new Float32Array(q*q);for(let e=0;e<q;e++)for(let t=0;t<q;t++)p[e*q+t]=f(n.ox+(t+.5)*n.lx/q,n.oz+(e+.5)*n.lz/q);let m=se(t,e,(e,t)=>{let r=Math.max(.5/q,Math.min(1-.5/q,(e-n.ox)/n.lx)),i=Math.max(.5/q,Math.min(1-.5/q,(t-n.oz)/n.lz));return X(p,1,0,r,i)},i);return{box:n,heights:p,resolution:q,raw:f,detail:m,surface:m.surface,shareU:c,shareV:l,land:o.land}}function st(e,t,n,r,i){let a=new Float32Array(n*r*4),o=new Float32Array(n*r),s=t.lx/n,c=t.lz/r,{shareU:l,shareV:u}=e;for(let d=0;d<r;d++)for(let r=0;r<n;r++){let f=0,p=0,m=0,h=0,g=0;for(let n=0;n<4;n++)for(let i=0;i<4;i++){let a=t.ox+(r+(i+.5)/4)*s,o=t.oz+(d+(n+.5)/4)*c,_=l(a),v=u(o),y=e.raw(a,o);f+=Math.max(y,0),p+=+(y<0),m+=X(e.land,4,0,_,v),h+=X(e.land,4,1,_,v),g+=X(e.land,4,2,_,v)}f/=16,p/=16,m/=16,h/=16,g/=16;let _=(d*n+r)*4,v=p>.5;a[_]=v?28:(.88+.17*h)*(1-.35*g)*(1+.35*Math.min(1,Math.max(0,(f-300)/1300))),a[_+1]=v?1:.02+.35*g,a[_+2]=v?0:Math.min(1,m+.35*(1-m-h)*(1-g)),a[_+3]=Math.max(0,Math.ceil(f/i-.5)),o[d*n+r]=f}return{data:a,ground:o}}var Z=8e3,ct=80,Q=(e,t,n)=>Math.min(n,Math.max(t,e)),lt=class{parent;region;exchange;model;active=!1;enabled=!0;moves=0;last=-1e3;lastSignal=-1e3;lastMove=-1e3;constructor(e,t,n){this.parent=e,this.region=t,this.exchange=n;let r=e.box,i={ox:r.ox+(r.lx-Z)/2,oz:r.oz+(r.lz-Z)/2,lx:Z,lz:Z,ly:r.ly},a={nx:ct,ny:80,nz:ct,dt:e.dt/Math.ceil(e.dt/1.5),iters:22};this.model=new oe(e.device,i,new Float32Array(25600),a,e),this.model.radar=e.radar}clear(){this.active=!1,this.moves=0,this.last=this.lastMove=this.lastSignal=-1e3}saveReport(){let e=this.model,{active:t,moves:n}=this,r={...e.box},i=e.colData.slice(),a=t?e.saveReport():null;return()=>{this.active=t,this.moves=n,Object.assign(e.box,r),e.colData.set(i),e.updateSurface(),a?.()}}observe(e,t,n,r){if(!this.enabled){this.active=!1;return}if(e.t-this.last<45)return;this.last=e.t;let i=this.parent,a=this.model,o=a.box,s=i.box,c=o.ox+Z/2,l=o.oz+Z/2,u=(e,t)=>{if(!r?.active)return!0;let n=r.model.box;return Math.max(Math.abs(e-n.ox-Z*.5),Math.abs(t-n.oz-Z*.5))>=Z*.88};this.active&&!u(c,l)&&(this.active=!1,this.lastSignal=-1e3);let d=0,f=0,p=0,m=5500;for(let t=0;t<i.nz;t++)for(let n=0;n<i.nx;n++){let a=(n+t*i.nx)*4,o=e.sat[a+1];if(o<4||e.cols[a+2]<4500||e.cols[a+3]<240)continue;let h=s.ox+(n+.5)*i.dx,g=s.oz+(t+.5)*i.dz;if(h<s.ox+3100||h>s.ox+s.lx-3100||g<s.oz+3100||g>s.oz+s.lz-3100||r&&!u(Q(h,s.ox+m,s.ox+s.lx-m),Q(g,s.oz+m,s.oz+s.lz-m)))continue;let _=Math.hypot(c-h,l-g),v=Math.hypot(h-i.radar[0],g-i.radar[1]),y=this.active?1.7*Math.exp(-_/3900):0,b=1+.8*Math.exp(-v/6500),x=(o+Math.min(10,Math.abs(e.sat[a+3])/20)+Math.max(0,e.echo[a]-28)*.32)*b*(1+y);x>d&&(d=x,f=h,p=g)}if(n&&!u(Q(n.x,s.ox+m,s.ox+s.lx-m),Q(n.z,s.oz+m,s.oz+s.lz-m))&&(n=void 0),n&&(f=n.x,p=n.z),!n&&d<(r?15:9)){e.t-this.lastSignal>480&&(this.active=!1);return}this.lastSignal=e.t;let h=Q(f,s.ox+m,s.ox+s.lx-m),g=Q(p,s.oz+m,s.oz+s.lz-m),_=Math.round((h-c)/a.dx)*a.dx,v=Math.round((g-l)/a.dz)*a.dz;if(this.active&&(Math.hypot(_,v)<1650||e.t-this.lastMove<120)||this.active&&!n&&Math.hypot(_,v)>5800&&e.t-this.lastMove<450)return;o.ox+=_,o.oz+=v;let{data:y}=st(this.region,o,ct,ct,a.dy);a.colData.set(y),a.prepareNest(i.time),t.upload(a),this.exchange.move(a,[_,v],this.active),this.lastMove=e.t,this.active=!0,this.moves++}feed(){this.active&&this.model.time===this.parent.time&&this.model.steps>0&&this.exchange.feedback(this.model,.11)}advance(){if(!this.active)return;let e=Math.round((this.parent.time-this.model.time)/this.model.dt);this.model.run(e)}},ut=`// Retain broad anomalies above the surface layer. A new sounding supplies the next day's mean.
// Condensate and vertical momentum are short lived and are intentionally left behind.
struct Config { shape: vec4f, decay: vec4f }
@group(0) @binding(0) var<uniform> cfg: Config;
@group(0) @binding(1) var<storage, read> means: array<vec4f>;
@group(0) @binding(2) var floorCell: texture_2d<f32>;
@group(0) @binding(3) var flow: texture_3d<f32>;
@group(0) @binding(4) var moist: texture_3d<f32>;
@group(0) @binding(5) var history: texture_storage_3d<rgba16float, write>;
@group(0) @binding(6) var previous: texture_3d<f32>;
@group(0) @binding(7) var smp: sampler;
@group(0) @binding(8) var<storage, read_write> vel: array<vec4f>;
@group(0) @binding(9) var<storage, read_write> air: array<vec4f>;

@compute @workgroup_size(4, 4, 4)
fn storeAir(@builtin(global_invocation_id) g: vec3u) {
  let dim = vec3f(textureDimensions(history));
  var sum = vec4f(0.0);
  for (var i = 0u; i < 8u; i++) {
    let f = vec3f(vec3u(i & 1u, (i >> 1u) & 1u, i >> 2u)) * 0.5 + 0.25;
    let uv = (vec3f(g) + f) / dim;
    let wind = textureSampleLevel(flow, smp, uv, 0.0).xz;
    let s = textureSampleLevel(moist, smp, uv, 0.0).xy;
    let mean = means[2u * u32(uv.y * cfg.shape.y)];
    sum += vec4f(s, wind) - mean;
  }
  let limit = vec4f(5.0, 3.5, 14.0, 14.0);
  textureStore(history, vec3i(g), clamp(sum * 0.125, -limit, limit));
}

@compute @workgroup_size(4, 4, 4)
fn resumeAir(@builtin(global_invocation_id) g: vec3u) {
  if (any(g >= vec3u(cfg.shape.xyz))) { return; }
  let c = g.x + u32(cfg.shape.x) * g.z;
  let agl = (f32(g.y) + 0.5 - textureLoad(floorCell, g.xz, 0).w) * cfg.shape.w;
  if (agl <= 0.0) { return; }
  let id = c + g.y * u32(cfg.shape.x * cfg.shape.z);
  let uv = (vec3f(g) + 0.5) / cfg.shape.xyz;
  let s = textureSampleLevel(previous, smp, uv, 0.0) * cfg.decay;
  let height = smoothstep(0.0, 1800.0, agl) * (1.0 - smoothstep(0.67, 0.89, uv.y));
  air[id] += vec4f(s.xy * height, 0.0, 0.0);
  vel[id] += vec4f(s.z, 0.0, s.w, 0.0) * height;
}
`,dt=class{device;save;load;config;sampler;memory=new Map;last=-1;before=-1;age=0;beforeAge=0;constructor(e){this.device=e;let t=g(e,`Free atmosphere between days`,ut);this.save=S(e,t,`storeAir`),this.load=S(e,t,`resumeAir`),this.config=e.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.sampler=e.createSampler({minFilter:`linear`,magFilter:`linear`})}elapse(e){this.age+=e}volumes(e){return this.memory.has(e)||this.memory.set(e,[0,1].map(()=>this.device.createTexture({label:`Air between days`,size:[48,32,48],dimension:`3d`,format:`rgba16float`,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_SRC|GPUTextureUsage.COPY_DST}))),this.memory.get(e)}retain(e){this.last=+(this.last===0),this.age=0;for(let t of e)this.transfer(t,this.last,!0,0)}async archive(e){if(this.last<0||this.age>12)return null;let t=await Promise.all(e.map(e=>m(this.device,this.volumes(e)[this.last])));return{age:this.age,data:t}}restore(e,t){t&&(this.last=0,this.age=t.age,e.forEach((e,n)=>x(this.device,this.volumes(e)[0],t.data[n])))}resume(e,t){if(t||(this.before=this.last,this.beforeAge=this.age),!(this.before<0||this.beforeAge>12))for(let t of e)this.transfer(t,this.before,!1,this.beforeAge),t.refresh()}transfer(e,t,n,r){let i=this.device,a=this.volumes(e)[t].createView(),o=n?this.save:this.load,s=e=>Math.exp(-r/e);i.queue.writeBuffer(this.config,0,new Float32Array([e.nx,e.ny,e.nz,e.dy,s(.95),s(1.45),s(.8),s(.8)]));let c=n?y(i,o,0,{0:this.config,1:e.mean,3:e.wind.createView(),4:e.water.createView(),5:a,7:this.sampler}):y(i,o,0,{0:this.config,2:e.col,6:a,7:this.sampler,8:e.vel[e.cur],9:e.s0[e.cur]}),l=i.createCommandEncoder(),u=l.beginComputePass();u.setPipeline(o),u.setBindGroup(0,c),n?u.dispatchWorkgroups(12,8,12):u.dispatchWorkgroups(Math.ceil(e.nx/4),Math.ceil(e.ny/4),Math.ceil(e.nz/4)),u.end(),i.queue.submit([l.finish()])}},en=class{model;active=[];count=0;last=-60;hits=new Set;past=[];queue;labels;previous;visits;lastWet;repeated=!1;constructor(e){this.model=e;let t=e.NC;this.queue=new Int32Array(t),this.labels=new Int32Array(t),this.previous=new Int32Array(t),this.visits=new Uint16Array(t),this.lastWet=new Int32Array(t)}update(e,t){if(e.t-this.last<30)return;let{nx:n,nz:r,dx:i,dz:a,box:o}=this.model,{labels:s,queue:c,previous:l}=this,u=Math.ceil(1600/i),d=[],f=new Set,p=new Map(this.past.map(e=>[e.id,e]));s.fill(0),this.repeated=!1;for(let m=u;m<r-u;m++)for(let h=u;h<n-u;h++){let g=h+n*m;if(s[g]||e.cols[4*g]<8)continue;let _=1,v=0,y=0,b=0,x=0,S=0,C=0,w=0,T=0,E=0,D=0,O=0,k=0,A=0,j=!1,M=new Map;c[0]=g,s[g]=-1;for(let d=0;d<_;d++){let f=c[d],p=4*f,m=f%n,h=Math.floor(f/n),g=o.ox+(m+.5)*i,N=o.oz+(h+.5)*a,P=e.cols[p],F=Math.sqrt(P);v+=F,y+=g*F,b+=N*F,x+=g*g*F,S+=g*N*F,C+=N*N*F,w=Math.max(w,P),E=Math.max(E,e.cols[p+2]),T=Math.max(T,e.echo[p]),A=Math.max(A,e.lower[p+2]),D=Math.max(D,e.sat[p+1]),O=Math.min(O,e.sat[p+2]),Math.abs(e.sat[p+3])>Math.abs(k)&&(k=e.sat[p+3]),l[f]>0&&M.set(l[f],1+(M.get(l[f])??0)),g>=t[0]&&g<=t[2]&&N>=t[1]&&N<=t[3]&&P>=8&&(j=!0,(!this.lastWet[f]||e.t-this.lastWet[f]>600)&&this.visits[f]++,this.lastWet[f]=e.t,this.visits[f]>1&&(this.repeated=!0));for(let t=-1;t<=1;t++)for(let i=-1;i<=1;i++){if(m+i<u||m+i>=n-u||h+t<u||h+t>=r-u)continue;let a=f+i+n*t;s[a]||e.cols[a*4]<5||(s[a]=-1,c[_++]=a)}}let N=_*i*a;if(N<16e4&&w<18)continue;let P=y/v,F=b/v,I=[...M].filter(([e])=>!f.has(e)).sort((e,t)=>t[1]-e[1]),L=p.get(I[0]?.[0]);if(!L){let t=1250;for(let n of this.past){if(f.has(n.id))continue;let r=Math.min(180,e.t-n.t),i=Math.hypot(P-n.x-n.vx*r,F-n.z-n.vz*r);i<t&&(t=i,L=n)}}let R=L?.id??++this.count;f.add(R);let z=I.filter(([,e])=>e>=3).length>1;if(z)for(let[e,t]of I)t>=3&&f.add(e);let B=L?.history.filter(t=>e.t-t.t<=1500)??[],V=B.find(t=>e.t-t.t<=220),H=V?e.t-V.t:0,ee=e=>H?Math.max(-45,Math.min(45,e/H)):0,te=ee(P-(V?.x??P)),U=ee(F-(V?.z??F));B.push({x:P,z:F,t:e.t});let W=x/v-P*P,G=C/v-F*F,K=S/v-P*F,ne=Math.hypot(W-G,2*K),re=N>9e6&&W+G+ne>12*Math.max(i*i,W+G-ne),ie=Math.abs(k)>80&&D>8&&Math.abs(L?.spin??0)>55&&k*(L?.spin??0)>0;d.push({id:R,x:P,z:F,t:e.t,born:L?.born??e.t,peak:w,echo:T,top:E,up:D,down:O,spin:k,area:N,hail:A,over:j,line:re,rotating:ie,recentMerge:z?e.t:L?.recentMerge??-1e5,history:B,vx:te,vz:U}),j&&this.hits.add(R);for(let e=0;e<_;e++)s[c[e]]=R}this.active=d.sort((e,t)=>t.peak-e.peak),this.past=d.concat(this.past.filter(t=>!f.has(t.id)&&e.t-t.t<360)),l.set(s),this.last=e.t}describe(e,t=this.repeated){return e.rotating?`Rotating updraft`:e.line?`Storm line`:e.t-e.recentMerge<210?`Merged cells`:e.over&&t?`Repeated rain`:e.hail>1?`Hail at surface`:e.down<-10?`Strong downdraft`:e.peak>50?`Heavy rain`:`Shower`}};function tn(e,t,n){if(e.t-e.born<180||e.t-e.recentMerge<180||e.peak<24||e.area<1e6)return 1/0;let r=Math.hypot(e.vx,e.vz);if(r<2||r>32)return 1/0;let i=t-e.x,a=n-e.z,o=(i*e.vx+a*e.vz)/r,s=(i*e.vz-a*e.vx)/r,c=Math.max(650,Math.min(4200,Math.sqrt(e.area/Math.PI)));if(o<0||Math.abs(s)>c)return 1/0;let l=(o-Math.sqrt(c*c-s*s))/r;return l>=120&&l<=1200?l:1/0}function nn(e,[t,n],r,i){if(r.hail>.6)return{layer:`hail`,x:t,z:n,text:`Hail is reaching the station.`};if(r.snow>=1.5)return{layer:`snow`,x:t,z:n,text:`Snow at the station. Water equivalent `+r.snow.toFixed(1)+` mm/h.`};if(r.temp<=0&&r.visibility<450&&r.snow<.1&&r.rain<.2&&r.dust<60)return{layer:`temp`,x:t,z:n,text:`Freezing fog. Visibility at the station is `+Math.round(r.visibility)+` m.`};if(r.rain-r.snow>=28)return{layer:`rain`,x:t,z:n,text:`Heavy rain at the station, `+Math.round(r.rain-r.snow)+` mm/h.`};if(r.gust>=17&&r.down<-8)return{layer:`wind`,x:t,z:n,text:`Strong downdraft over the station. Gusts to `+Math.round(r.gust)+` m/s.`};if(r.dust>180)return{layer:`dust`,x:t,z:n,text:`Blowing dust is reducing visibility at the station.`};if(r.gust>=19)return{layer:`wind`,x:t,z:n,text:`Gusts at the station have reached `+Math.round(r.gust)+` m/s.`};let a=1/0,o;for(let r of e.active){let e=tn(r,t,n);e<a&&(o=r,a=e)}if(o&&r.rain<5)return{layer:`echo`,x:o.x,z:o.z,track:o.id,text:`C`+o.id+` could reach the station in about `+Math.round(a/60)+` min if it holds course.`};let s=e.active.find(e=>e.over);return!s||i<20?null:e.repeated?{layer:`total`,x:s.x,z:s.z,track:s.id,text:`Heavy precipitation has returned over wet ground in the catchment.`}:i>=45?{layer:`rain`,x:s.x,z:s.z,track:s.id,text:`Precipitation in the catchment has reached `+Math.round(i)+` mm/h.`}:null}var rn=45e3,an=1800,on=1/4800,sn=1/10800,cn=1/9e3,ln=1,un=8,dn=.25,er=12e6,tr=.6,nr=()=>({first:null,last:null,peak:0,village:0,cores:0,coresBox:0,flashes:0,top:0,cloud:0,cover:0,nearby:0,maxCape:0,gust:0,hail:0,dust:0,minVisibility:78e3,trees:0,roofs:0,stopped:0,overturned:0}),rr=(e,t,n)=>e+(t-e)*n,$=(e,t,n)=>Math.min(n,Math.max(t,e));function ir(e,t,n){let r=e.z.length,i=Math.min(5,r-1),a=e.z[1]-e.z[0],o=$((e.T[0]-e.T[i])/Math.max(e.z[i]-e.z[0],1),.0045,.0098),c={z:[],th:[],qv:[],ex:[],p:[],rho:[],T:[],u:[],w:[]};for(let i=0;i<t;i++){let t=(i+.5)*n,l,u,d;if(t>=e.z[0]){let n=(t-e.z[0])/a,i=Math.min(Math.floor(n),r-2),o=Math.min(n-i,1);l=rr(e.T[i],e.T[i+1],o),u=rr(e.q[i],e.q[i+1],o),d=Math.exp(rr(Math.log(e.p[i]),Math.log(e.p[i+1]),o))}else l=e.T[0]+o*(e.z[0]-t),u=e.q[0],d=e.p[0]*Math.exp(_.g*(e.z[0]-t)/(_.rd*.5*(l+e.T[0])));let f=(d/_.p0)**+s;c.z.push(t),c.T.push(l),c.p.push(d),c.ex.push(f),c.th.push(l/f),c.qv.push(u*1e3),c.rho.push(d/(_.rd*l*(1+.608*u))),c.u.push(0),c.w.push(0)}return c}var ar=class t{ground;box;region;atlas;quality;atmos;outer;synoptic;grids;nest;secondary;nests;fineVolume;severe;synopticHeight;exchange;residual;ocean;morningSea;seaAge=0;morningAge=0;cyclone=null;national=null;nextWideRead=0;outerHeight;regional=null;nextPush=0;nextRead=0;nextOuterRead=0;height;running=!1;last=null;record=nr();scene=null;sounding=null;drift=[0,0];day=null;shift=0;bubbles=new Map;tracks;history=new w;charge=0;readT=0;epoch=0;restoreReport=null;constructor(e,t,n,r,i,a){this.ground=t,this.box=n,this.region=r,this.atlas=i,this.quality=a;let o=K[a],s=K.regional,c=r.box,l=st(r,n,o.nx,o.nz,n.ly/o.ny),u=st(r,c,s.nx,s.nz,c.ly/s.ny),d=i.columns(G.nx,G.nz,i.box.ly/G.ny);this.synopticHeight=d.ground,this.synoptic=new oe(e,i.box,d.data,G),this.outer=new oe(e,c,u.data,s,this.synoptic),this.exchange=new R(e),this.residual=new dt(e),this.atmos=new oe(e,n,l.data,o,this.outer),this.tracks=new en(this.atmos);let[f,p]=t.village;this.grids=[this.synoptic,this.outer,this.atmos],this.atmos.radar=this.outer.radar=this.synoptic.radar=[f,p,t.height(f,p)+350],this.nest=new lt(this.atmos,this.region,this.exchange),this.secondary=new lt(this.atmos,this.region,this.exchange),this.nests=[this.nest,this.secondary];let m=this.nest.model;this.fineVolume=e.createTexture({label:`Storm grids`,format:`rgba16float`,dimension:`3d`,size:[2*m.nx,m.ny,m.nz],usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING}),this.height=l.ground,this.severe=new C(this.atmos,this.height,this.region.raw),this.outerHeight=u.ground}static async create(e,n,r,i){let a=r[2]-r[0]>4e4?n.anchor:void 0,o=a??(r[0]+r[2])/2,s=a??(r[1]+r[3])/2,c=e=>({ox:o-e/2,oz:s-e/2,lx:e,ly:2e4,lz:e}),l=await j.load(n,n.anchor??o,n.anchor??s),u=ot((e,t)=>n.height(e,t),r,c(144e3),(e,t)=>l.height(e,t),7,n.anchor!==void 0),d=new t(e,n,c(4e4),u,l,i===`ultra`||i===`high`?i:`normal`);return await d.synoptic.init(),await d.outer.init(),await d.atmos.init(),await Promise.all(d.nests.map(e=>e.model.init())),d.clear(),d}columnAt(e){let t=this.day,n=t.reading(e),r={...n.f,ts:n.f.ts+n.cool};this.cyclone&&(r.lift=v(t.air.pressure)*43200*(1-Math.exp(-e/43200)),r.warm=0,r.moisten=0,r.wetAloft=0);let i=c(t.air,t.zv,r),a=Math.max(0,t.air.lid-2.5);if(a>0)for(let e=0;e<i.z.length;e++)i.T[e]+=1.55*a*Math.exp(-(((i.z[e]-i.lidTop-250)/670)**2));return i}winds(t){let n=this.day,r=n.air,[i,a]=e(1,r.from);for(let e=0;e<t.z.length;e++){let o=$((t.z[e]-n.zv)/6e3,0,1.4),s=r.wind+r.shear*(o-.5),c=r.shear*.33*Math.sin(Math.PI*Math.min(o,1)),l=P(this.ocean.doy)*Math.exp(-t.z[e]/3400);t.u[e]=i*s+a*c+1.6*l,t.w[e]=a*s-i*c-1.1*l}let o=t.z.findIndex(e=>e>n.zv+3e3);this.drift=o>=0?[t.u[o],t.w[o]]:[0,0]}push(t){let n=this.columnAt(t),r=this.day;for(let t of[...this.grids,this.nest.model,this.secondary.model]){let i=t.levels,a=ir(n,t.ny,t.dy),o=$((r.air.aloft-.62)/.28,0,1);t.lift=v(r.air.pressure)*(1+2.6*o),t.marine=o*$(t.lift/.04,0,1),t.cap=r.air.lid,t.capHeight=n.lidTop,t.env.sensible=325+8*(r.air.high-r.air.morning-10),t.track=r.track,t.cyclone=this.cyclone,t.shift=this.shift,t.front=[...e(1,r.air.from),r.air.front||0],t.frontTime=((r.weather.frontHour??13.5)-6)*3600;for(let e=0;e<t.ny;e++){let s=r.track?2:1+.6*o,c=(i.z[e]>n.lidTop+200?on:sn)*s;t.push.set([a.th[e]-i.th[e],a.qv[e]-i.qv[e],c,cn*s],4*e)}this.winds(i),t.writeBase()}}start(e,t,n,r,i){if(i&&!this.restoreReport){let{day:e,shift:t,last:n,regional:r,national:i,ocean:a,cyclone:o,severe:s,tracks:c,history:l,record:u,scene:d,sounding:f,drift:p,charge:m,readT:h}=this,g=this.grids.map(e=>e.saveReport());g.push(...this.nests.map(e=>e.saveReport())),this.restoreReport=()=>{this.atmos.severe=this.nest.model.severe=this.secondary.model.severe=s;for(let e of g)e();Object.assign(this,{day:e,shift:t,last:n,regional:r,national:i,ocean:a,cyclone:o,severe:s,tracks:c,history:l,record:u,scene:d,sounding:f,drift:p,charge:m,readT:h})}}this.day=e,this.shift=t,this.epoch++,i||(this.morningSea=this.ocean,this.morningAge=this.seaAge,this.seaAge=0),this.ocean=new F(this.synoptic,this.atlas,n,this.morningSea,this.morningAge,e.weather.seaOffset),this.cyclone=e.track?.set.kind===`tropical`?new I(e.track,t,this.ground.village):null,this.nextWideRead=0,this.national=null;for(let e of this.nests)e.clear();this.severe=this.atmos.severe=this.nest.model.severe=this.secondary.model.severe=new C(this.atmos,this.height,this.region.raw),e.weather.trigger&&(this.severe.trial=new B(e.weather.trigger,(this.ground.anchor??0)*2));let a=this.columnAt(t);for(let e of[...this.grids,this.nest.model,this.secondary.model]){this.ocean.upload(e),e!==this.nest.model&&e!==this.secondary.model&&(i?e.backWet(0):e.keepWet(0));let o=ir(a,e.ny,e.dy);this.winds(o),e.reset(o,6+t/3600,n,this.ground.lat,r,this.cyclone)}this.residual.resume(this.grids,i),this.push(t),this.nextPush=600,this.nextRead=0,this.nextOuterRead=0,this.regional=null,this.bubbles.clear(),this.tracks=new en(this.atmos),this.history=new w,this.record=nr(),this.last=null,this.scene=null,this.sounding=null,this.charge=0,this.readT=0,this.running=!0}follow(e){this.running&&JSON.stringify(this.day?.weather.system)!==JSON.stringify(e.weather.system)&&(this.cyclone=e.track?.set.kind===`tropical`?new I(e.track,this.shift+this.atmos.time,this.ground.village):null),this.day=e,this.running&&this.push(this.shift+this.atmos.time)}async finish(e){this.running=!1;let t=++this.epoch,[n,r,i]=await Promise.all([this.atmos.finalRead(),this.outer.finalRead(),this.synoptic.finalRead()]);t===this.epoch&&(this.regional=r,this.national=i,n&&n.t>this.readT&&this.take(n),this.history.record(this,!0),e&&this.keepEnd())}clear(){this.epoch++,this.running=!1,this.last=null,this.regional=null,this.scene=null,this.sounding=null,this.tracks=new en(this.atmos),this.history=new w,this.national=null,this.cyclone=null;for(let e of this.nests)e.clear();this.severe=this.atmos.severe=this.nest.model.severe=this.secondary.model.severe=new C(this.atmos,this.height,this.region.raw);for(let e of this.grids)e.blank()}keepEnd(){this.atmos.retain(this.last),this.outer.retain(this.regional),this.synoptic.retain(this.national),this.residual.retain(this.grids);for(let e of this.grids)e.keepWet(1)}backToEnd(){this.epoch++,this.running=!1;for(let e of this.grids)e.backWet(1);if(this.restoreReport?.(),this.restoreReport=null,this.ocean)for(let e of this.grids)this.ocean.upload(e)}async saveMorning(){return{layers:await Promise.all(this.grids.map(e=>e.saveMorning())),wind:await this.residual.archive(this.grids),ocean:this.ocean&&{day:this.ocean.doy,temperature:this.ocean.temperature.slice(),age:this.seaAge}}}loadMorning(e){if(this.grids.forEach((t,n)=>t.loadMorning(e.layers[n])),this.residual.restore(this.grids,e.wind),e.ocean){let t=new F(this.synoptic,this.atlas,e.ocean.day);t.temperature.set(e.ocean.temperature),this.ocean=t,this.seaAge=e.ocean.age;for(let e of this.grids)t.upload(e)}}passDays(e){return this.residual.elapse(e),this.seaAge+=e,Promise.all(this.grids.map(t=>t.dry(e)))}get frameSteps(){return this.quality===`ultra`?1:this.quality===`high`?2:4}admit(e,t){if(!this.running)return e;let n=this.frameSteps*this.atmos.dt;return Math.max(0,Math.min(e,n,this.atmos.time+n-t))}advance(e,t,n=this.frameSteps){if(!this.running)return 0;let r=this.atmos,i=e+t,a=0;for(;r.time<i&&a<n;){if(r.time>=this.nextPush&&(this.push(this.shift+r.time),this.nextPush+=600),this.outer.time<=r.time){if(this.synoptic.time<=this.outer.time){let e=this.synoptic.time;if(this.cyclone?.step(this.shift+e,this.day,this.ocean,this.national),this.ocean.step(e,this.national))for(let e of[...this.grids,this.nest.model,this.secondary.model])this.ocean.upload(e);e>0&&this.exchange.feedback(this.outer,.18),this.synoptic.run(1)}r.time>0&&this.exchange.feedback(r,.23),this.outer.run(1)}for(let e of this.nests)e.feed();this.severe.force(this.nests),this.bubble(this.shift+r.time),r.run(1);for(let e of this.nests)e.advance();a++}if(a>0){let e=this.epoch;r.time>=this.nextRead&&r.read(t=>{e===this.epoch&&t.t>this.readT&&this.take(t)})&&(this.nextRead=r.time+6),this.outer.time>=this.nextOuterRead&&this.outer.read(t=>{e===this.epoch&&t.t>(this.regional?.t??0)&&(this.regional=t)})&&(this.nextOuterRead=this.outer.time+30),this.synoptic.time>=this.nextWideRead&&this.synoptic.read(t=>{e===this.epoch&&t.t>(this.national?.t??0)&&(this.national=t)})&&(this.nextWideRead=this.synoptic.time+72)}return a}bubble(e){for(let t of this.day.cells){if(t.kind!==`hand`)continue;let n=t.t0-120,r=this.bubbles.get(t.id)??n;if(r>e||r>=n+t.dur)continue;let i=this.groundAt(t.x,t.y),a=this.atmos,o=a.levels,s=Math.min(a.ny-1,Math.floor((i+950)/a.dy)),c=Math.min(45,n+t.dur-r),l=1250,u=t.mmh*c/(3.6*l),d=t.x-this.box.ox-154*o.u[s],f=t.y-this.box.oz-154*o.w[s];a.inject(d,i+1730,f,Math.max(2.8*a.dx,1.55*t.r),l,[.19+t.mmh/560,.14,.25,0],.19*u,.81*u);for(let e of this.nests)if(e.active){let n=e.model,r=d+this.box.ox-n.box.ox,o=f+this.box.oz-n.box.oz;Math.min(r,o,n.box.lx-r,n.box.lz-o)>Math.max(2.8*a.dx,1.55*t.r)&&n.inject(r,i+1730,o,Math.max(2.8*a.dx,1.55*t.r),l,[.19+t.mmh/560,.14,.25,0],.19*u,.81*u)}this.bubbles.set(t.id,r+c)}}groundAt(e,t){let n=this.outer.box,r=Math.max(Math.abs((e-n.ox)/n.lx-.5),Math.abs((t-n.oz)/n.lz-.5));if(r<=.41)return this.region.surface(e,t);let i=Math.max(0,this.atlas.height(e,t));if(r>=.49)return i;let a=(r-.41)/.08;return i+(this.region.surface(e,t)-i)*(1-a*a*(3-2*a))}countryWeight(e,t){let n=this.outer.box,r=Math.abs((e-n.ox)/n.lx-.5),i=Math.abs((t-n.oz)/n.lz-.5),a=$((Math.max(r,i)+.036*Math.min(r,i)-.39)/.084,0,1);return a*a*(3-2*a)}local(e,t){let n=this.box;return e>=n.ox&&t>=n.oz&&e<n.ox+n.lx&&t<n.oz+n.lz}cell(e,t,n,r,i,a=this.atmos){let o=a.nx,s=a.nz,c=(r-a.box.ox)/a.dx-.5,l=(i-a.box.oz)/a.dz-.5,u=Math.floor(c),d=Math.floor(l),f=c-u,p=l-d,m=(r,i)=>e[($(r,0,o-1)+o*$(i,0,s-1))*t+n];return(m(u,d)*(1-f)+m(u+1,d)*f)*(1-p)+(m(u,d+1)*(1-f)+m(u+1,d+1)*f)*p}rainAt(e,t){return this.running?this.innerWeight(e,t)===1&&this.last?Math.max(0,this.cell(this.last.cols,4,0,e,t)):Math.max(0,this.at(e,t,!0)?.rain??0):0}innerWeight(e,t){let{ox:n,oz:r,lx:i,lz:a}=this.box,o=Math.abs(e-n-i/2),s=Math.abs(t-r-a/2),c=$((19600-(Math.max(o,s)+.096*Math.min(o,s)))/5100,0,1);return c*c*(3-2*c)}obscured(e,t,n){let r=this.innerWeight(e,n)>=.5,i=!r&&this.countryWeight(e,n)>=.5,a=r?this.atmos:i?this.synoptic:this.outer,o=r?this.last:i?this.national:this.regional;if(!o||t>=a.box.ly)return 0;let s=Math.floor((e-a.box.ox)/a.dx),c=Math.floor((n-a.box.oz)/a.dz);if(s<0||c<0||s>=a.nx||c>=a.nz)return 0;let l=Math.max(0,Math.floor(t*60/a.box.ly)),u=4*(s+a.nx*c),d=e=>e>=0&&e<60?o.mask[u+Math.floor(e/20)]>>>e%20&1:0;return d(l)+.32*(d(l+1)+d(l-1))}gustAt(e,t){let n=this.last;if(!n)return 0;let r=this.cell(n.surface,4,3,e,t);return this.severe.active.length?Math.max(r,Math.hypot(...this.severe.wind(e,t,this.cell(n.flow,4,0,e,t),this.cell(n.flow,4,1,e,t)))):r}at(e,t,n=!1){let r=n?this.innerWeight(e,t):Number(this.local(e,t)),i=r===0?this.countryWeight(e,t):0,a=r>0?this.last:null,o=r<1&&i<1?this.regional:null,s=i>0?this.national:null;if(!a&&!o&&!s)return null;let c=(n,c)=>{let l=a?this.cell(a[n],4,c,e,t):0;if(a&&!o)return l;let u=o?this.cell(o[n],4,c,e,t,this.outer):0;if(s){let r=this.cell(s[n],4,c,e,t,this.synoptic);return o?u+i*(r-u):r}return a?u+r*(l-u):u},l=this.severe.wind(e,t,c(`flow`,0),c(`flow`,1)),u=c(`flow`,2),p=c(`cols`,0),m=Math.max(0,c(`phases`,0)),h=Math.max(0,c(`phases`,1)),g=Math.hypot(...l),_=(6+(this.shift+this.readT)/3600)%24,v=this.day?f(this.day,_,g,c(`flow`,3)):0;return{wind:l,dust:u,rain:p,snow:m,graupel:h,visibility:d(g,p,m,u,v),temp:c(`flow`,3),base:c(`base`,0),total:c(`surface`,0),store:c(`surface`,1),gust:Math.max(c(`surface`,3),Math.hypot(...l)),top:c(`cols`,2),path:c(`cols`,3),hail:c(`lower`,2),echo:c(`echo`,0),up:c(`sat`,1),down:c(`sat`,2)}}coverAt(e,t){let n=this.innerWeight(e,t),r=(n,r)=>{if(!n)return 0;let i=0;for(let a=-3;a<=3;a++)for(let o=-3;o<=3;o++)i+=1-Math.exp(-Math.max(0,this.cell(n.cols,4,3,e+o*600,t+a*600,r))/150);return i/49},i=n===0?this.countryWeight(e,t):0;return(n>0?n*r(this.last,this.atmos):0)+(n+i<1?(1-n-i)*r(this.regional,this.outer):0)+(i>0?i*r(this.national,this.synoptic):0)}rain(){let e=this.atmos;return{on:+!!this.running,x:-this.box.ox,z:-this.box.oz,dx:e.dx,nx:e.nx,nz:e.nz,outerDx:this.outer.dx,outerN:this.outer.nx}}flash(e){let t=this.last,n=this.charge;if(!this.running||!t||n<=0||Math.random()>tr*(1-Math.exp(-n/er))*e)return null;let r=t.cols,i=this.atmos,a=i.nx*i.nz,o=Math.random()*n,s=0;for(;s<a-1&&!((o-=Math.max(r[4*s+1],0))<=0);s++);return[this.box.ox+(s%i.nx+Math.random())*i.dx,this.box.oz+(Math.floor(s/i.nx)+Math.random())*i.dz,t.lower[4*s+3]-this.ground.datum]}charges(){return this.atmos.freezing()}copyStorms(e){for(let[t,n]of this.nests.entries())if(n.active){let r=n.model;e.copyTextureToTexture({texture:r.vol},{texture:this.fineVolume,origin:[t*r.nx,0,0]},[r.nx,r.ny,r.nz])}}frame(){let e=this.atmos,t=this.box,n=this.ground.datum,[r,i]=this.charges();return{ox:t.ox,oy:-n,oz:t.oz,L:t.lx,ly:t.ly,ny:e.ny,cell:e.dx,ice:[r-n,i-n],drift:this.drift}}profile(e){let t=this.atmos,n=t.levels,r=0;for(;r<t.ny-1&&e.profile[r*4]===0;)r++;let i=Float64Array.from(n.z.slice(r)),a=Float64Array.from(n.p.slice(r)),s=new Float64Array(i.length),c=new Float64Array(i.length),l=0;for(let a=0;a<i.length;a++){let i=a+r;s[a]=e.profile[4*i],c[a]=Math.max(0,e.profile[4*i+1]*.001),l+=n.rho[i]*c[a]*t.dy}let u=Math.max(0,i[0]-t.dy/2);return{z:i,p:a,T:s,q:c,zv:u,pw:l,t:e.t,parcel:o(i,s,a,c,u)}}take(e){let t=this.atmos,n=this.box,r=this.day,i=e.cols,a=this.record,o=t.nx,s=t.nz,c=Math.max(0,e.t-this.readT),l=this.shift+e.t,u=r.ground.target,[d,f]=r.ground.village;this.readT=e.t,this.last=e,(!this.sounding||e.t-this.sounding.t>=30)&&(this.sounding=this.profile(e),a.maxCape=Math.max(a.maxCape,this.sounding.parcel.cape));let p=Math.max(0,Math.floor((u[0]-n.ox)/t.dx)),m=Math.min(o-1,Math.floor((u[2]-n.ox)/t.dx)),h=Math.max(0,Math.floor((u[1]-n.oz)/t.dz)),g=Math.min(s-1,Math.floor((u[3]-n.oz)/t.dz)),_=0,v=0,y=0,b=0,x=0,S=0,C=0,w=0;for(let e=0;e<o*s;e++)b+=Math.max(i[4*e+1],0),x=Math.max(x,i[4*e+2]),i[4*e]<un&&(w=Math.max(w,i[4*e+2]));let T=Math.ceil(5e3/t.dx);for(let e=Math.max(0,h-T);e<=Math.min(s-1,g+T);e++)for(let t=Math.max(0,p-T);t<=Math.min(o-1,m+T);t++)S=Math.max(S,i[4*(t+o*e)+3]);for(let e=h;e<=g;e++)for(let t=p;t<=m;t++){let n=i[4*(t+o*e)];_=Math.max(_,n),y++,n>ln&&v++}let E=y?v/y:0,D=Math.ceil(1600/t.dx);for(let e=D;e<s-D;e++)for(let t=D;t<o-D;t++)C=Math.max(C,i[4*(t+o*e)]);this.tracks.update(e,u),this.severe.update(e,r.air.shear),this.running&&(this.nest.observe(e,this.ocean,this.severe.vortex??this.severe.outflow??void 0),this.secondary.observe(e,this.ocean,this.severe.active[1],this.nest),this.history.record(this));let O=this.tracks.active.filter(e=>e.over).length;this.charge=b;let k=this.at(d,f),A=this.severe.notice()??nn(this.tracks,[d,f],k,_);this.scene={over:O,near:this.tracks.active.length-O,peak:_,top:x,tall:w,cloud:S,notice:A,flashes:60*dn*(1-Math.exp(-b/er))},a.village=Math.max(0,k.total),a.gust=Math.max(a.gust,k.gust),a.minVisibility=Math.min(a.minVisibility,k.visibility),a.hail=Math.max(a.hail,k.hail),a.dust=Math.max(a.dust,k.dust),a.flashes+=dn*(1-Math.exp(-b/er))*c,a.peak=Math.max(a.peak,_),a.top=Math.max(a.top,x),a.cloud=Math.max(a.cloud,S),a.cover=Math.max(a.cover,E),a.nearby=Math.max(a.nearby,C),a.cores=this.tracks.hits.size,a.coresBox=this.tracks.count,_>ln&&(a.first===null&&(a.first=l),a.last=l)}end(e){return Math.min(e.horizon,Math.max(rn,(this.record.last??0)+an,e.broadEnd+an))}summary(e,t){let n=e.summary(t),r=this.record,i;return i=this.cyclone?this.cyclone.name:e.track?n.kind:r.dust>180&&r.village<.5&&r.peak<un?`Dust front`:r.peak>ln?r.peak<20&&(r.cover>.6||e.steady(t))?`Steady rain`:r.peak>=70?`A severe storm`:r.flashes>=3?`Thunderstorms`:`Showers`:r.nearby>=un?`Storms nearby`:r.cloud>40?`Fair cumulus`:`Dry day`,{kind:i,cells:r.cores,peak:r.peak,rain:r.village,first:r.first===null?null:6+r.first/3600,maxCape:r.maxCape,closest:this.cyclone?.closest??n.closest,closestHour:this.cyclone?.closestHour??n.closestHour}}};export{ar as Sky,ir as levelsOf};