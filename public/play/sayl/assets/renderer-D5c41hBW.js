import{$ as e,J as t,K as n,Q as r,V as i,at as a,ft as o,g as s,it as c,lt as l,nt as u,rt as d,st as f,tt as p,ut as m}from"./index-DLwC404n.js";var h=`struct Circulation {\r
  centre: vec4f,             // local x,y,z and core radius\r
  funnel: vec4f,             // base above ground, depth, signed wind, birth time\r
}\r
struct Frame {\r
  vp: mat4x4f, ivp: mat4x4f, svp: mat4x4f,\r
  cam: vec3f, time: f32,\r
  sun: vec3f, simTime: f32,\r
  sunCol: vec3f, exposure: f32,\r
  zen: vec3f, overcast: f32,\r
  hor: vec3f, fog: f32,\r
  res: vec2f, size: f32, dx: f32,\r
  flash: vec4f,\r
  focus: vec2f, spacing: f32, rainHere: f32,\r
  cloud: vec4f,               // base, top, fair-weather cover, night\r
  brush: vec4f,               // x, z, radius, kind (0 = off, 1 = on, 2 = cannot act here)\r
  brush2: vec4f,              // end x, end z, overlay mode, mouth level\r
  storms: array<Storm, 6>,\r
  outer: vec4f,               // land around the square: origin x, z, size, cells (size 0 = none)\r
  cmap: vec4f,                // cloud map: centre x, z, half size, texels\r
  sys: System,                // a depression or a tropical storm, for its rain shafts\r
  cloud2: vec4f,              // top of the fair cumulus and of the layer cloud as shares of the layer, layer cloud cover, camera clearance\r
  // The cloud model's volume, its origin is at sea level.\r
  box: vec4f,                 // world origin of the box x, y (sea level), z; side (m)\r
  box2: vec4f,                // height of the box (m), on (0 or 1), levels, cell size (m)\r
  box3: vec4f,                // world y of -5 and -35 degrees C, where cloud turns to ice; drift of the cloud detail x, z (m/s)\r
  box4: vec4f,                // extinction per m of cloud and rain per g/kg, dust coefficient, edge detail\r
  region: vec4f,              // regional x and z origin, width, sea level\r
  history: vec4f,             // frame, seconds since previous model state, history available, sun elevation sine\r
  lastVP: mat4x4f,\r
  lastEye: vec4f,            // previous eye position and lightning leader fraction\r
  weather: vec4f,             // local east and south wind, hail mm/h and dust\r
  solar: vec4f,               // actual sun, including after the moon takes over as the main light\r
  refine: vec4f,              // moving storm volume origin, width, blend\r
  secondary: vec4f,           // second, independent 100 m storm grid\r
  marine: vec4f,              // water under each funnel and count\r
  burst: vec4f,               // x,z, radius, peak outflow\r
  discharge: vec4f,          // source xyz, intra-cloud flag\r
  terminal: vec4f,           // end of lightning channel and flash identifier\r
  coast: vec4f,             // mean level, forced level, significant wave height, coastal flag\r
  waves: vec4f,             // shoreward wave vector and wind stress\r
  freeze: vec4f,            // snow and graupel water-equivalent mm/h, sample surface pack, freezing fog\r
  spin: array<Circulation,3>,\r
  advection: vec4f,          // horizontal displacement and movement since the previous frame\r
  pavement: vec4f,           // origin, inverse size and texels per metre of the local streets\r
  atlas: vec4f,              // national origin, reciprocal extent and terrain samples\r
  cyclone: vec4f,            // centre, radius of the rising wall and maximum wind\r
  rainbands: vec4f,          // radius of maximum rain, phase and translation\r
  surface: vec4f,            // wind travel at display speed, liquid precipitation fraction and surface °C\r
  cars: array<vec4f,24>,    // pairs of centre/length and axle direction/width/pitch\r
  shore: vec4f,             // fixed coastal normal, near-camera spray and its depth scale\r
}\r
const PI = 3.14159265;\r
\r
// Fair cumulus stay below this share of the cloud layer, turrets included. Only storm towers and layer cloud go\r
// higher. The weather sets it: about 0.3 on a day of towering cumulus, less when the lid keeps them flat.\r
fn fairTop(F: ptr<uniform, Frame>) -> f32 { return (*F).cloud2.x; }\r
// Heights in the cloud map, as shares of the cloud layer. Layer 0 is for the fair cumulus and ends at\r
// their top, layer 1 for storm towers. Layer 1 ends with the top.\r
fn cmK0(F: ptr<uniform, Frame>) -> vec4f { let f = (*F).cloud2.x; return vec4f(0.167 * f, 0.367 * f, 0.6 * f, f); }\r
fn cmK1(F: ptr<uniform, Frame>) -> vec3f { let f = (*F).cloud2.x; return vec3f(f) + (1.0 - f) * vec3f(0.171, 0.371, 0.643); }\r
const HAZE_RGB = vec3f(0.74, 0.98, 1.32);\r
\r
// Sideways travel of a sun ray per metre of rise. A low sun is clamped, as the shade of a far cloud fades anyway.\r
fn sunSlope(F: ptr<uniform, Frame>) -> vec2f { return (*F).sun.xz / max((*F).sun.y, 0.08); }\r
fn skyBase(d: vec3f, F: ptr<uniform, Frame>) -> vec3f { return mix((*F).hor, (*F).zen, pow(max(d.y, 0.0), 0.5)); }\r
// Henyey-Greenstein phase function, per steradian.\r
fn hg(mu: f32, g: f32) -> f32 { return (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * mu, 1.5)); }\r
// Sun light scattered toward the eye by the haze. Dust scatters forward, so the haze is bright around the sun\r
// and shafts of shade read best there.\r
fn sunGlow(d: vec3f, F: ptr<uniform, Frame>) -> vec3f {\r
  let mu = dot(d, (*F).sun); let s = max(mu, 0.0);\r
  let up = smoothstep(-0.12, 0.05, (*F).sun.y);\r
  return (*F).sunCol * (0.028 * pow(s, 6.0) + 0.10 * pow(s, 90.0) + 0.8 * hg(mu, 0.7)) * up * (1.0 - 0.59 * (*F).overcast);\r
}\r
fn skyColor(d: vec3f, F: ptr<uniform, Frame>) -> vec3f { return skyBase(d, F) + sunGlow(d, F); }\r
// Haze optical depth from the eye along d to distance t. The haze thins with height.\r
fn hazeOD(d: vec3f, t: f32, F: ptr<uniform, Frame>) -> f32 {\r
  let height = max((*F).cam.y - (*F).region.w, 0.0);\r
  let dh = d.y * t;\r
  let endHeight = max(height + dh, 0.0);\r
  let inv = vec2f(1.0 / 1750.0, 1.0 / 8000.0);\r
  let start = exp(-height * inv); let finish = exp(-endHeight * inv);\r
  var path = start * t;\r
  if (abs(dh) > 2.0) { path = (start - finish) * (t / dh) / inv; }\r
  let humidity = min(1.0, 0.42 * (*F).overcast + 0.72 * (*F).rainHere);\r
  let haze = (*F).fog * path.x * (0.80 + 0.33 * humidity);\r
  // Spindrift stays close to the water, even in a severe wind. A steep ray\r
  // through the spray reaches the clearer air above it almost immediately.\r
  let spray=(*F).shore.z*min(min(t,1340.0),(*F).shore.w/max(.001,abs(d.y)));\r
  return haze + 0.0000125 * path.y + spray*.00098;\r
}\r
fn hazeT(d: vec3f, t: f32, F: ptr<uniform, Frame>) -> vec3f { return exp(-hazeOD(d, t, F) * HAZE_RGB); }\r
// The part of a view ray below the cloud base, where clouds can shade the haze. The cloud model's clouds can be at\r
// any height, so its march takes all of the ray.\r
fn hazeSpan(d: vec3f, far: f32, F: ptr<uniform, Frame>) -> vec2f {\r
  if ((*F).box2.y > 0.5) { return vec2f(0.0, min(far, 42000.0)); }\r
  let yb = (*F).cloud.x; let cy = (*F).cam.y;\r
  var t0 = 0.0; var t1 = min(far, 42000.0);\r
  if (cy > yb) { if (d.y >= 0.0) { t1 = 0.0; } else { t0 = min((yb - cy) / d.y, t1); } }\r
  else if (d.y > 0.0) { t1 = min(t1, (yb - cy) / d.y); }\r
  return vec2f(t0, max(t1, t0));\r
}\r
// Haze in front of a point, lit by the sky. The sun-lit haze comes from the cloud pass, which knows the shade.\r
fn fogged(c: vec3f, wpos: vec3f, F: ptr<uniform, Frame>) -> vec3f {\r
  let v = wpos - (*F).cam; let dist = length(v); let d = v / max(dist, 1e-3);\r
  let ext = hazeT(d, dist, F);\r
  let flat_ = normalize(vec3f(d.x, max(d.y, 0.0) * 0.3 + 0.03, d.z));\r
  return c * ext + skyBase(flat_, F) * (1.0 - ext);\r
}\r
fn bicubic(t: texture_2d<f32>, sm: sampler, uv: vec2f, n: f32) -> vec4f {\r
  let p = uv * n - 0.5; let f = fract(p); let i = p - f;\r
  let w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;\r
  let w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;\r
  let w3 = f * f * f / 6.0; let w2 = 1.0 - w0 - w1 - w3;\r
  let g0 = w0 + w1; let g1 = w2 + w3;\r
  let a = (i + w1 / g0 - 0.5) / n; let b = (i + w3 / g1 + 1.5) / n;\r
  return g0.y * (g0.x * textureSampleLevel(t, sm, a, 0.0) + g1.x * textureSampleLevel(t, sm, vec2f(b.x, a.y), 0.0))\r
       + g1.y * (g0.x * textureSampleLevel(t, sm, vec2f(a.x, b.y), 0.0) + g1.x * textureSampleLevel(t, sm, b, 0.0));\r
}\r
`,g=`@group(0) @binding(0) var<uniform> F: Frame;\r
@group(0) @binding(1) var tZ: texture_2d<f32>;\r
@group(0) @binding(2) var tL: texture_2d<f32>;     // normal.x, normal.z, sun shadow, ambient occlusion\r
@group(0) @binding(3) var tF: texture_2d<f32>;     // foam, wetness, sediment, smooth depth\r
@group(0) @binding(4) var tW: texture_2d<f32>;     // water level, depth, u, v\r
@group(0) @binding(5) var tB: texture_2d<f32>;\r
@group(0) @binding(6) var tA: texture_2d<f32>;\r
@group(0) @binding(7) var tZ0: texture_2d<f32>;    // bed level before the storm\r
@group(0) @binding(8) var nA: texture_3d<f32>;\r
@group(0) @binding(9) var nC: texture_3d<f32>;\r
@group(0) @binding(10) var sMir: sampler;\r
@group(0) @binding(11) var sRep: sampler;\r
@group(0) @binding(12) var tShadow: texture_depth_2d;\r
@group(0) @binding(13) var sCmp: sampler_comparison;\r
@group(0) @binding(14) var tOB: texture_2d<f32>;    // land around the square: bed level, gravel share\r
@group(0) @binding(15) var tOL: texture_2d<f32>;    // its light, as tL. Inside the square: shadows of the land around only\r
@group(0) @binding(16) var tOW: texture_2d<f32>;    // its water, as tW\r
@group(0) @binding(17) var tCM: texture_2d_array<f32>; // cloud map: optical depth up the sun ray, see cloudmap.wgsl\r
@group(0) @binding(18) var tH: texture_2d<f32>;     // height above which the sun clears the ground\r
@group(0) @binding(19) var tOH: texture_2d<f32>;    // the same for the land around\r
@group(0) @binding(20) var<storage, read> tPeak: array<vec4f>; // worst of the storm per cell: depth, depth x speed; then the same for the run compared with\r
@group(0) @binding(21) var tVol: texture_3d<f32>;  // the cloud model: cloud and rain g/kg, optical depth to the sun and straight up\r
\r
@group(0) @binding(22) var tWide: texture_3d<f32>;\r
@group(0) @binding(23) var tWind: texture_3d<f32>;\r
@group(0) @binding(24) var tWideWind: texture_3d<f32>;\r
@group(0) @binding(25) var tRegion: texture_2d<f32>;\r
@group(0) @binding(26) var tPhase: texture_3d<f32>;\r
@group(0) @binding(27) var sEdge: sampler;\r
@group(0) @binding(28) var tNest: texture_3d<f32>;\r
@group(0) @binding(29) var tBase: texture_2d<f32>;\r
\r
fn gridN() -> f32 { return F.size / F.dx; }\r
\r
// A surveyed square lies in the real land around it, on a coarse grid. The square itself stays exact,\r
// and the land around takes over within 200 m of its edge.\r
fn hasOuter() -> bool { return F.outer.z > 0.0; }\r
fn outerUV(x: vec2f) -> vec2f { return (x - F.outer.xy) / F.outer.z; }\r
fn outerMix(x: vec2f) -> f32 {\r
  let d = max(-x, x - F.size);\r
  return select(0.0, smoothstep(0.0, 200.0, max(d.x, d.y)), hasOuter());\r
}\r
// Light and normals change over a shorter way, so the edge values do not draw long streaks.\r
fn outerMixNear(x: vec2f) -> f32 {\r
  let d = max(-x, x - F.size);\r
  return select(0.0, smoothstep(0.0, 60.0, max(d.x, d.y)), hasOuter());\r
}\r
// The same landscape feeds the parent atmosphere and the view beyond the surveyed land.\r
fn regionUV(x: vec2f) -> vec2f { return (x - F.region.xy) / max(F.region.z, 1.0); }\r
fn beyond(x: vec2f) -> f32 {\r
  let local = max(-x, x - F.size);\r
  let survey = max(F.outer.xy - x, x - F.outer.xy - F.outer.z);\r
  let d = select(local, survey, hasOuter());\r
  return max(d.x, d.y);\r
}\r
fn regionalMix(x: vec2f) -> f32 { return select(0.0, smoothstep(0.0, 82.0, beyond(x)), F.region.z > 0.0); }\r
fn nearSpan() -> f32 { return select(F.size, F.outer.z, hasOuter()) + 20800.0; }\r
fn regionalHeight(x: vec2f) -> f32 {\r
  if (F.region.z <= 0.0) { return 0.0; }\r
  let size = vec2f(textureDimensions(tRegion));\r
  let coarse = size.y - size.x - F.atlas.w;\r
  let d = beyond(x);\r
  var detail = 0.0;\r
  if (d < 10200.0) {\r
    // The detailed relief surrounds the catchment. A coastal district can\r
    // lie far from its centre, even when the atmosphere is centred on town.\r
    let centre = select(vec2f(.5*F.size), F.outer.xy + .5*F.outer.z, hasOuter());\r
    let pos = 0.5 + (x - centre) / nearSpan();\r
    detail = textureSampleLevel(tRegion, sEdge, (pos * size.x + vec2f(0.0, coarse)) / size, 0.0).x;\r
    if (d <= 9600.0) { return detail; }\r
  }\r
  let uv = regionUV(x);\r
  let texel = clamp(uv * coarse, vec2f(0.5), vec2f(coarse - 0.5));\r
  let h = mix(detail, textureSampleLevel(tRegion, sEdge, texel / size, 0.0).x, smoothstep(9600.0, 10200.0, d));\r
  let rim = smoothstep(0.41, 0.49, max(abs(uv.x - 0.5), abs(uv.y - 0.5)));\r
  if (rim <= 0.0) {return h;}\r
  let pixel = clamp((x - F.atlas.xy)*F.atlas.z*F.atlas.w,vec2f(.5),vec2f(F.atlas.w-.5));\r
  let national = textureSampleLevel(tRegion,sEdge,(pixel + vec2f(0.0,size.y-F.atlas.w)) / size,0.0).x;\r
  return mix(h,national,rim);\r
}\r
fn regionalNormal(x: vec2f) -> vec4f {\r
  let size = vec2f(textureDimensions(tRegion));\r
  let e = vec2f(mix(nearSpan() / size.x, F.region.z / (size.y - size.x - F.atlas.w), smoothstep(7400.0, 12200.0, beyond(x))), 0.0);\r
  let left = max(0.0, regionalHeight(x - e));\r
  let right = max(0.0, regionalHeight(x + e));\r
  let north = max(0.0, regionalHeight(x - e.yx));\r
  let south = max(0.0, regionalHeight(x + e.yx));\r
  let n = normalize(vec3f(left - right, e.x * 2.0, north - south));\r
  let valley = (left + right + north + south) * 0.25 - max(0.0, regionalHeight(x));\r
  return vec4f(n.xz, 1.0, 1.0 - 0.42 * smoothstep(0.0, 0.42 * e.x, valley));\r
}\r
fn fineUV(x: vec2f) -> vec2f {\r
  let uv = x / F.size;\r
  return select(uv, clamp(uv, vec2f(0.0), vec2f(1.0)), hasOuter() || F.region.z > 0.0);\r
}\r
fn plainMix(x: vec2f) -> f32 {\r
  if (F.region.z > 0.0) { return smoothstep(0.0, 76.0, beyond(x)); }\r
  return select(smoothstep(0.0, 420.0, x.y - F.size), 0.0, hasOuter());\r
}\r
fn groundZ(x: vec2f) -> f32 {\r
  let regional = regionalMix(x);\r
  var far = 0.0;\r
  if (regional > 0.0) { far = max(0.0, regionalHeight(x)) + F.region.w; }\r
  if (regional >= 1.0) { return far; }\r
  var z = bicubic(tZ, sMir, fineUV(x), gridN()).x;\r
  let o = outerMix(x);\r
  if (o > 0.0) {\r
    var offset = 0.0;\r
    if (o < 1.0) { offset = z - bicubic(tOB, sMir, outerUV(fineUV(x) * F.size), F.outer.w).x; }\r
    z = bicubic(tOB, sMir, clamp(outerUV(x), vec2f(0.0), vec2f(1.0)), F.outer.w).x + offset * (1.0 - o);\r
  }\r
  if (F.region.z > 0.0) { return mix(z, far, regional); }\r
  return mix(z, F.brush2.w - 0.007 * (x.y - F.size) + 7.0 * (fbm2(x / 210.0, 3) - 0.45), plainMix(x));\r
}\r
fn groundL(x: vec2f) -> vec4f {\r
  let regional = regionalMix(x);\r
  if (regional >= 1.0) { return regionalNormal(x); }\r
  var l = textureSampleLevel(tL, sMir, fineUV(x), 0.0);\r
  if (hasOuter()) {\r
    let lo = bicubic(tOL, sMir, clamp(outerUV(x), vec2f(0.0), vec2f(1.0)), F.outer.w);\r
    l.z = min(l.z, lo.z);\r
    l = mix(l, lo, outerMixNear(x));\r
  }\r
  if (regional > 0.0) { return mix(l, regionalNormal(x), regional); }\r
  if (!hasOuter() && F.region.z < 1.0) {\r
    let m = floor(x / F.size); let odd = abs(m - 2.0 * floor(m / 2.0));\r
    l.x *= 1.0 - 2.0 * odd.x; l.y *= 1.0 - 2.0 * odd.y;\r
    return mix(l, vec4f(0.0, 0.0, 1.0, 1.0), plainMix(x));\r
  }\r
  return l;\r
}\r
fn outerGravel(x: vec2f) -> f32 { return textureSampleLevel(tOB, sMir, outerUV(x), 0.0).y; }\r
// Water: level, depth, u, v.\r
// Past the edge, the fine water fades within 60 m, and its surface lies on the drawn ground.\r
fn waterAt(x: vec2f) -> vec4f {\r
  var w = textureSampleLevel(tW, sMir, fineUV(x), 0.0);\r
  if (outerMix(x) > 0.0) { w = mix(w, textureSampleLevel(tOW, sMir, outerUV(x), 0.0), outerMixNear(x)); }\r
  return w;\r
}\r
// Depth and velocity, smoothed. Shading needs no level, and the level past the edge costs a ground lookup.\r
fn flowSmooth(x: vec2f) -> vec3f {\r
  let f = bicubic(tW, sMir, fineUV(x), gridN()).yzw;\r
  if (outerMix(x) <= 0.0) { return f; }\r
  return mix(f, bicubic(tOW, sMir, outerUV(x), F.outer.w).yzw, outerMixNear(x));\r
}\r
fn waterSmooth(x: vec2f) -> vec4f {\r
  if (outerMix(x) <= 0.0) { return bicubic(tW, sMir, fineUV(x), gridN()); }\r
  let d = flowSmooth(x);\r
  return vec4f(groundZ(x) + d.x, d);\r
}\r
// The two grids have different spacing. Interpolate before blending across the boundary.\r
@group(0) @binding(30) var<storage, read> coverHere: array<vec2f>;\r
@group(0) @binding(31) var<storage, read> coverAround: array<vec2f>;\r
fn snowSample(uv: vec2f, size: f32, coarse: bool) -> vec2f {\r
  let p = clamp(uv*size-.5,vec2f(0.0),vec2f(size-1.001));\r
  let a = fract(p);\r
  let width = u32(size);\r
  let i = u32(p.y)*width+u32(p.x);\r
  if (coarse) {\r
    return mix(mix(coverAround[i],coverAround[i+1u],a.x),mix(coverAround[i+width],coverAround[i+width+1u],a.x),a.y);\r
  }\r
  return mix(mix(coverHere[i],coverHere[i+1u],a.x),mix(coverHere[i+width],coverHere[i+width+1u],a.x),a.y);\r
}\r
fn snowAt(x: vec2f) -> vec2f {\r
  if (F.freeze.z < .5 || beyond(x) > 0.0) { return vec2f(0.0); }\r
  let blend = outerMix(x);\r
  var v = vec2f(0.0);\r
  if (blend < 1.0) { v = snowSample(fineUV(x),gridN(),false); }\r
  if (blend > 0.0) { v = mix(v,snowSample(outerUV(x),F.outer.w,true),blend); }\r
  return v;\r
}\r
\r
// Slope of the water level.\r
fn waterSlope(x: vec2f) -> vec2f {\r
  let e = 1.0 / gridN(); let uv = fineUV(x);\r
  var g = vec2f(bicubic(tW, sMir, uv + vec2f(e, 0.0), gridN()).x - bicubic(tW, sMir, uv - vec2f(e, 0.0), gridN()).x,\r
                bicubic(tW, sMir, uv + vec2f(0.0, e), gridN()).x - bicubic(tW, sMir, uv - vec2f(0.0, e), gridN()).x) / (2.0 * F.dx);\r
  let o = outerMixNear(x);\r
  if (o > 0.0) {\r
    let eo = 1.0 / F.outer.w; let u = outerUV(x);\r
    let go = vec2f(bicubic(tOW, sMir, u + vec2f(eo, 0.0), F.outer.w).x - bicubic(tOW, sMir, u - vec2f(eo, 0.0), F.outer.w).x,\r
                   bicubic(tOW, sMir, u + vec2f(0.0, eo), F.outer.w).x - bicubic(tOW, sMir, u - vec2f(0.0, eo), F.outer.w).x) * F.outer.w / (2.0 * F.outer.z);\r
    g = mix(g, go, o);\r
  }\r
  return g;\r
}\r
fn rockiness(ny: f32) -> f32 { return smoothstep(0.95, 0.76, ny); }\r
// Rock relief finer than the grid. s is the vertex spacing; octaves too fine for it fade out.\r
fn relief(p: vec3f, rock: f32, s: f32) -> f32 {\r
  let a = textureSampleLevel(nA, sRep, p / 74.0, 0.0).w * clamp(2.0 - s / 3.0, 0.0, 1.0) * 1.5;\r
  let b = textureSampleLevel(nA, sRep, p / 17.0, 0.0).w * clamp(2.0 - s / 0.8, 0.0, 1.0) * 0.34;\r
  return (a + b) * (0.04 + 0.96 * rock);\r
}\r
fn stormShade(x: vec2f) -> f32 {\r
  var c = 0.0;\r
  for (var i = 0; i < 6; i++) {\r
    let s = F.storms[i];\r
    if (s.peak <= 0.0) { continue; }\r
    let a = (F.simTime - s.t0) / s.dur;\r
    let env = smoothstep(-0.3, 0.08, a) * (1.0 - smoothstep(0.9, 1.3, a));\r
    let d = distance(x, s.p + s.v * (F.simTime - s.t0));\r
    c = max(c, env * smoothstep(s.r * 2.3, s.r * 1.0, d));\r
  }\r
  return c;\r
}\r
// An estimate from the cloud cover, for points past the edge of the cloud map.\r
fn sunReachFar(x: vec3f) -> f32 {\r
  let q = x.xz + sunSlope(&F) * max(F.cloud.x - x.y, 0.0);\r
  let w=q-F.advection.xy;\r
  let a=textureSampleLevel(nC,sRep,vec3f(w.x / 28600.0,0.37,w.y / 21800.0),0.0);\r
  let b=textureSampleLevel(nC,sRep,vec3f(w.x / 12700.0,0.64,w.y / 9100.0),0.0);\r
  let fair=smoothstep(0.59,0.85,mix(a.w,b.w,0.48)+0.57*F.cloud.z);\r
  return (1.0 - 0.9 * stormShade(q)) * (1.0 - 0.55 * fair) * (1.0 - 0.85 * F.cloud2.y);\r
}\r
// Where the sun ray through x meets the cloud map: uv, and the distance from the map centre (1 at the edge).\r
fn cmapAt(x: vec3f) -> vec3f {\r
  let uv = (x.xz + sunSlope(&F) * (F.cloud.x - x.y) - F.cmap.xy) / (2.0 * F.cmap.z) + 0.5;\r
  return vec3f(uv, max(abs(uv.x - 0.5), abs(uv.y - 0.5)) * 2.0);\r
}\r
// Depth along the sun ray below the share h of the layer, from the map knots on each side of h.\r
fn cmapBelow(h: f32, m0: vec4f, m1: vec4f) -> f32 {\r
  let k0 = cmK0(&F); let k1 = cmK1(&F);\r
  var ks = array<f32, 9>(0.0, k0.x, k0.y, k0.z, k0.w, k1.x, k1.y, k1.z, 1.0);\r
  var vs = array<f32, 9>(0.0, m0.x, m0.y, m0.z, m0.w, m1.x, m1.y, m1.z, m1.w);\r
  var i = 1;\r
  while (i < 8 && h > ks[i]) { i++; }\r
  return mix(vs[i - 1], vs[i], (h - ks[i - 1]) / (ks[i] - ks[i - 1]));\r
}\r
// Optical depth of the drawn clouds up the sun ray from x, from the cloud map at c = cmapAt(x).\r
// Inside the layer, only the cloud above x counts.\r
fn cloudOD(x: vec3f, c: vec3f) -> f32 {\r
  let h = (x.y - F.cloud.x) / (F.cloud.y - F.cloud.x);\r
  if (h >= 1.0) { return 0.0; }\r
  let m1 = textureSampleLevel(tCM, sMir, c.xy, 1, 0.0);\r
  if (h <= 0.0) { return m1.w; }\r
  let m0 = textureSampleLevel(tCM, sMir, c.xy, 0, 0.0);\r
  return max(m1.w - cmapBelow(h, m0, m1), 0.0);\r
}\r
// The same, split at the top of the fair cumulus: x is the part below it, y the part above it.\r
fn cloudODParts(x: vec3f, c: vec3f) -> vec2f {\r
  let h = (x.y - F.cloud.x) / (F.cloud.y - F.cloud.x);\r
  if (h >= 1.0) { return vec2f(0.0); }\r
  let m0 = textureSampleLevel(tCM, sMir, c.xy, 0, 0.0); let m1 = textureSampleLevel(tCM, sMir, c.xy, 1, 0.0);\r
  let below = select(cmapBelow(h, m0, m1), 0.0, h <= 0.0);\r
  return vec2f(max(m0.w - below, 0.0), max(m1.w - max(below, m0.w), 0.0));\r
}\r
// Match Sky.innerWeight. A radial transition keeps the corners of the local grid out of the sky.\r
fn phOn() -> bool { return F.box2.y > 0.5; }\r
fn phBox(p: vec3f) -> vec3f { return p - F.box.xyz; }\r
fn phLocal(q: vec3f) -> f32 {\r
  return innerShare(q.xz, F.box.w);\r
}\r
fn phUVW(q: vec3f) -> vec3f { return q / vec3f(F.box.w, F.box2.x, F.box.w); }\r
fn phOuter(q: vec3f) -> vec3f {\r
  return vec3f(regionUV(q.xz + F.box.xz), q.y / F.box2.x).xzy;\r
}\r
fn phParent(q: vec3f) -> vec4f {\r
  let local = phLocal(q);\r
  if (local >= 1.0) { return textureSampleLevel(tVol, sEdge, phUVW(q), 0.0); }\r
  let outer = textureSampleLevel(tWide, sEdge, phOuter(q), 0.0);\r
  if (local <= 0.0) { return outer; }\r
  return mix(outer, textureSampleLevel(tVol, sEdge, phUVW(q), 0.0), local);\r
}\r
fn phPacked(q: vec3f) -> vec4f {\r
  let parent = phParent(q);\r
  var grid = F.refine;\r
  var tile = 0.0;\r
  let xz = q.xz + F.box.xz;\r
  if (F.secondary.w > 0.0 && all(abs(xz-F.secondary.xy-.5*F.secondary.z)<vec2f(.5*F.secondary.z))) {\r
    grid = F.secondary;\r
    tile = 1.0;\r
  }\r
  if (grid.w <= 0.0) { return parent; }\r
  let pos = (xz - grid.xy) / grid.z;\r
  let weight = (1.0 - smoothstep(0.27, 0.49, max(abs(pos.x - 0.5), abs(pos.y - 0.5)))) * grid.w;\r
  if (weight <= 0.0) { return parent; }\r
  let fine = textureSampleLevel(tNest, sEdge, vec3f((pos.x+tile)*.5, q.y / F.box2.x, pos.y), 0.0);\r
  // Fine columns resolve detail. The parent also sees anvils outside the moving box.\r
  return mix(parent, fine, vec4f(weight * vec2f(0.86, 0.82), weight * vec2f(0.37, 0.78)));\r
}\r
fn phVol(q: vec3f) -> vec4f {\r
  let v = phPacked(q);\r
  return vec4f(v.xy, exp2(v.zw) - 1.0);\r
}\r
fn phWind(q: vec3f) -> vec4f {\r
  let local = phLocal(q);\r
  if (local >= 1.0) { return textureSampleLevel(tWind, sEdge, phUVW(q), 0.0); }\r
  let outer = textureSampleLevel(tWideWind, sEdge, phOuter(q), 0.0);\r
  if (local <= 0.0) { return outer; }\r
  return mix(outer, textureSampleLevel(tWind, sEdge, phUVW(q), 0.0), local);\r
}\r
fn phFade(q: vec3f) -> f32 {\r
  let edge = abs(regionUV(q.xz + F.box.xz) - 0.5);\r
  return (1.0 - smoothstep(0.42, 0.50, max(edge.x, edge.y))) * (1.0 - smoothstep(F.box2.x - 550.0, F.box2.x, q.y));\r
}\r
// Share of the sun that comes through the model's clouds to x, from its light volume.\r
fn phSun(x: vec3f) -> f32 {\r
  let q = phBox(x);\r
  if (q.y >= F.box2.x) { return 1.0; }\r
  let depth = phVol(q).z;\r
  if (depth > 24.0 || depth < 0.01) { return exp(-depth * phFade(q)); }\r
  let penumbra = mix(214.0, 61.0, phLocal(q)) * (1.0 + 0.79 * (1.0 - max(0.0, F.sun.y)));\r
  let a = vec3f(0.91, 0.0, 0.38) * penumbra;\r
  let b = vec3f(-a.z, 0.0, a.x);\r
  let od = vec4f(phVol(q + a).z, phVol(q - a).z, phVol(q + b).z, phVol(q - b).z);\r
  // Average transmission over the solar disc. Let small variations in the cloud edge break up the shadow.\r
  let drift = vec3f(F.box3.z * F.simTime, 0.0, F.box3.w * F.simTime);\r
  let mottling = textureSampleLevel(nC, sRep, (x - drift) / 3800.0, 0.0).x;\r
  let falloff = phFade(q) * (0.70 + 0.53 * mottling);\r
  return 0.28 * exp(-depth * falloff) + dot(exp(-od * falloff), vec4f(0.18));\r
}\r
\r
// Share of the sun that comes through the drawn clouds to x.\r
fn sunReach(x: vec3f) -> f32 {\r
  if (phOn()) { return phSun(x); }\r
  if (x.y >= F.cloud.y) { return 1.0; }\r
  let c = cmapAt(x);\r
  if (c.z >= 1.0) { return sunReachFar(x); }\r
  let t = exp(-cloudOD(x, c));\r
  if (c.z < 0.85) { return t; }\r
  return mix(t, sunReachFar(x), smoothstep(0.85, 1.0, c.z));\r
}\r
// Share of the sun that clears the mountains at x. Used for the haze: the ground has its own soft shadow.\r
fn terrainSun(x: vec3f) -> f32 {\r
  var h = -1e6;\r
  let uv = x.xz / F.size;\r
  if (all(uv > vec2f(0.0)) && all(uv < vec2f(1.0))) { h = textureSampleLevel(tH, sMir, uv, 0.0).x; }\r
  if (hasOuter()) {\r
    let u = outerUV(x.xz);\r
    if (all(u > vec2f(0.0)) && all(u < vec2f(1.0))) { h = max(h, textureSampleLevel(tOH, sMir, u, 0.0).x); }\r
  }\r
  return smoothstep(-25.0, 25.0, x.y - h);\r
}\r
fn objectShadow(p: vec3f) -> f32 {\r
  let c = F.svp * vec4f(p, 1.0);\r
  let uv = vec2f(c.x, -c.y) * 0.5 + 0.5;\r
  if (any(uv < vec2f(0.002)) || any(uv > vec2f(0.998)) || c.z > 1.0) { return 1.0; }\r
  var s = 0.0; let t = 1.0 / 4096.0;\r
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) {\r
    s += textureSampleCompareLevel(tShadow, sCmp, uv + vec2f(f32(i), f32(j)) * t * 1.3, c.z - 0.0007);\r
  } }\r
  return s / 9.0;\r
}\r
// Diffuse light at a point: sun, sky, bounce from sunlit rock, lightning.\r
fn lit(n: vec3f, p: vec3f, sh: f32, ao: f32) -> vec3f {\r
  let sky = mix(F.hor * 0.55, F.zen * 1.2, 0.5 + 0.5 * n.y) + F.hor * 0.25;\r
  var c = F.sunCol * max(dot(n, F.sun), 0.0) * sh;\r
  // In clear sun the sky light stays near the mean sky brightness: more made shaded slopes look veiled.\r
  // With weak or no direct light (dusk, moonlight, an overcast deck) it keeps the old level, which the exposure was set for.\r
  let direct = smoothstep(0.1, 1.0, dot(F.sunCol, vec3f(0.3, 0.6, 0.1))) * (1.0 - F.overcast);\r
  c += sky * ao * mix(1.15, 0.7, direct);\r
  c += F.sunCol * max(F.sun.y, 0.0) * vec3f(0.5, 0.4, 0.3) * 0.18 * ao * (1.0 - 0.8 * F.overcast) * (1.0 - 0.5 * n.y);\r
  if (F.flash.w > 0.0) {\r
    let v = vec3f(F.flash.x, max(F.flash.z * 0.55, 800.0), F.flash.y) - p; let d = length(v);\r
    c += vec3f(0.75, 0.85, 1.0) * F.flash.w * max(dot(n, v / d), 0.15) * exp(-d / 3500.0);\r
  }\r
  return c;\r
}\r
fn ggx(n: vec3f, v: vec3f, l: vec3f, rough: f32, f0: f32) -> f32 {\r
  let h = normalize(v + l); let a = rough * rough; let nh = max(dot(n, h), 0.0);\r
  let d = a * a / (PI * pow(nh * nh * (a * a - 1.0) + 1.0, 2.0));\r
  let fr = f0 + (1.0 - f0) * pow(1.0 - max(dot(v, h), 0.0), 5.0);\r
  return d * fr * 0.25 / max(0.1, max(dot(n, v), dot(n, l))) * max(dot(n, l), 0.0);\r
}\r
\r
// At altitude, individual breakers are smaller than a pixel. Both the coastal\r
// water mesh and the terrain outside it must converge on the same filtered sea.\r
fn offshore(p:vec3f,view:vec3f,depth:f32,sh:f32,foot:f32) -> vec3f {\r
  let rough=smoothstep(.46,6.8,F.coast.z);\r
  let swellDir=F.shore.xy+.013;\r
  let front=p.xz-F.time*4.4*swellDir;\r
  let longWave=textureSampleLevel(nA,sRep,vec3f(front/4860.0,F.time*.0025),0.0);\r
  let chop=textureSampleLevel(nA,sRep,vec3f(front/777.0,F.time*.018),0.0);\r
  let resolved=(1.0-smoothstep(2.6,20.0,foot));\r
  let slopes=(.018*longWave.xy+.047*chop.xy*resolved)*(.71+1.12*rough);\r
  let n=normalize(vec3f(slopes.x,1.0,slopes.y));\r
  let f=.022+.87*pow(1.0-clamp(dot(n,view),0.0,1.0),5.0);\r
  let diffuse=mix(vec3f(.012,.062,.087),vec3f(.027,.182,.173),1.0-smoothstep(.25,5.35,depth));\r
  let white=rough*(.024+.081*smoothstep(.12,.79,.4*longWave.w+.86*resolved*chop.w));\r
  let tint=diffuse*(1.0+longWave.w*.12)+vec3f(.76,.81,.82)*white;\r
  let reflected=reflect(-view,n);\r
  let radiance=skyColor(normalize(vec3f(reflected.x,max(.04,reflected.y),reflected.z)),&F);\r
  let c=mix(tint*lit(n,p,sh,1.0),radiance*(.81-.13*rough),f);\r
  return c+F.sunCol*sh*ggx(n,view,F.sun,.236+.19*rough,.022);\r
}\r
\r
// Nested grids centred on the view. Each ring doubles the spacing and morphs into the next one.\r
const M = 256;\r
struct Grid { x: vec2f, s: f32 }\r
fn gridVertex(vi: u32, level: u32) -> Grid {\r
  let s = F.spacing * f32(1u << level);\r
  let ij = vec2f(f32(vi % u32(M + 1)), f32(vi / u32(M + 1)));\r
  let origin = floor(F.focus / (2.0 * s)) * 2.0 * s;\r
  var x = origin + (ij - f32(M / 2)) * s;\r
  let e = max(abs(ij.x - f32(M / 2)), abs(ij.y - f32(M / 2))) / f32(M / 2);\r
  let m = smoothstep(0.8, 0.96, e);\r
  let odd = ij - 2.0 * floor(ij / 2.0);\r
  x -= odd * s * m;\r
  var o: Grid; o.x = x; o.s = s * (1.0 + m);\r
  return o;\r
}\r
`,_=`struct V { @builtin(position) pos: vec4f, @location(0) w: vec3f, @location(1) s: f32 }\r
\r
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) level: u32) -> V {\r
  let g = gridVertex(vi, level);\r
  var z = groundZ(g.x);\r
  let l = groundL(g.x);\r
  let ny = sqrt(max(1.0 - l.x * l.x - l.y * l.y, 0.0));\r
  let snow = snowAt(g.x).x;\r
  z += relief(vec3f(g.x.x, z, g.x.y), rockiness(ny), g.s)*(1.0-.63*smoothstep(.012,.21,snow));\r
  z += min(.67,snow) * smoothstep(.25,.86,ny);\r
  // The regional horizon curves away from a high camera.\r
  let range = max(0.0, distance(F.cam.xz, g.x) - 12000.0);\r
  z -= range * range / 12742000.0;\r
  var o: V; o.w = vec3f(g.x.x, z, g.x.y); o.s = g.s; o.pos = F.vp * vec4f(o.w, 1.0);\r
  return o;\r
}\r
\r
fn ramp(t: f32) -> vec3f {\r
  let c = array<vec3f, 5>(vec3f(0.03, 0.10, 0.35), vec3f(0.02, 0.45, 0.75), vec3f(0.15, 0.75, 0.45), vec3f(0.98, 0.75, 0.10), vec3f(0.85, 0.08, 0.05));\r
  let x = clamp(t, 0.0, 1.0) * 4.0; let i = min(u32(x), 3u);\r
  return mix(c[i], c[i + 1u], x - f32(i));\r
}\r
\r
// The worst of the storm here, between cell centres: depth and depth x speed of this run, then of the run compared with.\r
fn peakAt(uv: vec2f) -> vec4f {\r
  let n = textureDimensions(tZ).x;\r
  let p = uv * f32(n) - 0.5;\r
  let i = clamp(vec2i(floor(p)), vec2i(0), vec2i(i32(n) - 2));\r
  let f = clamp(p - vec2f(i), vec2f(0.0), vec2f(1.0));\r
  let k = u32(i.y) * n + u32(i.x);\r
  return mix(mix(tPeak[k], tPeak[k + 1u], f.x), mix(tPeak[k + n], tPeak[k + n + 1u], f.x), f.y);\r
}\r
\r
// Loose stones, one per cell. Returns slope x, slope z, cover and a random tone.\r
fn stones(x: vec2f, size: f32, share: f32, foot: f32, rough: f32) -> vec4f {\r
  let fade = smoothstep(size * 0.16, size * 0.04, foot);\r
  if (fade <= 0.0) { return vec4f(0.0); }\r
  let c = floor(x / size); let h = hash21(c + size * 17.0);\r
  if (h > share) { return vec4f(0.0); }\r
  let r = size * (0.07 + 0.21 * hash21(c + 5.3) * hash21(c + 6.1));\r
  let o = (c + 0.5 + (vec2f(hash21(c + 1.7), hash21(c + 8.9)) - 0.5) * 0.28) * size;\r
  let d = (x - o) / r; let m = length(d * vec2f(1.0, 0.75 + 0.5 * h / share)) * (1.0 + 0.35 * rough);\r
  let cover = smoothstep(1.0, 0.82, m) * fade;\r
  return vec4f(d * cover * 0.85, cover, hash21(c + 3.1));\r
}\r
\r
// Edges of a random net of plates, for cracks in drying mud. 0 on a plate, 1 on a crack.\r
fn cracks(x: vec2f, size: f32, foot: f32) -> f32 {\r
  let fade = smoothstep(size * 0.25, size * 0.05, foot);\r
  if (fade <= 0.0) { return 0.0; }\r
  let g = x / size; let c = floor(g); let f = g - c;\r
  var d1 = 9.0; var d2 = 9.0;\r
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) {\r
    let o = vec2f(f32(i), f32(j)); let d = length(o + vec2f(hash21(c + o), hash21(c + o + 7.7)) - f);\r
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }\r
  } }\r
  return smoothstep(0.07, 0.0, d2 - d1) * fade;\r
}\r
\r
// A common scale for the valley and the distant folded limestone. The high frequency\r
// part fades with the footprint before it breaks into a regular pattern from altitude.\r
fn regionalRock(p: vec3f, n: vec3f, h: f32, foot: f32, sh: f32, ao: f32) -> vec3f {\r
  let lith = textureSampleLevel(nA, sRep, p / 81500.0, 0.0);\r
  let basin = textureSampleLevel(nA, sRep, (p.zxy + 2300.0 * lith.xyz) / 22600.0, 0.0);\r
  let ridge = textureSampleLevel(nA, sRep, (p + 580.0 * basin.xyz) / 5200.0, 0.0);\r
  let stone = textureSampleLevel(nA, sRep, p / 1120.0, 0.0);\r
  let fine = textureSampleLevel(nA, sRep, p.zxy / 126.0, 0.0);\r
  let mountain = smoothstep(440.0, 1690.0, h + 290.0 * lith.w);\r
  let slope = 1.0 - smoothstep(0.79, 0.998, n.y);\r
  let exposed = clamp(1.52 * slope + 0.42 * mountain + 0.38 * basin.w + 0.2 * ridge.w, 0.0, 1.0);\r
  let keep = 1.0 - smoothstep(vec3f(55.0, 13.0, 2.0), vec3f(170.0, 59.0, 7.0), vec3f(foot));\r
  let wash = 1.0 - smoothstep(0.012, 0.09, abs(basin.w + 0.22 * ridge.w + stone.w * 0.063));\r
  let sand = smoothstep(0.60, 0.82, regionUV(p.xz).y + lith.w * 0.13);\r
  var plain = mix(vec3f(0.378, 0.304, 0.221), vec3f(0.49, 0.317, 0.16), sand);\r
  plain = mix(plain, vec3f(0.46, 0.406, 0.338), (0.2 + 0.57 * wash) * (1.0 - sand));\r
  let beds = textureSampleLevel(nA,sRep,vec3f(p.x/4730.0,(h+60.0*ridge.w+93.0*basin.w)/760.0,p.z/3210.0),0.0).w;\r
  let stoneHue = clamp(0.44 + 0.6 * lith.w + 0.46 * beds * keep.y + 0.5 * ridge.w, 0.0, 1.0);\r
  let cliff = mix(vec3f(0.145, 0.105, 0.08), vec3f(0.375, 0.306, 0.243), stoneHue);\r
  let gravel = 0.92 + 0.21 * basin.w + 0.30 * lith.w + dot(vec3f(ridge.w, stone.w, fine.w) * keep, vec3f(0.24, 0.27, 0.26));\r
  let albedo = mix(plain, cliff, exposed) * max(0.53, gravel);\r
  let grain = ridge.xyz * keep.x + stone.xyz * keep.y * 0.70 + fine.yzx * keep.z * 0.52;\r
  let normal = normalize(n - (grain - n * dot(n, grain)) * (0.042 + 0.44 * exposed));\r
  return albedo * lit(normal, p, sh, ao * (1.0 - 0.24 * exposed * (1.0 - ridge.w)));\r
}\r
\r
@group(1) @binding(0) var paving: texture_2d<f32>;\r
@group(1) @binding(1) var roadLights: texture_2d<f32>;\r
@fragment fn fs(v: V) -> @location(0) vec4f {\r
  let x = v.w.xz; let uv = x / F.size;\r
  let l = groundL(x);\r
  var n = vec3f(l.x, sqrt(max(1.0 - l.x * l.x - l.y * l.y, 0.0)), l.y);\r
  let nb = n; let dist = distance(v.w, F.cam); let foot = dist * 1.1 / F.res.y;\r
  var regional = regionalMix(x);\r
  // Continue offshore shading underneath the last cells of the falling\r
  // water mesh so the exposed bed cannot leave a bright survey outline.\r
  let boundary=beyond(x);\r
  var bottom=0.0;\r
  if (F.coast.w>.5 && boundary> -240.0 && boundary<82.0) {\r
    let w=waterAt(x);\r
    bottom=w.x-w.y-F.coast.x;\r
  }\r
  let margin=F.coast.w*smoothstep(-240.0,-14.0,boundary)*(1.0-smoothstep(-1.2,-.04,bottom));\r
  regional=max(regional,margin);\r
  var distant = vec3f(0.0);\r
  if (regional > 0.0) {\r
    let h = select(regionalHeight(x),bottom,margin>0.0 && boundary<=0.0);\r
    let sh = sunReach(v.w) * mix(0.55, 1.0, smoothstep(-0.05, 0.4, F.sun.y));\r
    let view = normalize(F.cam - v.w);\r
    var c = vec3f(0.0);\r
    if (h < 0.0) {\r
      c = offshore(v.w,view,-h,sh,foot);\r
    } else {\r
      c = regionalRock(v.w, n, h, foot, sh, l.w);\r
    }\r
    distant = distantAir(c,v.w,view);\r
    if (regional >= 1.0) { return vec4f(distant, 1.0); }\r
  }\r
  let rock = rockiness(n.y); let pl = plainMix(x); let om = outerMix(x);\r
  let b = textureSampleLevel(tB, sEdge, uv, 0.0); let a = textureSampleLevel(tA, sEdge, uv, 0.0);\r
  var wa = waterAt(x);\r
  if (om > 0.0) { wa = vec4f(0.0, flowSmooth(x)); }\r
  // The land around has no foam or sediment maps: it is wet where its water is.\r
  let f = mix(textureSampleLevel(tF, sMir, uv, 0.0) * (1.0 - pl), vec4f(0.0, smoothstep(0.0003, 0.003, wa.y), 0.0, wa.y), om);\r
  // Around the square, wadi beds and the gentle ground of the fans are gravel.\r
  let loose = mix(max(smoothstep(0.12, 0.7, b.y), pl), max(outerGravel(x), smoothstep(0.985, 0.998, n.y)), om) * (1.0 - rock);\r
  let inside = all(uv > vec2f(0.0)) && all(uv < vec2f(1.0));\r
  let city = textureDimensions(paving).x > 1u;\r
  var paint = textureSampleLevel(paving, sEdge, uv, max(0.0, log2(max(.1, foot * f32(textureDimensions(paving).x) / F.size)))).rgb;\r
  if (city && F.pavement.z>0.0) {\r
    let p=(x-F.pavement.xy)*F.pavement.z;\r
    let fade=1.0-smoothstep(.30,.48,max(abs(p.x-.5),abs(p.y-.5)));\r
    if (fade>0.0) {\r
      let lod=max(0.0,log2(max(.1,foot*F.pavement.w)));\r
      let closeRoad=textureSampleLevel(roadLights,sEdge,vec2f(p.x,(1.0+p.y)*.5),lod).rgb;\r
      paint=mix(paint,closeRoad,fade*(1.0-smoothstep(60.0,120.0,F.cloud2.w)));\r
    }\r
  }\r
  let hard = select(a.z, textureLoad(tA, clamp(vec2i(uv * gridN()), vec2i(0), vec2i(i32(gridN())-1)), 0).z, city);\r
  let wall = select(0.0, smoothstep(0.5, 0.8, hard) * step(hard, 1.5), inside);\r
  let street = select(smoothstep(0.08, 0.22, a.z) * (1.0 - smoothstep(0.42, 0.55, a.z)), min(1.0, paint.r+paint.b+paint.g), city);\r
  let road = select(0.0,street,inside) * (1.0-mix(rock,rock*.43,select(0.0,1.0,city)));\r
\r
  // Surface detail at three scales. Each scale fades before it can alias.\r
  let T = vec3f(74.0, 17.0, 3.1);\r
  let keep = smoothstep(T / 10.0, T / 45.0, vec3f(foot));\r
  let s1 = textureSampleLevel(nA, sRep, v.w / T.x, 0.0);\r
  let s2 = textureSampleLevel(nA, sRep, v.w / T.y, 0.0);\r
  let s3 = textureSampleLevel(nA, sRep, v.w.zxy / T.z, 0.0);\r
  let amp = mix(vec3f(0.06, 0.035, 0.028), vec3f(1.5, 0.34, 0.06), rock) * keep;\r
  var g = s1.xyz * (16.0 / T.x) * amp.x + s2.xyz * (16.0 / T.y) * amp.y + s3.yzx * (16.0 / T.z) * amp.z;\r
  g *= 1.0 - 0.85 * wall;\r
  let bare = (1.0 - rock) * (1.0 - road) * (1.0 - wall) * (1.0 - smoothstep(0.02, 0.2, a.w));\r
  let st1 = stones(x, 3.4, 0.16 + 0.22 * loose, foot, s3.w) * bare; let st2 = stones(x.yx + 31.0, 1.1, 0.3 + 0.3 * loose, foot, s3.w) * bare;\r
  let st = select(st2, st1, st1.z > st2.z);\r
  let slope = select(st.yx, st.xy, st1.z > st2.z);\r
  g -= vec3f(slope.x, 0.0, slope.y);\r
  n = normalize(n - (g - n * dot(g, n)));\r
\r
  // Discontinuous tilted beds. Thin seams disappear with distance, leaving\r
  // irregular outcrops, weathering and talus instead of uniform contour lines.\r
  let fold = textureSampleLevel(nA,sRep,(v.w+vec3f(150.0,0.0,70.0))/6730.0,0.0);\r
  let cuts = textureSampleLevel(nA,sRep,(v.w+fold.xyz*104.0)/1320.0,0.0);\r
  let stratum = v.w.y + 88.0*fold.w + 13.0*cuts.w + x.x*.037 - x.y*.029;\r
  let layers = textureSampleLevel(nA,sRep,vec3f(x.x/3370.0,stratum/540.0,x.y/4860.0),0.0);\r
  let ledges = textureSampleLevel(nA,sRep,vec3f(x.y/730.0,(stratum+2.5*s1.w)/94.0,x.x/1115.0),0.0);\r
  let feature = 1.0 - smoothstep(3.0,14.0,foot);\r
  let seams = (1.0-smoothstep(.016,.06,abs(ledges.w+.11*cuts.w))) * feature;\r
  let outcrop = clamp(.48+.81*fold.w+.6*cuts.w+.62*layers.w+.36*ledges.w*feature,0.0,1.0);\r
  let old = vec3f(.174,.127,.097);\r
  let pale = vec3f(.419,.354,.309);\r
  let cliff = mix(old,pale, outcrop) * (1.0 -.17*seams-.24*abs(cuts.y));\r
  let slopeRock = mix(vec3f(.258,.193,.153),vec3f(.425,.335,.235),clamp(.54+.67*fold.w+.36*cuts.w,0.0,1.0));\r
  var alb = mix(slopeRock,cliff,rock);\r
  let grain = cuts.xyz*.36 + layers.xyz*.23 + ledges.xyz*.27*feature;\r
  n = normalize(n - (grain-n*dot(grain,n)) * (.074+.79*rock));\r
  alb *= .93 + .32*s2.w*keep.y + .26*s1.w*keep.x + .16*cuts.w;\r
  // Broken ledges in steep limestone. Bedding changes colour slowly across a\r
  // face. Joints cross the strata and split the lit rims into separate slabs.\r
  if (rock>.025 && foot<18.0) {\r
    let ridge = vec2f(.61,.79);\r
    let foldH = stratum + 1.37*s1.w + .21*s2.w + 2.76*ledges.w;\r
    let bed = textureSampleLevel(nA,sRep,vec3f(x.y/292.0,foldH/56.0,x.x/387.0),0.0);\r
    let joint = textureSampleLevel(nA,sRep,vec3f((x+vec2f(1.61*s1.w,.36*s2.w))/88.0,v.w.y/408.0),0.0);\r
    let seam = bed.w+joint.w*.21;\r
    let chip = 1.0-smoothstep(.063,.146,abs(seam));\r
    let band = 1.0-smoothstep(.011,.043+.054*foot,abs(seam));\r
    let fault = 1.0-smoothstep(.008,.045+.116*foot,abs(joint.w+.26*s2.w));\r
    let sharp = 1.0-smoothstep(.09,1.35,foot);\r
    let belt = (1.0-smoothstep(3.2,17.8,foot))*rock;\r
    let iron = smoothstep(-.31,.23,layers.w+.41*fold.w+cuts.w*.31);\r
    let face = mix(vec3f(.71,.656,.63),vec3f(.97,.935,.871),iron);\r
    let calcrete = .96+.21*bed.w+.12*joint.w+.21*s1.w*keep.x;\r
    let pores = textureSampleLevel(nA,sRep,(v.w.zxy+s3.xyz*.015)/1.46,0.0);\r
    let tint = calcrete-sharp*(.29*band+.31*fault-.17*chip-.31*pores.w);\r
    alb *= mix(vec3f(1),face*clamp(tint,.37,1.49),belt);\r
    let cracks = joint.xyz*.53+vec3f(0.19,1.2,.15)*bed.xyz;\r
    let edge = vec3f(ridge.x*.117,1.0,-ridge.y*.093)*sign(seam)*chip;\r
    let micro = cracks+sharp*(.66*edge+.37*pores.yzx+.39*s3.yzx);\r
    n=normalize(n-belt*(micro-n*dot(micro,n))*(.28+.32*sharp));\r
  }\r
  // Dark varnish on old flat rock, pale scree below cliffs.\r
  alb = mix(alb, vec3f(0.215, 0.170, 0.135), 0.35 * (1.0 - rock) * smoothstep(-0.1, 0.4, s1.w));\r
  let peb = 0.5 + 0.5 * s3.w * keep.z; let big = smoothstep(0.15, 0.55, s2.w) * keep.y;\r
  var grav = mix(vec3f(0.37, 0.325, 0.265), vec3f(0.50, 0.455, 0.385), peb) * (0.89 + 0.33*s1.w*keep.x + .34*cuts.w + .25*fold.w);\r
  grav = mix(grav, vec3f(0.27, 0.24, 0.21), big * 0.45);\r
  alb = mix(alb, grav, loose);\r
  // Field soil and crops carry their vegetation value in A.w.\r
  let green = select(0.0, a.w, inside) * (1.0 - rock);\r
  let soil = vec3f(0.27, 0.195, 0.13) * (0.85 + 0.3 * peb);\r
  let rows = select(0.5 + 0.5 * sin((x.x * 0.8 + x.y * 0.6) * 2.4),.52+.48*s1.w+.19*s2.w,city);\r
  alb = mix(alb, mix(soil, vec3f(0.095, 0.120, 0.060), smoothstep(0.25, 0.7, rows * 0.55 + green * 0.5 + s2.w * 0.2)), smoothstep(0.05, 0.35, green));\r
  // Desert shrubs as dark dots on soil and terraces.\r
  let cell = floor(x / 7.0); let hc = hash21(cell);\r
  let cpos = (cell + 0.2 + 0.6 * vec2f(hash21(cell + 9.1), hash21(cell + 3.7))) * 7.0;\r
  let shrub = (1.0 - road) * step(0.72, hc) * smoothstep(1.5, 0.5, distance(x, cpos) / (0.5 + hc)) * (1.0 - rock) * (1.0 - smoothstep(0.02, 0.2, green)) * smoothstep(2.0, 0.2, b.y);\r
  alb = mix(alb, vec3f(0.12, 0.125, 0.06), shrub * 0.45 * smoothstep(0.1, 0.5, foot));\r
  alb = mix(alb, mix(vec3f(0.20, 0.17, 0.145), vec3f(0.43, 0.385, 0.325), st.w), st.z * 0.6);\r
  if (city && inside) {\r
    let roadbed=mix(vec3f(.088,.084,.081),vec3f(.41,.34,.254),paint.b);\r
    let asphalt=mix(roadbed,vec3f(.79,.7,.51),pow(min(paint.g,paint.r),1.28)) * (.88+.13*peb+.072*s1.w);\r
    var streetColor=asphalt*(.98+.22*s3.w*keep.z+.108*s2.w);\r
    let path=clamp((paint.g-paint.r)*1.82,0.0,1.0);\r
    if (path>.0) {\r
      let slab=vec2f(dot(x,vec2f(.941,-.338))/.83,dot(x,vec2f(.338,.941))/.405);\r
      let tile=slab+vec2f(.5*floor(slab.y),0.0);\r
      let stamp=hash21(floor(tile));\r
      let df=abs(fract(tile)-.5);\r
      let seam=min((.5-df.x)*.83,(.5-df.y)*.405);\r
      let joint=1.0-smoothstep(.003,max(.017,foot*.64),seam);\r
      let close=1.0-smoothstep(.04,.21,foot);\r
      let brick=mix(vec3f(.49,.383,.289),vec3f(.359,.24,.167),smoothstep(-.2,.14,s1.w));\r
      let plaza=brick*(.96+.27*s3.w*keep.z+(.237*(stamp-.5)-.43*joint)*close);\r
      streetColor=mix(streetColor,plaza,path);\r
    }\r
    alb=mix(alb,streetColor,road);\r
  } else {\r
    alb = mix(alb, vec3f(0.25, 0.235, 0.215) * (0.9 + 0.2 * peb), road * 0.85);\r
  }\r
  // Ground changed by this storm. Cuts and rock scars show pale, unweathered stone. New mud and gravel cover what was there.\r
  // Smoothed over about one cell: thin deposits from the solver alternate from cell to cell.\r
  var dz = 0.0;\r
  if (inside) {\r
    let e = 0.5 / vec2f(textureDimensions(tZ));\r
    for (var k = 0; k < 4; k++) {\r
      let o = vec2f(f32(k % 2) * 2.0 - 1.0, f32(k / 2) * 2.0 - 1.0) * e;\r
      dz += textureSampleLevel(tZ, sMir, uv + o, 0.0).x - textureSampleLevel(tZ0, sMir, uv + o, 0.0).x;\r
    }\r
    dz *= 0.25 * (1.0 - wall);\r
  }\r
  alb = mix(alb, vec3f(0.50, 0.46, 0.40) * (0.85 + 0.3 * s2.w * keep.y), smoothstep(0.08, 0.5, -dz) * 0.7);\r
  let silt = vec3f(0.44, 0.385, 0.315) * (0.9 + 0.2 * s2.w * keep.y);\r
  // A thin layer of mud on flat ground dries and breaks into plates.\r
  let dry = (1.0 - smoothstep(0.15, 0.5, f.y)) * smoothstep(0.96, 0.99, nb.y) * (1.0 - smoothstep(0.3, 0.8, dz));\r
  alb = mix(alb, mix(silt, silt * 0.45, cracks(x, 0.9, foot) * dry), smoothstep(0.06, 0.3, dz) * 0.85);\r
  // Masonry.\r
  let course = smoothstep(0.02, 0.1, abs(fract(v.w.y * 0.9) - 0.5)) ;\r
  alb = mix(alb, vec3f(0.42, 0.39, 0.345) * (0.8 + 0.2 * course + 0.15 * s3.w), wall);\r
\r
  let film = smoothstep(0.0015, 0.02, wa.y) * (1.0 - pl);\r
  let wet = max(smoothstep(0.25, 0.75, f.y + 0.45 * s2.w * keep.y + 0.3 * s1.w), film);\r
  alb *= mix(vec3f(1.0), vec3f(0.50, 0.47, 0.44), wet);\r
\r
  let pack = snowAt(x);\r
  if (pack.x > .00007) {\r
    let shade = clamp(.87+.16*s1.w+.31*s2.w+.13*s3.w,.17,1.33);\r
    let slopeKeep = smoothstep(.47,.92,nb.y+(.16*s1.w+.1*s2.w));\r
    let crust = smoothstep(.00011,.0012,pack.y);\r
    let threshold = .008 + .022*road;\r
    let cover = smoothstep(.00032,threshold,pack.x*shade)*slopeKeep;\r
    let layer = mix(vec3f(.735,.791,.874),vec3f(.875,.911,.94),shade*.55);\r
    alb = mix(alb,mix(layer,layer*.58,crust*.63)*(.955 + .12*s3.w + .062*s1.w),cover);\r
    n = normalize(mix(n,nb + .047*s2.xyz,cover*.74));\r
  }\r
  let sh = l.z * sunReach(v.w) * objectShadow(v.w + nb * 0.25);\r
  let cav = clamp(1.0 + 0.7 * s1.w * keep.x * rock + 0.3 * s2.w * keep.y, 0.45, 1.2);\r
  let light = lit(n, v.w, sh, l.w * cav);\r
  var c = alb * light;\r
  if (inside && city && F.cloud.w > 0.001) {\r
    let pool = textureSampleLevel(roadLights, sEdge, vec2f(uv.x,min(.49975,uv.y*.5)), 0.0).rgb;\r
    c += pool * (alb*.46 + .018 + wet*.065) * F.cloud.w;\r
  }\r
  let view = normalize(F.cam - v.w);\r
  let rough = mix(mix(0.85, 0.28, wet * (0.55 + 0.45 * film)),.13,smoothstep(.00011,.0018,pack.y));\r
  c += F.sunCol * sh * ggx(n, view, F.sun, rough, 0.04);\r
  let r = reflect(-view, n);\r
  c += skyColor(r, &F) * wet * (0.02 + 0.35 * pow(1.0 - max(dot(n, view), 0.0), 5.0)) * l.w * (0.35 + 0.65 * film);\r
\r
  // The sky is occluded beneath the chassis even when direct sunlight is weak.\r
  if (F.cars[0].w>0.0 && inside && distance(F.cam,v.w)<80.0) {\r
    var shadow=0.0;\r
    for(var j=0;j<24;j+=2) {\r
      let car=F.cars[j];\r
      if(car.w<=0.0) { break; }\r
      let gap=x-car.xz;\r
      if(dot(gap,gap)>24.0) {continue;}\r
      let axes=F.cars[j+1];\r
      let along=dot(gap,axes.xy);\r
      let h=car.y-along*axes.w-v.w.y;\r
      let side=dot(gap,vec2f(axes.y,-axes.x));\r
      let p=abs(vec2f(along,side))-vec2f(car.w-.30,axes.z-.13);\r
      let q=length(max(p,vec2f(0)))+min(0.0,max(p.x,p.y));\r
      let contact=1.0-smoothstep(-.31,.59,q);\r
      shadow=max(shadow,(1.0-smoothstep(.38,1.48,abs(h)))*contact);\r
    }\r
    c*=1.0-.81*shadow*(1.0-smoothstep(42.0,78.0,distance(F.cam,v.w)));\r
  }\r
  // Map overlays.\r
  let mode = i32(F.brush2.z + 0.5);\r
  if (mode > 0 && inside) {\r
    let w = textureSampleLevel(tW, sMir, uv, 0.0); var t = 0.0; var k = 0.0; var col = vec3f(-1.0);\r
    if (mode == 1) { t = w.y / 3.0; k = smoothstep(0.02, 0.08, w.y); }\r
    // Depth x (speed + 0.5), the flood hazard rating of the UK guidance: deep still water drowns too.\r
    // Mud is up to 1.9 times as dense as water, so the same flow pushes that much harder.\r
    if (mode == 2) { let dv = w.y * (length(w.zw) + 0.5) * (1.0 + 1.65 * f.z); t = dv / 3.0; k = smoothstep(0.05, 0.2, dv); }\r
    if (mode == 3) { t = b.w / 0.09; k = smoothstep(0.0, 0.004, b.w); }\r
    if (mode == 4) {\r
      let dz = textureSampleLevel(tZ, sMir, uv, 0.0).x - textureSampleLevel(tZ0, sMir, uv, 0.0).x;\r
      t = 0.5 - dz * 0.6; k = smoothstep(0.03, 0.15, abs(dz));\r
    }\r
    if (mode == 5) { t = f.z / 0.5; k = smoothstep(0.02, 0.08, w.y); }\r
    // The worst hazard of the whole storm, on the scale of the hazard view.\r
    if (mode == 6) { let pk = peakAt(uv); t = pk.y / 3.0; k = smoothstep(0.05, 0.2, pk.y); }\r
    // This run against the one compared with: green where it got safer, red where it got worse, grey where nothing changed.\r
    if (mode == 7) {\r
      let pk = peakAt(uv); let d = pk.y - pk.w;\r
      col = mix(vec3f(0.55, 0.57, 0.6), select(vec3f(0.95, 0.18, 0.1), vec3f(0.1, 0.85, 0.35), d < 0.0), sqrt(clamp(abs(d) / 0.8, 0.0, 1.0)));\r
      k = smoothstep(0.05, 0.2, max(pk.y, pk.w));\r
    }\r
    if (col.x < 0.0) { col = ramp(t); }\r
    let hill = 0.35 + 0.75 * max(dot(n, normalize(vec3f(-0.5, 0.8, -0.4))), 0.0);\r
    c = mix(mix(c, vec3f(dot(c, vec3f(0.33))), 0.6), col * hill * (0.25 + F.hor.g), k * 0.82);\r
  }\r
  c = mix(fogged(c, v.w, &F), distant, regional);\r
\r
  // Tool ring.\r
  if (F.brush.w > 0.5) {\r
    let pa = x - F.brush.xy; let ba = F.brush2.xy - F.brush.xy;\r
    let q = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);\r
    let d = length(pa - ba * q) - F.brush.z; let lw = max(foot * 1.6, 0.35);\r
    let ring = select(vec3f(1.0, 0.72, 0.25), vec3f(1.0, 0.3, 0.22), F.brush.w > 1.5);\r
    c = mix(c, ring / F.exposure, 0.9 * smoothstep(lw, 0.0, abs(d)) + 0.12 * step(d, 0.0));\r
  }\r
  return vec4f(c, 1.0);\r
}\r
`,v=`@group(0) @binding(32) var<storage,read> openSea:array<vec2f>;
fn wavePath(x:vec2f) -> vec2f {
  let ij = x * (256.0/F.size) - .5;
  let low=clamp(floor(ij),vec2f(0),vec2f(254));
  let f=clamp(ij-low,vec2f(0),vec2f(1));
  let k=u32(low.x)+256u*u32(low.y);
  let fetch=mix(mix(openSea[k],openSea[k+1u],f.x),mix(openSea[k+256u],openSea[k+257u],f.x),f.y);
  let away=max(max(-x.x,-x.y),max(x.x-F.size,x.y-F.size));
  return vec2f(mix(fetch.x,1.0,smoothstep(0.0,540.0,away)),fetch.y);
}
fn waveHeight(x:vec2f) -> f32 {
  if (F.coast.w<.5) { return 0.0; }
  return F.coast.z * wavePath(x).x;
}

// Overlapping swell trains, shoaling and a faster cross sea driven by the local wind.
// The solver supplies the mean surface. These displacements do not add water.
fn swellAt(x: vec2f, h: f32, sea: f32) -> vec4f {
  if (sea < .001 || h < .03) { return vec4f(0.0); }
  // Keep each phase in a fixed coastal frame. A changing wind transfers
  // energy between directions without rotating crests across the map.
  let dir = F.shore.xy;
  let lateral = vec2f(dir.y,-dir.x);
  let p = vec2f(dot(x,dir),dot(x,lateral));
  let height=waveHeight(x);
  let chop = smoothstep(.2,4.5,F.coast.z);
  let length0 = 120.0;
  let skew=dot(lateral,F.waves.xy);
  let k = vec4f(1.0,1.74,2.93,4.91) * (6.2831853/length0);
  let a = vec4f(.993,.91,.954,.766);
  let b = vec4f(.116,-.414,.3,-.643);
  let curl=textureSampleLevel(nA,sRep,vec3f((x-dir*F.time*3.7)/1274.0,F.time*.007).xzy,0.0);
  let bend = curl.w*1.54 + sin(p.y*.021+p.x*.008)*1.48 + sin(p.y*.078 - .36*F.time)*.65 + .9*sin(p.x*.041 + p.y*.017);
  let packet=.82+.17*sin(p.y*.017+p.x*.009-F.time*.16)+.117*cos(p.y*.042-p.x*.006+F.time*.097);
  let shift=textureSampleLevel(nA,sRep,vec3f((x-dir*F.time*2.6)/(length0*10.76),F.time*.015).xzy,0.0);
  let phase = shift*vec4f(1.27,.89,1.64,5.3) + k*(p.x*a+p.y*b) - sqrt(k*9.81) * F.time + vec4f(bend,1.4-.51*bend,-bend*.6,2.7+1.8*curl.z);
  let spectral=mix(vec4f(.28,.69,1.56,2.1),vec4f(1.0),chop);
  let power=vec4f(.248,.137,.089,.054)*min(packet*height, .72*h)*sea*spectral;
  let amp=power*(1.0+skew*b*1.24);
  let wave = sin(phase);
  let steep = .13 + .15*chop;
  let heights = amp * (wave + steep*(wave*wave - .5));
  let face = (1.0+steep*2.0*wave)*cos(phase)*k*amp;
  let crossK=k*vec4f(1.17,1.48,1.29,1.57);
  let ax=vec4f(.958,.81,.62,.906);
  let az=vec4f(-.287,.586,-.785,.423);
  let crossPhase = shift.zwxy*vec4f(1.44,4.4,1.9,2.2)+crossK*(p.x*ax+p.y*az)-sqrt(crossK*9.81)*F.time
    + vec4f(2.78+.7*curl.x,bend,.23+1.58*curl.y,2.36-.37*bend);
  let crossAmp=power*vec4f(.72,.69,.81,.73)*(1.0+skew*az*1.24);
  let crossFace=cos(crossPhase)*crossK*crossAmp;
  let slope = dir*(dot(a,face)+dot(ax,crossFace)) + lateral*(dot(b,face)+dot(az,crossFace));
  let cap = dot(wave+.62*sin(crossPhase),vec4f(.44,.194,.14,.085))*packet;
  return vec4f(dot(heights,vec4f(1.0))+dot(sin(crossPhase),crossAmp),slope,cap);
}

fn seaCover(x:vec2f,level: f32, depth: f32) -> f32 {
  if (F.coast.w<.5 || depth<.002) { return 0.0; }
  let ground = level-depth;
  let datum = F.coast.x;
  let ocean=1.0-smoothstep(datum-.4,datum+.7,ground);
  let path=wavePath(x);
  let head=min(level,F.coast.y)-max(ground,path.y);
  let flood=smoothstep(.036,.27,path.x)*smoothstep(.015,.68,head)
    * (1.0-smoothstep(.32,1.3,abs(F.coast.y-level)));
  return max(ocean,flood)*(1.0-smoothstep(F.coast.y+1.1,F.coast.y+3.2,level));
}
`,y=`// Ejected spray starts on crests or near a steep bank. The particles travel
// in world space and use the scene depth, including the harbour wall and boats.
struct Spout {
  @builtin(position) pos: vec4f,
  @location(0) st: vec2f,
  @location(1) @interpolate(flat) light: vec4f,
  @location(2) @interpolate(flat) spray: vec3f,
}
// Spray filaments on the windward side of the ring. Bulk mist and the
// far side remain in the volume so they can disappear behind the funnel.
fn liftSpray(vi:u32,id:u32) -> Spout {
  var o:Spout;
  o.pos=vec4f(3,3,0,1);
  let i=id/3072u;
  let v=F.spin[i];
  let live=smoothstep(.65,.99,v.funnel.y)*smoothstep(8.0,28.0,abs(v.funnel.z));
  if (F.marine[i]<.01 || live<.001) {return o;}
  let seed=vec2f(f32(id%3072u),v.funnel.w);
  let clock=F.time*(.28+.43*hash21(seed+7.7))+hash21(seed+11.34);
  let t=fract(clock);
  let group=seed+floor(clock);
  let w=hash21(group+9.46);
  let a=6.283185*hash21(group)-sign(v.funnel.z)*t*(.59+.88*w);
  let dir=vec2f(cos(a),sin(a));
  let range=v.centre.w*(.97+1.5*hash21(group+1.42)-t*.58);
  let x=v.centre.xz+dir*range;
  if (any(x<vec2f(0)) || any(x>vec2f(F.size))) {return o;}
  let sea=textureSampleLevel(tW,sEdge,x/F.size,0.0);
  if (seaCover(x,sea.x,sea.y)<.5 || sea.y<.07) {return o;}
  let reach=F.cam.xz-v.centre.xz;
  let dist=max(1.0,length(reach));
  let front=smoothstep(-.25,.53,dot(dir,reach/dist))*(1.0-smoothstep(1650.0,2950.0,dist));
  if (front<.01) {return o;}
  let arc=t*(1.0-t)*4.0;
  let lift=(.16+.84*w*w)*abs(v.funnel.z)*arc;
  let centre=vec3f(x,sea.x+lift).xzy;
  let st=vec2f(f32(vi%2u),f32(vi/2u))*2.0-1.0;
  let trail=sign(v.funnel.z)*vec2f(dir.y,-dir.x);
  let width=1.54+2.89*t;
  let right=normalize(vec3f(F.vp[0].x,F.vp[1].x,F.vp[2].x));
  let offset=right*st.x+vec3f(trail.x,1.9-t,trail.y)*st.y;
  o.pos=F.vp*vec4f(centre+width*offset,1.0);
  o.st=st;
  let light=vec3f(.31,.36,.42)*(.031+max(F.history.w,0.0))+F.sunCol*.069+F.flash.w*.17;
  o.light=vec4f(light,front*arc*live*.39*sqrt(F.marine[i]));
  return o;
}

@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) id: u32) -> Spout {
  if (id>=36864u) {return liftSpray(vi,id-36864u);}
  var o: Spout;
  o.pos = vec4f(3.0,3.0,0.0,1.0);
  let wind = F.waves.xy;
  let span = clamp(F.cloud2.w*1.2,120.0,560.0);
  let grid = floor(F.cam.xz/span)*span;
  let q = vec2f(f32(id%192u),f32(id/192u));
  let seed = q + floor(grid/span)*64.0;
  let scatter = vec2f(hash21(seed+.1),hash21(seed+4.1));
  let start = grid + span*((q+scatter)/64.0-1.0);
  if (any(start<vec2f(0.0)) || any(start>vec2f(F.size))) { return o; }
  let w = textureSampleLevel(tW,sEdge,start/F.size,0.0);
  let sea = seaCover(start,w.x,w.y);
  if (sea<.2 || w.y<.08) { return o; }
  let height=waveHeight(start)*sea;
  if (height<.36) {return o;}
  let speed=length(F.weather.xy);
  let strong=smoothstep(9.0,39.0,speed);
  let gust=F.weather.xy/max(1.0,speed);
  let age = fract(F.time*(.52+.25*scatter.x) + scatter.y);
  let arc = age*(1.0-age)*4.0;
  let wave = swellAt(start-wind*age*5.0, w.y, sea);
  let top = textureSampleLevel(tZ,sEdge,(start+wind*9.0)/F.size,0.0).x;
  let impact = smoothstep(-1.0,.8,top-w.x)*smoothstep(.6,3.3,height);
  let spilling = strong*(1.0-smoothstep(1.42,5.5,w.y)) * smoothstep(.19,1.7,w.y);
  let activeWave = smoothstep(.13,.75,wave.w+impact*.29+spilling*.34);
  if (activeWave < .025) { return o; }
  let lateral = vec2f(-wind.y,wind.x);
  let drift = F.weather.xy*(.29+.182*scatter.x)*age*age;
  let travel = wind*(1.25+height*.77)*age + lateral*(scatter.y-.5)*age*4.0 + drift;
  let spray = min(height,1.78*w.y);
  let high = (.186+impact*1.26+spilling*.29)*spray*(.43+.92*scatter.x);
  let lift = arc*high + wave.x*(1.0-age);
  let centre = vec3f(start+travel,w.x+lift).xzy;
  let dist=distance(F.cam,centre);
  let fade=smoothstep(1.7,8.6,dist)*(1.0-smoothstep(.735,1.17,dist/span));
  if (fade<.004) {return o;}
  let st = vec2f(f32(vi%2u),f32(vi/2u))*2.0-1.0;
  let right=normalize(vec3f(F.vp[0].x,F.vp[1].x,F.vp[2].x));
  let width = (.54+age*1.15) * (.51+impact*.68+spilling*.46) * (.48+spray*.27);
  let length = (.7+.55*scatter.x)*width;
  let shear = gust*strong*age*(3.3+width*.85)*st.y;
  let offset = right*width*st.x + vec3f(shear.x,length*st.y,shear.y);
  o.pos = F.vp * vec4f(centre+offset,1.0);
  o.st = st;
  o.spray=vec3f(scatter,age);
  let light = (F.hor*.47+F.zen*.76)*vec3f(.91,.97,1.0) + F.sunCol*.049 + F.flash.w*.23;
  let opacity = activeWave*arc*(.157+.32*impact+.24*spilling)*smoothstep(.33,2.9,height);
  o.light = vec4f(light,opacity*fade);
  return o;
}
@fragment fn fs(v: Spout) -> @location(0) vec4f {
  let d=dot(v.st,v.st);
  let a = 1.0-smoothstep(0.0,1.0,d);
  if (v.spray.z<=0.0) {return vec4f(v.light.rgb,a*a*v.light.a);}
  // Coarser tufts and fine streaks are carried by the same moving water.
  let base=vec3f(v.st*vec2f(.33,.49)+v.spray.xy,v.spray.z*.28).xzy;
  let coarse=textureSampleLevel(nA,sRep,base,0.0);
  let fine=textureSampleLevel(nA,sRep,base*3.47+.36*coarse.xyz,0.0);
  let strands=clamp(.57+1.16*coarse.w+.82*fine.z,.0,1.0);
  return vec4f(v.light.rgb,a*strands*v.light.a);
}
`,b=`// Near-ground motion at display speed. Rain splashes, bouncing ice and windblown
// powder use the flood surface, snow cover and street depth from this frame.
struct Spray {
  @builtin(position) pos: vec4f,
  @location(0) coord: vec2f,
  @location(1) @interpolate(flat) light: vec4f,
  @location(2) @interpolate(flat) phase: vec2f,
}

@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) id: u32) -> Spray {
  var o: Spray;
  o.pos = vec4f(3.0,3.0,0.0,1.0);
  let drift = id >= 16384u;
  let side = select(128.0,64.0,drift);
  let spacing = select(.37,2.1,drift);
  let wind = F.weather.xy;
  let speed = length(wind);
  let blown = smoothstep(5.0,14.0,speed) * (1.0-smoothstep(-2.3,1.0,F.surface.w));
  if (drift && blown<.015) { return o; }
  let index = f32(select(id,id-16384u,drift));
  let tile = vec2f(index-side*floor(index/side),floor(index/side));
  let cell = floor(F.cam.xz/spacing) + tile - .5*side;
  let seed = hash21(cell+vec2f(73.9,2.0));
  let pellet = !drift && hash21(cell.yx+4.3)<.58 && F.weather.z+F.freeze.y>.09;
  // One representative rebound per patch, weighted by the local ice flux.
  let rate = select(sqrt(F.surface.z),min(.66,.014*F.weather.z+.026*F.freeze.y),pellet);
  let turn = seed + F.time * select(select(4.5,1.38,pellet),.37,drift) * (.86+.28*seed);
  let age = fract(turn);
  let sampleId = cell + floor(turn) * vec2f(5.41,-4.57);
  let r = vec2f(hash21(sampleId+.15),hash21(sampleId+31.4));
  if (!drift && hash21(sampleId-8.22)>=rate) { return o; }
  let dir = wind / max(.1,speed);
  let across = vec2f(-dir.y,dir.x);
  let anchor = (cell + r) * spacing;
  let travel = select(mix(.027,.13,r.x),mix(.45,1.8,r.x),pellet);
  var x = anchor + (dir+(r.y*2.0-1.0)*across) * travel * age;
  var h = 0.0;
  if (drift) {
    // Packets detach in gusts, rise above the surface and settle downwind.
    x = anchor + (age-.5) * (wind * 1.38 + across*(r.x-.5)*5.6);
    h = .16 + 4.0*age*(1.0-age)*(.28+1.17*r.y) * min(1.0,speed*.066);
  } else if (pellet) {
    // Two ballistic hops. Softer graupel loses more energy at impact.
    let tau = select(age/.65,(age-.65)/.35,age>.65);
    let period = select(.49,.26,age>.65) * (.68+.48*r.y);
    h = .014 + 4.905*period*period*tau*(1.0-tau)*mix(.41,1.0,smoothstep(0.0,.7,F.weather.z));
  } else {
    h = 4.0 * age * (1.0-age) * (.025+.094*r.y);
  }
  let uv = x / F.size;
  if (any(uv <= vec2f(0.0)) || any(uv >= vec2f(1.0))) { return o; }
  let distance2d = distance(x,F.cam.xz);
  let horizon = 1.0 - smoothstep(select(.16,.29,drift),.48,distance2d / (side*spacing));
  if (horizon<=0.0) { return o; }
  let w = textureSampleLevel(tW,sEdge,uv,0.0);
  let pack = snowAt(x);
  // Compacted ice and flooded ground cannot supply loose snow.
  let powder = smoothstep(.002,.032,pack.x) * (1.0-smoothstep(.00026,.0023,pack.y));
  if (drift && (powder<.005 || w.y>.003)) { return o; }
  if (!drift && w.y>.16 && F.coast.w>.5 && abs(w.x-F.coast.y)<.4) {return o;}
  let ground = bicubic(tZ,sMir,uv,gridN()).x + min(.67,pack.x);
  let y = max(ground,select(ground,w.x,w.y>.008)) + h;
  let centre = vec3f(x.x,y,x.y);
  let clip = F.vp * vec4f(centre,1.0);
  if (clip.w<.58 || any(abs(clip.xy)>vec2f(clip.w+3.0))) { return o; }
  let edge = vec2f(f32(vi%2u),f32(vi/2u))*2.0-1.0;
  let life = smoothstep(0.0,.15,min(age,1.0-age));
  let sun = textureSampleLevel(tL,sEdge,uv,0.0).z * max(0.0,F.sun.y);
  let light = (F.zen*.71+F.hor*.95+F.sunCol*(.1+.33*sun)) + F.flash.w*vec3f(.66,.69,.81);
  o.coord = edge;
  o.phase = vec2f(select(select(0.0,-1.0,pellet),1.0,drift),seed);
  if (drift) {
    let streak = (1.0-r.y*.6) * max(.8, speed * .24);
    let flow = dir * streak * edge.x;
    let off = vec3f(flow.x,(.12+.52*r.y)*edge.y,flow.y);
    let right = normalize(vec3f(F.vp[0].x,F.vp[1].x,F.vp[2].x));
    o.pos = F.vp*vec4f(centre+off+right*edge.x*.71,1.0);
    let gust = vnoise((x-F.surface.xy*.62)*.065);
    let amount = blown * powder * (.26+smoothstep(.25,.76,gust));
    o.light = vec4f(light,life * horizon * amount * (.069+.19*r.x));
  } else {
    let diameter = select(.011,mix(.019,.045,r.x)*mix(.46,1.0,smoothstep(0.0,2.8,F.weather.z)),pellet);
    let size = clamp(diameter*F.res.y/clip.w,.93,8.5);
    let stretch = select(3.3,1.1,pellet);
    let skew = clamp(dot(vec2f(F.vp[0].x,F.vp[2].x),wind)*.064,-1.6,1.6);
    let screen = vec2f(edge.x+skew*edge.y,edge.y*stretch);
    o.pos = vec4f(clip.xy + screen*(size/ F.res)*clip.w,clip.zw);
    let opacity = select(.4,.86,pellet)*life*horizon;
    o.light = vec4f(light * select(.76,.68+.32*r.y,pellet),opacity);
  }
  return o;
}

@fragment fn fs(v: Spray) -> @location(0) vec4f {
  let r = dot(v.coord,v.coord);
  var alpha = 1.0-smoothstep(.17,1.0,r);
  if (v.phase.x>.5) {
    let uv = v.coord*vec2f(5.5,2.2) + vec2f(v.phase.y*97.0-F.time*2.7,F.time*.48);
    alpha *= alpha*(.24+vnoise(uv)*.88);
  }
  let ice = .57+.46*sqrt(max(0.0,1.0-r))+.36*v.coord.y;
  return vec4f(v.light.rgb*select(1.0,ice,v.phase.x < -.5),v.light.a*alpha);
}
`,x=`@group(1) @binding(0) var tScene: texture_2d<f32>;\r
@group(1) @binding(1) var tDepth: texture_depth_2d;\r
\r
struct V { @builtin(position) pos: vec4f, @location(0) w: vec3f }\r
\r
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) level: u32) -> V {\r
  let g = gridVertex(vi, level);\r
  let w = waterSmooth(g.x);\r
  let swell = swellAt(g.x, w.y, seaCover(g.x,w.x,w.y));\r
  var z = w.x + swell.x*(1.0-smoothstep(4.0,37.0,g.s));\r
  let k = plainMix(g.x);\r
  if (k > 0.0) { z = mix(z, groundZ(g.x) - 0.5, smoothstep(0.0, 0.5, k)); }\r
  // Short standing waves where the flow is fast.\r
  let sp = length(w.zw);\r
  let t = textureSampleLevel(nA, sRep, vec3f(g.x / 31.0, F.time * 0.12).xzy, 0.0).w;\r
  z += t * 0.11 * smoothstep(1.0, 5.0, sp) * smoothstep(0.2, 1.0, w.y) * clamp(2.0 - g.s / 1.5, 0.0, 1.0);\r
  let range=max(0.0,distance(F.cam.xz,g.x)-12000.0);\r
  z-=range*range/12742000.0;\r
  var o: V; o.w = vec3f(g.x.x, z, g.x.y); o.pos = F.vp * vec4f(o.w, 1.0);\r
  return o;\r
}\r
\r
fn unproject(px: vec2f, d: f32) -> vec3f {\r
  let ndc = vec4f(px / F.res * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), d, 1.0);\r
  let p = F.ivp * ndc; return p.xyz / p.w;\r
}\r
// Ripples carried by the flow. Two phases hide the reset.\r
fn ripple(x: vec2f, u: vec2f, T: f32, speed: f32) -> vec4f {\r
  let per = 1.6; let t = F.time / per + 0.7 * vnoise(x / 23.0);\r
  let a = fract(t); let b = fract(t + 0.5); let wa = 1.0 - abs(2.0 * a - 1.0);\r
  let sa = textureSampleLevel(nA, sRep, vec3f((x - u * (a - 0.5) * per) / T, floor(t) * 0.37 + F.time * speed).xzy, 0.0);\r
  let sb = textureSampleLevel(nA, sRep, vec3f((x - u * (b - 0.5) * per) / T, floor(t + 0.5) * 0.61 + F.time * speed).xzy, 0.0);\r
  return mix(sb, sa, wa);\r
}\r
\r
// Damped circular waves from individual drops. The footprint of each ring\r
// stays inside the four nearest grid squares. Coarser views keep capillary noise.\r
fn impactRings(x:vec2f,foot:f32,flux:f32) -> vec2f {\r
  let p=x*2.65;\r
  let cell=floor(p-.5);\r
  let width=.054+foot*1.47;\r
  var slope=vec2f(0.0);\r
  for (var i=0u;i<4u;i++) {\r
    let c=cell + vec2f(f32(i&1u),f32(i>>1u));\r
    let t=F.time*2.84+hash21(c+2.21);\r
    let stamp=c+floor(t)*vec2f(.97,5.07);\r
    let landing=c+.5+vec2f(hash21(stamp),hash21(stamp.yx+4.67))*.59-.295;\r
    let age=fract(t);\r
    let q=p-landing;\r
    let r=length(q);\r
    let phase=(r-.54*age)/width;\r
    let ring=phase*exp(-phase*phase);\r
    let damp=(1.0-age)*smoothstep(0.0,.073,age);\r
    let count=1.0-smoothstep(flux,flux+.08,hash21(stamp+6.2));\r
    slope+=q/max(.002,r)*ring*damp*count;\r
  }\r
  return slope*(1.0-smoothstep(.012,.056,foot));\r
}\r
\r
// Only the portion of a vortex over open water can scour this foam ring.\r
fn spoutWake(x:vec2f,foot:f32) -> f32 {\r
  var foam=0.0;\r
  for (var i=0;i<i32(F.marine.w);i++) {\r
    let v=F.spin[i];\r
    let delta=x-v.centre.xz;\r
    let r=length(delta)/max(18.0,v.centre.w);\r
    if (r>4.68 || F.marine[i]<=0.0) { continue; }\r
    let live=smoothstep(.65,.995,v.funnel.y)*smoothstep(8.0,28.0,abs(v.funnel.z));\r
    let age=max(0.0,F.simTime-v.funnel.w);\r
    let a=sign(v.funnel.z)*(.085*age-1.33*r);\r
    let dir=vec2f(cos(a),sin(a));\r
    let q=vec2f(dot(delta,dir*vec2f(1,-1)),dot(delta.yx,dir));\r
    let ribbon=textureSampleLevel(nA,sRep,vec3f(q/321.0,age*.034).xzy,0.0);\r
    let splash=textureSampleLevel(nA,sRep,vec3f((q+13.0*ribbon.xz)/91.0,age*.14).xzy,0.0);\r
    let torn=ribbon.w*.53+splash.w*.47*(1.0-smoothstep(.9,4.1,foot));\r
    let annulus=1.0-smoothstep(.54,2.12,abs(r-1.39)-torn*.83);\r
    let streaks=smoothstep(-.19,.31,torn+.23*annulus);\r
    foam=max(foam,sqrt(F.marine[i])*live*annulus*(.27+.72*streaks));\r
  }\r
  return foam;\r
}\r
\r
@fragment fn fs(v: V) -> @location(0) vec4f {\r
  let x = v.w.xz; let uv = x / F.size; let om = outerMix(x);\r
  // On the 32 m grid of the land around, thin sheet flow would draw as square blocks. Smooth it, and show only the channels.\r
  var w = waterAt(x);\r
  if (om > 0.0) { w = vec4f(w.x, flowSmooth(x)); }\r
  let sea = seaCover(x,w.x,w.y);\r
  let swell = swellAt(x,w.y,sea);\r
  let cut = mix(0.012, 0.04, om);\r
  // The land around has no foam or sediment maps. A flood off the mountain is brown, and white where it is fast.\r
  let f = mix(textureSampleLevel(tF, sMir, uv, 0.0), vec4f(smoothstep(2.0, 6.0, length(w.zw)) * 0.6, 1.0, 0.008 * (1.0 - sea), w.y), om);\r
  let pl = plainMix(x);\r
  if (w.y < cut || pl > 0.45) { discard; }\r
  // A debris flow: more stones than water. It looks like wet concrete with rocks in it, not like water.\r
  let df = smoothstep(0.2, 0.4, f.z) * (1.0 - om);\r
  let px = vec2i(v.pos.xy);\r
  let dist = distance(v.w, F.cam); let view = (F.cam - v.w) / dist;\r
  let u = w.zw; let sp = length(u); let foot = dist * 1.1 / F.res.y;\r
\r
  // Mean surface normal from the water level itself.\r
  let grad = clamp(waterSlope(x), vec2f(-0.6), vec2f(0.6));\r
  let hs=waveHeight(x);\r
  let rough = 0.10 + smoothstep(0.2, 4.0, sp) + 0.9 * df + sea*(.27+.9*smoothstep(.23,4.0,hs));\r
  let stretch=foot/max(.073,abs(view.y));\r
  let scale=108.0+64.0*sea;\r
  let chop=textureSampleLevel(nA,sRep,vec3f((x-F.shore.xy*3.6*F.time)/scale,F.time*.036).xzy,0.0);\r
  let phase=x+sea*(chop.wy*2.37+.64*chop.xz);\r
  let r1=ripple(phase,u,21.0,.012);\r
  let r2=ripple(x+13.0+sea*chop.xz*.65,u,5.3,.04);\r
  let pixel=mix(foot,mix(foot,stretch,.43),sea);\r
  let k1=1.0-smoothstep(.4,2.4,pixel);\r
  let k2=1.0-smoothstep(.06,.5,pixel);\r
  var d2 = r1.xz * (16.0 / 21.0) * 0.16 * k1 + r2.xz * (16.0 / 5.3) * 0.030 * k2;\r
  let rain = min(1.0, F.surface.z+.02*F.weather.z);\r
  d2 += textureSampleLevel(nA,sRep,vec3f(x/1.9,F.time*.9).xzy,0.0).xz * .105*rain*(1.0-smoothstep(.02,.15,foot));\r
  if (foot<.056 && rain>.003) {\r
    d2+=impactRings(x,foot,sqrt(rain))*.61/(.43+rough);\r
  }\r
  d2 += (r1.xz * (16.0 / 21.0) * 0.5 * k1 + r2.xz * (16.0 / 5.3) * 0.2 * k2) * df;\r
  // Average the wavelets covered by a grazing pixel. A single normal per\r
  // long, narrow patch makes crossing wave trains look like a wire grid.\r
  let resolved=1.0-.83*sea*smoothstep(.46,4.2,stretch);\r
  let chopWeight=sea*smoothstep(.16,1.08,pixel)*(1.0-smoothstep(2.87,9.2,stretch));\r
  let n=normalize(vec3f(-grad-(d2*rough+swell.yz)*resolved-chop.xz*.052*chopWeight,1.0).xzy);\r
\r
  // Light path through the water to the bed.\r
  let d0 = textureLoad(tDepth, px, 0);\r
  let bed0 = unproject(v.pos.xy, d0);\r
  let thick0 = select(distance(bed0, v.w), 50.0, d0 == 0.0);\r
  let off = n.xz * clamp(thick0, 0.0, 1.2) * 60.0 / max(dist, 8.0) * F.res.y / 1000.0;\r
  let pr = clamp(v.pos.xy + off, vec2f(0.0), F.res - 1.0);\r
  var bed = textureLoad(tScene, vec2i(pr), 0).rgb; var dr = textureLoad(tDepth, vec2i(pr), 0);\r
  if (dr > v.pos.z) { bed = textureLoad(tScene, px, 0).rgb; dr = d0; }\r
  let path = min(select(distance(unproject(pr, dr), v.w), 50.0, dr == 0.0), w.y * 3.0 + 0.3);\r
\r
  let l = groundL(x);\r
  let sh = l.z * sunReach(v.w) * objectShadow(v.w + vec3f(0.0, 0.3, 0.0));\r
  // The solver carries sand and silt. Clay stays in the water for days, so every flood keeps a base colour.\r
  // Breakers entrain pale sand in the shallow shore zone. Give aerated water\r
  // a shorter light path without feeding this optical effect into erosion.\r
  let breaking=sea*smoothstep(1.15,5.1,hs)*(1.0-smoothstep(2.34,6.2,w.y));\r
  let pond = (1.0-om)*smoothstep(.0,.86,-textureSampleLevel(tA,sMir,uv,0.0).z);\r
  let mud = clamp(f.z, 0.0, 0.2) + mix(mix(.0011,.000148,pond),.000013,sea) + breaking*.00059;\r
  let load_ = smoothstep(0.00003, 0.0018, mud);\r
  let sig = vec3f(0.42, 0.16, 0.13) + vec3f(1300.0, 1700.0, 2300.0) * mud + breaking*.29;\r
  let trans = exp(-sig * path);\r
  let marine = mix(vec3f(.012,.058,.084),vec3f(.024,.248,.231),1.0-smoothstep(.6,4.7,w.y));\r
  let fresh = mix(vec3f(.020,.07,.062),vec3f(.029,.137,.114),pond);\r
  let body = mix(mix(fresh, marine, sea), mix(vec3f(0.215, 0.150, 0.090), vec3f(0.300, 0.205, 0.125), smoothstep(0.002, 0.02, mud)), load_);\r
  let lump = clamp(0.5 + 0.6 * r1.w * k1 + 0.5 * r2.w * k2, 0.0, 1.0);\r
  var stony = mix(vec3f(0.17, 0.15, 0.13), vec3f(0.27, 0.235, 0.20), smoothstep(0.3, 0.7, lump));\r
  // Stones and boulders ride in the flow, dark and pale.\r
  stony = mix(stony, vec3f(0.08, 0.075, 0.07), smoothstep(-0.18, -0.3, r2.w) * k2);\r
  stony = mix(stony, vec3f(0.44, 0.40, 0.35), smoothstep(0.2, 0.32, r2.w) * k2);\r
  let amb = lit(normalize(mix(vec3f(0.0, 1.0, 0.0), n, df)), v.w, sh, l.w);\r
  var c = mix(body, stony, df) * amb;\r
\r
  let fres = (0.02 + 0.98 * pow(1.0 - max(dot(n, view), 0.0), 5.0)) * (1.0 - 0.8 * df);\r
  var r = reflect(-view, n);\r
  let sky = skyColor(normalize(vec3f(r.x, max(r.y, 0.02), r.z)), &F);\r
  // Low reflections see the valley walls, not the sky.\r
  let hills = vec3f(0.19, 0.155, 0.125) * amb;\r
  let refl = mix(mix(hills,sky*.66,sea), sky, smoothstep(0.05, 0.45, r.y) * (0.35 + 0.65 * l.w));\r
  let spec = F.sunCol * sh * ggx(n, view, F.sun, mix(.16 + .2*rough*smoothstep(0.,2.,foot) + sea*(.041+.145*smoothstep(.1,2.3,foot)),.6,df), 0.02);\r
\r
  // Foam, torn by advected noise.\r
  let tex = 0.46 + 0.45*r1.w*max(.25,k1) + 0.36*r2.w*k2;\r
  let edge = (1.0-smoothstep(0.02, 0.14, w.y)) * smoothstep(0.4, 1.6, sp) * 0.5;\r
  let breakerDepth = min(2.6, .72*hs);\r
  let surf = 1.0-smoothstep(.37,1.54,w.y/max(.23,breakerDepth));\r
  let packet = textureSampleLevel(nA,sRep,vec3f(x / 219.0 - F.shore.xy*F.time*.024, F.time*.02).xzy,0.0).w;\r
  let white = smoothstep(.32,.83,swell.w+.31*r1.w+.56*packet) * (.28+surf*.56+.36*smoothstep(1.0,5.0,hs));\r
  let wash = surf * (.43 + .32*packet + .36*swell.w + .19*r1.w);\r
  let torn = smoothstep(.1,1.25,hs)*smoothstep(.01,.37,packet+.34*r1.w+.56*swell.w);\r
  let fm = clamp((f.x+edge)*(1.0-sea*.41) + (white*.78 + wash + torn*.13)*sea*smoothstep(.16,1.08,hs), 0.0, 1.0);\r
  let skin=sea*smoothstep(1.4,5.0,hs)*smoothstep(11.0,35.0,length(F.weather.xy))*(1.0-smoothstep(1.9,5.0,pixel));\r
  var froth=smoothstep(1.02 - fm, 1.45 - fm * 0.9, tex + 0.25 * fm)*mix(1.0,.78+.2*r2.w,sea);\r
  if (skin>.001) {\r
    let blown=x-F.surface.xy*.073+chop.xz*.867+r1.zy*.28;\r
    let dir=F.weather.xy/max(1.0,length(F.weather.xy));\r
    // Convolve along the wind. Rotating a world-sized coordinate system\r
    // would make the entire foam pattern jump whenever the wind turned.\r
    let uvw=vec3f(blown/21.0,F.time*.074).xzy;\r
    let step=vec3f(dir/26.0,0.0).xzy;\r
    let streamer=textureSampleLevel(nA,sRep,uvw,0.0).w*.44\r
      + (textureSampleLevel(nA,sRep,uvw-step,0.0).w+textureSampleLevel(nA,sRep,uvw+step,0.0).w)*.28;\r
    let bubbles=textureSampleLevel(nA,sRep,vec3f(blown/2.89,F.time*.13).xzy,0.0);\r
    let spray=streamer+.33*r1.w*k1+.19*tex+.21*swell.w+breaking*.091;\r
    let grain=.34*k2*r2.x+.35*bubbles.w*(1.0-smoothstep(.026,.39,pixel));\r
    let plume=smoothstep(.081,.39,spray+grain*.66);\r
    froth=max(froth,plume*skin*(.28+.33*breaking+.58*grain));\r
  }\r
  let foam = froth * smoothstep(0.02, 0.1, w.y) * (1.0 - 0.8 * df);\r
  let foamCol = mix(vec3f(0.80), vec3f(0.60, 0.49, 0.37), load_) * amb;\r
\r
  var own = mix(c, foamCol, foam * 0.85);\r
  let op = mix(1.0 - trans, vec3f(1.0), foam * 0.85);\r
  let shore = smoothstep(cut, cut + 0.06, w.y) * (1.0 - smoothstep(0.2, 0.45, pl));\r
  let mixed = mix(bed, fogged(own, v.w, &F), op * shore);\r
  let shine = fogged(refl * fres + spec, v.w, &F) - fogged(vec3f(0.0), v.w, &F);\r
  var res = mixed * (1.0 - fres * shore * (1.0 - foam)) + max(shine, vec3f(0.0)) * shore * (1.0 - 0.8 * foam);\r
\r
  let edgeMix = smoothstep(-2100.0,-120.0,beyond(x));\r
  let ocean=F.coast.w*(1.0-smoothstep(-1.6,-.32,w.x-w.y-F.coast.x));\r
  let windSea = max(max(ocean,sea)*edgeMix,sea*max(smoothstep(1.12,7.8,foot),smoothstep(3.2,14.0,stretch))*smoothstep(1.8,4.2,w.y));\r
  if (windSea > 0.0) {\r
    let sun=sunReach(v.w)*mix(.55,1.0,smoothstep(-.05,.4,F.sun.y));\r
    let outside=offshore(v.w,view,w.y,mix(sh,sun,edgeMix),foot);\r
    res=mix(res,distantAir(outside,v.w,view),windSea);\r
  }\r
  if (F.marine.w>.5 && sea>.002) {\r
    let wake=spoutWake(x,foot)*sea*shore;\r
    res=mix(res,fogged(amb*vec3f(.68,.79,.81),v.w,&F),wake);\r
  }\r
  let mode = i32(F.brush2.z + 0.5);\r
  if (mode >= 1 && mode <= 5) { res = mix(res, textureLoad(tScene, px, 0).rgb, 0.75); }\r
  return vec4f(res, 1.0);\r
}\r
`,S=`struct Inst { pos: vec3f, yaw: f32, scale: vec3f, kind: f32, tint: vec4f, tilt: vec4f }\r
@group(1) @binding(0) var<storage, read> inst: array<Inst>;\r
@group(1) @binding(1) var treeWind: texture_3d<f32>;\r
@group(1) @binding(2) var treeLand: texture_2d<f32>;\r
@group(1) @binding(3) var treeSampler: sampler;\r
\r
struct V { @builtin(position) pos: vec4f, @location(0) w: vec3f, @location(1) n: vec3f, @location(2) col: vec4f, @location(3) @interpolate(flat) kind: f32, @location(4) @interpolate(flat) tint: vec4f, @location(5) @interpolate(flat) roof: f32, @location(6) local: vec3f }\r
\r
// Turn a vector in the vertical plane along the wind.\r
fn bendPlant(v:vec3f,dir:vec3f,cs:f32,sn:f32) -> vec3f {\r
  let along=dot(v,dir);\r
  return v+dir*((cs-1.0)*along+sn*v.y)+vec3f(0,(cs-1.0)*v.y-sn*along,0);\r
}\r
fn place(p: vec3f, n: vec3f, a: f32, i: Inst) -> array<vec3f, 2> {\r
  var q = p * i.scale; var m = n / i.scale;\r
  // Tilt about x then z, then turn. Wrecked cars and fallen palms use the tilt.\r
  var tilt=i.tilt.xy;\r
  var heave=0.0;\r
  if (i.kind==8.0 && i.tilt.z>.04) {\r
    let sea=swellAt(i.pos.xz,i.tilt.z,1.0);\r
    let side=vec2f(cos(i.yaw),-sin(i.yaw));\r
    let bow=vec2f(-side.y,side.x);\r
    heave=sea.x;\r
    tilt+=clamp(vec2f(-dot(bow,sea.yz),dot(side,sea.yz)),vec2f(-.29),vec2f(.29));\r
  }\r
  let cx = cos(tilt.x); let sx = sin(tilt.x); let cz = cos(tilt.y); let sz = sin(tilt.y);\r
  q = vec3f(q.x, q.y * cx - q.z * sx, q.y * sx + q.z * cx); m = vec3f(m.x, m.y * cx - m.z * sx, m.y * sx + m.z * cx);\r
  q = vec3f(q.x * cz - q.y * sz, q.x * sz + q.y * cz, q.z); m = vec3f(m.x * cz - m.y * sz, m.x * sz + m.y * cz, m.z);\r
  let c = cos(i.yaw); let s = sin(i.yaw);\r
  q = vec3f(q.x * c + q.z * s, q.y, -q.x * s + q.z * c); m = vec3f(m.x * c + m.z * s, m.y, -m.x * s + m.z * c);\r
  if (i.kind == 1.0) {\r
    var breeze = F.weather.xy;\r
    if (F.box2.y > 0.5) {\r
      // Ground follows the atmosphere's steps. Sample the lowest wind at each tree, even for shadow passes.\r
      let uv = (i.pos.xz - F.box.xz) / F.box.w;\r
      let floorY = textureSampleLevel(treeLand, treeSampler, uv, 0.0).x;\r
      let y = floorY / F.box2.x + 0.5 / F.box2.z;\r
      breeze = textureSampleLevel(treeWind, treeSampler, vec3f(uv.x, y, uv.y), 0.0).xz;\r
    }\r
    for (var k=0;k<i32(F.marine.w);k++) {\r
      let spin=F.spin[k];\r
      let delta=(i.pos.xz-spin.centre.xz)/spin.centre.w;\r
      let q = dot(delta, delta);\r
      let v = vec2f(delta.y, -delta.x) * spin.funnel.z * spin.funnel.y * spin.funnel.y * 2.0 / (1.0 + q);\r
      breeze = mix(breeze, v, 1.0 - smoothstep(2.0, 56.0, q));\r
    }\r
    if (F.burst.z > 0.0) {\r
      let delta = (i.pos.xz - F.burst.xy) / F.burst.z;\r
      let q = dot(delta, delta);\r
      breeze = mix(breeze, delta * F.burst.w * exp(0.5 - q * 0.5), 1.0 - smoothstep(2.0, 7.0, q));\r
    }\r
    let speed = length(breeze);\r
    let gust = 0.13 + min(1.7, 0.058 * speed);\r
    let ph = F.time * (1.35 + gust) + i.pos.x * 0.07 + i.pos.z * 0.05;\r
    let lean = breeze / max(speed, 1.0) * (0.68 + 0.20 * sin(ph * 0.47));\r
    let flutter = vec2f(sin(ph) + 0.4 * sin(ph * 2.7), cos(ph * 0.8)) * 0.37;\r
    if (i.tilt.z>1.0) {\r
      // The trunk follows a circular arc. Rotate the whole crown about its\r
      // moving attachment point, then sweep loose frond tips downwind.\r
      let height=i.tilt.z;\r
      let leaf=a>.716;\r
      let progress=select(clamp(p.y/height,0.0,1.0),1.0,leaf);\r
      let arc=height*progress*i.scale.y;\r
      let base=vec3f(sx*s-cx*sz*c,cx*cz,sx*c+cx*sz*s);\r
      let dir=vec3f(breeze/max(1.0,speed),0).xzy;\r
      let gale=smoothstep(7.0,54.0,speed);\r
      let angle=progress*(.012*min(speed,14.0)+.61*gale)*(.916+.133*sin(ph*.76)+.081*cos(ph*1.23));\r
      let sn=sin(angle);\r
      let cs=cos(angle);\r
      let tip=base*(1.0-angle*angle*(.166667-.008333*angle*angle))+dir*(.5*angle-.041667*angle*angle*angle);\r
      var branch=bendPlant(q-arc*base,dir,cs,sn);\r
      if (leaf) {\r
        let reach=length(branch);\r
        let flex=smoothstep(.024,3.74,reach/i.scale.y);\r
        let flap=sin(2.67*ph+dot(p.xz,vec2f(1.5,-.6)));\r
        let drag=(.071*min(gust,1.0)+.56*gale)*(.67+.33*flex)+.056*gust*flap;\r
        let swept=mix(branch,reach*(dir+vec3f(0,flap*.086-.09,0)),drag);\r
        branch=swept*mix(1.0,reach/max(length(swept),.29*reach+.004),.7);\r
        branch+=flex*gust*i.scale.y*vec3f(flutter.x,.07*flap,flutter.y)*.23;\r
      }\r
      q=arc*tip+branch;\r
      m=bendPlant(m,dir,cs,sn);\r
    } else {\r
      let weight=select(a*a,pow(clamp(p.y*.217,0.0,1.0),2.0),p.y>1.05 && i.tilt.x<1.0);\r
      q += vec3f(lean + flutter*.63, 0.0).xzy * weight * gust * 0.49 * i.scale.y;\r
    }\r
  }\r
  return array<vec3f, 2>(q + i.pos + vec3f(0,heave,0), normalize(m));\r
}\r
fn cityPosition(p: vec3f, a: Inst, tag: f32) -> vec3f {\r
  if (tag > .82 && a.scale.y > .99) {\r
    let t = p.y*.85 + F.time*4.5;\r
    let length = clamp((p.x - 1936.0) * .24,0.0,1.0);\r
    return p + vec3f(-length*.17, sin(t)*.11*length, sin(t+length*8.0)*.4*length);\r
  }\r
  if (a.scale.y < 0.0) { return vec3f(p.x, -900.0, p.z); }\r
  if (a.scale.y > .999) { return p; }\r
  let scatter = (hash21(p.xz * 2.0) - .5) * (1.0 - a.scale.y);\r
  return vec3f(p.x + scatter, a.pos.y + (p.y - a.pos.y) * a.scale.y + scatter * 1.25, p.z - scatter);\r
}\r
@vertex fn vs(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) col: vec4f, @builtin(instance_index) ii: u32) -> V {\r
  let i = inst[ii];\r
  var o: V;\r
  o.local=p;\r
  if (i.kind == 6.0) {\r
    let a = inst[u32(col.a) + 1u];\r
    o.w = cityPosition(p,a,fract(col.a)); o.n = n;\r
    o.col = vec4f(col.rgb * col.rgb, fract(col.a)); o.kind = 6.0;\r
    // Parcel base, roof, wall style and supply. Keep position varyings in world space.\r
    o.tint = vec4f(a.pos.y, a.yaw, a.tilt.x, a.tint.w);\r
    o.col = vec4f(o.col.rgb * a.tint.rgb, o.col.a);\r
    o.roof = a.tilt.z;\r
  } else {\r
    let r = place(p, n, col.a, i);\r
    o.w = r[0]; o.n = r[1]; o.col = vec4f(col.rgb * col.rgb, col.a); o.kind = i.kind; o.tint = i.tint; o.roof = i.tilt.z;\r
  }\r
  o.pos = F.vp * vec4f(o.w, 1.0); return o;\r
}\r
@vertex fn vsShadow(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) col: vec4f, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f {\r
  if (inst[ii].kind == 6.0) { return F.svp * vec4f(cityPosition(p,inst[u32(col.a) + 1u],fract(col.a)), 1.0); }\r
  return F.svp * vec4f(place(p, n, col.a, inst[ii])[0], 1.0);\r
}\r
\r
// Staggered split limestone courses, with chipped edges and rough faces.\r
// Fade mortar lines before the pattern becomes smaller than a pixel.\r
fn mountainStone(p:vec2f, colour:vec3f, grit:f32,foot:f32) -> vec3f {\r
  let relief=textureSampleLevel(nA,sRep,vec3f(p.x,p.y,.31)/2.65,0.0);\r
  let y=(p.y+.067*relief.w+.027*grit)/.244;\r
  let course=floor(y);\r
  let a=hash21(vec2f(course+.5,8.5));\r
  let w=.42+.43*a;\r
  let x=(p.x+.026*relief.x+.061*relief.w)/w+a*7.0;\r
  let cell=vec2f(floor(x),course);\r
  let edge=(.5-abs(fract(vec2f(x,y))-.5))*vec2f(w,.244);\r
  let id=hash21(cell);\r
  let gap=min(edge.x,edge.y)-.012*relief.w-.018*id;\r
  let inset=smoothstep(.004,.024+foot*.47,gap);\r
  let lip=exp(-abs(gap-.029)*70.0)*(.41-fract(y));\r
  let grain=textureSampleLevel(nA,sRep,vec3f(p.x,p.y,id)/.63,0.0).w;\r
  let stone=mix(colour*vec3f(.66,.71,.78),colour*vec3f(1.36,1.3,1.2),id);\r
  let rock=stone*(.99+.61*lip+.71*grain+.42*relief.w);\r
  let joint=mix(colour*.34,rock,inset);\r
  return mix(colour*.89,joint,1.0-smoothstep(.061,.32,foot));\r
}\r
\r
// Local tangent keeps the glazing and carved surrounds aligned on oblique walls.\r
fn facade(v: V, n: vec3f, grit: f32) -> vec4f {\r
  let height = v.w.y - v.tint.x;\r
  let below = v.tint.y - v.w.y;\r
  let style = round(v.tint.z);\r
  var tone = v.col.rgb * (.93 + .19 * grit);\r
  if (style==4.0 || style==8.0 || style==9.0) {\r
    // Coarse weathering at the base of the fort and subtle changes in each\r
    // lift of earth. A world-space pattern keeps adjoining tower faces joined.\r
    let heightBand=height*1.21+.097*grit;\r
    let lifts=fract(heightBand);\r
    let wash=textureSampleLevel(nA,sRep,v.w*vec3f(.031,.006,.031),0.0);\r
    let crack=(1.0-smoothstep(.004,.067,min(lifts,1.0-lifts)))*.119;\r
    let course=hash21(vec2f(floor(heightBand),style));\r
    let low=1.0-smoothstep(.0,3.1,height+wash.w);\r
    let close=1.0-smoothstep(62.0,294.0,distance(F.cam,v.w));\r
    let relief=clamp((.072*course+.089*wash.w-crack)*close-.24*low,-.39,.14);\r
    tone*=1.0+relief*(1.0-abs(n.y));\r
  }\r
  if (v.col.a < .15 || v.col.a > .4 || abs(n.y) > .1) { return vec4f(tone, 0.0); }\r
  let hide = 1.0 - smoothstep(210.0, 970.0, distance(F.cam, v.w));\r
  let frame = clamp(distance(F.cam, v.w) / F.res.y, .016, .43);\r
  let high=style==13.0 || v.col.a>.33;\r
  let u = dot(v.w.xz,vec2f(-n.z,n.x)) + floor(v.tint.y * 13.0);\r
  if (high) {\r
    tone=mountainStone(vec2f(u,v.w.y),tone,grit,frame);\r
    if (v.col.a>.3) {return vec4f(tone,0.0);}\r
  }\r
  let floorH = max(2.8,(v.tint.y - v.tint.x - .55) / max(1.0, round((v.tint.y - v.tint.x - .6) / 3.25)));\r
  let shop = (style == 5.0 || style == 7.0) && height < floorH;\r
  let arch = style == 3.0 || style == 5.0 || style == 10.0;\r
  let accent=hash21(floor(vec2f(v.tint.y*14.0,v.tint.x*8.0)));\r
  let width=select(select(2.94+.61*accent,3.72,arch),4.15+1.24*accent,high);\r
  let px = abs(fract(u / width) - .5) * width;\r
  let story = floor(height / floorH);\r
  let y = height - story * floorH;\r
  let pane = hash21(vec2f(floor(u / width),story + floor(v.tint.y*4.0)));\r
  let door = story == 0.0 && (shop || pane < .17);\r
  let w = select(select(.49+.16*accent,.89,arch),select(.73,1.34,shop),door)*select(1.0,.83,high);\r
  let top=select(floorH*(.745+.091*accent),floorH*.84-.74*px*px,arch);\r
  let rect = max(px-w,max(y-top,select(.88,.04,door)-y));\r
  let win = 1.0 - smoothstep(-frame,frame,rect);\r
  let trim = 1.0 - smoothstep(.12-frame,.12+frame,rect);\r
  let show=hide*step(0.0,height)*step(.52,below)*select(1.0,step(pane,.79),high);\r
  let ledge = 1.0 - smoothstep(.055,.105+frame,abs(below - .43));\r
  let detail = (1.0 - smoothstep(.04,.08+frame,abs(y - floorH + .12))) * step(0.0,height);\r
  tone = mix(tone,tone*.84,(.35 + .65*hide) * detail);\r
  let foot = 1.0 - smoothstep(.39,.5+frame,height);\r
  tone *= 1.0 - .23*ledge - .25*foot;\r
  let pitch=select(.176,.117,arch);\r
  let archTop=arch || (story==0.0 && door);\r
  let centre=abs(px-.08);\r
  let outsideFrame=max(px-w-.169,max(y-top-.136,select(.71,-.12,door)-y));\r
  let stone=vec3f(.83,.72,.57)*(.92+.13*grit);\r
  let reveal=1.0-smoothstep(-frame,frame,outsideFrame);\r
  let gold=mix(vec3f(.55,.35,.13),vec3f(.93,.84,.62),accent);\r
  let ribs=1.0-smoothstep(.011,.028+frame*.26,abs(fract((px+.04)/pitch)-.5)*pitch);\r
  let lip=1.0-smoothstep(.0,.09+frame,abs(y-top-.104));\r
  let sill=1.0-smoothstep(.045,.096+frame,abs(y-.791));\r
  let upper=step(0.0,below-.62)*step(0.0,height);\r
  let shroud=(lip+select(sill,0.0,door))*step(px,w+.23);\r
  tone=mix(tone,mix(.82*tone+.18*stone,stone,.33*accent),show*reveal);\r
  tone=mix(tone,mix(tone*.64,gold,.45),shroud*upper*hide);\r
  tone=mix(tone,tone*.45,show*trim);\r
  let shadow=1.0-.43*smoothstep(top-.32,top,y)-.24*smoothstep(w-.24,w,px);\r
  let reflected=mix(vec3f(.076,.129,.144),vec3f(.17,.24,.28),smoothstep(.79,floorH*.82,y));\r
  let glass=mix(vec3f(.025,.042,.048),reflected,pane*.76)*shadow;\r
  let wood=mix(vec3f(.14,.063,.029),vec3f(.033,.117,.13),step(.096,pane));\r
  let plank=wood*(.38+.89*ribs+.22*grit);\r
  let stud=(1.0-smoothstep(.014,.034+frame*.32,abs(fract(y/.29)-.5)*.29))*\r
    (1.0-smoothstep(.01,.04+frame*.3,abs(px-.47)));\r
  let doorCol=mix(plank,gold,stud*.87);\r
  let mullion=1.0-smoothstep(.012,.033+frame*.38,min(px,abs(y-1.91)));\r
  let lattice=1.0-smoothstep(.01,.026+frame*.19,abs(fract((y+centre)*5.0)-.5)*.2);\r
  let cutout=select(0.0,lattice*smoothstep(1.93,2.16,y),archTop);\r
  let frameCol=select(vec3f(.076,.061,.051),stone,arch);\r
  let screen=mix(glass,frameCol,max(mullion,cutout)*.82);\r
  tone=mix(tone,select(screen,doorCol,door&&!shop),show*win);\r
  let cornice=1.0-smoothstep(.033,.082+frame,abs(below-.62));\r
  tone=mix(tone,mix(tone*.4,gold,.49),.64*cornice*hide);\r
  if (high) {\r
    let beam=(1.0-smoothstep(.08,.125+frame,abs(y-top-.13)))*step(px,w+.27);\r
    tone=mix(tone,vec3f(.139,.066,.031)*(1.0+.28*grit),show*beam);\r
  }\r
  let light=show*win*(1.0-max(mullion,cutout))*v.tint.w*step(.36,pane)*F.cloud.w;\r
  return vec4f(tone, light * (.25 + .6*pane));\r
}\r
@fragment fn fs(v: V, @builtin(front_facing) front: bool) -> @location(0) vec4f {\r
  var n = normalize(v.n);\r
  let view = normalize(F.cam - v.w);\r
  if (v.kind == 1.0 && dot(n, view) < 0.0) { n = -n; }\r
  var alb = v.col.rgb * v.tint.rgb;\r
  if (v.kind==3.0 && v.col.a<.98) { alb=v.col.rgb; }\r
  let l = groundL(v.w.xz);\r
  let grit = textureSampleLevel(nA, sRep, v.w / 5.0, 0.0).w;\r
  if (v.kind==1.0) {\r
    let dist=distance(v.w,F.cam);\r
    let close=1.0-smoothstep(73.0,308.0,dist);\r
    let weight=v.col.a;\r
    let fringe=weight>.31 && weight<.65;\r
    let frond=weight>.716;\r
    if (close>0.0 && (fringe||frond)) {\r
      let p=v.local;\r
      let bunch=textureSampleLevel(nA,sRep,p/3.47,0.0);\r
      let leaf=textureSampleLevel(nA,sRep,(p+vec3f(.07)*bunch.xyz)/.61,0.0);\r
      let facing=clamp(dot(n,view),0.0,1.0);\r
      let edge=smoothstep(.0,.6,facing);\r
      let coarse=bunch.w*.61 + leaf.w*.58;\r
      let cut=select(.095+.22*(1.0-edge),.33,weight>.54);\r
      let holes=coarse+cut;\r
      let radial=length(p.xz);\r
      let slits=sin(47.0*(radial-.22*p.y)+leaf.w*1.73);\r
      let flutter=select(holes-.276,slits*.52+.33*leaf.w-.29,frond);\r
      if (flutter>1.0-close) {discard;}\r
      let light=.88+.82*leaf.w+.48*bunch.w+.26*n.y;\r
      alb*=mix(1.0,clamp(light,.27,1.69),close);\r
      let delta=leaf.xyz*.36+bunch.xyz*.31;\r
      n=normalize(n+(delta-n*dot(delta,n))*close);\r
    } else if (close>0.0 && !fringe && !frond) {\r
      let bark=textureSampleLevel(nA,sRep,v.local*vec3f(1.76,.42,1.76),0.0);\r
      alb*=1.0+.83*bark.w*close;\r
      if (v.roof>1.0 && weight<.3) {\r
        let scar=fract(v.local.y*4.8+sin(8.0*atan2(v.local.z,v.local.x))*.16+.23*bark.w);\r
        let ridge=.23*smoothstep(.12,.62,scar)-.389*smoothstep(.71,.95,scar);\r
        alb*=1.0+ridge*(1.0-smoothstep(27.0,91.0,dist));\r
      }\r
    }\r
  }\r
  var emission = vec3f(0.0);\r
  if (v.kind == 6.0) {\r
    let face = facade(v,n,grit);\r
    alb = face.rgb;\r
    if (v.col.a>.605 && v.col.a<.66) {\r
      let slab=select(vec2f(dot(v.w.xz,vec2f(n.z,-n.x)),v.w.y),v.w.xz,n.y>.82)*vec2f(1.42,2.52);\r
      let tile=slab+vec2f(.5*floor(slab.y),0.0);\r
      let sep=abs(fract(tile)-.5);\r
      let gap=min((.5-sep.x)*.704,(.5-sep.y)*.397);\r
      let foot=distance(F.cam,v.w)/F.res.y;\r
      let joint=1.0-smoothstep(.004,.014+foot*.71,gap);\r
      alb*=1.0+(.21*(hash21(floor(tile))-.5)-.54*joint)*(1.0-smoothstep(.006,.046,foot));\r
    }\r
    emission = face.a * vec3f(1.0,.58,.24);\r
    if (v.col.a > .67 && v.col.a < .8) { emission += vec3f(1.0,.61,.27) * v.tint.a * F.cloud.w * 1.7; }\r
  }\r
  if (v.kind == 2.0 || v.kind == 6.0) {\r
    alb *= 0.93 + 0.18 * grit;\r
    if (v.roof > 0.01 && n.y > 0.72) {\r
      let wear = textureSampleLevel(nA, sRep, v.w / 16.0, 0.0).w;\r
      let peeled = smoothstep(0.54, 0.58, v.roof + 0.75 * wear + 0.43 * grit);\r
      alb = mix(alb, vec3f(0.12, 0.066, 0.034) * (1.0 + 0.42 * grit), peeled);\r
    }\r
  }\r
  if (n.y > .08 && v.kind != 4.0) {\r
    let depth = snowAt(v.w.xz).x;\r
    let ledge = select(smoothstep(.38,.93,n.y),.78*smoothstep(.07,.66,n.y),v.kind==1.0);\r
    let coat = smoothstep(.0008, .016, depth * (.86+.63*grit)) * ledge;\r
    alb = mix(alb,vec3f(.79,.84,.92) * (.97+.16*grit),coat);\r
  }\r
  // Concrete shows the lifts in which it was poured.\r
  if (v.kind == 5.0) { alb *= (0.80 + 0.35 * grit) * mix(0.72, 1.0, smoothstep(0.0, 0.05, abs(fract(v.w.y / 1.5) - 0.5))); }\r
  let sh = l.z * sunReach(v.w) * objectShadow(v.w + n * 0.12);\r
  let gz = groundZ(v.w.xz);\r
  let ao = mix(0.55, 1.0, smoothstep(0.0, 2.2, v.w.y - gz)) * mix(l.w, 1.0, 0.4);\r
  var c = alb * lit(n, v.w, sh, ao) + emission;\r
  if (v.kind == 1.0) { c += alb * F.sunCol * max(dot(-n, F.sun), 0.0) * sh * 0.45; }\r
  if (v.kind == 3.0) {\r
    let rubber=abs(v.col.a-.83)<.017;\r
    let glass=abs(v.col.a-.92)<.018;\r
    let chrome=abs(v.col.a-.87)<.018;\r
    let glint=pow(1.0-clamp(dot(n,view),0.0,1.0),4.0);\r
    let reflectance=select(.041+.14*glint,.144+.37*glint,glass||chrome);\r
    let polish=select(.284,.174,glass||chrome);\r
    let mirrored=reflect(-view,n);\r
    let env=skyColor(mirrored,&F)*(.25+.75*smoothstep(-.2,.45,mirrored.y));\r
    let shine=F.sunCol*sh*ggx(n,view,F.sun,polish,.064)+env*reflectance;\r
    c+=shine*select(1.0,.08,rubber);\r
  }\r
  if (v.kind == 3.0 && v.col.a < .8) {\r
    // Encode headlights, rear lamps and alternating beacons in the fixture material.\r
    let head = select(.62,3.8,v.col.a < .23);\r
    let beacon = select(.056,5.5,sin(F.time*12.0)*select(1.0,-1.0,v.col.a > .49) > .0);\r
    let poor=smoothstep(.014,.31,F.rainHere+F.freeze.w+F.freeze.x*.044);\r
    let lamps=select(0.0,max(v.tint.w,.39*poor),v.tint.w>0.0);\r
    c += v.col.rgb * select(head * lamps, beacon * v.roof, v.col.a > .3);\r
  }\r
  if ((v.kind == 7.0 || v.kind==8.0) && v.col.a < .5) { c += v.col.rgb * v.tint.w * 5.4; }\r
  // Windows glow after dark. tint.a is the share of power that still works.\r
  if (v.kind == 2.0 && v.col.a < 0.5) { c = mix(c, vec3f(1.0, 0.62, 0.26) * 1.1, v.tint.a * F.cloud.w); }\r
  if (v.kind == 4.0) { c += v.tint.rgb * v.tint.a; }\r
  return vec4f(fogged(c, v.w, &F), 1.0);\r
}\r
`,C=`@group(1) @binding(0) var tScene: texture_2d<f32>;\r
@group(1) @binding(1) var tDepth: texture_depth_2d;\r
@group(1) @binding(2) var tCloud: texture_2d<f32>;\r
\r
struct V { @builtin(position) pos: vec4f, @location(0) uv: vec2f }\r
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {\r
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));\r
  var o: V; o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0); o.uv = vec2f(p.x, 1.0 - p.y); return o;\r
}\r
fn ray(uv: vec2f) -> vec3f {\r
  let a = F.ivp * vec4f(uv * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), 0.0001, 1.0);\r
  return normalize(a.xyz / a.w - F.cam);\r
}\r
// Copies the land and puts the sky behind it.\r
@fragment fn back(v: V) -> @location(0) vec4f {\r
  let px = vec2i(v.pos.xy);\r
  if (textureLoad(tDepth, px, 0) > 0.0) { return vec4f(textureLoad(tScene, px, 0).rgb, 1.0); }\r
  let d = ray(v.uv);\r
  // Only the glow from beyond the marched haze. The cloud pass adds the nearer part, with its shade.\r
  let reach = select(hazeSpan(d, 42000.0, &F).y, 174000.0, phOn());\r
  var c = skyRadiance(d) + sunGlow(d, &F) * hazeT(d, reach, &F);\r
  let s = dot(d, F.sun);\r
  c += F.sunCol * 40.0 * smoothstep(0.999978, 0.999994, s) * select(1.0 - F.overcast, 1.0, phOn());\r
  let night = F.cloud.w;\r
  if (night > 0.0 && d.y > 0.0) {\r
    let q = d.xz / (d.y + 0.35) * 190.0; let h = hash21(floor(q));\r
    let m = length(fract(q) - 0.5);\r
    c += vec3f(0.5, 0.55, 0.65) * night * step(0.985, h) * smoothstep(0.35, 0.0, m) * fract(h * 917.0) * (1.0 - F.overcast);\r
  }\r
  return vec4f(c, 1.0);\r
}\r
\r
struct CloudOut { @location(0) c: vec4f, @location(1) motion: vec4f }\r
@fragment fn clouds(v: V) -> CloudOut {\r
  var o: CloudOut; o.c = vec4f(0.0, 0.0, 0.0, 1.0);\r
  let d = ray(v.uv);\r
  let px = vec2i(v.uv * F.res); let dz = textureLoad(tDepth, clamp(px, vec2i(0), vec2i(F.res) - 1), 0);\r
  let cyclone=F.cyclone.w>10.0;\r
  var far = select(42000.0,148000.0,cyclone);\r
  if (dz > 0.0) {\r
    let q = F.ivp * vec4f(v.uv * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), dz, 1.0);\r
    far = distance(q.xyz / q.w, F.cam);\r
  }\r
  o.motion = vec4f(far * 0.001, 0.0, 0.0, 0.0);\r
  let channel = hash21(floor(v.pos.xy));\r
  let jit = fract(channel + 0.618033989 * F.history.x);\r
  var col = vec3f(0.0); var tr = 1.0;\r
  if (phOn()) {\r
    let m = phMarch(d, select(far, 1e9, dz <= 0.0), jit);\r
    col = m.colour.rgb; tr = m.colour.a; o.motion = m.motion;\r
  } else {\r
    let skyT = F.zen * 0.9 + F.hor * 0.35; let skyB = F.hor * 0.30;\r
    let yb = F.cloud.x; let yt = F.cloud.y;\r
\r
    // Below the cloud base: haze lit by the sun where the clouds and the mountains let it through, and rain shafts.\r
    let sky = dz <= 0.0;\r
    let glow = sunGlow(d, &F);\r
    let span = hazeSpan(d, far, &F);\r
    // Haze between an eye above the cloud base and the base: no shade is known there.\r
    var hc = glow * (1.0 - hazeT(d, span.x, &F)); var htr = 1.0;\r
    if (span.y > span.x) {\r
      // Steps grow with distance: near shade is sharp, far shade is wide. Each step adds its exact share of the haze.\r
      let n = 48; var tp = span.x; var Tp = hazeT(d, tp, &F);\r
      for (var i = 1; i <= n; i++) {\r
        let u = f32(i) / f32(n); let tn = span.x + (span.y - span.x) * u * u; let dt = tn - tp;\r
        let p = F.cam + d * mix(tp, tn, jit);\r
        let Tn = hazeT(d, tn, &F);\r
        let vis = sunReach(p) * terrainSun(p);\r
        hc += htr * glow * (Tp - Tn) * vis;\r
        var r = systemRain(F.sys, p.xz, F.simTime);\r
        for (var k = 0; k < 6; k++) { r += stormRain(F.storms[k], p.xz, F.simTime); }\r
        if (r > 0.0) {\r
          let streak = 0.55 + 0.9 * textureSampleLevel(nC, sRep, vec3f(p.x, p.y * 0.07 + F.time * 22.0, p.z) / 900.0, 0.0).w;\r
          // Optical depth grows with rain rate: through 100 mm/h, the eye sees about 3 km. Real heavy rain is thicker,\r
          // but the valley must stay in view.\r
          let a = 1.0 - exp(-pow(r * 3.6e6 / 100.0, 0.65) * streak * dt * 0.001);\r
          let light = F.hor * 0.42 + F.sunCol * 0.02 * vis + vec3f(0.6, 0.7, 0.9) * F.flash.w * 0.25 * exp(-distance(p.xz, F.flash.xy) / 1500.0);\r
          hc += htr * a * light; htr *= 1.0 - a;\r
        }\r
        tp = tn; Tp = Tn;\r
      }\r
    }\r
    // Haze past the march in front of the land is above the cloud base. For the sky, the back pass has it.\r
    if (!sky) { hc += htr * glow * (hazeT(d, span.y, &F) - hazeT(d, far, &F)); }\r
\r
    var cc = vec3f(0.0); var ctr = 1.0;\r
    var t0 = 0.0; var t1 = 0.0;\r
    if (F.cam.y < yb) { if (d.y > 0.004) { t0 = (yb - F.cam.y) / d.y; t1 = (yt - F.cam.y) / d.y; } }\r
    else if (d.y > 0.0) { t1 = (yt - F.cam.y) / d.y; }\r
    else {\r
      t1 = (yb - F.cam.y) / min(d.y, -1e-4);\r
      t0 = max(0.0, (yt - F.cam.y) / min(d.y, -1e-4));\r
    }\r
    t1 = min(t1, min(far, t0 + select(16000.0,126000.0,cyclone)));\r
    if (t0 < select(38000.0,138000.0,cyclone) && t1 > t0) {\r
      let mu = dot(d, F.sun);\r
      let lit = F.sunCol * step(0.0, F.sun.y + 0.05);\r
      // Light from the sunlit desert below warms the cloud bases.\r
      let ground = F.sunCol * max(F.sun.y, 0.0) * vec3f(0.40, 0.31, 0.22) * 0.3;\r
      var weighted = 0.0; var norm = 0.0;\r
      var ct = vec3f(0.0); var ta = 1.0; var lastL = vec3f(0.0);\r
      // Coarse steps cross clear air. Inside cloud the steps are four times finer. Both grow with distance.\r
      var t = t0 + jit * clamp(t0 * 0.016, 80.0, 640.0); var inside = 0;\r
      for (var i = 0; i < 180; i++) {\r
        if (t >= t1 || ta < 0.01) { break; }\r
        let fine = select(clamp(t*.004,20.0,160.0),clamp(t*.0064+72.0,72.0,436.0),cyclone);\r
        let p = F.cam + d * t;\r
        if (inside == 0) {\r
          // The cheap density covers the full one, so an empty probe is empty.\r
          if (cloudAt(p, true) <= 0.0) { t += fine * 4.0; continue; }\r
          inside = 8; t = max(t - fine * 3.0, t0); continue;\r
        }\r
        let s = cloudAt(p, false);\r
        if (s <= 0.0) { inside -= 1; t += fine; continue; }\r
        inside = 8;\r
        // Light: a short march over 2.2 km for the nearby cloud, the cloud map for the rest of the way up.\r
        var od = 0.0; var ls = 40.0;\r
        for (var j = 0; j < 5; j++) { od += cloudAt(p + F.sun * ls * 1.5, true) * ls; ls *= 2.4; }\r
        // A low sun crosses the cumulus layer over many km between two heights of the map, and the guess between\r
        // them gives bands. So below a sun height of 15 degrees, point samples out to 14 km take over from the\r
        // lower part of the map. They also catch the foot of a storm tower. Past the map, the samples take over\r
        // from all of it. Near its edge the two blend, as in sunReach().\r
        let far1 = p + F.sun * 2250.0; let c = cmapAt(far1);\r
        let low = 1.0 - smoothstep(0.18, 0.26, F.sun.y); let edge = smoothstep(0.85, 1.0, c.z);\r
        var s0 = 0.0; var sx = 0.0; var inMap = 0.0;\r
        if (edge > 0.0 || low > 0.0) { s0 = cloudAt(p + F.sun * 3200.0, true) * 1950.0; }\r
        if (low > 0.0) {\r
          sx = cloudAt(p + F.sun * 5400.0, true) * 2400.0 + cloudAt(p + F.sun * 8300.0, true) * 3400.0\r
             + cloudAt(p + F.sun * 12200.0, true) * 4400.0;\r
        }\r
        if (edge < 1.0) { let m = cloudODParts(far1, c); inMap = m.x * (1.0 - low) + m.y + low * (s0 + sx); }\r
        od += mix(inMap, s0 + low * sx, edge);\r
        // Multiple scattering in octaves: each order is weaker, less shaded and less forward. Higher orders need depth to build up.\r
        var sunL = 0.0; var ka = 1.0; var kb = 1.0; var kc = 1.0;\r
        let build = 1.0 - exp(-(od + s * 150.0) * 1.5);\r
        for (var k = 0; k < 3; k++) {\r
          sunL += kb * mix(hg(mu, 0.8 * kc), hg(mu, -0.25 * kc), 0.3) * exp(-od * ka) * select(build, 1.0, k == 0);\r
          ka *= 0.35; kb *= 0.6; kc *= 0.5;\r
        }\r
        let y = (p.y - yb) / (yt - yb);\r
        let amb = mix(skyB + ground, skyT, smoothstep(0.0, 0.7, y)) * 0.75 * (0.55 + 0.45 * exp(-s * 250.0));\r
        let fl = vec3f(0.8, 0.88, 1.0) * F.flash.w * 1.6 * exp(-distance(p, vec3f(F.flash.x, yb + 600.0, F.flash.y)) / 900.0);\r
        let a = 1.0 - exp(-s * fine);\r
        let direct = cloudLightAt(p,lit);\r
        let backlight = pow(max(0.0,mu),9.0)*exp(-od*0.92)*smoothstep(0.0001,0.0025,s);\r
        let open_ = exp(-od*0.16);\r
        let light = direct * (sunL * (4.52 + 2.63 * open_) + 0.32 * backlight);\r
        lastL = light + amb * mix(vec3f(0.41,0.54,0.76),vec3f(1.0),open_) + fl;\r
        weighted += ta*a*t; norm += ta*a;\r
        ct += ta * a * lastL; ta *= 1.0 - a;\r
        t += fine;\r
      }\r
      // The march stops at 1 % light. The rest is taken as more of the same cloud, so the sun disc cannot show through.\r
      if (ta < 0.01) { ct += ta * lastL; ta = 0.0; }\r
      // Far cloud fades into the sky. The sun glow there comes with the haze, so only the sky colour is mixed in.\r
      let reach = weighted / max(0.00001,norm);\r
      if (norm>0.01) { o.motion=vec4f(reach*0.001,F.advection.z,0.0,F.advection.w); }\r
      let haze = exp(-reach / select(29000.0,84500.0,cyclone));\r
      cc = ct * haze + skyBase(d, &F) * (1.0 - haze) * (1.0 - ta); ctr = ta;\r
    }\r
    // Front to back: from above the base, the clouds come first.\r
    col = hc + htr * cc; tr = htr * ctr;\r
    if (F.cam.y > yb) { col = cc + ctr * hc; }\r
  }\r
  // Spray and mist over fast, broken water: a few metres high, densest at the water. Only the square has a foam map.\r
  var mc = vec3f(0.0); var mt = 1.0;\r
  if (dz > 0.0) {\r
    let sl = min(far, clamp(7.0 / max(-d.y, 0.02), 12.0, 320.0));\r
    let m = 10; let ds = sl / f32(m);\r
    let ph = 0.5 + 1.5 * pow(max(dot(d, F.sun), 0.0), 6.0);\r
    for (var i = 0; i < m; i++) {\r
      let p = F.cam + d * (far - sl + (f32(i) + jit) * ds);\r
      let uv = p.xz / F.size;\r
      if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { continue; }\r
      let w = textureSampleLevel(tW, sMir, uv, 0.0); let f = textureSampleLevel(tF, sMir, uv, 0.0);\r
      let s = f.x * smoothstep(1.5, 5.0, length(w.zw)) * smoothstep(0.05, 0.4, w.y) * exp(-max(p.y - w.x, 0.0) / 2.2) * 0.06;\r
      if (s <= 1e-5) { continue; }\r
      let a = 1.0 - exp(-s * ds);\r
      let light = F.sunCol * textureSampleLevel(tL,sMir,uv,0.0).z * sunReach(p) * ph * 0.35 + (F.hor + F.zen) * 0.45;\r
      mc += mt * a * light; mt *= 1.0 - a;\r
    }\r
    // Seen through the haze in front of it, like the ground behind it.\r
    let hit = F.cam + d * far;\r
    mc = fogged(mc, hit, &F) - mt * fogged(vec3f(0.0), hit, &F);\r
  }\r
  o.c = vec4f(col + tr * mc, tr * mt);\r
  return o;\r
}\r
\r
// Depth-aware upsampling keeps the ridgeline sharp against the clouds.\r
@fragment fn over(v: V) -> @location(0) vec4f {\r
  let px = vec2i(v.pos.xy); var c = textureLoad(tScene, px, 0).rgb;\r
  let ts = vec2f(textureDimensions(tCloud)); var s = vec4f(0.0); var w = 0.0;\r
  let dz = textureLoad(tDepth, px, 0);\r
  let x = v.uv * ts - 0.5;\r
  for (var j = -1; j <= 2; j++) { for (var i = -1; i <= 2; i++) {\r
    let q = vec2i(floor(x)) + vec2i(i, j); let qc = clamp(q, vec2i(0), vec2i(ts) - 1);\r
    let dq = textureLoad(tDepth, clamp(vec2i((vec2f(qc) + 0.5) / ts * F.res), vec2i(0), vec2i(F.res) - 1), 0);\r
    // A smooth bump over distance: a flat box would give each 2 x 2 block of pixels the same value.\r
    let e = max(1.0 - (vec2f(q) - x) * (vec2f(q) - x) * 0.49, vec2f(0.0));\r
    // Reversed depth is about 1 / distance, so a ratio compares distances.\r
    let k = (exp(-abs(log((dq + 1e-6) / (dz + 1e-6))) * 3.0) + 1e-4) * e.x * e.x * e.y * e.y;\r
    s += textureLoad(tCloud, qc, 0) * k; w += k;\r
  } }\r
  s /= w;\r
  c = c * s.a + s.rgb;\r
  return vec4f(c, 1.0);\r
}\r
`,w=`// Spherical single scattering. Kilometres along a refracted-looking horizon, with separate
// molecular, aerosol and ozone profiles. The local shafts and airborne dust are integrated later.
const RAYLEIGH = vec3f(0.005802, 0.013558, 0.033100);
const OZONE = vec3f(0.000650, 0.001881, 0.000085);
const EARTH = 6371.0;
// Direct light at the sample altitude. The high anvil can still see a low sun
// after the ground is in shadow. The thin air above it scatters less blue away.
fn cloudLightAt(p:vec3f, direct:vec3f) -> vec3f {
  let sunY=F.history.w;
  if (sunY >= 0.29 || sunY <= -0.095) { return direct; }
  let h=max(0.0,p.y-F.region.w);
  let up=sunY + dot(p.xz-F.cam.xz,F.solar.xz)/6371000.0;
  let dip=sqrt(h/3185500.0);
  let disc=smoothstep(-0.009,0.009,up+dip);
  let ray=exp(-h/8300.0);
  let aerosol=exp(-h/1850.0);
  let mass=1.0 / max(0.022,up+0.052+dip*0.25);
  let high=3.4 * vec3f(1.0,0.955,0.87) * exp(-mass*(ray*vec3f(0.043,0.112,0.264)+aerosol*0.055)) * disc;
  let weight=smoothstep(-0.095,-0.057,sunY)*(1.0-smoothstep(0.14,0.29,sunY));
  return mix(direct,high,weight*smoothstep(0.0,2200.0,h));
}

fn skyRadiance(d: vec3f) -> vec3f {
  let h0 = max(0.0, (F.cam.y - F.region.w) * 0.001);
  let r0 = EARTH + h0;
  let sunY = F.history.w;
  let elevation = F.solar.y;
  let sight = max(d.y, -sqrt(max(0.0, 2.0 * h0 / EARTH)) + 0.0003);
  let projection = r0 * sight;
  let stop = sqrt(projection * projection + (70.0 - h0) * (2.0 * EARTH + h0 + 70.0)) - projection;
  let mu = clamp(dot(F.solar.xyz, d), -1.0, 1.0);
  let phase = 0.0596831 * (1.0 + mu * mu);
  let mie = 0.0105 + 0.000002 * min(F.weather.w, 600.0);
  var colour = vec3f(0.0);
  var viewDepth = vec3f(0.0);
  var previous = 0.0;
  for (var i = 1; i <= 12; i++) {
    let u = f32(i) / 12.0;
    let distance = stop * u * u;
    let ds = distance - previous;
    let t = previous + 0.5 * ds; previous = distance;
    let altitude = max(0.0, h0 + sight * t + (1.0 - sight * sight) * t * t / (2.0 * r0));
    let air = exp(-altitude / 8.0);
    let haze = exp(-altitude / 1.4);
    let ozone = max(0.0, 1.0 - abs(altitude - 25.0) / 15.0);
    let r = RAYLEIGH * air;
    let m = mie * haze;
    let sampleDepth = (r + m + OZONE * ozone) * ds;
    let cosine = elevation + t * (mu - elevation * sight) / r0;
    let dip = sqrt(2.0 * altitude / EARTH);
    let day = smoothstep(-0.009, 0.009, cosine + dip);
    let tangent = max(cosine, 0.0);
    let airMass = 1.0 / sqrt(tangent * tangent + 0.00081);
    let sunDepth = (r * 8.0 + m * 1.4 + OZONE * 14.0 * (1.0 - smoothstep(13.0, 36.0, altitude))) * airMass;
    let light = exp(-sunDepth - viewDepth - 0.5 * sampleDepth) * day;
    colour += light * (r * phase + m * 0.69 * hg(mu, 0.74)) * ds;
    viewDepth += sampleDepth;
  }
  let intensity = vec3f(21.0, 20.4, 20.0);
  let moon = (1.0 - smoothstep(-0.19, -0.061, sunY)) * vec3f(0.008, 0.012, 0.026);
  let moonlight = moon * (0.43 + 0.60 * hg(clamp(dot(F.sun, d), -1.0, 1.0), 0.72));
  let tw = 1.0 - smoothstep(-0.085, 0.018, sunY);
  let bounce = mix(F.hor, F.zen, sqrt(max(d.y, 0.0))) * (0.15 + 0.54 * tw);
  return colour * intensity + (bounce + moonlight) * exp(-h0 * 0.115);
}

// Join the planet to the horizon by horizontal distance. A vertical look
// down from above the cyclone still crosses just one atmospheric column.
fn distantAir(c:vec3f,p:vec3f,view:vec3f) -> vec3f {
  let range=distance(p.xz,F.cam.xz);
  let fog=fogged(c,p,&F);
  if (range<28000.0) {return fog;}
  let sky=skyRadiance(-view);
  let air=mix(fog,mix(sky,c,hazeT(-view,distance(F.cam,p),&F)),smoothstep(28000.0,96000.0,range));
  return mix(air,sky,smoothstep(68000.0,190000.0,range));
}
`,T=`// Condensation beneath rotating updrafts and at the leading edge of spreading cold air.
// Each envelope lives in world space. The volume march and terrain depth handle occlusion.
fn turnBase(x: vec2f, angle: f32) -> vec2f {
  let s = sin(angle); let c = cos(angle);
  return vec2f(c * x.x - s * x.y, s * x.x + c * x.y);
}

fn inCore(p:vec3f,v:Circulation)->bool {
  let d=p-v.centre.xyz;
  return d.y>=-110.0 && d.y<v.funnel.x+1250.0 && dot(d.xz,d.xz)<5.76e6;
}
fn nearFunnel(p:vec3f)->bool {
  for (var i=0;i<i32(F.marine.w);i++) {
    if (inCore(p,F.spin[i])) {return true;}
  }
  return false;
}

// Optical density in three media. A dark condensation tube can lift highly
// reflective salt spray underneath a shaded base. Dust absorbs far more light.
fn spiral(p: vec3f,v:Circulation,sea:f32) -> vec3f {
  let pos = p - v.centre.xyz;
  let h = pos.y / max(v.funnel.x, 400.0);
  let z = saturate(h);
  let direction = sign(v.funnel.z);
  let time = max(0.0, F.simTime - v.funnel.w);
  let angle = direction * time * 0.024;
  let spin = direction * time * 0.085;
  let lean = F.box3.zw * (19.0 * z) + vec2f(154.0 * sin(z * 3.4 + 0.36 * angle), 127.0 * sin(z * 5.6)) * z;
  let axis = pos.xz - lean;
  let r = length(axis);
  let swirl = turnBase(axis, spin + 3.71*z
    - direction * (r * .0042 + .61 * sin(h * 5.0)));
  let n = textureSampleLevel(nC, sRep, vec3f(swirl.x, pos.y * 0.56 - time * 3.5, swirl.y) / 1340.0, 0.0);
  let small = textureSampleLevel(nC, sRep, vec3f(swirl.x, pos.y * 0.42 - time * 7.2, swirl.y) / 385.0, 0.0);
  let tendril = dot(n.yzw - 0.48, vec3f(0.47, 0.29, 0.24)) + 0.45 * (small.y - 0.5);
  let ridge = 0.5 + 0.5 * sin(7.0 * atan2(swirl.x, swirl.y + 0.0001) + h * 18.0 + tendril * 5.0);
  let extent = smoothstep(1.0 - v.funnel.y - 0.12, 1.0 - v.funnel.y + 0.054, h + tendril * 0.1);
  let radius = v.centre.w * (0.45 + 0.65 * z + 2.05 * pow(z, 3.4)) * (0.90 + 0.18 * ridge + n.x * 0.17);
  let filament = textureSampleLevel(nC,sRep,vec3f(swirl.x,pos.y*.51-time*5.3,swirl.y)/158.0,0.0);
  let bands = smoothstep(.24,.78,.55*filament.y + .45*small.w + .34*(ridge-.5));
  let skin = 1.0 - smoothstep(.61,1.14,r/radius - tendril*1.48 + .32*(.45-bands));
  let tube = skin * extent * (1.0 - smoothstep(0.96, 1.42, h));
  // A broad rotating lowering connects the narrow funnel to its parent cloud.
  // The outer scud turns more slowly. Using the tube's angular rate across
  // the whole cloud stretches its edge into long, smooth ribbons.
  let outer=turnBase(pos.xz-lean*z,angle*.58-direction*.00087*r);
  let scud=vec3f(outer.x,pos.y*1.57-time*2.94,outer.y);
  let churn=textureSampleLevel(nC,sRep,scud/2270.0,0.0);
  let curl=textureSampleLevel(nC,sRep,(scud+(churn.xyz-.5)*141.0)/715.0,0.0);
  let shreds=textureSampleLevel(nC,sRep,(scud+(curl.xyz-.5)*62.0)/268.0,0.0);
  let rough=.37*churn.y+.27*churn.w+.21*curl.y+.10*curl.w+.05*shreds.y-.479;
  let ceiling=v.funnel.x-223.0+.00016*r*r-1190.0*rough;
  let churning=smoothstep(-.139,.13,rough+.13*(shreds.w-.5));
  let cap=smoothstep(-62.0,103.0,pos.y-ceiling)*
    (1.0-smoothstep(378.0,1130.0,r-810.0*rough-185.0*curl.y));
  let base = cap * (0.16 + 1.47 * churning) * (1.0 - smoothstep(210.0, 890.0, pos.y - v.funnel.x));
  let damp = smoothstep(-88.0, 17.0, pos.y);
  let skirts = .0051*exp(-2.4*abs(r/radius-1.32))*ridge*extent*bands*(1.0-smoothstep(.62,1.13,h));
  let alive = smoothstep(.01,.35,v.funnel.y);
  let condensed = alive*(.029*tube*(.21+.43*ridge+.76*bands+.51*n.w)+.0037*base+skirts);
  var spray=0.0;
  var dust=0.0;
  let touch=smoothstep(.69,.995,v.funnel.y)*smoothstep(8.0,28.0,abs(v.funnel.z));
  if (touch>.001 && pos.y<500.0 && r<v.centre.w*5.0) {
    let height=max(pos.y,0.0);
    let width=max(18.0,v.centre.w);
    let radial=r/width;
    let baseNoise=turnBase(axis,spin-direction*radial*1.33+.0082*height);
    let sprayP=vec3f(baseNoise.x,pos.y*.79-time*8.7,baseNoise.y);
    let roll=textureSampleLevel(nC,sRep,sprayP/355.0,0.0);
    let gust=textureSampleLevel(nC,sRep,(sprayP+(roll.xyz-.5)*42.0)/90.0,0.0);
    let wisps=(.38*roll.y+.32*small.y+.22*gust.y+.08*gust.w-.49);
    let stream=smoothstep(-.067,.128,wisps+.064*(ridge-.5));
    let spiralSkirt=exp(-height/102.0)*(1.0-smoothstep(.68,3.63,radial-3.4*wisps));
    let clods=smoothstep(-.12,.15,.64*(small.y-.5)+.36*(churn.y-.5)+wisps);
    dust=touch*damp*spiralSkirt*(.0006+.016*clods+.011*stream)*(1.0-sea);
    // A spray ring spreads out along the water while a narrower rotating
    // column draws filaments up its inner wall.
    let lip=1.04+.87*exp(-height/15.0)+.21*ridge;
    let wall=1.0-smoothstep(.17,1.23,abs(radial-lip)-2.61*wisps);
    let froth=exp(-height/14.0)*(1.0-smoothstep(1.02,3.86,radial-3.21*wisps));
    let bandsUp=exp(-height/(46.0+78.0*stream))*wall*wall;
    spray=sea*touch*smoothstep(-9.0,0.0,pos.y)*(.029*froth+.012*bandsUp)*(.19+1.65*stream);
  }
  return vec3f(condensed,dust,spray);
}

fn funnelDensity(p:vec3f)->vec3f {
  var density=vec3f(0.0);
  for (var i=0;i<i32(F.marine.w);i++) {
    if (inCore(p,F.spin[i])) {density+=spiral(p,F.spin[i],F.marine[i]);}
  }
  return density;
}

fn lowStructure(p: vec3f, q: vec3f, wind: vec3f) -> vec3f {
  var result = vec3f(0.0);
  if (nearFunnel(p)) { result = funnelDensity(p); }
  if (q.y > 5400.0 || phLocal(q) < 0.02) { return result; }
  let uv = phUVW(q).xz;
  let info = textureSampleLevel(tBase, sEdge, uv, 0.0);
  let agl = q.y - info.x;
  if (agl < -150.0) { return result; }
  var ring = 0.0;
  var outward = vec2f(0.0);
  var cold = 0.0;
  if (F.burst.z > 0.0) {
    let d = p.xz - F.burst.xy;
    let r = length(d);
    let distance = r - 1.58 * F.burst.z;
    outward = d / max(r, 1.0);
    ring = exp(-distance * distance / 341000.0) * smoothstep(9.0, 31.0, F.burst.w);
    cold = clamp(distance / 730.0, -1.0, 1.0);
  }
  let line = max(ring, info.w);
  let rotation = abs(info.z);
  if (line < 0.055 && rotation < 0.08) { return result; }
  if (agl > 3570.0) { return result; }
  // Evaluate the layer in each column before filtering. Clear air has no base height.
  // Interpolating heights first would stretch condensation down to the ground at cloud edges.
  let heights = textureGather(1, tBase, sEdge, uv);
  let f = fract(uv * vec2f(textureDimensions(tBase)) - 0.5);
  let weights = vec4f(1.0 - f.x, f.x, f.x, 1.0 - f.x) * vec4f(f.y, f.y, 1.0 - f.y, 1.0 - f.y)
    * step(vec4f(0.5), heights);
  let attached = dot(weights, vec4f(1.0));
  let y = agl + 335.0 - clamp(heights - info.x, vec4f(680.0), vec4f(2890.0));
  let edge = agl - (705.0 - 158.0 * cold);
  if ((attached < 0.001 || all(abs(y) > vec4f(1020.0))) && (ring < 0.02 || abs(edge) > 730.0) && agl > 450.0) { return result; }
  // Roll about a horizontal axis along the gust front. Upwind scud rises into a smooth lip.
  let offset = outward * (255.0 * sin(edge * 0.004 - F.simTime * 0.012)) * ring;
  let shape = vec3f(p.xz + offset, agl * 1.85).xzy;
  let n = flowNoise(shape, vec3f(wind.x, 2.2, wind.z), 104.0, 4100.0);
  let fine = flowNoise(shape + (n.xyz - 0.5) * 235.0, wind, 68.0, 1180.0);
  let roll = 0.72 * n.y + 0.28 * fine.x;
  let ragged = 680.0 * (roll - 0.49) + 145.0 * (fine.z - 0.5);
  let lip = dot(weights, 1.0 - smoothstep(vec4f(75.0), vec4f(410.0), abs(y - ragged)));
  let collar = dot(weights, 1.0 - smoothstep(vec4f(70.0), vec4f(410.0), abs(y - 95.0 - ragged))) * rotation
    * smoothstep(0.29, 0.63, roll + 0.18 * (fine.z - 0.43));
  let lipCloud = lip * info.w * smoothstep(0.33, 0.61, roll + line * 0.065);
  var shelf = lipCloud * 0.0061;
  var dirt = 0.0;
  if (ring > 0.035 && agl < 1610.0) {
    // Cold air spreads radially. Its leading face lifts a broken arc of droplets.
    // Billows erode into smaller wisps as the top rolls back towards the shaft.
    let drift = wind * 0.42 + vec3f(outward.x, 0.34, outward.y) * (F.burst.w * 0.32);
    let eddy = flowNoise(shape + (fine.xyz - 0.5) * 97.0, drift, 47.0, 625.0);
    let fray = flowNoise(shape + (eddy.xyz - 0.5) * 55.0, drift, 28.0, 243.0);
    let cells = 0.45 * fine.y + 0.36 * eddy.y + 0.19 * eddy.z;
    let lace = (cells - 0.49) * 1.07 + (fray.y - 0.49) * 0.26 + (fray.z - 0.49) * 0.14;
    let y0 = edge + 62.0 - ragged * 0.81 + 110.0 * (fine.y - 0.52);
    let face = length(p.xz - F.burst.xy) - F.burst.z * 1.58 + y0 * 0.39 + 280.0 * (n.x - 0.52);
    let gap = length(vec2f(face / 828.0, y0 / 338.0));
    let cloud = (0.75 - gap) * 0.57 + 0.81 * (roll - 0.48) + lace + 0.11 * attached;
    let opacity = smoothstep(-0.06, 0.085, cloud) * smoothstep(0.055, 0.78, ring);
    shelf = max(shelf, opacity * (0.0058 + 0.0061 * smoothstep(0.0, 0.39, cloud)));
    // Sand stays close to the ground, with deeper plumes at the advancing edge.
    let driftHeight = max(48.0, 166.0 + 535.0 * (roll - 0.46) + 256.0 * lace);
    let sand = 1.0 - smoothstep(driftHeight * 0.35, driftHeight + 110.0, agl);
    dirt = ring * (0.15 + 0.85 * smoothstep(0.21, 0.73, eddy.x + lace * 0.48)) * sand * 0.0046;
  }
  return result + vec3f(shelf + collar * 0.0047, dirt, 0.0) * smoothstep(-110.0, 68.0, agl);
}

// Light the two charge layers and the channel between them. Dense water limits transmission.
fn flashLight(p: vec3f, ice: f32) -> vec3f {
  if (F.flash.w < 0.007) { return vec3f(0.0); }
  let a = F.discharge.xyz; let b = F.terminal.xyz;
  let delta = b - a;
  let fraction = clamp(dot(p - a, delta) / max(dot(delta, delta), 1.0), 0.0, F.lastEye.w);
  let spine = a + fraction * delta;
  let r = distance(spine, p);
  if (r > 10800.0) { return vec3f(0.0); }
  let top = length((p - a) * vec3f(0.68, 1.75, 0.68));
  let bottom = length((p - b) * vec3f(0.78, 1.36, 0.78));
  let pool = 2.9 * exp(-top / 1570.0) + (1.0 + 1.67 * F.discharge.w) * exp(-bottom / 1180.0);
  let local = 5.8 * exp(-r / 740.0) + 0.92 * exp(-r / 2450.0);
  let water = phPacked(phBox(mix(p, spine, 0.35))).x + phPacked(phBox(mix(p, spine, 0.7))).x;
  let trapped = exp(-0.00091 * r * min(2.0, water));
  let colour = mix(vec3f(0.64, 0.68, 1.0), vec3f(0.51, 0.76, 1.0), ice);
  return colour * F.flash.w * (pool + local) * (0.38 + 0.62 * trapped);
}
`,E=`// Alternative sky for days run by the rules. Use the same centre, radius,
// angular velocity and spiral phase as the prescribed wind and rain.
fn tropicalCloud(p:vec3f,cheap:bool) -> f32 {
  let delta=p.xz-F.cyclone.xy;
  let r=max(600.0,length(delta));
  let height=p.y-F.region.w;
  let strength=smoothstep(14.0,54.0,F.cyclone.w);
  if (height<180.0 || r>385000.0) {return 0.0;}
  let rr=r/F.rainbands.x;
  let angle=atan2(-delta.y,delta.x+.01)-.5*F.rainbands.y;
  let aloft=smoothstep(1000.0,14700.0,height);
  let ratio=r/(F.cyclone.z*(1.0+.36*aloft));
  let ringDist=ratio-1.0-.06*sin(angle*2.0+ratio)-.036*sin(angle*5.0-ratio);
  let spiral=2.0*angle+2.4*log(max(.08,rr))+aloft*.32;
  let arm=pow(.5+.5*cos(spiral),3.0);
  let band=pow(.5+.5*cos(spiral*2.0+.52*sin(angle*5.0)+2.9*log(max(.2,rr))),4.0);
  let core=exp(-pow(abs(ringDist)*3.83,2.0));
  let shield=exp(-r/137000.0);
  let vort=mix(.35,1.0,strength);
  let humid=(.54*shield+core*.91+.53*arm+.36*band)*(1.0-smoothstep(170000.0,382000.0,r));
  let theta=angle-.51*aloft;
  let w=vec2f(cos(theta),-sin(theta))*r;
  let jet=textureSampleLevel(nC,sRep,vec3f(w.x*.73,height*.39,w.y)/27800.0,0.0);
  let cloud=vec3f(w.x,height*1.13,w.y)+2150.0*(jet.xyz-.5);
  let lobe=textureSampleLevel(nC,sRep,cloud/8850.0,0.0);
  let small=textureSampleLevel(nC,sRep,cloud/3560.0,0.0);
  let fold=.37*jet.w+.41*lobe.y+.22*small.y-.48;
  let floorY=340.0+840.0*(1.0-min(humid,1.0))+1080.0*fold;
  let top=2450.0+vort*(6450.0*shield+5700.0*core+2470.0*arm+1350.0*band+7300.0*fold);
  let eye=smoothstep(-.41,-.17,ringDist+.19*fold);
  let depth=smoothstep(floorY-82.0,floorY+670.0,height)*(1.0-smoothstep(top-1300.0,top+310.0,height));
  let layer=mix(1.0,eye,smoothstep(22.0,39.0,F.cyclone.w));
  let form=layer*depth*smoothstep(.14,.74,humid*vort+1.62*fold);
  if (form<.008) {return 0.0;}
  var detail=0.0;
  if (!cheap) {
    let scud=textureSampleLevel(nC,sRep,(cloud+270.0*(small.xyz-.5))/1180.0,0.0);
    let wisps=textureSampleLevel(nC,sRep,cloud/573.0,0.0);
    detail=max(0.0,.65-.49*scud.y-.51*wisps.y)*.68;
  }
  return .011*max(0.0,form-detail*(1.0-form))*(1.0-.67*aloft)*smoothstep(10.0,24.0,F.cyclone.w);
}
`,D=`// Beyond the 144 km regional grid, sample the enclosing Oman volume.
// Its margin lies outside the map shown by the instruments.
@group(0) @binding(33) var country: texture_3d<f32>;
@group(0) @binding(34) var countryWind: texture_3d<f32>;
fn countryUVW(q: vec3f) -> vec3f {
  return vec3f((q.xz + F.box.xz - F.atlas.xy) * F.atlas.z, q.y/F.box2.x).xzy;
}
fn countryShare(q: vec3f) -> f32 {
  let p = abs(regionUV(q.xz+F.box.xz)-.5);
  return smoothstep(.39,.474,max(p.x,p.y)+.036*min(p.x,p.y));
}
fn skyPacked(q: vec3f) -> vec4f {
  let f=countryShare(q);
  if (f<=0.0) {return phPacked(q);}
  let v=textureSampleLevel(country,sEdge,countryUVW(q),0.0);
  if (f>=1.0) {return v;}
  return mix(phPacked(q),v,f);
}
fn skyVolume(q: vec3f) -> vec4f {
  let v=skyPacked(q);
  return vec4f(v.xy,exp2(v.zw)-1.0);
}
fn skyWind(q: vec3f) -> vec4f {
  let f=countryShare(q);
  if (f<=0.0) {return phWind(q);}
  let v=textureSampleLevel(countryWind,sEdge,countryUVW(q),0.0);
  if (f>=1.0) {return v;}
  return mix(phWind(q),v,f);
}
fn skyFade(q: vec3f) -> f32 {
  let edge=abs(countryUVW(q).xz-.5);
  return (1.0-smoothstep(.43,.487,max(edge.x,edge.y))) * (1.0-smoothstep(F.box2.x-550.0,F.box2.x,q.y));
}

// The 3-D water fields set the outline and cloud base. Noise below grid scale follows the
// resolved wind, including shear and uplift. Two overlapping time intervals avoid a visible reset.
struct Scatter { colour: vec4f, motion: vec4f }
fn phIce(p: vec3f, q: vec3f) -> f32 {
  let ice = smoothstep(F.box3.x, max(F.box3.x + 250.0, F.box3.y), p.y);
  let local = phLocal(q);
  if (local <= 0.0) { return ice; }
  return mix(ice, textureSampleLevel(tPhase, sEdge, phUVW(q), 0.0).w, local);
}
// Stretch the fine noise along a common shear axis. Changing direction per sample would
// shear the texture discontinuously many kilometres from the origin.
fn iceCoord(p: vec3f) -> vec3f {
  let wind = F.box3.zw + vec2f(0.15, 0.04);
  let axis = wind / max(1.0, length(wind));
  let xz = p.xz - axis * dot(axis, p.xz) * 0.68;
  return vec3f(xz.x, p.y * 1.85, xz.y);
}
fn flowNoise(p: vec3f, wind: vec3f, period: f32, scale: f32) -> vec4f {
  let phase = F.simTime / period;
  let a = fract(phase) - 0.5; let b = fract(phase + 0.5) - 0.5;
  let span = wind * period / scale;
  let v = textureSampleLevel(nC, sRep, p / scale - a * span, 0.0);
  let w = textureSampleLevel(nC, sRep, p / scale - b * span + vec3f(0.31, 0.7, 0.43), 0.0);
  return mix(v, w, smoothstep(0.0, 0.5, abs(a)));
}
// Follow the curved flow above the rainbands. Shear increases outwards
// in the ice outflow. Broad folds displace the smaller convective cells
// so the repeated 3D tiles do not line up on long satellite views.
fn cyclonePlume(p:vec3f,wind:vec3f) -> vec4f {
  let d=p.xz-F.cyclone.xy;
  let r=max(2400.0,length(d));
  let h=p.y-F.region.w;
  let high=smoothstep(5300.0,12900.0,h);
  let q=max(.235,r/F.rainbands.x);
  let anvil=high*(1.0-smoothstep(3.0,13.0,wind.y));
  let turn=F.rainbands.y-(1.05+2.04*anvil)*log(q)+.4*high;
  let uv=d*cos(turn)+vec2f(-d.y,d.x)*sin(turn);
  let jet=vec3f(uv.x,h*(.87+1.55*anvil),uv.y);
  let broad=textureSampleLevel(nC,sRep,jet/93000.0,0.0);
  let roll=jet+13400.0*(broad.xyz-.5);
  let mid=textureSampleLevel(nC,sRep,roll/35500.0,0.0);
  let streak=textureSampleLevel(nC,sRep,(roll+2260.0*(mid.xyz-.5))/13800.0,0.0);
  let bands=.5+.5*cos(2.0*(atan2(-d.y,d.x+.001)-F.rainbands.y)+7.0*log(q)+1.45*(mid.w-.5));
  let arc=mix(.5,bands,smoothstep(1.01,2.65,q));
  let cap=.92*(broad.w-.5)+.87*(mid.x-.5)+.54*(streak.w-.5)+.39*(arc-.5);
  let lift=1350.0+2890.0*high;
  let sweep=(mid.y-.47)*4200.0+(broad.w-.5)*6700.0;
  return vec4f(d/r*sweep+(streak.xz-.5)*1230.0,-cap*lift,cap).xzyw;
}

fn phCloud(p: vec3f, raw: f32, ice: f32, wind: vec3f, dist: f32, quality: i32) -> f32 {
  if (raw < 0.00065) { return 0.0; }
  let billow = smoothstep(0.3, 10.0, wind.y);
  let tower = (0.46 + 0.54 * billow) * (1.0 - ice * (0.7 - 0.7 * billow));
  let crown = smoothstep(6100.0, 12400.0, p.y - F.box.y) * billow;
  let flow = wind * vec3f(0.68, 0.5, 0.68);
  let system=smoothstep(16.0,31.0,F.cyclone.w);
  var plume=vec4f(0.0);
  if (system>0.0) { plume=cyclonePlume(p,wind)*system; }
  let canopy=system*smoothstep(4900.0,12500.0,p.y-F.region.w)*(1.0-.62*billow);
  let sheet=p+plume.xyz*.62;
  let broad=flowNoise(sheet,flow,154.0,6720.0+system*5150.0);
  let domes=flowNoise(sheet*vec3f(1.0,.87,1.0)+470.0*(broad.xyz-.5),flow,124.0,3560.0+system*2620.0);
  let lift = (0.64 * domes.y + 0.36 * broad.y - 0.49) * (1080.0 * tower + 1260.0 * crown);
  let stratus = ice * (1.0 - smoothstep(1.0, 12.0, wind.y)) * (1.0 - smoothstep(0.013, 0.14, raw));
  let curl = textureSampleLevel(nA, sRep, (p - vec3f(F.box3.z, 0.0, F.box3.w) * F.simTime) / 3950.0, 0.0);
  let twist = (broad.xyz - vec3f(0.5)) * (440.0 + 350.0 * billow) + curl.xyz * 126.0 - vec3f(0.0, lift, 0.0);
  let warp = twist * vec3f(1.14, 0.86, 1.14) * (1.0 - stratus * 0.18);
  let q = phBox(p + warp + plume.xyz*.71);
  var density = mix(raw, skyPacked(q).x * skyFade(q), 0.94);
  if (F.cyclone.w>21.0) {
    // Stretch the largest folds up the inner slope of the eyewall. The
    // smaller lobes still follow the local wind and evaporate in the eye.
    let delta=p.xz-F.cyclone.xy;
    let r=max(1.0,length(delta));
    let h=p.y-F.region.w;
    let rr=r/(F.cyclone.z*(1.0+.265*smoothstep(650.0,13000.0,h)));
    let power=smoothstep(21.0,49.0,F.cyclone.w)*smoothstep(.42,.67,rr)*(1.0-smoothstep(1.2,1.83,rr));
    if (power>.001) {
      let a=F.rainbands.y;
      let v=delta*vec2f(cos(a))+vec2f(-delta.y,delta.x)*sin(a);
      let f=textureSampleLevel(nC,sRep,vec3f(v,.54*h).xzy/13700.0,0.0);
      let sweep=(.24*domes.y+.76*f.y-.49)*4600.0;
      let offset=vec3f(delta/r*sweep,400.0*(f.w-.47)).xzy;
      let water=skyPacked(q+offset).xy;
      let drops=water.y*smoothstep(500.0,2150.0,h)*(.05+.13*smoothstep(-1.0,5.5,wind.y));
      density=mix(density,(water.x+min(drops,.24))*skyFade(q),.9*power);
    }
  }
  // A displacement can move a whole opaque tower into a nearly empty cell.
  // Limit that contribution by the local mass before the empty-space cutoff.
  density=min(density,5.8*raw);
  let coverage = sqrt(clamp(density / mix(0.67, 0.146, ice), 0.0, 1.0));
  let medium = flowNoise(p + warp*.41 + plume.xyz*.17,flow,79.0,1870.0+system*630.0);
  // Form lobes at two sizes. A smaller dome can protrude past a large one without flattening both.
  let cells = max(0.81 * broad.y + 0.19 * domes.y - 0.036, 0.81 * domes.y + 0.19 * broad.y - 0.020);
  let lobes = 0.71 * medium.y + 0.29 * medium.z;
  let rim = 1.0 - smoothstep(0.43, 0.96, coverage);
  // Give active towers crisper lobes than the thin, sheared ice streaming away from them.
  let texture=(1.08+.66*tower+.12*ice)*(1.0-.44*canopy-.17*system);
  var shape = coverage - mix(0.48, 0.385, ice)
    + texture * ((cells - 0.485) * (1.12 + rim * 0.16) + (lobes - 0.505) * 0.62)
    + crown * smoothstep(0.47, 0.82, domes.y) * 0.23
    + plume.w*(.28+.36*canopy)-system*.025;
  if (shape < -0.15) { return 0.0; }
  if (quality > 0) {
    let detail = flowNoise(p + warp * 0.22 + (medium.xyz - 0.5) * 97.0, flow, 51.0, 680.0);
    let fine = 1.0 - smoothstep(18000.0, 47000.0, dist);
    shape += (0.64 * detail.y + 0.36 * detail.z - 0.51) * (0.28 + 0.22 * rim) * fine;
    if (stratus > 0.1) {
      let streak = flowNoise(iceCoord(p)+warp*.28+plume.xyz*.29,flow,120.0,2100.0+system*3270.0);
      shape += (streak.w-.51)*stratus*(.31+.24*rim)*(1.0-.51*canopy);
    }
    if (quality > 1 && dist < 27700.0 && F.box4.w > 0.64) {
      let wisps = flowNoise(p + warp * 0.11, flow, 32.0, 272.0);
      shape += (0.74 * wisps.y + 0.26 * wisps.z - 0.53) * (0.13 + 0.108 * rim) * (1.0 - smoothstep(10900.0, 27700.0, dist));
      if (dist < 5300.0 && F.box4.w > 0.89) {
        let micro = flowNoise(p + warp * 0.03, flow, 18.0, 99.0);
        shape += (micro.x - 0.53) * 0.14 * (1.0 - smoothstep(1600.0, 5300.0, dist));
      }
    }
  }
  let opacity = smoothstep(-0.016, 0.089, shape) * (0.45 + 0.55 * smoothstep(0.032, 0.34, shape));
  // A liquid billow has a sharp, opaque edge. Sparse crystals remain translucent even where
  // their radiance is high, which lets the lower towers show through an aged anvil.
  let liquid = max(density, 0.39 + 0.18 * tower) * smoothstep(0.002, 0.037, density);
  let scallop = smoothstep(0.18, 0.81, 0.64 * cells + 0.36 * lobes);
  let crystal = density * (0.42 + 1.26 * scallop + 0.44 * billow);
  let mass = mix(liquid, crystal, ice * (1.0 - 0.68 * billow));
  return F.box4.x*mass*opacity*(1.0-.34*canopy);
}

// The underside of a deep ice canopy develops pendulous lobes. Its thinning edge stretches downwind.
fn anvilFringe(p: vec3f, q: vec3f, raw: f32, wind: vec3f) -> f32 {
  if (q.y < 4900.0 || q.y > 17200.0 || raw > 0.11) { return 0.0; }
  let above = skyPacked(q + vec3f(0.0, 540.0, 0.0)).x;
  let anvil = smoothstep(0.015, 0.17, above - 0.32 * raw) * smoothstep(4500.0, 7200.0, q.y);
  var fringe = 0.0;
  if (anvil > 0.01) {
    let noise = flowNoise(p * vec3f(1.0, 0.69, 1.0), wind * 0.66, 151.0, 2760.0);
    let fall = smoothstep(0.56, 0.81, 0.83 * noise.y + 0.17 * noise.z + 0.07 * anvil);
    let hanging = skyPacked(q + vec3f(0.0, 130.0 + 530.0 * fall, 0.0)).x;
    fringe = 0.0068 * anvil * smoothstep(0.34, 0.84, fall) * smoothstep(0.006, 0.079, hanging);
  }
  if (q.y > 8400.0 && length(wind.xz) > 6.5) {
    let o = vec3f(wind.x, 0.0, wind.z) * 53.0;
    let source = skyPacked(q - o + vec3f(0.0, 135.0, 0.0)).x;
    if (source > 0.004) {
      let fibre = flowNoise(iceCoord(p), wind * vec3f(0.21, 0.6, 0.21), 185.0, 1740.0);
      fringe += 0.00105 * smoothstep(0.53, 0.84, fibre.w * 0.62 + fibre.x * 0.38) * smoothstep(0.008, 0.089, source);
    }
  }
  return fringe * (1.0 - smoothstep(0.043, 0.11, raw)) * skyFade(q);
}

// Re-march a short distance towards the light for small billows and thin rims. The cached
// extinction handles the remaining path through the tower and the overlying anvil.
fn phSunOD(p: vec3f, sd: vec3f, dist: f32, wind: vec3f, ice: f32, under: bool) -> f32 {
  var tau = 0.0; var t = 0.0; var stepLen = clamp(22.0 + dist * 0.0019, 22.0, 80.0);
  let count = select(4, 5, F.box4.w >= 0.79);
  for (var i = 0; i < count; i++) {
    let x = p + sd * (t + 0.5 * stepLen);
    let q = phBox(x);
    if (q.y >= F.box2.x) { return tau; }
    let v = skyVolume(q) * skyFade(q);
    var cloud = phCloud(x, v.x, ice, wind, dist, select(0, 1, i < 2 && F.box4.w > 0.74));
    if (under && i < 3) { cloud += lowStructure(x, q, wind).x; }
    else if (nearFunnel(x)) { cloud += funnelDensity(x).x; }
    tau += (cloud + F.box4.y * v.y) * stepLen;
    t += stepLen; stepLen *= 2.07;
    if (tau > 36.0) { break; }
  }
  let q = phBox(p + sd * t);
  if (q.y < F.box2.x) { tau += skyVolume(q).z * skyFade(q); }
  return tau;
}

fn scattered(mu: f32, thickness: f32, nearby: f32) -> f32 {
  // Progressively broader, less directional scattering as the path length increases.
  let rim = mix(hg(mu, 0.80), hg(mu, -0.24), 0.26) * exp(-thickness);
  let energy = 1.0 - exp(-1.6 * thickness - nearby);
  var multiple = 0.0; var attenuation = 0.29; var strength = 0.62; var g = 0.48;
  for (var k = 0; k < 4; k++) {
    multiple += strength * exp(-thickness * attenuation) * mix(hg(mu, g), hg(mu, -g * 0.35), 0.32);
    strength *= 0.64; attenuation *= 0.29; g *= 0.48;
  }
  let powder = mix(1.0 - 0.67 * exp(-nearby), 1.0, smoothstep(0.15, 0.9, mu));
  return (rim + multiple * energy) * powder;
}

fn rainCurtain(p: vec3f, motion: vec3f, rain: f32) -> f32 {
  if (rain < 0.0002) { return 0.0; }
  // Use the mean fall path instead of projecting one rapidly varying wind over the full distance.
  // A local outflow should fan the bottom of a shaft without folding the entire curtain inside out.
  let q = phBox(p);
  let column = skyWind(vec3f(q.x, clamp(0.5 * q.y + 780.0, 1100.0, 3800.0), q.z)).xz;
  let upper = skyWind(q + vec3f(0.0, 640.0, 0.0)).xz;
  let avg = 0.22 * motion.xz + 0.34 * upper + 0.44 * column;
  let slant = clamp(avg / max(23.0, 24.0 - motion.y * 0.7), vec2f(-0.57), vec2f(0.57));
  let drift = slant * (720.0 * tanh((q.y - 1240.0) / 890.0)) + (upper - motion.xz) * 5.0;
  let pos = vec3f(p.xz + drift, p.y * 0.13).xzy;
  let fall = vec3f(avg.x, min(-1.0, 0.06 * motion.y - 1.1), avg.y);
  let n = flowNoise(pos, fall * 0.85, 101.0, 4780.0);
  let sm = flowNoise(pos * vec3f(1.0, 0.58, 1.0), fall * 0.63, 91.0, 1680.0);
  let whorl = flowNoise(pos + (sm.xyz - 0.5) * 86.0, fall * 0.47, 53.0, 566.0);
  let wet = smoothstep(0.21, 0.74, n.x * 0.47 + sm.w * 0.32 + n.z * 0.09 + whorl.y * 0.12);
  let veil = 0.17 + 1.52 * wet * wet * (0.64 + 0.74 * whorl.x);
  // The model groups slow, falling ice with liquid rain. Alarming rain
  // rates aloft can otherwise mask all the neighbouring cloud structure.
  let band=smoothstep(21.0,46.0,F.cyclone.w);
  let dilute=1.0-smoothstep(.23,2.6,rain);
  let aloft=smoothstep(1200.0,6600.0,p.y-F.region.w);
  let visibility=mix(1.0,(.86-.52*dilute)*(1.0-.71*aloft),band);
  return F.box4.y * rain / (1.0 + 0.37 * rain) * veil * visibility;
}

// The cached lighting stores only the sun ray and the vertical column. Neither
// sees the opening beside a deep wall. Trace a third, inclined path towards
// the clear air. Nearby lobes shade one another along this path.
fn eyeLight(p:vec3f, wind:vec3f, ice:f32, dist:f32, cloud:f32) -> vec3f {
  let inward=F.cyclone.xy-p.xz;
  let r=max(1.0,length(inward));
  let h=p.y-F.region.w;
  let a=smoothstep(21.0,49.0,F.cyclone.w);
  let rr=r/(F.cyclone.z*(1.0+.265*smoothstep(650.0,13000.0,h)));
  let weight=a*smoothstep(.26,.58,rr)*(1.0-smoothstep(.92,1.47,rr));
  if (weight<.006 || (cloud<.000004 && dist<1800.0)) {return vec3f(0.0);}
  let dir=normalize(vec3f(inward/r,.52).xzy);
  var tau=0.0;
  var t=0.0;
  var ds=120.0;
  for (var i=0;i<5;i++) {
    let pos=p+dir*(t+ds*.47);
    let q=phBox(pos);
    if (q.y>=F.box2.x) {break;}
    let raw=skyPacked(q).xy;
    var b=raw.x*.007;
    if (i<3) {b=phCloud(pos,raw.x,ice,wind,dist,0);}
    tau+=(b+raw.y*.00029)*ds;
    if (tau>15.0) {break;}
    t+=ds; ds*=2.95;
  }
  let flank=.45+.55*smoothstep(-.26,.89,dot(dir,F.sun));
  let edge=.25+.75*smoothstep(420.0,8600.0,h);
  let ambient=F.zen*.6+F.hor*.72;
  let beam=F.sunCol*flank*flank*.44*smoothstep(-.06,.48,F.sun.y);
  return (ambient+beam)*weight*edge*(.17*exp(-tau*.12)+.83*exp(-tau*.68));
}

// Front-to-back integration through both domains. Keep the weighted first layer and velocity
// for motion compensation. Surface depth stops the ray at the valley walls.
fn phMarch(d: vec3f, far: f32, jit: f32) -> Scatter {
  let ro = F.cam;
  var end = min(far, 174000.0);
  var t = 0.0;
  let ceiling = F.box.y + F.box2.x;
  if (d.y > 0.0001) { end = min(end, max(0.0, (ceiling - ro.y) / d.y)); }
  if (ro.y > ceiling && d.y < -0.0001) { t = min(end, (ceiling - ro.y) / d.y); }
  if (d.y < -0.0001) { end = min(end, max(0.0, (F.box.y - 250.0 - ro.y) / d.y)); }
  let glow = sunGlow(d, &F);
  let base = skyRadiance(d);
  let mu = dot(d, F.sun);
  let sd = normalize(vec3f(F.sun.x, max(F.sun.y, 0.015), F.sun.z));
  let sunlit = F.sunCol * smoothstep(-0.055, 0.025, F.sun.y);
  let zenith = F.zen * 0.84 + F.hor * 0.45;
  let skyB = F.hor * 0.092 + F.zen * 0.058;
  let ground = F.sunCol * max(F.sun.y, 0.0) * vec3f(0.39, 0.28, 0.18) * 0.11;
  var L = vec3f(0.0); var T = 1.0; var Tp = hazeT(d, t, &F);
  // Haze under a storm receives diffuse skylight and the light that penetrates
  // the canopy. Using the full clear-sky radiance here paints distant rain blue.
  var pathLight=base*(1.0-Tp);
  let diffuse=mix(F.hor,vec3f(dot(F.hor,vec3f(.24,.62,.14))),.42)*.52;
  var sum = vec4f(0.0); var weight = 0.0;
  var fine = 0; var raining = false;
  const samples = 360;
  for (var n = 0; n < samples; n++) {
    if (t >= end || T < 0.006) { break; }
    let here = phBox(ro + d * t);
    let cell = mix(mix(960.0,2200.0,countryShare(here)), F.box2.w, phLocal(here));
    let core = nearFunnel(here + F.box.xyz);
    // Sparse rain samples can cross an entire wisp between two hits on the front.
    let front = F.burst.w > 9.0 && here.y < 5400.0 &&
      abs(length(here.xz + F.box.xz - F.burst.xy) - 1.58 * F.burst.z) < 990.0;
    let big = select(min(cell, clamp(88.0 + t * 0.022, 88.0, 1950.0)), 34.0, core || front);
    // A long view through rain used to spend all samples on the shaft and cut off the
    // cloud behind it. Gradually reserve enough distance per step to finish the ray.
    let fraction = f32(n) / f32(samples - 1);
    let reserve = (end - t) * (fraction * fraction * fraction) / f32(samples - n);
    let small = max(reserve, clamp((10.0 + t * 0.0023) / F.box4.w, 9.0, 0.34 * cell));
    let veil = max(small, min(big, 60.0 + 0.005 * t));
    let scan = select(max(big, reserve), veil, raining);
    var ds = min(select(scan, small, fine > 0), end - t);
    var p = ro + d * (t + jit * ds);
    var q = phBox(p); var fade = skyFade(q);
    if (fade < 0.0001) {
      let uv = countryUVW(q).xz - 0.5;
      if (any((abs(uv) >= vec2f(0.5)) & (uv * d.xz >= vec2f(0.0)))) { break; }
      t += ds; continue;
    }
    var v = skyVolume(q) * fade;
    if (fine == 0 && (v.x > 0.007 || (!raining && v.y > 0.045))) {
      fine = 4;
      ds = min(select(veil, small, v.x > 0.007), end - t);
      p = ro + d * (t + jit * ds);
      q = phBox(p); fade = skyFade(q); v = skyVolume(q) * fade;
    }
    raining = v.y > 0.045;
    var wind = vec4f(0.0);
    let high = q.y > 4850.0 && q.y < 17200.0;
    if (v.x + v.y > 0.0006 || q.y < 5400.0 || high) { wind = skyWind(q); }
    var low = vec3f(0.0);
    if (q.y < 5400.0 || core) { low = lowStructure(p, q, wind.xyz) * fade; }
    var fringe = 0.0;
    if (high) { fringe = anvilFringe(p, q, v.x, wind.xyz); }
    let Tn = hazeT(d, t + ds, &F);
    let trans = exp(-v.z);
    let sun = trans * select(1.0, terrainSun(p), q.y < 3600.0);
    let beam = F.sunCol * (0.048 + 0.12 * max(mu, 0.0)) * smoothstep(-0.02, 0.21, F.sun.y);
    L += T * (Tp - Tn) * (glow + beam * exp(-q.y / 2800.0)) * sun;
    let shadeLevel=1.0-exp(-.185*v.w-.34*v.z);
    let neutral=mix(Tp-Tn,vec3f(Tp.y-Tn.y),.79*shadeLevel);
    pathLight+=neutral*mix(base,diffuse,.96*shadeLevel);
    Tp = Tn;
    let dusty = wind.w * fade;
    if (v.x + v.y > 0.0006 || dusty > 0.15 || low.x + low.y + low.z + fringe > 0.000001) {
      var ice = 0.0;
      if (v.x > 0.0006) { ice = phIce(p, q); }
      let sc = phCloud(p, v.x, ice, wind.xyz, t, 2) + low.x + fringe;
      let sr = rainCurtain(p, wind.xyz, v.y);
      var dust = low.y;
      if (dusty > 0.15) {
        let streak = flowNoise(p * vec3f(1.0, 2.3, 1.0), wind.xyz, 110.0, 3800.0);
        let eddy = flowNoise(p + (streak.xyz - 0.5) * 245.0, wind.xyz, 41.0, 1180.0);
        let wall = smoothstep(0.22, 0.72, 0.57 * streak.x + 0.26 * eddy.y + 0.17 * eddy.w);
        dust += dusty * F.box4.z * (0.19 + 1.88 * wall);
      }
      let ext = sc + sr + dust + low.z;
      if (v.x > 0.007 || low.x + low.z + fringe > 0.00014) { fine = 5; }
      else if (raining) { fine = 0; }
      if (ext > 0.0000001) {
        var shadow = v.z;
        if (sc > 0.000012 && F.sun.y > -0.045) { shadow = phSunOD(p, sd, t, wind.xyz, ice, low.x > 0.00003); }
        let direct = cloudLightAt(p,sunlit);
        shadow += low.x * 37.0 + fringe * 101.0;
        let above = exp(-0.093 * v.w);
        let openness = exp(-0.087 * (v.w + shadow));
        let amb = mix(skyB + ground * 0.35, zenith, 0.068 + 0.55 * above + 0.382 * openness);
        let fl = flashLight(p, ice);
        let scatter = scattered(mu, shadow, sc * 145.0);
        let rim = pow(max(mu, 0.0), 8.0) * exp(-0.88 * shadow) * smoothstep(0.0001, 0.003, sc);
        let cold = mix(vec3f(0.58, 0.75, 1.0), vec3f(1.0), openness);
        let under = min(1.0, low.x / max(0.00002, sc));
        let shade = mix(vec3f(1.0), vec3f(0.51, 0.57, 0.64), under);
        let localLight = 0.50 + 0.68 * exp(-shadow * 0.27);
        let cloudLight = (direct * (scatter * 9.4 * localLight + 0.34 * rim) +
          cold * amb * (0.19 + 0.58 * openness)) * shade + fl;
        let rainLight = direct * trans * hg(mu, 0.56) * 1.74 + mix(amb, zenith, 0.14) * 0.62 + fl * 0.62;
        let dustLight = vec3f(0.98, 0.57, 0.27) * (F.hor * 0.38 + direct * (0.13 + hg(mu, 0.58)) * sun + fl);
        var lateral=vec3f(0.0);
        if (F.cyclone.w>21.0 && T>.022 && (sc>.000006 || sr>.000025)) {
          lateral=eyeLight(p,wind.xyz,ice,t,sc);
        }
        let sprayLight=(amb*.73+F.hor*.36+direct*(.084+hg(mu,.56)*.61)*sun+fl)*vec3f(.88,.97,1.0);
        let energy=((cloudLight+lateral)*sc+(rainLight+lateral*.39)*sr+dustLight*dust+sprayLight*low.z)/ext;
        let grey=dot(energy,vec3f(.24,.62,.14));
        let light=mix(energy,vec3f(grey),shadeLevel*.43*(1.0-dust/ext));
        let alpha = 1.0 - exp(-ext * ds * (1.0-smoothstep(142000.0,174000.0,t)));
        L += T * alpha * (light*Tn+pathLight);
        let importance = T * T * alpha;
        sum += vec4f(t + jit * ds, wind.xyz) * importance;
        weight += importance;
        T *= 1.0 - alpha;
      }
    }
    fine = max(0, fine - 1);
    t += ds;
  }
  if (T < 0.006) { T = 0.0; }
  if (T > 0.0) { L += T * glow * (Tp - hazeT(d, min(far, 174000.0), &F)); }
  let motion = select(vec4f(min(far, 174000.0), 0.0, 0.0, 0.0), sum / max(weight, 0.00001), weight > 0.00001);
  return Scatter(vec4f(L, T), vec4f(motion.x * 0.001, motion.yzw));
}
`,O=`// A world-space channel expanded to a luminous ribbon. The normal depth test hides branches
// behind terrain, and only the air between that branch and the eye attenuates it.
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<storage, read> segments: array<vec4f>;
@group(0) @binding(2) var localCloud: texture_3d<f32>;
@group(0) @binding(3) var wideCloud: texture_3d<f32>;
@group(0) @binding(4) var edgeSampler: sampler;

struct Ribbon {
  @builtin(position) pos: vec4f,
  @location(0) world: vec3f,
  @location(1) width: f32,
  @location(2) @interpolate(flat) gain: f32
}
@vertex fn vs(@builtin(vertex_index) vert: u32, @builtin(instance_index) line: u32) -> Ribbon {
  let a = segments[line * 2u]; let b = segments[line * 2u + 1u];
  let first = F.vp * vec4f(a.xyz, 1.0); let last = F.vp * vec4f(b.xyz, 1.0);
  var o: Ribbon;
  if (min(first.w, last.w) < 0.35 || F.lastEye.w < b.w) { o.pos = vec4f(2.0, 2.0, 0.0, 1.0); return o; }
  let dir = (last.xy / last.w - first.xy / first.w) * F.res;
  let unit = dir / max(length(dir), 0.0001);
  let end = f32(vert & 1u); let side = f32(vert >> 1u) * 2.0 - 1.0;
  let p = mix(first, last, end);
  let offset = vec2f(-unit.y, unit.x) * 8.0 * side + unit * (end - 0.5) * 1.15;
  let screen = offset * max(0.85, F.res.y / 950.0) * 2.0 / F.res;
  o.pos = vec4f(p.xy + screen * p.w, p.zw);
  o.width = 8.0 * side;
  o.gain = a.w * F.flash.w;
  o.world = mix(a.xyz, b.xyz, end);
  return o;
}

@fragment fn fs(v: Ribbon) -> @location(0) vec4f {
  let to = v.world - F.cam;
  let range = length(to);
  let d = to / max(1.0, range);
  var tau = 0.0;
  if (F.box2.y > 0.0) {
    let ds = range / 30.0;
    for (var i = 0; i < 30; i++) {
      let p = F.cam + d * (f32(i) + 0.5) * ds;
      let u = (p - F.box.xyz) / vec3f(F.box.w, F.box2.x, F.box.w);
      var q = vec2f(0.0);
      let local = innerShare(p.xz - F.box.xz, F.box.w);
      if (local < 1.0) {
        q = textureSampleLevel(wideCloud, edgeSampler, vec3f((p.xz - F.region.xy) / F.region.z, u.y).xzy, 0.0).xy;
      }
      if (local > 0.0) { q = mix(q, textureSampleLevel(localCloud, edgeSampler, u, 0.0).xy, local); }
      tau += ds * dot(q, vec2f(0.011, 0.00042));
      if (tau > 9.0) { discard; }
    }
  }
  let across = abs(v.width);
  let core = exp(-1.36 * across * across);
  let glow = exp(-across * 0.52) * (1.0 - smoothstep(5.0, 8.0, across));
  let colour = core * vec3f(12.0, 14.5, 18.0) + glow * vec3f(0.67, 0.66, 1.26);
  return vec4f(colour * v.gain * exp(-tau) * hazeT(d, range, &F), 0.0);
}
`,k=`// A world-space volume of particles near the camera. Each strip spans its drop's
// travel during a short exposure. The scene depth hides rain behind walls and hills.
@group(1) @binding(0) var innerIce: texture_3d<f32>;
@group(1) @binding(1) var outerIce: texture_3d<f32>;

struct Drop {
  @builtin(position) pos: vec4f,
  @location(0) coord: vec2f,
  @location(1) @interpolate(flat) light: vec4f,
  @location(2) @interpolate(flat) profile: vec2f,
}

// Integer hashing keeps independent subpixel positions even for the last
// flake in a dense burst, where a float hash of a large ID loses precision.
fn dropRandom(id:u32,key:u32) -> f32 {
  var h = (id*73856093u) ^ (key*19349663u);
  h = (h ^ (h >> 13u)) * 1274126177u;
  h = h ^ (h >> 16u);
  return f32(h & 0xffffffu)/16777216.0;
}

@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) slot: u32) -> Drop {
  var o: Drop;
  o.pos = vec4f(2.0, 2.0, 0.0, 1.0);
  let q = phBox(F.cam);
  if (phOn() && q.y > F.box2.x - 100.0) { return o; }
  var wind = vec3f(F.weather.x, 0.0, F.weather.y);
  var liquid = F.surface.z;
  var frozen = vec3f(0.0);
  var light = 0.3;
  if (phOn()) {
    let a = phLocal(q);
    let upper = textureSampleLevel(outerIce, sEdge, phOuter(q), 0.0).yzw;
    let solid = mix(upper, textureSampleLevel(innerIce, sEdge, phUVW(q), 0.0).yzw, a);
    let mass = phVol(q);
    let rho = max(0.07, 1.19 * exp(-q.y / 8900.0));
    let nearGround = 1.0 - smoothstep(0.0, 240.0, F.cloud2.w);
    wind = mix(phWind(q).xyz, wind, nearGround * 0.8);
    liquid = max(0.0, mass.y - rho * (0.58 * solid.y + 0.34 * solid.z)) * 0.36;
    liquid = mix(liquid, F.surface.z, nearGround);
    frozen = vec3f(solid.x * 2.3, solid.y * 1.1, max(solid.z * 2.9, F.weather.z / 25.0 * nearGround));
    light = exp(-mass.z * 0.29);
  }
  let below = 1.0 - smoothstep(130.0,630.0,F.cloud2.w);
  if (below > 0.0 && F.freeze.x > .0001) {
    let flakes = max(0.0,F.freeze.x-F.freeze.y);
    frozen.x = max(frozen.x,sqrt(flakes*.52)*below);
    frozen.y = max(frozen.y,sqrt(F.freeze.y*.55)*below);
  }
  let power = vec4f(liquid, frozen);
  if (dot(power, vec4f(1.0)) < 0.001) { return o; }
  // Most particles represent drops. The solid species get stable, independent populations.
  let snowLayer=F.freeze.x>.018 && F.cloud2.w<580.0;
  let id=select(slot,slot+28672u,slot>=20480u && !snowLayer);
  let k = id % 16u;
  let curtain=id>=49152u;
  let kind = select(select(0u, select(1u, select(2u, 3u, k == 15u), k >= 13u), k >= 10u), select(1u,0u,curtain), id >= 20480u);
  let flake = kind == 1u;
  let stone = kind == 3u;
  let seed = dropRandom(id, 4u) * 23.0;
  let amount = clamp(power[kind], 0.0, 1.0)*select(1.0,smoothstep(.045,.413,liquid),curtain);
  if (amount <= 0.001 || dropRandom(id, 5u) > sqrt(amount)) { return o; }
  let r = dropRandom(id, 6u);
  let mixSize = dropRandom(id, 7u);
  let cycle = select(.45, .22 + .16 * mixSize, flake);
  let phase = F.time * cycle + dropRandom(id, 8u);
  let age = fract(phase);
  let seq = u32(floor(phase)) * 3u + 9u;
  let origin = vec3f(dropRandom(id,seq),dropRandom(id,seq+1u),dropRandom(id,seq+2u));
  let fall = array<f32, 4>(7.8, 1.3, 5.6, 19.0)[kind];
  let slip = array<f32, 4>(0.84, 0.96, 0.72, 0.5)[kind];
  var velocity = wind * slip - vec3f(0.0, fall * (0.77 + 0.45 * r), 0.0);
  let radius = select(select(10.0 + 17.0 * mixSize, 5.8 + 37.0 * mixSize * mixSize, flake),9.0 + 39.0 * mixSize,curtain);
  let elapsed = (age - .5) / cycle;
  var shift = velocity * elapsed;
  let drift = F.surface.xy * slip;
  // Integrate the wind near the ground. Multiplying each new gust by particle
  // age would teleport an entire curtain when the weather observation changed.
  shift += vec3f(drift - wind.xz * slip * elapsed, 0.0).xzy * (1.0-smoothstep(280.0,760.0,F.cloud2.w));
  let turn = seed + F.time * (2.7 + 4.6*mixSize);
  if (flake) {
    let curl = vec3f(sin(turn), .67*cos(turn*1.18), cos(turn*.86));
    shift += curl * (.072 + .13*r);
    velocity += vec3f(cos(turn), -.79*sin(turn*1.18), -.86*sin(turn*.86)) * (.37 + .7*r);
  }
  let offset = (fract(origin + (shift - F.cam) / (radius * 2.0)) * 2.0 - 1.0) * radius;
  let d = length(offset);
  if (d > radius || d < 0.33) { return o; }
  let width = array<f32, 4>(0.004, 0.0165, 0.009, 0.026)[kind] * (0.43 + 1.14*r);
  let time = array<f32, 4>(.013+.006*mixSize, 0.0034, 0.009, 0.003)[kind];
  let world = F.cam + offset;
  let tail = F.vp * vec4f(world - velocity * time, 1.0);
  let tip = F.vp * vec4f(world, 1.0);
  if (min(tip.w, tail.w) <= 0.35) { return o; }
  let axis = (tip.xy / tip.w - tail.xy / tail.w) * F.res;
  let unit = normalize(axis + vec2f(0.0001, 0.0));
  let coord = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  let blur = 1.0-smoothstep(.5,2.6,d);
  // Leave a full pixel for the core of a fast streak. Thin subpixel strips
  // become dashed lines when projected at a shallow angle.
  let size = clamp(width / d * F.res.y, select(1.69,1.12,flake||stone), select(6.0,10.0,flake)) + 3.2*blur;
  let projected = mix(tail, tip, 0.5 * coord.y + 0.5);
  let edge = (vec2f(-unit.y, unit.x) * coord.x + unit * coord.y) * size / F.res;
  o.pos = vec4f(projected.xy + edge * projected.w, projected.zw);
  o.coord = coord;
  let phaseFade = smoothstep(0.0, 0.13, min(age, 1.0 - age));
  let fading = (1.0 - smoothstep(.67,1.0,d/radius)) * smoothstep(.33,1.6,d) * phaseFade;
  let sky = F.hor * (0.86 + 0.72 * r) + F.sunCol * light * 0.38 + F.flash.w * vec3f(0.86, 0.91, 1.0);
  let ice = max(sky, (F.hor + F.zen) * .95 + vec3f(.40,.47,.57) * smoothstep(-.14,.17,F.solar.y));
  let sparkle = .72 + .28 * abs(sin(turn*1.4));
  let backlight=.19*smoothstep(-.15,.19,F.solar.y)*(.32+.68*sqrt(amount));
  let brightness = select(sky+backlight*vec3f(.77,.92,1.0), ice * select(1.32, 1.62*sparkle, flake), kind > 0u);
  let alpha = mix(.19,.50,r) * (.14+.86*sqrt(amount)) * select(select(.73,.47,curtain),1.8,kind>0u);
  o.light = vec4f(brightness, alpha * fading * (1.0-.8*blur));
  o.profile = vec2f(select(0.0,1.0,flake||stone),blur);
  return o;
}

@fragment fn fs(v: Drop) -> @location(0) vec4f {
  let a = (1.0 - smoothstep(0.18, 1.0, abs(v.coord.x))) * (1.0 - smoothstep(0.2, 1.0, abs(v.coord.y)));
  let crystal = 1.0 - smoothstep(.26-.25*v.profile.y,1.0,dot(v.coord,v.coord));
  return vec4f(v.light.rgb, v.light.a * mix(a,crystal,v.profile.x));
}
`,A=`@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var current: texture_2d<f32>;
@group(0) @binding(2) var motion: texture_2d<f32>;
@group(0) @binding(3) var prev: texture_2d<f32>;
@group(0) @binding(4) var prevDepth: texture_2d<f32>;
@group(0) @binding(5) var linear: sampler;

struct V { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  var o: V; o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0); o.uv = vec2f(p.x, 1.0 - p.y); return o;
}

struct Resolved { @location(0) colour: vec4f, @location(1) distance: f32 }
@fragment fn temporal(v: V) -> Resolved {
  let px = vec2i(v.pos.xy);
  let m = textureLoad(motion, px, 0);
  let sample_ = textureLoad(current, px, 0);
  var out = Resolved(sample_, m.x);
  if (F.history.z < 0.5 || sample_.a > 0.9998) { return out; }
  let point = F.ivp * vec4f(v.uv * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), 0.0001, 1.0);
  let dir = normalize(point.xyz / point.w - F.cam);
  let world = F.cam + dir * (m.x * 1000.0) - m.yzw * select(1.0,F.history.y,F.box2.y>0.5);
  let p = F.lastVP * vec4f(world, 1.0);
  if (p.w <= 0.0) { return out; }
  let uv = p.xy / p.w * vec2f(0.5, -0.5) + 0.5;
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return out; }
  let range = textureSampleLevel(prevDepth, linear, uv, 0.0).x;
  let variance = abs(range - distance(world, F.lastEye.xyz) * 0.001) / max(0.15, m.x);
  if (variance > 0.26) { return out; }
  let history = textureSampleLevel(prev, linear, uv, 0.0);
  // Limit ghost trails at growing edges, brightening rims and newly exposed ridgelines.
  var lo = sample_; var hi = sample_;
  let maxPx = vec2i(textureDimensions(current)) - 1;
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      let c = textureLoad(current, clamp(px + vec2i(i, j), vec2i(0), maxPx), 0);
      lo = min(lo, c); hi = max(hi, c);
    }
  }
  let margin = vec4f(0.012) + (hi - lo) * 0.07;
  let prior = clamp(history, lo - margin, hi + margin);
  let speed = length((uv - v.uv) * F.res);
  let confidence = exp(-variance * 6.0 - 2.1 * abs(history.a - sample_.a) - 0.022 * F.history.y - speed * 0.009);
  out.colour = mix(sample_, prior, 0.86 * confidence);
  out.colour.a = clamp(out.colour.a, 0.0, 1.0);
  return out;
}
`,ee=`struct Post { exposure: f32, bloom: f32, time: f32, wind: f32, lens: vec4f }
@group(0) @binding(0) var a: texture_2d<f32>;
@group(0) @binding(1) var sm: sampler;
@group(0) @binding(2) var<uniform> U: Post;
@group(0) @binding(3) var b: texture_2d<f32>;

struct V { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  var o: V; o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0); o.uv = vec2f(p.x, 1.0 - p.y); return o;
}
@fragment fn down(v: V) -> @location(0) vec4f {
  let t = 1.0 / vec2f(textureDimensions(a)); var c = vec3f(0.0);
  c += textureSampleLevel(a, sm, v.uv, 0.0).rgb * 0.5;
  for (var i = 0; i < 4; i++) {
    let o = vec2f(f32(i & 1) * 2.0 - 1.0, f32(i >> 1) * 2.0 - 1.0);
    c += textureSampleLevel(a, sm, v.uv + o * t, 0.0).rgb * 0.125;
  }
  return vec4f(min(c, vec3f(60.0)), 1.0);
}
@fragment fn up(v: V) -> @location(0) vec4f {
  let t = 1.0 / vec2f(textureDimensions(a)); var c = vec3f(0.0);
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) {
    c += textureSampleLevel(a, sm, v.uv + vec2f(f32(i), f32(j)) * t, 0.0).rgb * f32((2 - abs(i)) * (2 - abs(j)));
  } }
  return vec4f(c / 16.0, 1.0);
}
fn agx(c0: vec3f) -> vec3f {
  let m = mat3x3f(0.842479, 0.0423283, 0.0423757, 0.0784336, 0.878469, 0.0784336, 0.0792237, 0.0791661, 0.879143);
  var c = m * c0;
  c = clamp((log2(max(c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0));
  let x2 = c * c; let x4 = x2 * x2;
  c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
  // A little more contrast and colour than plain AgX.
  let l = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  c = pow(max(c, vec3f(0.0)), vec3f(1.32)); c = l + (c - l) * 1.28;
  let inv = mat3x3f(1.19687, -0.0528968, -0.0529716, -0.0980208, 1.15190, -0.0980434, -0.0990297, -0.0989611, 1.15107);
  return clamp(inv * c, vec3f(0.0), vec3f(1.0));
}
// A thin film on the camera glass. Larger beads gather and slip down the
// glass, leaving a narrower trail. All displacements are in units of height.
fn beadNoise(p:vec2f) -> vec3f {
  var q=fract(vec3f(p.xyx)*vec3f(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.xxy+q.yzz)*q.zyx);
}
fn drops(q:vec2f,scale:f32,fall:f32,salt:f32) -> vec4f {
  let size=vec2f(scale,scale/(1.0+fall*1.33));
  let cell=q*size+salt;
  let tile=floor(cell);
  let seed=beadNoise(tile);
  let clock=U.lens.y*(.21+.16*seed.y+fall*.19)+seed.x*4.0;
  let cycle=floor(clock);
  let h=beadNoise(tile+vec2f(cycle*21.7,salt));
  let age=fract(clock);
  let strength=smoothstep(0.0,.065,age)*(1.0-smoothstep(.68,1.0,age))*
    smoothstep(h.z*1.8,h.z*1.8+.22,U.lens.x*(1.0-.25*fall));
  if (strength < .001) {return vec4f(0.0);}
  let run=fall*smoothstep(.27+.13*seed.z,.93,age);
  let centre=vec2f(.24+.51*h.x,mix(.23+.54*h.y,.145+.105*h.y+.57*run,fall));
  var off=(fract(cell)-centre)*vec2f(1.0,1.0+fall*1.33);
  let dx=(.025*sin(cell.y*21.0+salt)-U.lens.z*U.wind*(fract(cell.y)-centre.y)*.87)*fall;
  off.x+=dx;
  let r=(.043+.127*seed.y)*sqrt(strength);
  let normal=off/vec2f(r,r*(1.09+run*.51));
  let d=length(normal);
  let edge=1.0-smoothstep(.79,1.16,d);
  let trail=(1.0-smoothstep(.0,.36,abs(off.x)/r))*smoothstep(-1.14*run-.02,-.11*run,off.y)*
    (1.0-smoothstep(-r,0.0,off.y))*run;
  let bend=(normal*edge+vec2f(off.x/r,0.0)*trail)*r/scale;
  let glint=exp(-dot(normal-vec2f(.21,.54),normal-vec2f(.21,.54))*22.0)*edge;
  let rim=exp(-pow(abs(d-.85)*5.8,2.0))*(.5+.44*clamp(normal.y,-1.0,1.0));
  return vec4f(bend,edge+.25*trail,glint*.73+rim*.23);
}
fn wetGlass(uv:vec2f,colour:vec3f) -> vec3f {
  let res=vec2f(textureDimensions(a));
  let aspect=vec2f(res.x/res.y,1.0);
  let q=uv*aspect;
  // Project the crosswind onto the glass. A sliding drop and its narrow
  // trail share one slope so they stay joined throughout the fall.
  var lens=drops(q,8.65,1.0,.81)+drops(q,18.1,.0,3.14)*.81+drops(q,39.4,0.0,55.1)*.275;
  if (U.wind>.3) {
    lens+=drops(q,24.3,.85,73.7)*smoothstep(.3,1.0,U.wind)*.8;
  }
  let area=min(1.0,lens.z);
  if (area<.002) {return colour;}
  let x=uv-lens.xy*2.1/aspect;
  let spread=2.6/res;
  var sample_=textureSampleLevel(a,sm,x,0.0).rgb*.4;
  sample_+=textureSampleLevel(a,sm,x+spread,0.0).rgb*.2;
  sample_+=textureSampleLevel(a,sm,x+spread*vec2f(-1,.5),0.0).rgb*.2;
  sample_+=textureSampleLevel(a,sm,x-spread*vec2f(.0,1.2),0.0).rgb*.2;
  let sky=textureSampleLevel(b,sm,clamp(x-vec2f(0.0,.12),vec2f(.01),vec2f(.99)),0.0).rgb;
  let shade=vec3f(.92,.95,.98)*(.86-.21*clamp(lens.y*120.0,-1.0,1.0));
  let reflection=(sky+vec3f(.065,.075,.095))*lens.w*(1.13+U.lens.w);
  return mix(colour,sample_*shade+reflection,.78*area*min(1.0,U.lens.x*3.2));
}

@fragment fn tone(v: V) -> @location(0) vec4f {
  var c = textureLoad(a, vec2i(v.pos.xy), 0).rgb;
  if (U.lens.x>.035) { c=wetGlass(v.uv,c); }
  c = mix(c, textureSampleLevel(b, sm, v.uv, 0.0).rgb, U.bloom) * U.exposure;
  c = agx(c);
  let q = v.uv - 0.5; c *= 1.0 - 0.35 * dot(q, q);
  let g = fract(52.9829189 * fract(dot(v.pos.xy + U.time, vec2f(0.06711056, 0.00583715)))) - 0.5;
  return vec4f(c + g / 255.0, dot(c, vec3f(0.299, 0.587, 0.114)));
}
// FXAA. The luma is in alpha.
@fragment fn fxaa(v: V) -> @location(0) vec4f {
  let t = 1.0 / vec2f(textureDimensions(a));
  let m = textureSampleLevel(a, sm, v.uv, 0.0);
  let nw = textureSampleLevel(a, sm, v.uv + vec2f(-1, -1) * t, 0.0).a; let ne = textureSampleLevel(a, sm, v.uv + vec2f(1, -1) * t, 0.0).a;
  let sw = textureSampleLevel(a, sm, v.uv + vec2f(-1, 1) * t, 0.0).a; let se = textureSampleLevel(a, sm, v.uv + vec2f(1, 1) * t, 0.0).a;
  let lo = min(m.a, min(min(nw, ne), min(sw, se))); let hi = max(m.a, max(max(nw, ne), max(sw, se)));
  if (hi - lo < max(0.03, hi * 0.11)) { return vec4f(m.rgb, 1.0); }
  var d = vec2f(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
  let k = 1.0 / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * 0.03125, 0.0078));
  d = clamp(d * k, vec2f(-8.0), vec2f(8.0)) * t;
  let A = 0.5 * (textureSampleLevel(a, sm, v.uv + d * (1.0 / 3.0 - 0.5), 0.0) + textureSampleLevel(a, sm, v.uv + d * (2.0 / 3.0 - 0.5), 0.0));
  let B = A * 0.5 + 0.25 * (textureSampleLevel(a, sm, v.uv - d * 0.5, 0.0) + textureSampleLevel(a, sm, v.uv + d * 0.5, 0.0));
  return vec4f(select(B.rgb, A.rgb, B.a < lo || B.a > hi), 1.0);
}
`,te=`// Turns the solver state into smooth fields for drawing.
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var S: texture_2d<f32>;
@group(0) @binding(2) var Z: texture_2d<f32>;
@group(0) @binding(3) var old: texture_2d<f32>;        // foam, wetness, sediment, smooth depth
@group(0) @binding(4) var W: texture_storage_2d<rgba32float, write>;   // water level, depth, u, v
@group(0) @binding(5) var FD: texture_storage_2d<rgba16float, write>;
@group(0) @binding(6) var<uniform> T: vec4f;           // simulated seconds and real seconds since the last frame

@group(0) @binding(7) var packState: texture_2d<f32>;
@group(0) @binding(8) var<storage,read_write> cover: array<vec2f>;
const WET = 0.03;

@compute @workgroup_size(16, 8)
fn surface(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy); let hi = vec2i(i32(P.n) - 1);
  if (p.x > hi.x || p.y > hi.y) { return; }
  let q = textureLoad(S, p, 0); let z = textureLoad(Z, p, 0).x;
  cover[id.y*P.n+id.x] = textureLoad(packState,p,0).yz;
  var level = z + q.x; var u = vec2f(0.0);
  if (q.x > 1e-3) { u = q.yz / q.x; }
  var div = 0.0; var drop = 0.0;
  if (q.x < WET) {
    // Dry cells borrow the level of wet neighbours, so that shores stay smooth.
    var s = 0.0; var c = 0.0; var us = vec2f(0.0);
    for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) {
      let r = clamp(p + vec2i(i, j), vec2i(0), hi); let qr = textureLoad(S, r, 0);
      if (qr.x >= WET) { s += textureLoad(Z, r, 0).x + qr.x; us += qr.yz / qr.x; c += 1.0; }
    } }
    level = select(z - 0.6, min(s / max(c, 1.0), z - 0.05), c > 0.0);
    if (c > 0.0) { u = us / c; }
  } else {
    for (var k = 0; k < 4; k++) {
      let o = array<vec2i, 4>(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1))[k];
      let r = clamp(p + o, vec2i(0), hi); let qr = textureLoad(S, r, 0);
      let ur = select(vec2f(0.0), qr.yz / qr.x, qr.x > 0.02);
      div += dot(ur, vec2f(o)); drop = max(drop, abs(textureLoad(Z, r, 0).x + qr.x - level));
    }
  }
  let e = textureLoad(old, p, 0);
  let sp = length(u); let fr = sp / sqrt(P.g * max(q.x, 0.05));
  let deep = smoothstep(0.04, 0.3, q.x);
  let make = deep * (smoothstep(0.9, 1.9, fr) * 0.45 + smoothstep(0.8, 4.0, -div) * 0.7 + smoothstep(0.35, 1.3, drop) * 0.4);
  let fade = 1.0 - exp(-T.y * 2.2);
  let foam = mix(e.x, clamp(make, 0.0, 1.0), fade);
  let wetNow = smoothstep(0.0003, 0.003, q.x);
  let wet = max(wetNow, e.y * exp(-T.x / 5400.0));
  let conc = mix(e.z, select(e.z, q.w / q.x, q.x > WET), fade);
  textureStore(W, p, vec4f(level, q.x, u));
  textureStore(FD, p, vec4f(foam, wet, conc, mix(e.w, q.x, fade)));
}
`,j=`// Ground normals, soft sun shadow and ambient occlusion, all from the height grid.\r
// skip: a box in uv. A cell inside it is shaded only by ground outside it.\r
struct L { sun: vec4f, size: vec4f, skip: vec4f }\r
@group(0) @binding(0) var<uniform> l: L;\r
@group(0) @binding(1) var Z: texture_2d<f32>;\r
@group(0) @binding(2) var sm: sampler;\r
@group(0) @binding(3) var O: texture_storage_2d<rgba16float, write>;\r
// Height above which the sun clears the ground. Inside the skip box, only ground outside it counts.\r
@group(0) @binding(4) var H: texture_storage_2d<r32float, write>;\r
\r
fn zAt(uv: vec2f) -> f32 { return textureSampleLevel(Z, sm, uv, 0.0).x; }\r
\r
@compute @workgroup_size(8, 8)\r
fn light(@builtin(global_invocation_id) id: vec3u) {\r
  let n = l.size.x; let dx = l.size.y;\r
  if (f32(id.x) >= n || f32(id.y) >= n) { return; }\r
  let p = vec2i(id.xy); let hi = vec2i(i32(n) - 1); let lo = vec2i(0);\r
  let z = textureLoad(Z, p, 0).x;\r
  let gx = textureLoad(Z, min(p + vec2i(1, 0), hi), 0).x - textureLoad(Z, max(p - vec2i(1, 0), lo), 0).x;\r
  let gy = textureLoad(Z, min(p + vec2i(0, 1), hi), 0).x - textureLoad(Z, max(p - vec2i(0, 1), lo), 0).x;\r
  let nor = normalize(vec3f(-gx, 2.0 * dx, -gy));\r
  let uv = (vec2f(p) + 0.5) / n; let px = 1.0 / n;\r
\r
  // March toward the light. The tightest clearance gives the penumbra.\r
  var sh = 1.0; let hd = length(l.sun.xz);\r
  let own = all(uv >= l.skip.xy) && all(uv <= l.skip.zw);\r
  var hs = select(z, -1e6, own);\r
  if (l.sun.y > 0.0 && hd > 1e-3) {\r
    let dir = l.sun.xz / hd; let rise = l.sun.y / hd;\r
    var t = 1.2;\r
    for (var i = 0; i < 72; i++) {\r
      let q = uv + dir * t * px;\r
      if (any(q < vec2f(0.0)) || any(q > vec2f(1.0))) { break; }\r
      if (own && all(q >= l.skip.xy) && all(q <= l.skip.zw)) { t += 0.9 + t * 0.045; continue; }\r
      let zq = zAt(q);\r
      sh = min(sh, 0.5 + (z + 0.4 + rise * t * dx - zq) / (t * dx) * l.size.z);\r
      // No early stop: the shadow height needs the whole way to the edge.\r
      hs = max(hs, zq - rise * t * dx);\r
      t += 0.9 + t * 0.045;\r
    }\r
  } else if (l.sun.y <= 0.0) { sh = 0.0; hs = 1e6; }\r
  sh = clamp(sh, 0.0, 1.0);\r
\r
  var occ = 0.0;\r
  for (var k = 0; k < 8; k++) {\r
    let a = (f32(k) + 0.5 * f32((p.x + p.y) & 1)) * 0.785398;\r
    let dir = vec2f(cos(a), sin(a)); var m = 0.0; var r = 1.5;\r
    for (var i = 0; i < 6; i++) {\r
      m = max(m, (zAt(uv + dir * r * px) - z) / (r * dx)); r *= 1.9;\r
    }\r
    occ += m / sqrt(1.0 + m * m);\r
  }\r
  let ao = 1.0 - occ / 8.0;\r
  textureStore(O, p, vec4f(nor.x, nor.z, sh * sh * (3.0 - 2.0 * sh), ao * ao));\r
  textureStore(H, p, vec4f(hs, 0.0, 0.0, 0.0));\r
}\r
`,ne=`// Tiling 3D noise. A: smooth value noise + gradient. B: cloud shapes.
@group(0) @binding(0) var A: texture_storage_3d<rgba8snorm, write>;
@group(0) @binding(1) var C: texture_storage_3d<rgba8unorm, write>;

fn h3(p: vec3i, m: i32) -> vec3f {
  let q = ((p % m) + m) % m;
  var v = vec3u(q) * vec3u(1597334673u, 3812015801u, 2798796415u);
  let x = (v.x ^ v.y ^ v.z) * vec3u(1597334673u, 3812015801u, 2798796415u);
  return vec3f(x >> vec3u(8u)) / 16777215.0;
}
fn val(p: vec3f, m: i32) -> f32 {
  let i = vec3i(floor(p)); let f = fract(p); let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var s = 0.0;
  for (var k = 0; k < 8; k++) {
    let o = vec3i(k & 1, (k >> 1) & 1, (k >> 2) & 1); let g = h3(i + o, m) * 2.0 - 1.0;
    let w = mix(1.0 - u, u, vec3f(o));
    s += dot(g, f - vec3f(o)) * w.x * w.y * w.z;
  }
  return s;
}
fn layer(p: vec3f) -> f32 { return val(p * 8.0, 8) + 0.5 * val(p * 16.0, 16) + 0.25 * val(p * 32.0, 32); }
fn worley(p: vec3f, m: i32) -> f32 {
  let q = p * f32(m); let i = vec3i(floor(q)); let f = fract(q); var d = 9.0;
  for (var k = 0; k < 27; k++) {
    let o = vec3i(k % 3, (k / 3) % 3, k / 9) - 1;
    let r = vec3f(o) + h3(i + o, m) - f; d = min(d, dot(r, r));
  }
  return 1.0 - clamp(sqrt(d), 0.0, 1.0);
}
@compute @workgroup_size(4, 4, 4)
fn bakeA(@builtin(global_invocation_id) id: vec3u) {
  let p = (vec3f(id) + 0.5) / 128.0; let e = 1.0 / 128.0;
  let g = vec3f(layer(p + vec3f(e, 0, 0)) - layer(p - vec3f(e, 0, 0)),
                layer(p + vec3f(0, e, 0)) - layer(p - vec3f(0, e, 0)),
                layer(p + vec3f(0, 0, e)) - layer(p - vec3f(0, 0, e))) / (2.0 * e * 16.0);
  textureStore(A, id, vec4f(g, layer(p) * 0.9));
}
@compute @workgroup_size(4, 4, 4)
fn bakeC(@builtin(global_invocation_id) id: vec3u) {
  let p = (vec3f(id) + 0.5) / 128.0;
  let pn = 0.5 + 0.9 * (val(p * 4.0, 4) + 0.5 * val(p * 8.0, 8) + 0.25 * val(p * 16.0, 16));
  let w = worley(p, 4) * 0.625 + worley(p, 8) * 0.25 + worley(p, 16) * 0.125;
  let d = worley(p, 12) * 0.6 + worley(p, 24) * 0.4;
  textureStore(C, id, vec4f(clamp(pn * 0.45 + w * 0.6, 0.0, 1.0), w, d, pn));
}
`,re=`// Cloud density per metre. The sky pass draws it and the cloud map bakes its shade, so both see the same clouds.\r
fn cloudAt(p: vec3f, cheap: bool) -> f32 {\r
  let thick = F.cloud.y - F.cloud.x;\r
  let y = (p.y - F.cloud.x) / thick;\r
  if (y < 0.0 || y > 1.0) { return 0.0; }\r
  let ft = fairTop(&F);\r
  let drift = vec3f(-F.advection.x, -0.9 * F.time, -F.advection.y);\r
  // Group towers on moist patches several kilometres across. Tilt the upper lobes\r
  // downwind. Broken strands of condensate at the base share the same drift.\r
  var fair = 0.0;\r
  if (y < ft && F.cloud.z > 0.001) {\r
    let h = y / ft;\r
    let lean = F.weather.xy * min(68.0, thick * ft * 0.045) * h;\r
    let w = p.xz + drift.xz - lean;\r
    let mass = textureSampleLevel(nC, sRep, vec3f(w.x / 28600.0, 0.37, w.y / 21800.0), 0.0);\r
    let offs = w + (mass.xy - 0.5) * 1420.0;\r
    let bank = textureSampleLevel(nC, sRep, vec3f(offs.x / 12700.0, 0.64 + h * 0.038, offs.y / 9100.0), 0.0);\r
    let footprint = 0.52 * mass.w + 0.48 * bank.w + 0.09 * (mass.y - 0.5);\r
    let floor_ = 0.038 + 0.14 * mass.y + 0.085 * (bank.w - 0.45);\r
    let above = h - floor_;\r
    let width = footprint - (0.653 - 0.57 * F.cloud.z);\r
    let core = width - 0.46 * pow(max(0.0, above - 0.16), 1.65)\r
      - 0.145 * (1.0 - smoothstep(-0.07, 0.13, above));\r
    if (core > -0.28 && above > -0.11) {\r
      let q = vec3f(offs.x, (p.y + drift.y) * 1.14, offs.y);\r
      let bulge = textureSampleLevel(nC, sRep, q / 5640.0, 0.0);\r
      let lobes = textureSampleLevel(nC, sRep, (q + 280.0 * (bulge.xyz - 0.5)) / 2370.0, 0.0);\r
      let billows = 0.52 * (bulge.y - 0.47) + 0.32 * (lobes.y - 0.47) + 0.18 * (lobes.z - 0.5);\r
      let base = smoothstep(-0.09, 0.13, above + 0.19 * (lobes.x - 0.47) + 0.12 * (bulge.w - 0.5));\r
      let top = 1.0 - smoothstep(0.76, 1.0, h);\r
      var shape = core + billows * (0.61 + 0.22 * base);\r
      if (!cheap && shape > -0.09) {\r
        let erosion = textureSampleLevel(nC, sRep, (q + (lobes.xyz - 0.5) * 142.0) / 976.0, 0.0);\r
        shape -= (1.0 - 0.65 * erosion.y - 0.35 * erosion.z) * 0.15;\r
        shape += (erosion.w - 0.5) * 0.07;\r
      } else {\r
        shape -= 0.039;\r
      }\r
      fair = smoothstep(-0.071, 0.188, shape) * base * top * (0.45 + 0.36 * bulge.x);\r
    }\r
  }\r
  var storm = 0.0;\r
  for (var i = 0; i < 6; i++) {\r
    let s = F.storms[i];\r
    if (s.peak <= 0.0) { continue; }\r
    let a = (F.simTime - s.t0) / s.dur;\r
    let env = smoothstep(-0.35, 0.1, a) * (1.0 - smoothstep(0.95, 1.35, a));\r
    if (env <= 0.0) { continue; }\r
    // Tilt the growing updraft and feed a hazy ice fan downstream of the crown.\r
    let mature = smoothstep(-0.32, 0.23, a);\r
    let fade = smoothstep(0.82, 1.31, a);\r
    let top = 0.32 + 0.61 * mature;\r
    let h = y / top;\r
    if (h > 1.14) { continue; }\r
    let origin = s.p + s.v * (F.simTime - s.t0);\r
    let adv = F.weather.xy + s.v + vec2f(0.32, 0.46);\r
    let axis = adv / max(0.4, length(adv));\r
    let delta = p.xz - origin;\r
    let uv = vec2f(dot(delta,axis), dot(delta,vec2f(-axis.y,axis.x)))/max(820.0,s.r);\r
    let bend = (0.45 + 0.99*min(1.0,length(s.v)*0.12))*h*h;\r
    let pt = uv - vec2f(bend, 0.28*sin(h*5.6));\r
    let foot = 1.0 - smoothstep(0.02, 0.35, h);\r
    let anvil = smoothstep(0.68, 0.89, h)*mature;\r
    let spread = anvil*(0.4 + 0.6*smoothstep(-0.1,0.54,a));\r
    let core = length((pt-vec2f(1.8*spread,0.0))/vec2f(1.1+2.34*spread+foot*0.89, 0.92+1.37*spread+foot*0.64));\r
    // Younger lobes around the feeder flank are lower and broader than the updraft.\r
    let child = length(vec3f((pt-vec2f(-1.0,0.57))*vec2f(0.8,1.06),(h-0.24)*2.09));\r
    let rear = length(vec3f((pt-vec2f(0.36,-0.95))*vec2f(0.7,1.02),(h-0.29)*1.91));\r
    let d = min(core,min(child,rear));\r
    if (d>1.86) { continue; }\r
    let rel = vec3f(delta.x,p.y-F.cloud.x-F.simTime*1.66,delta.y);\r
    let shelf = textureSampleLevel(nC,sRep,rel/9650.0,0.0);\r
    let bulk = textureSampleLevel(nC,sRep,(rel+940.0*(shelf.xyz-0.5))/5000.0,0.0);\r
    let lobe = textureSampleLevel(nC,sRep,(rel+390.0*(bulk.xyz-0.5))/1960.0,0.0);\r
    let detail = 0.52*(shelf.y-0.49)+0.37*(bulk.y-0.47)+0.27*(lobe.y-0.48)+0.14*(lobe.z-0.50);\r
    let dd = d - detail*mix(2.12,1.26,anvil) + 0.24*fade;\r
    let cap = 1.0-smoothstep(0.89,1.03,h - detail*mix(0.23,0.13,anvil)+0.06*d*d);\r
    let lift = 0.028+0.095*fade+0.094*smoothstep(0.7,1.51,d)+0.026*shelf.w;\r
    let ragged = smoothstep(-0.029,0.032,y-lift+0.19*detail);\r
    let shape = 1.0 - smoothstep(0.65,1.15,dd);\r
    storm = max(storm,shape*cap*ragged*min(env*2.65,1.0)*mix(0.93,0.32,anvil));\r
  }\r
  // Layer cloud of a system or of lifted air: a grey sheet from the base up to its top, broken where the cover is low.\r
  var deck = 0.0;\r
  let dc = F.cloud2.y; let dtop = F.cloud2.z;\r
  if (dc > 0.0 && y < dtop) {\r
    let w = p.xz + drift.xz * 1.5 - F.weather.xy * y * 135.0;\r
    let a = textureSampleLevel(nC, sRep, vec3f(w.x / 21800.0, 0.21, w.y / 16000.0), 0.0);\r
    let fold = textureSampleLevel(nC,sRep,(p + drift + 405.0 * (a.xyz-0.5)) / vec3f(4300,2380,6400),0.0);\r
    let v = 0.78 * a.w + 0.22 * fold.w - (0.91 - dc * 0.95);\r
    let centre = y / max(0.005,dtop) + (fold.y-0.44)*0.18;\r
    deck = smoothstep(0.0, 0.24, v) * smoothstep(0.0, 0.16, centre) *\r
      (1.0-smoothstep(0.72, 1.0, centre)) * (0.22 + 0.45 * fold.y);\r
  }\r
  if (F.cyclone.w>10.0) {\r
    let organized=smoothstep(12.0,26.0,F.cyclone.w);\r
    // Resolve the deck in world space. The surrounding system can be visible\r
    // at the horizon even inside a completely clear eye.\r
    deck=mix(deck,tropicalCloud(p,cheap)*50.0,organized);\r
    fair*=1.0-organized;\r
    let rr=distance(p.xz,F.cyclone.xy)/F.cyclone.z;\r
    storm*=mix(1.0,smoothstep(.54,.89,rr),smoothstep(24.0,48.0,F.cyclone.w));\r
  }\r
  var d = max(max(storm, fair), deck);\r
  if (d <= 0.0) { return 0.0; }\r
  // Billows eat into the edges. Thick cores keep their shape.\r
  if (!cheap) {\r
    let small = textureSampleLevel(nC, sRep, (p + drift) / 618.0, 0.0);\r
    d -= (0.69 - small.z * 0.6 - small.y * 0.4) * select(.38,.063,F.cyclone.w>21.0) * (1.0 - d);\r
  }\r
  return clamp(d, 0.0, 1.0) * 0.02;\r
}\r
`,ie=`// Sun shade of the drawn clouds. A texel is a point on the cloud base plane. It holds the optical depth\r
// up the sun ray from there to seven heights in the cloud layer (cmK0, cmK1) and to the top.\r
// Layer 0 holds the four knots in the fair cumulus, layer 1 the three in storm towers and the top.\r
@group(0) @binding(0) var<uniform> F: Frame;\r
@group(0) @binding(1) var nC: texture_3d<f32>;\r
@group(0) @binding(2) var sRep: sampler;\r
@group(0) @binding(3) var CMo: texture_storage_2d_array<rgba16float, write>;\r
\r
@compute @workgroup_size(8, 8)\r
fn cloudMap(@builtin(global_invocation_id) id: vec3u) {\r
  let n = F.cmap.w;\r
  if (f32(id.x) >= n || f32(id.y) >= n) { return; }\r
  let q = F.cmap.xy + ((vec2f(id.xy) + 0.5) / n - 0.5) * 2.0 * F.cmap.z;\r
  let s = sunSlope(&F); let k = length(vec3f(s.x, 1.0, s.y)); let thick = F.cloud.y - F.cloud.x;\r
  var od = 0.0; var h0 = 0.0;\r
  let k0 = cmK0(&F); let k1 = cmK1(&F); let ft = fairTop(&F);\r
  var ks = array<f32, 7>(k0.x, k0.y, k0.z, k0.w, k1.x, k1.y, k1.z);\r
  var vs: array<f32, 7>; var kn = 0;\r
  // A low sun crosses the layer over many kilometres. The steps must stay short sideways as well as up,\r
  // or a cloud falls between two steps and the shade gets stripes.\r
  let side = length(s);\r
  // Layer cloud above the cumulus needs the upper march too.\r
  var storms = (F.cloud2.y > 0.0 && F.cloud2.z > ft) || F.cyclone.w>10.0;\r
  for (var i = 0; i < 6; i++) { if (F.storms[i].peak > 0.0) { storms = true; } }\r
  let nf = i32(clamp(ceil(ft * thick * max(1.0 / 60.0, side / 90.0)), 8.0, 160.0));\r
  let nu = select(0, i32(clamp(ceil((1.0 - ft) * thick * max(1.0 / 150.0, side / 200.0)), 6.0, 100.0)), storms);\r
  for (var i = 1; i <= nf + nu; i++) {\r
    var h1 = ft * f32(i) / f32(nf);\r
    if (i > nf) { h1 = ft + (1.0 - ft) * f32(i - nf) / f32(nu); }\r
    let rise = 0.5 * (h0 + h1) * thick;\r
    let prev = od;\r
    od += cloudAt(vec3f(q.x + s.x * rise, F.cloud.x + rise, q.y + s.y * rise), false) * (h1 - h0) * thick * k;\r
    while (kn < 7 && h1 >= ks[kn]) { vs[kn] = mix(prev, od, (ks[kn] - h0) / (h1 - h0)); kn++; }\r
    h0 = h1;\r
  }\r
  // Knots above the end of the march (no storms) see all of it.\r
  while (kn < 7) { vs[kn] = od; kn++; }\r
  textureStore(CMo, vec2i(id.xy), 0, vec4f(vs[0], vs[1], vs[2], vs[3]));\r
  textureStore(CMo, vec2i(id.xy), 1, vec4f(vs[4], vs[5], vs[6], od));\r
}\r
`,M=[.46,.268,.135],ae=[.32,.168,.075],N=[.73,.62,.47],P=[.93,.918,.844],F=[.104,.36,.497],I=[.097,.158,.173];function L(e,t,n,r,i){let a=(e,t,n)=>[e[0]+t*r,e[1],e[2]+n*r];e.quad(a(t,-1,0),a(n,-1,0),a(n,1,0),a(t,1,0),i),e.quad(a(t,0,-1),a(t,0,1),a(n,0,1),a(n,0,-1),i)}function R(e,t){let n=t?[[-8.7,1.69,2.78],[-7,2.15,2.11],[-5,2.32,1.68],[-2,2.46,1.38],[1,2.42,1.26],[4,2.17,1.35],[6.4,1.53,1.61],[8.4,.62,2.07],[9.4,.04,2.62]]:[[-3.72,.96,.68],[-2,1.04,.62],[0,1.09,.62],[2,.95,.72],[3.3,.58,.9],[3.94,.06,1.12]],r=t?-1.04:-.46,i=(e,t,i)=>{let[a,o,s]=n[e];return[t*o*(.46+.54*Math.sqrt(i)),r+(s-r)*i,a*(.85+.15*i)]},a=t?[0,.27,.47,.81,.89,.97,1]:[0,.32,.71,.82,.96,1],o=t?[ae,[.54,.255,.104],M,P,F,ae]:[F,P,F,P,F];for(let r=1;r<n.length;r++){for(let t of[-1,1])for(let n=1;n<a.length;n++){let s=a[n-1],c=a[n],l=t>0?r:r-1,u=t>0?r-1:r;e.quad(i(l,t,s),i(u,t,s),i(u,t,c),i(l,t,c),o[n-1])}e.quad(i(r-1,-1,.81),i(r,-1,.81),i(r,1,.81),i(r-1,1,.81),t?[.68,.51,.307]:[.67,.8,.79])}for(let r of[0,n.length-1])e.quad(i(r,1,0),i(r,-1,0),i(r,-1,1),i(r,1,1),t?M:P)}function oe(e){let t=e(),n=e();R(t,!0),R(n,!1),t.box(-1.86,1.16,-7,1.86,2.19,-2.45,M),t.box(-1.72,2.18,-6.77,1.72,3.87,-2.55,P),t.box(-1.81,2.62,-6.34,1.81,3.53,-2.48,I);for(let e of[-1.8,1.8]){for(let n=0;n<5;n++){let r=-6.37+n*.96;t.box(e-.072,2.39,r-.064,e+.072,3.81,r+.064,M)}for(let n of[-6.4,-4.63,-2.73])L(t,[e,3.61,n],[e,5,n],.048,M);for(let n of[-7,-4,-1,2,4]){let r=e*1.29;t.lathe([[.22,.26],[.29,.32],[.29,.82],[.24,.89]],8,I,r,n)}}for(let e of[-1.1,-.38,.38,1.1])t.box(e-.043,2.39,-2.52,e+.043,3.76,-2.46,M);t.box(-2.04,3.82,-7.26,2.04,4.07,-2.23,M),t.box(-1.97,4.94,-6.69,1.97,5.07,-2.41,P),t.lathe([[.172,.84],[.125,8.4],[.072,11.87]],9,M,0,1.74),t.lathe([[.1,11.86],[.122,12.16]],8,[1,.76,.38],0,1.74,0),L(t,[0,3.9,7.34],[0,12.1,-4.82],.076,M),L(t,[0,3.8,7.34],[0,11.82,-4.82],.174,N);for(let e of[-1,1])L(t,[0,10.94,1.74],[1.9*e,1.45,-1.92],.027,N),L(t,[0,10.94,1.74],[1.8*e,1.61,4.8],.026,N);L(t,[0,11.87,1.74],[0,2.65,9.27],.025,N),L(t,[0,1.03,8.46],[0,3.43,10.09],.13,M),t.box(-1.35,.8,3,1.35,1.62,5.04,M),n.box(-.44,.5,-.19,.44,1.5,.61,P),n.box(-.48,1.24,.49,.48,1.87,.61,I),n.box(-.31,-.33,-4.07,.31,.99,-3.61,I),n.box(-1.03,2.19,-2.1,1.03,2.3,.64,F);for(let e of[-.9,.9])for(let t of[.4,-1.94])n.lathe([[.037,.49],[.042,2.22]],6,P,e,t);return n.box(-.81,.43,-2.3,.81,.66,-1.83,P),{dhow:t,launch:n}}var z=[.346,.288,.214],se=[.21,.36,.219];function ce(e){let t=i(53278);e.lathe([[.38,-.91,0],[.28,.38,.036],[.177,1.19,.09],[.09,2.2,.18]],7,z);for(let n=0;n<7;n++){let r=n*2.398,i=Math.cos(r),a=Math.sin(r),o=1.72+t()*.72,s=(e,t,n=0)=>[e*i-n*a,t,e*a+n*i],c=(t,n,r,i,a)=>{let o=(e,t,n,r)=>s(e+r*Math.cos(n*1.25664),t,r*Math.sin(n*1.25664));for(let s=0;s<5;s++)e.quad(o(t,n,s,a),o(r,i,s,a*.61),o(r,i,s+1,a*.61),o(t,n,s+1,a),z,.17)},l=2.46+1.36*t(),u=.78+t()*.39;c(.04,.56,o*.6,1.38,.159),c(o*.6,1.38,o,l,.111);let d=[.233*u,.347*u,.179*u];e.blob(s(o,l),[2.12,1.61,1.93],.67,d,t,.5,6);for(let t of[-1,1])e.quad(s(o+.07,l-.96,.88*t),s(o+1.76,l-1.5,1.45*t),s(o+2.37,l+.47,.74*t),s(o+.21,l+1.02,.36*t),d,.56);for(let n=0;n<3;n++){let[n,,r]=s(o*(.38+.9*t()),0,(t()-.5)*1.67);e.lathe([[.045,-.4],[.011,.14+.35*t()]],4,z,n,r,0)}}e.blob([0,3.8,0],[2.62,1.71,2.36],.54,se,t,.48,6)}function le(e,t,n,r,i,a,o){let s=e.vert([t,n+a,r],[0,1,0],o,.51),c=e.vert([t,n-a,r],[0,-1,0],o,.45);for(let l=0;l<7;l++){let u=l*Math.PI*2/7,d=Math.cos(u),f=Math.sin(u);e.vert([t+i*d,n+a*.18*(l%2),r+i*f],[d,0,f],o,.5);let p=c+1+l,m=c+1+(l+1)%7;e.index.push(s,m,p,c,p,m)}}function ue(e){let t=e(),n=e(),r=e(),i=e(),a=e();ce(a),t.lathe([[.28,-.76],[.14,3.49]],5,z,0,0,.09),i.lathe([[.38,-.86],[.14,2.94]],4,z,0,0,.09);for(let e=0;e<5;e++){let n=e*2.399,r=Math.cos(n),a=Math.sin(n),o=Math.sin(n*3.8);le(t,r*1.48,3.46+.4*o,a*1.48,2.07,.95,[.266,.32,.176]),le(i,r*1.72,3.22+.39*o,a*1.72,2.49,1.91,se)}le(r,0,.34,0,.78,.48,[.351,.341,.247]),n.lathe([[.35,-.78],[.23,3.65],[.27,7.38]],5,[.42,.34,.25],0,0,.09);for(let e=0;e<24;e++){let t=e*2.399,r=Math.cos(t),i=Math.sin(t),a=e/24,o=(e,t,n)=>[r*e-i*n,t,i*e+r*n],s=3.25-1.38*a,c=8.33-3.68*a,l=e>21?[.462,.384,.275]:[.246,.308,.178];n.quad(o(0,7.2,-.08),o(0,7.2,.08),o(s*.68,c,.42),o(s*.68,c,-.42),l,.77),n.quad(o(s*.68,c,-.42),o(s*.68,c,.42),o(s,c-1.48,.13),o(s,c-1.48,-.13),l,.92)}return{mangrove:a,mangroveFar:i,palmFar:n,ghafFar:t,shrubFar:r}}var de={palm:[`palmFar`,.63],ghaf:[`ghafFar`,.395],shrub:[`shrubFar`,.153],mangrove:[`mangroveFar`,.392]},et=class{data=new Float32Array;split(e,t,n,r){this.data.length<t*16&&(this.data=new Float32Array(e.length));let i=0,a=t;for(let o=0;o<t*16;o+=16){let t=e[o]-n[0],s=e[o+1]-n[1],c=e[o+2]-n[2],l=e[o+5]*r,u=16*(t*t+s*s+c*c<l*l?i++:--a);for(let t=0;t<16;t++)this.data[u+t]=e[o+t]}return i}},B=[.93,.94,.93],V=[.105,.105,.121],tt=[.13,.218,.26],nt=[.72,.76,.78],rt=[.97,.965,.92],it=[.82,.12,.064],H=.83,U=.87,at=.92;function W(e,t,n,r,i){return[[i-t,e,n],[t-i,e,n],[t,e,n-i],[t,e,i-r],[t-i,e,-r],[i-t,e,-r],[-t,e,i-r],[-t,e,n-i]]}function G(e,t,n,r,i=1){for(let a=0;a<8;a++){let o=(a+1)%8;e.quad(t[a],t[o],n[o],n[a],r,i)}}function ot(e,t,n,r=1){e.quad(t[0],t[1],t[2],t[7],n,r),e.quad(t[7],t[2],t[3],t[6],n,r),e.quad(t[6],t[3],t[4],t[5],n,r)}function st(e,t,n,r,i){let a=(e,a,o)=>[t*(n+e),i*(1+a*Math.sin(o*Math.PI/7)),r+i*a*Math.cos(o*Math.PI/7)];for(let n=0;n<14;n++){let r=-t*n,i=r-t;if(e.quad(a(-.16,1,r),a(.13,1,r),a(.13,1,i),a(-.16,1,i),V,H),e.quad(a(.13,1,r),a(.13,1,i),a(.15,.84,i),a(.15,.84,r),V,H),e.quad(a(.15,.84,r),a(.15,.84,i),a(.15,.62,i),a(.15,.62,r),V,H),e.quad(a(.15,.62,r),a(.15,.62,i),a(.15,.53,i),a(.15,.53,r),nt,U),e.quad(a(.15,.53,r),a(.15,.53,i),a(.153,.215,i),a(.153,.215,r),n%2?V:nt,n%2?H:U),e.quad(a(.153,.215,r),a(.153,.215,i),a(.164,0,i),a(.164,0,r),nt,U),n<7){let r=t>0?7-n:n;e.quad(a(.106,1.14,r),a(.106,1.14,r-t),a(.111,1.024,r-t),a(.111,1.024,r),V,H)}}}function ct(e){function t(t){let n=t===2,r=t===0,i=e(),a=n?.903:.878,o=r?2.178:2.359,s=n?1.056:.942,c=n?1.705:1.492,l=n?.376:.334,u=W(l*.94,a-.046,o-.11,o-.1,.21),d=W(l+.141,a,o,o,.164),f=W(s-.124,a-.012,o-.054,o-.014,.175),p=W(s,a-.062,o-.24,o-.15,.192);G(i,u,d,V,H),G(i,d,f,B),G(i,f,p,B),ot(i,p,B),i.box(-a+.18,.245,-o+.35,a-.18,l+.056,o-.35,V,H);let m=W(s+.006,a-.065,1.246,r||n?o-.202:1.758,.117),h=W(s+.047,a-.088,1.174,r||n?o-.235:1.689,.123),g=W(c-.066,a-.192,n?.64:.396,r||n?o-.506:1.034,.126),_=W(c,a-.255,n?.555:.285,r||n?o-.62:.889,.115);G(i,m,h,V,H),G(i,h,g,tt,at),G(i,g,_,B),ot(i,_,B);for(let e of[1,3,5,7]){let t=(e+1)%8,n=([e,t,n])=>[e*1.013,t,n*1.009];i.quad(n(h[e]),n(h[t]),n(g[t]),n(g[e]),B)}i.box(-.495,l+.105,o-.06,.495,s-.192,o+.01,V,H);for(let e=0;e<3;e++)i.box(-.47,l+.231+e*.068,o+.011,.47,l+.246+e*.068,o+.016,nt,U);i.box(-.174,l+.129,o+.012,.174,l+.255,o+.028,[.98,.722,.092],U),i.box(-.186,l+.193,-o-.016,.186,l+.324,-o+.018,[.98,.722,.092],U);for(let e of[-1,1]){for(let t of[o-.917,.788-o])st(i,e,a-.082,t,l);let t=(t,n,r)=>[e*(t+.009),n,r],u=a-.088,d=a-.192,f=(n,r,a)=>{let o=e*a;i.quad(t(u,s+.046,n+o),t(u,s+.046,n-o),t(d,c-.065,r-o),t(d,c-.065,r+o),V,H)};f(-.21,-.264,.057),(r||n)&&f(-1.32,-1.15,.049);for(let t of[-1.002,-.067])i.box(e*a-.022,s-.207,t-.146,e*a+.022,s-.162,t+.06,nt,U);i.box(.946*e-.113,s+.028,.816,.946*e+.113,s+.136,1.04,V,H),i.box(.962*e-.104,s+.051,.798,.962*e+.104,s+.142,.818,tt,at),n&&i.box(.54*e-.024,c-.024,-1.71,.54*e+.024,c+.067,.38,V,H);let p=.615*e;i.box(p-.162,s-.338,o-.105,p+.162,s-.174,o+.006,V,H),i.box(p-.145,s-.302,o+.007,p+.145,s-.209,o+.024,rt,.2),i.box(p-.174,s-.311,-o-.022,p+.174,s-.148,.092-o,it,.26),i.box(p-.145,s-.296,-o-.034,p+.145,s-.276,-o-.023,rt,U)}return i}return{hatch:t(0),car:t(1),suv:t(2)}}var lt=[`hatch`,`car`,`suv`,`rescue`,`ambulance`,`utility`];function ut(e,t,n){let r=[];for(let n of lt){let i=e.get(n);if(!i)continue;let a=i.data,o=n===`hatch`?2.18:n===`car`||n===`suv`?2.36:2.77;for(let e=0;e<i.count*16;e+=16){let n=(a[e]-t[0])**2+(a[e+2]-t[2])**2;n<6400&&r.push({d:n,a,i:e,l:o})}}r.sort((e,t)=>e.d-t.d);for(let e=0;e<Math.min(r.length,12);e++){let{a:t,i,l:a}=r[e],o=t[i+4],s=t[i+3],c=Math.sin(s),l=a>2.5?1.08:.973;n.set([t[i],t[i+1],t[i+2],a*o,c,Math.cos(s),l*o,Math.sin(t[i+12])],304+8*e)}}var dt=[.95,.94,.87],K=[.13,.12,.115],en=[.16,.24,.28],tn=[.92,.27,.09],q=[.62,.66,.65],nn=[1,.57,.09];function rn(e){let t=e();t.box(-.066,-1.5,-.066,.066,7.57,.066,q),t.box(-.064,7.46,0,.064,7.58,2.12,q),t.box(-.245,7.35,1.79,.245,7.55,2.78,K),t.box(-.226,7.267,1.91,.226,7.36,2.71,[1,.83,.6],0);let n=e();n.box(-.66,-.65,-.4,.66,1.46,.4,[.41,.47,.44]),n.box(-.7,1.46,-.46,.7,1.56,.46,q),n.box(-.28,.66,.4,.28,1.01,.415,nn);for(let e of[-.44,0,.44])n.lathe([[.08,1.55],[.1,1.65],[.055,1.7],[.092,1.8],[.036,1.95]],6,K,e,0);let r=e();r.lathe([[.14,-.4],[.65,.3],[.025,1.82]],6,dt);let i=(t,n,r)=>{let i=e();if(i.box(-1,.38,-2.82,1,1.13,2.66,t),i.box(-.98,1.12,.2,.98,2.06,1.83,t),i.box(-.92,1.28,1.8,.92,1.96,1.84,en),i.box(-1,1.29,.53,1,1.94,1.72,en),i.box(-1.03,.38,2.64,1.03,.58,2.74,K),i.box(-.55,.66,2.66,.55,1.05,2.69,K),i.box(-1,.38,-2.91,1,.53,-2.8,q),r){i.box(-.84,1.11,-2.68,.84,1.22,-.32,K);for(let e of[-.95,.95])i.box(e-.054,1,-2.82,e+.054,1.52,.21,t),i.box(e-.064,1.46,-2.33,e+.064,2.15,-2.19,q);for(let e of[-.47,.47])i.box(e-.062,2.11,-2.89,e+.062,2.18,.32,q);for(let e=-2.71;e<.3;e+=.38)i.box(-.42,2.1,e,.44,2.155,e+.047,q)}else{i.box(-1.01,1.1,-2.82,1.01,2.39,.31,t),i.box(-.8,2.39,-1.88,.8,2.47,-1.15,q),i.box(-.92,1.42,-2.86,.92,2.09,-2.8,en),i.box(-.045,.58,-2.88,.045,2.25,-2.86,K);for(let e of[-1,1]){let t=e*1.014;if(i.box(t-.01,.85,-2.8,t+.01,1.09,1.75,n?tn:dt),n)for(let n=0;n<3;n++){let r=(r,i)=>[t+e*.015,1.72+r*Math.cos(n*Math.PI/3)+i*Math.sin(n*Math.PI/3),-1.28+r*Math.sin(n*Math.PI/3)-i*Math.cos(n*Math.PI/3)];i.quad(r(-.44,-.105),r(.44,-.105),r(.44,.105),r(-.44,.105),[.1,.39,.74])}else for(let e=-2.68;e<-.05;e+=.84)i.box(t-.015,1.2,e,t+.015,2.19,e+.74,q)}}for(let e of[-1,1]){for(let t of[-1.85,1.68]){let n=e;for(let r=0;r<12;r++){let a=(e,r,i)=>[n+e,.435+r*Math.sin(i*Math.PI/6),t+r*Math.cos(i*Math.PI/6)];i.quad(a(-.11,.44,r),a(.11,.44,r),a(.11,.44,r+1),a(-.11,.44,r+1),K),i.quad(a(.11*e,.44,r),a(.11*e,.44,r+1),a(.11*e,.22,r+1),a(.11*e,.22,r),K),i.quad(a(.11*e,.22,r),a(.11*e,.22,r+1),a(.11*e,0,r+1),a(.11*e,0,r),q)}}let t=e*.792;i.box(t-.16,.74,2.66,t+.16,1.01,2.72,dt,.2),i.box(t-.12,.6,-2.91,t+.12,.92,-2.85,[1,.15,.05],.26),i.box(t*1.41-.08,1.24,1.35,t*1.41+.08,1.57,1.49,K);let n=r?nn:e===1?[.14,.49,1]:[1,.07,.025];i.box(e*.43-.386,2.06,.98,e*.43+.386,2.24,1.35,n,e>0?.42:.55)}return i};return{pole:t,feeder:n,arc:r,ambulance:i(dt,!0,!1),rescue:i([.85,.115,.092],!1,!1),utility:i(nn,!1,!0)}}var an=class{verts=[];index=[];count=0;vert(e,t,n,r=1){return this.verts.push(...e,...t,...n,r),this.count++}quad(e,t,n,i,a,o=1){let s=d(r(f(t,e),f(i,e))),c=this.vert(e,s,a,o);this.vert(t,s,a,o),this.vert(n,s,a,o),this.vert(i,s,a,o),this.index.push(c,c+1,c+2,c,c+2,c+3)}box(e,t,n,r,i,a,o,s=1){this.quad([e,t,a],[r,t,a],[r,i,a],[e,i,a],o,s),this.quad([r,t,n],[e,t,n],[e,i,n],[r,i,n],o,s),this.quad([r,t,a],[r,t,n],[r,i,n],[r,i,a],o,s),this.quad([e,t,n],[e,t,a],[e,i,a],[e,i,n],o,s),this.quad([e,i,a],[r,i,a],[r,i,n],[e,i,n],o,s)}lathe(e,t,n,r=0,i=0,a=1){let o=this.count;e.forEach(([o,s,c],l)=>{let u=e[Math.max(0,l-1)],d=e[Math.min(e.length-1,l+1)],f=d[0]-u[0],p=d[1]-u[1],m=Math.hypot(f,p)||1;for(let e=0;e<=t;e++){let l=e/t*Math.PI*2,u=Math.cos(l),d=Math.sin(l);this.vert([r+u*o,s,i+d*o],[u*p/m,-f/m,d*p/m],n,c??a)}});for(let n=0;n<e.length-1;n++)for(let e=0;e<t;e++){let r=o+n*(t+1)+e,i=r+t+1;this.index.push(r,i,i+1,r,i+1,r+1)}}blob(e,t,n,r,i,a=1,o=9){let s=this.count,c=Math.max(5,o-3),l=[];for(let e=0;e<=c;e++)for(let t=0;t<=o;t++){let r=e===0||e===c;l.push(t===o?l[e*(o+1)]:r?1:1+(i()-.5)*n)}for(let n=0;n<=c;n++)for(let s=0;s<=o;s++){let u=n/c*Math.PI,f=s/o*Math.PI*2,p=l[n*(o+1)+s],m=[Math.sin(u)*Math.cos(f),Math.cos(u),Math.sin(u)*Math.sin(f)],h=.85+.2*i();this.vert([e[0]+m[0]*t[0]*p,e[1]+m[1]*t[1]*p,e[2]+m[2]*t[2]*p],d([m[0]/t[0],m[1]/t[1],m[2]/t[2]]),[r[0]*h,r[1]*h,r[2]*h],a)}for(let e=0;e<c;e++)for(let t=0;t<o;t++){let n=s+e*(o+1)+t,r=n+o+1;this.index.push(n,n+1,r+1,n,r+1,r)}}},J=[.86,.83,.77],Y=[.8,.71,.58],X=[.68,.56,.43],on=[.36,.24,.15],sn=[.13,.15,.18];function Z(e,t,n,r,i,a,o,s){let c=.22,l=.75;e.box(t,a,n,r,o,i,s),e.box(t,o,n,r,o+l,n+c,s),e.box(t,o,i-c,r,o+l,i,s),e.box(t,o,n,t+c,o+l,i,s),e.box(r-c,o,n,r,o+l,i,s);let u=Math.max(a,0)+1.1,d=.04;[[t,r,!0,i+d],[t,r,!0,n-d],[n,i,!1,r+d],[n,i,!1,t-d]].forEach(([t,n,r,i],a)=>{let o=Math.max(1,Math.floor((n-t)/3.1));for(let s=0;s<o;s++){let c=t+(s+.5)*(n-t)/o,l=.5,d=1.35,f=a%2==0?1:-1,p=(e,t)=>r?[c+e*f,t,i]:[i,t,c-e*f];e.quad(p(-.5,u),p(l,u),p(l,u+d),p(-.5,u+d),sn,0)}})}function cn(e){let t=()=>new an,n=[.63,.61,.575],r=[.55,.57,.6],i=[.16,.17,.19],a=t();for(let e=0;e<4;e++)Z(a,-9,-8,9,8,e?3.3*e:-2.5,3.3*(e+1),e%2?[.84,.81,.75]:J);a.lathe([[1.2,13.2],[1.2,15],[0,15]],10,[.85,.85,.86],5,4);let o=t();Z(o,-14,-6,14,6,-2.5,3.6,Y),Z(o,-14,-6,0,6,3.6,7,Y),o.lathe([[.08,0],[.06,11]],6,r,6,9),o.quad([6,9.2,9],[8.6,9.2,9],[8.6,10.8,9],[6,10.8,9],[.75,.15,.12]);let s=t();Z(s,-10,-7,10,7,-2.5,4,J),s.box(-1.6,1.6,7.02,1.6,2.4,7.14,[.75,.12,.1]),s.box(-.4,.4,7.02,.4,3.6,7.14,[.75,.12,.1]);let c=t();Z(c,-6,-5,6,5,-2.5,3.6,[.82,.8,.76]),c.box(-6.05,2.6,-5.05,6.05,3,5.05,[.12,.25,.55]);let l=t();Z(l,-15,-5,15,5,-2.5,3.4,Y);for(let e=0;e<6;e++){let t=-12.5+e*5;l.quad([t-2.2,3.2,5],[t+2.2,3.2,5],[t+2.2,2.4,8],[t-2.2,2.4,8],[[.7,.2,.15],[.2,.45,.5],[.85,.65,.25]][e%3])}let u=t();u.box(-2.2,-1,-1.6,2.2,2.7,1.6,J),u.quad([-2.4,2.6,1.6],[2.4,2.6,1.6],[2.4,2.1,3],[-2.4,2.1,3],[.8,.3,.1]),u.box(-1.5,2.7,-.2,1.5,3.5,.2,[.9,.75,.2]);let d=t();for(let e of[-3,3])d.box(-6,-.5,e-2.2,6,2.7,e+2.2,[.82,.76,.3]),d.lathe([[.35,2.6],[.3,5.5]],8,i,4.5,e);d.box(-7,-1,-6,-6.4,2,6,n);let f=t();f.quad([-15,.6,1],[15,.6,1],[15,2,-1],[-15,2,-1],[.08,.12,.26]);for(let e=-15;e<=15;e+=5)f.box(e-.08,-.8,-.1,e+.08,1.4,.1,r);let p=t();for(let[e,t]of[[-2,-2],[2,-2],[2,2],[-2,2]])p.box(e-.15,-1,t-.15,e*.3+.15,24,t*.3+.15,r);for(let e of[16,21])p.box(-6,e,-.2,6,e+.5,.2,r);p.box(-1.5,-.6,-6,1.5,3,-2,n);let m=t();for(let[e,t]of[[-1.6,-1.6],[1.6,-1.6],[1.6,1.6],[-1.6,1.6]])m.box(e-.15,-1,t-.15,e+.15,7,t+.15,r);m.lathe([[2.4,7],[2.5,7.2],[2.5,10.5],[1.8,11.2],[0,11.4]],18,[.78,.8,.82]),m.box(-2.5,-.8,3,-.5,.9,4.5,n);let h=t();h.box(-9,-1,-6,9,5,0,[.7,.68,.62]),h.quad([-9.5,5.2,.5],[9.5,5.2,.5],[9.5,5.2,-6.5],[-9.5,5.2,-6.5],[.55,.52,.48]);for(let e of[-6,0,6])h.box(e-1.2,.4,1.5,e+1.2,2.6,3.4,[.9,.9,.88]),h.lathe([[1.1,.6],[1.1,2.8]],10,[.8,.82,.84],e,6.4),h.box(e-1.2,.3,3.4,e+1.2,.6,9,i);let g=t(),_=[.95,.95,.95];for(let e of[-1,1]){g.box(e*20-.1,0,-3.6,e*20+.1,2.4,3.6,_);for(let t of[-14,14])g.lathe([[.15,-.5],[.12,16]],6,r,e*23,t)}let v=t();for(let[e,t,n,r]of[[-8,-6,8,-5.6],[-8,5.6,8,6],[-8,-6,-7.6,6],[7.6,-6,8,6]])v.box(e,-.5,t,n,1.2,r,X);v.quad([-8,2.6,-6],[0,2.6,-6],[0,2.2,0],[-8,2.2,0],[.5,.42,.3]);for(let t=0;t<9;t++)v.blob([-5+t%3*4+e(),.55,-3+Math.floor(t/3)*3+e()],[.45,.32,.22],.2,[.25,.2,.16],e,1,6);let y=t();y.box(-4,-1,-4,4,6,4,r),y.box(-2.5,6,-2.5,2.5,8,2.5,i),y.quad([3,5,-1],[3,5,1],[16,.5,1],[16,.5,-1],i),y.lathe([[7,0],[.4,6],[0,6.2]],14,[.72,.68,.6],18,0);let b=t();for(let[e,t]of[[-6,-3],[6,-3],[6,3],[-6,3]])b.box(e-.2,-.5,t-.2,e+.2,5,t+.2,J);b.box(-7.5,5,-4.5,7.5,5.8,4.5,[.85,.25,.15]);for(let e of[-3,3])b.box(e-.5,0,-.4,e+.5,1.8,.4,[.9,.9,.9]);Z(b,-4,6,4,11,-2.5,3.2,J);let x=t();Z(x,-12,-9,12,9,-2.5,3.8,X),Z(x,-10,-7,10,7,3.8,7.4,X),Z(x,-4,-4,4,4,7.4,11,X);for(let e=0;e<12;e++){let t=-11+e*2;x.box(t-.45,3.8,8.6,t+.45,4.8,9,X)}let S=t(),C=[.82,.62,.3];S.lathe([[3.6,0],[3.8,.6],[3.2,2.4],[1.6,4.4],[1.2,5.4],[1.6,6.2],[1.8,7.2],[1.1,7.9],[.4,8.6],[.1,9.4],[0,9.5]],24,C),S.lathe([[4.6,-1],[4.6,0],[0,0]],24,n);for(let e=0;e<6;e++){let t=e/5;S.box(2.4+t*2.6-.35,1.6+t*4.6-.35,-.35,2.4+t*2.6+.35,1.6+t*4.6+.35,.35,C)}S.box(-3.4,2.2,-.3,-2.8,6.6,.3,C);let w=t();return w.quad([-60,2,20],[60,38,20],[60,38,-20],[-60,2,-20],[.93,.94,.96]),w.quad([-60,-2,20],[60,-2,20],[60,38,20],[-60,2,20],[.8,.82,.86]),w.quad([60,-2,-20],[-60,-2,-20],[-60,2,-20],[60,38,-20],[.8,.82,.86]),w.quad([60,-2,20],[60,-2,-20],[60,38,-20],[60,38,20],[.72,.74,.78]),w.box(-66,-2,-10,-60,8,10,[.6,.7,.8]),{flats:a,school:o,clinic:s,police:c,souq:l,kiosk:u,genset:d,solar:f,pylon:p,tank:m,depot:h,pitch:g,pen:v,quarry:y,petrol:b,hotel:x,dallah:S,ski:w}}function ln(){let e=i(11),t=()=>new an,n=t();Z(n,-6,-5,6,5,-2.5,3.6,J),Z(n,-6,-5,1.5,2,3.6,7,J),n.box(-1,0,5,1,2.4,5.12,on);let r=t();Z(r,-7.5,-4.5,4,4.5,-2.5,3.8,Y),Z(r,4,-4.5,8,.5,-2.5,3.2,Y),r.box(-3.2,0,4.5,-1.6,2.4,4.62,on);for(let e of[5,7.6])r.lathe([[.16,0],[.16,2.9]],8,J,e,4);r.box(4.2,2.9,.5,8.2,3.1,4.5,Y);let a=t();Z(a,-4.5,-4,4.5,4,-2.5,3.2,X),a.box(-.8,0,4,.8,2.2,4.1,on);let o=t();Z(o,-9,-8,9,8,-2.5,6,J),o.lathe([[4.4,6],[4.5,7.2],[4.35,8.8],[3.6,10.6],[2.2,12],[.8,12.8],[.06,13.4],[.05,14.8]],28,[.24,.5,.53]),o.lathe([[1.5,-2],[1.4,17]],14,J,11.2,6.2),o.lathe([[1.4,17],[2.1,17.6],[2.1,18.7],[1.3,18.7],[1.2,22],[1.5,22.3],[.9,24],[.05,25.6]],14,J,11.2,6.2);let s=t();s.lathe([[6.4,-4],[5.6,11],[5.8,11.4],[5.8,12.4],[5,12.4],[5,11.2],[0,11.2]],26,X);for(let e=0;e<13;e++){let t=e/13*Math.PI*2,n=Math.cos(t)*5.4,r=Math.sin(t)*5.4;s.box(n-.55,12.4,r-.55,n+.55,13.5,r+.55,X)}let c=t();c.lathe([[.33,-.8],[.28,.47],[.24,.97]],8,[.38,.29,.21]),c.lathe([[.24,.97],[0,.925]],8,[.64,.51,.34]);for(let e=0;e<5;e++){let t=1.25664*e;c.lathe([[.092,.88],[.06,1.04],[.008,1.08+e%3*.09]],4,[.63,.49,.32],.16*Math.cos(t),.16*Math.sin(t))}let l=t();l.lathe([[.34,-.8],[.26,.6],[.22,2.1],[.21,3.5],[.2,5.4],[.23,6.4],[.31,7],[.1,7.5]],9,[.42,.34,.25],0,0,.09);let u=[.06,.28,.36,.35,.28,.17,.02];for(let t=0;t<36;t++){let n=t*2.39996,r=3.1+e()*.9,i=Math.cos(n),a=Math.sin(n),o=.75+e()*.35,s=t>31?[.45,.38,.27]:[.27*o,.33*o,.19*o],c=0,d=7.2,f=1.15-t/36*1.8;for(let e=0;e<6;e++){let t=c+Math.cos(f)*r/6,n=d+Math.sin(f)*r/6;f-=.34;let o=(e,t,n)=>[i*e-a*n,t-Math.abs(n)*.3,a*e+i*n],p=.72+.05*e,m=u[e],h=u[e+1];l.quad(o(c,d,-m),o(c,d,0),o(t,n,0),o(t,n,-h),s,p),l.quad(o(c,d,0),o(c,d,m),o(t,n,h),o(t,n,0),s,p),c=t,d=n}}let d=i(126197);for(let e=0;e<5;e++){let t=e*1.2566;l.blob([.26*Math.sin(t),6.86-.24*d(),.26*Math.cos(t)],[.135,.31,.139],.59,[.58,.31+.11*d(),.12],d,.68,5)}let f=t(),p=i(39019);f.lathe([[.295,-.83,0],[.207,.57,.027],[.144,1.77,.093],[.088,2.26,.17]],8,[.38,.29,.215]);let m=(e,t,n,r)=>{let i=[.394,.302,.201];for(let a=0;a<5;a++){let o=(e,t,n)=>[e[0]+Math.cos(t*1.25664)*n,e[1],e[2]+Math.sin(t*1.25664)*n];f.quad(o(e,a,n),o(t,a,n*.41),o(t,a+1,n*.41),o(e,a+1,n),i,r)}};for(let e=0;e<9;e++){let t=e*2.399,n=.74+p()*1.28,r=2.75+p()*1.39,i=Math.cos(t),a=Math.sin(t),o=.8+p()*.41,s=[i*n,r,a*n],c=[i*n*.39,1.94+.29*p(),a*n*.39];m([0,1.19+.39*p(),0],c,.097,.11),m(c,s,.065,.23);let l=[.291*o,.336*o,.184*o];f.blob(s,[1.24+p()*.41,.62+p()*.39,1.18+p()*.69],.6,l,p,.5,7);for(let t=0;t<6;t++){let n=t*1.047+.3*e,i=Math.cos(n),a=Math.sin(n),o=s[0]+i*1.13,c=s[2]+a*1.12,u=r-.39+p()*.83,d=[l[0]*1.11,l[1]*1.09,l[2]*1.02];f.quad([o-.82*a,u-.31,c+.82*i],[o+.64*i-.45*a,u+.16,c+.64*a+.45*i],[o+.64*i+.45*a,u+.24,c+.64*a-.45*i],[o+.82*a,u-.18,c-.82*i],d,.59),f.quad([o-.43,u-.46,c-.49],[o-.3,u+.52,c-.36],[o+.31,u+.61,c+.36],[o+.47,u-.45,c+.5],l,.6)}}let h=t(),g=[.63,.61,.575];h.quad([-1.5,0,-.5],[-1.5,0,.5],[-1,1,.5],[-1,1,-.5],g),h.quad([1.5,0,.5],[1.5,0,-.5],[1,1,-.5],[1,1,.5],g),h.quad([-1,1,.5],[1,1,.5],[1,1,-.5],[-1,1,-.5],g),h.quad([-1.5,0,.5],[1.5,0,.5],[1,1,.5],[-1,1,.5],g),h.quad([1.5,0,-.5],[-1.5,0,-.5],[-1,1,-.5],[1,1,-.5],g);let _=t();_.box(-.5,0,-.5,.5,1,.5,g);let v=t();for(let t=0;t<5;t++){let n=t*2.4,r=.15+e()*.4;v.blob([Math.cos(n)*r,.25+e()*.2,Math.sin(n)*r],[.35+e()*.25,.3+e()*.2,.35+e()*.25],.8,t%2?[.38,.36,.29]:[.32,.325,.25],e,.35,6)}let y=t();y.lathe([[.26,0],[.22,.9],[.24,1.35],[.08,1.5]],8,[.95,.94,.9]),y.blob([0,1.62,0],[.12,.15,.12],0,[.55,.38,.27],e,1,8),y.lathe([[.14,1.66],[.13,1.78],[0,1.8]],8,[.75,.3,.25]);let b=t();b.blob([0,.25,0],[1,.75,.9],.55,[.58,.52,.45],e,1,11);let x=t();x.lathe([[.14,-1],[.1,8]],8,[.6,.62,.64]);for(let t=0;t<4;t++){let n=t*Math.PI/2;x.blob([Math.cos(n)*.5,8,Math.sin(n)*.5],[.38,.3,.38],0,[.92,.55,.12],e,1,8)}let S=t();S.box(-.9,-1,-.9,.9,2.5,.9,[.75,.77,.78]),S.lathe([[.07,2.5],[.05,6]],6,[.6,.62,.64]),S.quad([-.8,3.6,.5],[.8,3.6,.5],[.8,4.4,-.4],[-.8,4.4,-.4],[.12,.16,.32]);let C=t(),w=[.74,.68,.58];C.box(-.85,-.6,-3,-.5,.55,3,w),C.box(.5,-.6,-3,.85,.55,3,w),C.quad([-.5,.3,3],[.5,.3,3],[.5,.3,-3],[-.5,.3,-3],[.22,.42,.42]);let T=t();T.lathe([[.3,0,0],[.22,2.4,.1],[.14,5,.2],[.04,6.2,.25]],7,[.4,.33,.25]);for(let t=0;t<5;t++){let n=t*1.26;T.blob([Math.cos(n)*.3,.1,Math.sin(n)*.3],[.5,.45,.5],.6,[.33,.27,.2],e,0,6)}return{houseA:n,houseB:r,houseC:a,mosque:o,tower:s,palm:l,ghaf:f,stump:c,shrub:v,dam:h,block:_,...ct(t),person:y,boulder:b,siren:x,gauge:S,falaj:C,drift:T,...oe(t),...ue(t),...rn(t),...cn(e)}}var un=256,dn=14,er=49152,tr=4096,Q=512,nr=16e3,$=`rgba16float`,rr=class{gpu;sim;quality=`auto`;lens=`auto`;film=0;tier=0;slow=0;fast=0;get scale(){return this.quality===`auto`?[1,1,1,.86,.72][this.tier]:this.quality===`full`?1:.85}get cloudWidth(){return this.t?.cloud.width??0}adapt(e,t=0){if(this.quality!==`auto`||e<=0||e>=.3)return;let n=1-Math.exp(-e/.76),r=Math.max(e*.44,e-Math.max(0,t-11)/1e3);this.slow+=(+(r>1/34)-this.slow)*n,this.fast+=(+(e<1/51)-this.fast)*n;let i=this.slow>.76&&this.tier<4?1:this.fast>.97&&this.tier>0?-1:0;i&&(this.tier+=i,this.slow=this.fast=0)}mouthLevel=0;eye=[0,0,0];foliage=new et;lists=new Map;d;frameBuf;lightBuf;surfBuf;postBuf;instBuf;lines;lastStrike=-1;frameData=new Float32Array(404);drift=[0,0];W;FD;L;H;CM;Z0;nA;nC;shadow;OB;OL;OW;OH;vol;landscape;weather=null;frameNumber=0;previousTime=-1;cumulus=[0,0];previousMode=``;previousFlash=0;outer=null;sMir;sRep;sLin;sCmp;sceneLayout;slots={land:[],water:[],sky:[]};readLayout;shadowGroup;p;city;blankRoad;snowMap;snowOutside;exposure;gridIdx;meshes=new Map;groups=new Map;post={};t=null;fi=0;lightAge=1e9;lastSun=[0,0,0];viewProj=new Float32Array(16);inv=new Float32Array(16);constructor(e,t){this.gpu=e,this.sim=t;let n=this.d=e.device,r=GPUTextureUsage,i=GPUBufferUsage,a=t.n,o=e=>n.createBuffer({size:e,usage:i.UNIFORM|i.COPY_DST});this.frameBuf=o(this.frameData.byteLength),this.lightBuf=o(48),this.surfBuf=o(16),this.postBuf=o(32),this.lines=n.createBuffer({label:`Lightning channels`,size:20480,usage:i.STORAGE|i.COPY_DST}),this.instBuf=n.createBuffer({size:er*64,usage:i.STORAGE|i.COPY_DST});let c=e=>n.createTexture({size:[a,a],format:e,usage:r.TEXTURE_BINDING|r.STORAGE_BINDING|r.COPY_DST});this.W=c(`rgba32float`),this.FD=[c($),c($)],this.L=c($),this.H=c(`r32float`),this.CM=n.createTexture({size:[Q,Q,2],format:$,usage:r.TEXTURE_BINDING|r.STORAGE_BINDING}),this.Z0=n.createTexture({size:[a,a],format:`r32float`,usage:r.TEXTURE_BINDING|r.COPY_DST});let u=e=>n.createTexture({size:[128,128,128],dimension:`3d`,format:e,usage:r.TEXTURE_BINDING|r.STORAGE_BINDING});this.nA=u(`rgba8snorm`),this.nC=u(`rgba8unorm`),this.shadow=n.createTexture({size:[tr,tr],format:`depth32float`,usage:r.TEXTURE_BINDING|r.RENDER_ATTACHMENT});let d=e=>n.createTexture({size:[1,1],format:e,usage:r.TEXTURE_BINDING});this.OB=d(`rgba32float`),this.OL=d($),this.OW=d(`rgba32float`),this.OH=d(`r32float`),this.blankRoad=s(n),this.snowMap=n.createBuffer({label:`Snow cover`,size:a*a*8,usage:i.STORAGE}),this.snowOutside=n.createBuffer({label:`Outer snow`,size:8,usage:i.STORAGE}),this.exposure=n.createBuffer({label:`Open water fetch and sill height`,size:524288,usage:i.STORAGE|i.COPY_DST}),this.landscape=d(`r32float`),this.vol=n.createTexture({size:[1,1,1],dimension:`3d`,format:$,usage:r.TEXTURE_BINDING});let f=e=>n.createSampler({addressModeU:e,addressModeV:e,addressModeW:e,minFilter:`linear`,magFilter:`linear`});this.sMir=f(`mirror-repeat`),this.sRep=f(`repeat`),this.sLin=f(`clamp-to-edge`),this.sCmp=n.createSampler({compare:`less-equal`,minFilter:`linear`,magFilter:`linear`});let p=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,m=GPUShaderStage.FRAGMENT,h=[{binding:0,visibility:p,buffer:{}},...[1,2,3,4,5,6,7].map(e=>({binding:e,visibility:p,texture:{sampleType:`float`}})),{binding:8,visibility:p,texture:{viewDimension:`3d`}},{binding:9,visibility:p,texture:{viewDimension:`3d`}},{binding:10,visibility:p,sampler:{}},{binding:11,visibility:p,sampler:{}},{binding:12,visibility:m,texture:{sampleType:`depth`}},{binding:13,visibility:m,sampler:{type:`comparison`}},...[14,15,16].map(e=>({binding:e,visibility:p,texture:{sampleType:`float`}})),{binding:17,visibility:p,texture:{sampleType:`float`,viewDimension:`2d-array`}},...[18,19].map(e=>({binding:e,visibility:p,texture:{sampleType:`float`}})),{binding:20,visibility:m,buffer:{type:`read-only-storage`}},...[21,22,23,24,26].map(e=>({binding:e,visibility:p,texture:{viewDimension:`3d`}})),{binding:25,visibility:p,texture:{sampleType:`float`}},{binding:27,visibility:p,sampler:{}},{binding:28,visibility:p,texture:{viewDimension:`3d`}},{binding:29,visibility:m,texture:{sampleType:`float`}},...[33,34].map(e=>({binding:e,visibility:m,texture:{viewDimension:`3d`}})),...[30,31,32].map(e=>({binding:e,visibility:p,buffer:{type:`read-only-storage`}}))],g=(e,t)=>{let r=h.filter(e=>!t.includes(e.binding));return this.slots[e]=r.map(e=>e.binding),n.createBindGroupLayout({label:e,entries:r})};this.sceneLayout={land:g(`land`,[18,19,23,24,26,29,33,34]),water:g(`water`,[5,7,18,19,20,23,24,26,29,30,31,33,34]),sky:g(`sky`,[1,5,6,7,12,13,14,15,16,20,25,30,31,32])};let _=n.createBindGroupLayout({entries:h.filter(e=>[0,8,11,32].includes(e.binding))}),v=n.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX,buffer:{type:`read-only-storage`}},{binding:1,visibility:GPUShaderStage.VERTEX,texture:{viewDimension:`3d`}},{binding:2,visibility:GPUShaderStage.VERTEX,texture:{}},{binding:3,visibility:GPUShaderStage.VERTEX,sampler:{}}]});this.readLayout=n.createBindGroupLayout({entries:[{binding:0,visibility:m,texture:{sampleType:`unfilterable-float`}},{binding:1,visibility:m,texture:{sampleType:`depth`}},{binding:2,visibility:m,texture:{sampleType:`unfilterable-float`}}]}),this.p=this.pipelines(_,v),this.shadowGroup=l(n,this.p.shadow,0,{0:this.frameBuf,8:this.nA.createView(),11:this.sRep,32:this.exposure}),this.gridIdx=this.buildGrid();for(let[e,t]of Object.entries(ln())){let r=n.createBuffer({size:t.verts.length*4,usage:i.VERTEX|i.COPY_DST}),a=n.createBuffer({size:t.index.length*4,usage:i.INDEX|i.COPY_DST});n.queue.writeBuffer(r,0,new Float32Array(t.verts)),n.queue.writeBuffer(a,0,new Uint32Array(t.index)),this.meshes.set(e,{v:r,i:a,n:t.index.length}),this.lists.set(e,{data:new Float32Array,count:0})}let y=n.createCommandEncoder(),b=y.beginComputePass();b.setPipeline(this.p.bakeA),b.setBindGroup(0,l(n,this.p.bakeA,0,{0:this.nA.createView()})),b.dispatchWorkgroups(32,32,32),b.setPipeline(this.p.bakeC),b.setBindGroup(0,l(n,this.p.bakeC,0,{1:this.nC.createView()})),b.dispatchWorkgroups(32,32,32),b.end(),n.queue.submit([y.finish()])}pipelines(e,n){let r=this.d,i=[t,h,g],a=(...e)=>r.createPipelineLayout({bindGroupLayouts:e}),s=o(r,`terrain`,...i,w,_),c=o(r,`water`,...i,w,v,x),l=o(r,`objects`,...i,v,S),u=o(r,`sky`,...i,E,re,w,T,D,C),d=o(r,`post`,ee),f=o(r,`bake`,ne),p=o(r,`lightning`,t,h,O),M=o(r,`spray`,...i,v,y),ae=o(r,`impacts`,...i,b),N=o(r,`precipitation`,...i,k),P=r.createBindGroupLayout({entries:[0,1].map(e=>({binding:e,visibility:GPUShaderStage.VERTEX,texture:{viewDimension:`3d`}}))}),F=o(r,`reproject`,t,h,A),I=(e,t,n,i)=>r.createRenderPipeline({label:t,layout:n,vertex:{module:e,entryPoint:`vs`},fragment:{module:e,entryPoint:t,targets:[{format:$},{format:i}]}}),L={format:`depth32float`,depthWriteEnabled:!0,depthCompare:`greater`},R=[{format:$}],oe=[{arrayStride:40,attributes:[{shaderLocation:0,offset:0,format:`float32x3`},{shaderLocation:1,offset:12,format:`float32x3`},{shaderLocation:2,offset:24,format:`float32x4`}]}],z=(e,t,n,i,a)=>r.createRenderPipeline({label:t,layout:n,vertex:{module:e,entryPoint:`vs`},fragment:{module:e,entryPoint:t,targets:[{format:i,blend:a}]}}),se=r.createBindGroupLayout({entries:[0,1].map(e=>({binding:e,visibility:GPUShaderStage.FRAGMENT,texture:{}}))}),ce=a(this.sceneLayout.sky,this.readLayout),le=a(this.sceneLayout.land,n),ue=(e,t,n)=>r.createRenderPipeline({label:e,layout:n,vertex:{module:t},primitive:{topology:`triangle-strip`},fragment:{module:t,targets:[{format:$,blend:{color:{srcFactor:`src-alpha`,dstFactor:`one-minus-src-alpha`},alpha:{srcFactor:`zero`,dstFactor:`one`}}}]},depthStencil:{...L,depthWriteEnabled:!1}});return{spray:ue(`breaking waves`,M,a(this.sceneLayout.water)),impacts:ue(`surface precipitation`,ae,a(this.sceneLayout.land)),rain:ue(`rain, snow and hail`,N,a(this.sceneLayout.sky,P)),bolt:r.createRenderPipeline({label:`lightning`,layout:`auto`,vertex:{module:p},primitive:{topology:`triangle-strip`},fragment:{module:p,targets:[{format:$,blend:{color:{srcFactor:`one`,dstFactor:`one`},alpha:{srcFactor:`zero`,dstFactor:`one`}}}]},depthStencil:{...L,depthWriteEnabled:!1}}),terrain:r.createRenderPipeline({label:`terrain`,layout:a(this.sceneLayout.land,se),vertex:{module:s},fragment:{module:s,targets:R},depthStencil:L}),water:r.createRenderPipeline({label:`water`,layout:a(this.sceneLayout.water,this.readLayout),vertex:{module:c},fragment:{module:c,targets:R},depthStencil:L}),objects:r.createRenderPipeline({label:`objects`,layout:le,vertex:{module:l,entryPoint:`vs`,buffers:oe},fragment:{module:l,targets:R},depthStencil:L}),shadow:r.createRenderPipeline({label:`shadow`,layout:a(e,n),vertex:{module:l,entryPoint:`vsShadow`,buffers:oe},depthStencil:{format:`depth32float`,depthWriteEnabled:!0,depthCompare:`less`,depthBias:2,depthBiasSlopeScale:2}}),back:z(u,`back`,ce,$),clouds:I(u,`clouds`,ce,$),temporal:I(F,`temporal`,`auto`,`r16float`),over:z(u,`over`,ce,$),down:z(d,`down`,`auto`,$),tone:z(d,`tone`,`auto`,`rgba8unorm`),fxaa:z(d,`fxaa`,`auto`,this.gpu.format),up:z(d,`up`,`auto`,$,{color:{srcFactor:`constant`,dstFactor:`one-minus-constant`},alpha:{}}),surface:m(r,o(r,`surface`,t,te),`surface`),light:m(r,o(r,`light`,j),`light`),bakeA:m(r,f,`bakeA`),bakeC:m(r,f,`bakeC`),cmap:m(r,o(r,`cloudmap`,t,h,E,re,ie),`cloudMap`)}}buildGrid(){let e=[],t=[],n=un*3/4-1;for(let r=0;r<un;r++)for(let i=0;i<un;i++){let a=r*257+i,o=[a,a+257,a+1,a+1,a+257,a+257+1];e.push(...o),(i<65||r<65||i>=n||r>=n)&&t.push(...o)}let r=e=>{let t=this.d.createBuffer({size:e.length*4,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});return this.d.queue.writeBuffer(t,0,new Uint32Array(e)),t};return{full:r(e),fullN:e.length,ring:r(t),ringN:t.length}}setBaseline(e){let t=this.sim.n;this.d.queue.writeTexture({texture:this.Z0},e,{bytesPerRow:t*4},[t,t]),this.relight()}baselineFromSim(){let e=this.sim.n,t=this.d.createCommandEncoder();t.copyTextureToTexture({texture:this.sim.Z},{texture:this.Z0},[e,e]),this.d.queue.submit([t.finish()]),this.relight()}baselineFrom(e){let t=this.sim.n,n=this.d.createCommandEncoder();n.copyTextureToTexture({texture:e},{texture:this.Z0},[t,t]),this.d.queue.submit([n.finish()]),this.relight()}relight(){this.lightAge=1e9}setExposure(e){this.d.queue.writeBuffer(this.exposure,0,e)}setVolume(e){this.weather=e,this.vol=e.atmos.vol;let{heights:t,resolution:n,detail:r}=e.region;this.landscape.destroy();let i=Math.sqrt(e.atlas.data.length);this.landscape=this.d.createTexture({label:`Regional terrain`,size:[r.n,n+r.n+i],format:`r32float`,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST}),this.d.queue.writeTexture({texture:this.landscape},t,{bytesPerRow:n*4},[n,n]),this.d.queue.writeTexture({texture:this.landscape,origin:[0,n]},r.data,{bytesPerRow:r.n*4},[r.n,r.n]),this.d.queue.writeTexture({texture:this.landscape,origin:[0,n+r.n]},Float32Array.from(e.atlas.data),{bytesPerRow:i*4},[i,i]),this.groups.clear()}setOuter(e,t){let n=this.d,r=GPUTextureUsage,i=t.n,a=(e,t)=>n.createTexture({size:[i,i],format:e,usage:r.TEXTURE_BINDING|t});this.snowOutside.destroy(),this.snowOutside=n.createBuffer({label:`Outer snow`,size:i*i*8,usage:GPUBufferUsage.STORAGE}),this.OB=a(`rgba32float`,r.COPY_DST),this.OL=a($,r.STORAGE_BINDING),this.OW=a(`rgba32float`,r.STORAGE_BINDING),this.OH=a(`r32float`,r.STORAGE_BINDING);let o=new Float32Array(i*i*4);for(let e=0;e<i*i;e++){let n=t.area[e],r=Math.min(80,5+.028*Math.sqrt(n));o[e*4]=t.z[e],o[e*4+1]=n>5e4?Math.min(1,r/t.dx):0}n.queue.writeTexture({texture:this.OB},o,{bytesPerRow:i*16},[i,i]);let s=()=>a($,r.STORAGE_BINDING);this.outer={sim:e,land:t,lightBuf:n.createBuffer({size:48,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),FD:[s(),s()],fi:0},this.groups.clear(),this.relight()}resize(){let e=this.gpu.canvas,t=devicePixelRatio*this.scale,n=Math.max(16,Math.round(e.clientWidth*t)),r=Math.max(16,Math.round(e.clientHeight*t)),i=this.quality===`full`?1:this.quality===`fast`?.46:Math.min(.8,Math.max(.4,1080/n))*[1,.81,.65,.59,.53][this.tier];if(this.t&&this.t.w===n&&this.t.h===r&&this.cloudWidth===Math.round(n*i))return this.t;if(e.width=n,e.height=r,this.t)for(let e of[this.t.a,this.t.b,this.t.c,this.t.depth,this.t.depth2,this.t.cloud,this.t.motion,...this.t.ranges,...this.t.history,this.t.ldr,...this.t.mips])e.destroy();let a=GPUTextureUsage,o=(e,t=n,i=r,o=0)=>this.d.createTexture({size:[Math.max(1,t),Math.max(1,i)],format:e,usage:a.TEXTURE_BINDING|a.RENDER_ATTACHMENT|o});this.previousTime=-1;let s=(e=$)=>o(e,Math.round(n*i),Math.round(r*i)),c=[1,2,3,4,5,6].map(e=>o($,n>>e,r>>e)),u=this.t={w:n,h:r,a:o($),b:o($),c:o($),depth:o(`depth32float`,n,r,a.COPY_SRC),depth2:o(`depth32float`,n,r,a.COPY_DST),cloud:s(),motion:s(),history:[s(),s()],ranges:[s(`r16float`),s(`r16float`)],ldr:o(`rgba8unorm`),mips:c},d=e=>e.createView(),f=(e,t,n)=>this.d.createBindGroup({layout:this.readLayout,entries:[{binding:0,resource:d(e)},{binding:1,resource:d(t)},{binding:2,resource:d(n)}]});this.post={back:f(u.a,u.depth,u.ldr),water:f(u.a,u.depth2,u.ldr),clouds:f(u.a,u.depth,u.ldr)};for(let e=0;e<=1;e++)this.post[`resolve`+e]=l(this.d,this.p.temporal,0,{0:this.frameBuf,1:d(u.cloud),2:d(u.motion),3:d(u.history[1-e]),4:d(u.ranges[1-e]),5:this.sLin}),this.post[`over`+e]=f(u.b,u.depth,u.history[e]);let p=[u.c,...c];for(let e=0;e<c.length;e++)this.post[`down${e}`]=l(this.d,this.p.down,0,{0:d(p[e]),1:this.sLin});for(let e=c.length-1;e>0;e--)this.post[`up${e}`]=l(this.d,this.p.up,0,{0:d(c[e]),1:this.sLin});return this.post.tone=l(this.d,this.p.tone,0,{0:d(u.c),1:this.sLin,2:this.postBuf,3:d(c[0])}),this.post.fxaa=l(this.d,this.p.fxaa,0,{0:d(u.ldr),1:this.sLin}),u}cached(e,t){let n=this.groups.get(e);return n||(n=t(),this.groups.set(e,n)),n}sceneGroup(e){return this.cached(`scene${e}${this.sim.bi}${this.fi}`,()=>{let t=e=>e.createView(),n=[{buffer:this.frameBuf},t(this.sim.Z),t(this.L),t(this.FD[this.fi]),t(this.W),t(this.sim.B[this.sim.bi]),t(this.sim.A),t(this.Z0),t(this.nA),t(this.nC),this.sMir,this.sRep,t(this.shadow),this.sCmp,t(this.OB),t(this.OL),t(this.OW),this.CM.createView({dimension:`2d-array`}),t(this.H),t(this.OH),{buffer:this.sim.peakBuf},t(this.vol),t(this.weather?.outer.vol??this.vol),t(this.weather?.atmos.wind??this.vol),t(this.weather?.outer.wind??this.vol),t(this.landscape),t(this.weather?.atmos.dens??this.vol),this.sLin,t(this.weather?.fineVolume??this.vol),t(this.weather?.atmos.structure??this.L),{buffer:this.snowMap},{buffer:this.snowOutside},{buffer:this.exposure},t(this.weather?.synoptic.vol??this.vol),t(this.weather?.synoptic.wind??this.vol)];return this.d.createBindGroup({layout:this.sceneLayout[e],entries:this.slots[e].map(e=>({binding:e,resource:n[e]}))})})}ray(e,t){let n=this.gpu.canvas,r=e/n.clientWidth*2-1,i=1-t/n.clientHeight*2,a=this.inv,o=[0,1,2,3].map(e=>a[e]*r+a[4+e]*i+a[8+e]*1e-4+a[12+e]),s=[o[0]/o[3]-this.eye[0],o[1]/o[3]-this.eye[1],o[2]/o[3]-this.eye[2]],c=Math.hypot(...s);return{o:this.eye,d:[s[0]/c,s[1]/c,s[2]/c]}}project(e){let t=this.viewProj,n=this.gpu.canvas,r=t[3]*e[0]+t[7]*e[1]+t[11]*e[2]+t[15];if(r<=.1)return null;let i=(t[0]*e[0]+t[4]*e[1]+t[8]*e[2]+t[12])/r,a=(t[1]*e[0]+t[5]*e[1]+t[9]*e[2]+t[13])/r;return[(i*.5+.5)*n.clientWidth,(.5-a*.5)*n.clientHeight]}fillFrame(t,r,i){let o=this.frameData,s=r.sky,l=u(a(t.fov,i.w/i.h,.5),p(t.eye,t.aim)),d=e(l),f=this.viewProj,m=this.eye;this.viewProj=l,this.inv=d,this.eye=t.eye;let h=Math.min(1100,Math.max(130,t.dist*.95)),g=2*h/tr*16,_=t.targetY,v=Math.round(t.x/g)*g,y=Math.round(t.z/g)*g,b=[s.sun[0],Math.max(s.sun[1],.12),s.sun[2]],x=[v+b[0]*2500,_+b[1]*2500,y+b[2]*2500],S=u(c(h,0,5e3),p(x,[v,_,y],Math.abs(b[1])>.98?[0,0,1]:[0,1,0]));o.set(l,0),o.set(d,16),o.set(S,32),o.set([...t.eye,r.time,...s.sun,r.simTime,...s.sunCol,s.exposure,...s.zen,r.overcast,...s.hor,r.fog],48);let C=2**Math.round(Math.log2(Math.min(16,Math.max(.25,t.dist/420,t.clearance/850)))),w=t.x+(t.eye[0]-t.x)*.3,T=t.z+(t.eye[2]-t.z)*.3;o.set([i.w,i.h,this.sim.n*this.sim.dx,this.sim.dx,r.flash.x,r.flash.z,r.flash.y??0,r.flash.power,w,T,C,r.rainHere],68);let E=r.clouds;o.set([E.base,E.top,E.fair,s.night],80);let D=r.brush;o.set(D?[D.ax,D.az,D.radius,D.bad?2:1,D.bx,D.bz]:[0,0,0,0,0,0],84),o.set([r.overlay,this.mouthLevel],90),o.fill(0,92),r.storms.slice(0,6).forEach((e,t)=>o.set([e.x,e.y,e.vx,e.vy,e.r,e.peak,e.t0,e.dur],92+t*8));let O=this.outer?.land;O&&o.set([O.ox,O.oz,O.n*O.dx,O.n],140),o.set(n(r.system),148),o.set([E.fairTop,E.deck,E.deckTop,t.clearance],164);let k=r.volume;if(o.fill(0,168),k&&o.set([k.ox,k.oy,k.oz,k.L,k.ly,1,k.ny,k.cell,...k.ice,...k.drift,.036,.0011,73e-8,this.quality===`full`?1.22:this.quality===`fast`?.66:Math.max(.65,1-.1*this.tier)],168),this.weather){let e=this.weather.region,t=this.weather.atlas;o.set([t.box.ox,t.box.oz,1/t.box.lx,Math.sqrt(t.data.length)],288),o.set([e.box.ox,e.box.oz,e.box.lx,-this.weather.ground.datum],184)}if(r.cyclone){let{x:e,z:t,radius:n,speed:i,rain:a,phase:s,u:c,v:l}=r.cyclone;o[187]=-r.cyclone.datum,o.set([e,t,n,i,a,s,c,l],292)}let A=r.simTime-this.previousTime,ee=t.mode+(k?`-volume`:`-rules`),te=this.previousTime>=0&&A>=0&&A<24&&this.previousMode===ee&&this.previousFlash<.04&&r.flash.power<.04&&Math.hypot(...t.eye.map((e,t)=>e-m[t]))<600;if(o.set([this.frameNumber++%1024,A,+!!te,s.up],188),o.set(f,192),o.set([...m,r.flash.leader],208),o.set([...r.wind,r.hail,r.dust],212),o.set([...s.solar,0],216),k&&this.weather){let{nest:e,severe:t,ground:n}=this.weather,{outflow:r}=t,i=e.model.box;e.active&&o.set([i.ox,i.oz,i.lx,Math.min(1,e.model.steps/40)],220);let a=this.weather.secondary;if(a.active){let e=a.model.box;o.set([e.ox,e.oz,e.lx,Math.min(1,a.model.steps/40)],224)}o[231]=t.vortices.length,t.vortices.forEach((e,t)=>{let{raw:r}=this.weather.region,i=e.water?this.sim.sea?.level??-n.datum:r(e.x,e.z)-n.datum,a=0;if(this.sim.sea)for(let t=0;t<32;t++){let n=e.radius*1.45*Math.sqrt((t+.5)/32),i=2.399963*t;r(e.x+n*Math.sin(i),e.z+n*Math.cos(i))<0&&a++}else e.water&&(a=32);o[228+t]=a/32,o.set([e.x,i,e.z,e.radius,e.base,e.depth,e.sign*e.speed,e.born],256+8*t)}),r&&o.set([r.x,r.z,r.radius,r.speed],232)}o.set([...r.flash.source,Number(r.flash.cloudOnly),...r.flash.end,r.flash.id],236),o.set([r.snow,r.graupel,1,r.mist],252);let j=this.sim.sea;if(j&&(o.set([j.datum,j.level,j.height,1,...j.direction,...j.stress],244),o.set([...j.normal,r.spray,24],400)),!k){let e=A>0&&A<60?A:r.dt,t=r.wind[0]*e,n=r.wind[1]*e;this.cumulus[0]+=t,this.cumulus[1]+=n,o.set([...this.cumulus,t,n],280)}this.city?.lights&&t.clearance<120&&t.eye[0]>-64&&t.eye[2]>-64&&t.eye[0]<this.sim.n*this.sim.dx+64&&t.eye[2]<this.sim.n*this.sim.dx+64&&o.set(this.city.streets.zoom(this.city.lights.atlas,t.eye[0],t.eye[2]),284),this.previousTime=r.simTime,this.previousMode=ee,this.previousFlash=r.flash.power;let ne=Math.max(s.sun[1],.08),re=E.base-t.eye[1],ie=2*nr/Q,M=t.eye[0]+s.sun[0]/ne*re,ae=t.eye[2]+s.sun[2]/ne*re;o.set([Math.round(M/ie)*ie,Math.round(ae/ie)*ie,nr,Q],144);let N=this.d.queue,P=r.liquid;this.drift[0]+=r.wind[0]*r.dt,this.drift[1]+=r.wind[1]*r.dt,o.set([...this.drift,Math.min(1,P/70),r.temperature],300),t.clearance<76&&ut(this.lists,t.eye,o),N.writeBuffer(this.frameBuf,0,o);let F=r.wind[0]*Math.cos(t.yaw)-r.wind[1]*Math.sin(t.yaw),I=Math.max(0,r.wind[0]*Math.sin(t.yaw)+r.wind[1]*Math.cos(t.yaw)),L=Math.min(1,Math.sqrt(P/34)*(.76+.021*I)+r.spray*.48),R=(this.lens===`on`||this.lens===`auto`&&(t.mode!==`orbit`||t.clearance<20))&&t.clearance<1200&&r.overlay===0;this.film=R?this.film+(L-this.film)*(1-Math.exp(-r.dt*(L>this.film?2.7:.5))):0,N.writeBuffer(this.postBuf,0,new Float32Array([s.exposure,.045,r.time*60%1e3,Math.min(1,Math.hypot(...r.wind)/46),this.film,r.time,Math.tanh(F*.06),r.flash.power])),N.writeBuffer(this.surfBuf,0,new Float32Array([r.simStep,r.dt,0,0]))}computeMaps(e,t){let n=this.sim.n,r=e.beginComputePass();r.setPipeline(this.p.surface),r.setBindGroup(0,this.cached(`surface${this.sim.si}${this.fi}`,()=>l(this.d,this.p.surface,0,{0:this.sim.paramBuf,1:this.sim.S[this.sim.si].createView(),2:this.sim.Z.createView(),3:this.FD[this.fi].createView(),4:this.W.createView(),5:this.FD[1-this.fi].createView(),6:this.surfBuf,7:this.sim.pack[this.sim.si].createView(),8:this.snowMap}))),r.dispatchWorkgroups(Math.ceil(n/16),Math.ceil(n/8)),this.fi=1-this.fi;let i=this.outer;i&&(r.setBindGroup(0,this.cached(`osurface${i.sim.si}${i.fi}`,()=>l(this.d,this.p.surface,0,{0:i.sim.paramBuf,1:i.sim.S[i.sim.si].createView(),2:i.sim.Z.createView(),3:i.FD[i.fi].createView(),4:this.OW.createView(),5:i.FD[1-i.fi].createView(),6:this.surfBuf,7:i.sim.pack[i.sim.si].createView(),8:this.snowOutside}))),r.dispatchWorkgroups(Math.ceil(i.land.n/16),Math.ceil(i.land.n/8)),i.fi=1-i.fi);let a=t.sky.sun,o=Math.hypot(a[0]-this.lastSun[0],a[1]-this.lastSun[1],a[2]-this.lastSun[2]);if((++this.lightAge>45||o>.012)&&(this.lightAge=0,this.lastSun=a,this.d.queue.writeBuffer(this.lightBuf,0,new Float32Array([...a,0,n,this.sim.dx,22,0,2,2,-1,-1])),r.setPipeline(this.p.light),r.setBindGroup(0,this.cached(`light`,()=>l(this.d,this.p.light,0,{0:this.lightBuf,1:this.sim.Z.createView(),2:this.sLin,3:this.L.createView(),4:this.H.createView()}))),r.dispatchWorkgroups(Math.ceil(n/8),Math.ceil(n/8)),i)){let e=i.land.n,t=e*i.land.dx,o=-i.land.ox/t,s=-i.land.oz/t,c=n*this.sim.dx/t;this.d.queue.writeBuffer(i.lightBuf,0,new Float32Array([...a,0,e,i.land.dx,6,0,o,s,o+c,s+c])),r.setBindGroup(0,this.cached(`olight`,()=>l(this.d,this.p.light,0,{0:i.lightBuf,1:i.sim.Z.createView(),2:this.sLin,3:this.OL.createView(),4:this.OH.createView()}))),r.dispatchWorkgroups(Math.ceil(e/8),Math.ceil(e/8))}t.volume||(r.setPipeline(this.p.cmap),r.setBindGroup(0,this.cached(`cmap`,()=>l(this.d,this.p.cmap,0,{0:this.frameBuf,1:this.nC.createView(),2:this.sRep,3:this.CM.createView({dimension:`2d-array`})}))),r.dispatchWorkgroups(Q/8,Q/8)),r.end()}render(e,t,n){let r=this.resize();this.fillFrame(t,n,r),n.volume&&this.weather?.copyStorms(e),this.computeMaps(e,n);let i=[],a=0;this.city&&(this.city.dirty&&(this.d.queue.writeBuffer(this.instBuf,0,this.city.state),this.city.dirty=!1),a=this.city.state.length/16);for(let[e,n]of this.lists){let o=Math.min(n.count,er-a);if(o<=0)continue;let s=de[e],c=s?this.foliage.split(n.data,o,t.eye,Math.max(260,r.h/t.fov)*s[1]):o,l=s?this.foliage.data:n.data;this.d.queue.writeBuffer(this.instBuf,a*64,l,0,o*16),c&&i.push([e,a,c]),s&&c<o&&i.push([s[0],a+c,o-c]),a+=o}let o=e=>{if(e.setBindGroup(1,this.cached(`instances`,()=>l(this.d,this.p.objects,1,{0:this.instBuf,1:(this.weather?.atmos.wind??this.vol).createView(),2:(this.weather?.atmos.structure??this.L).createView(),3:this.sLin}))),this.city){let t=this.city.mesh;e.setVertexBuffer(0,t.v),e.setIndexBuffer(t.i,`uint32`),e.drawIndexed(t.n)}for(let[t,n,r]of i){let i=this.meshes.get(t);e.setVertexBuffer(0,i.v),e.setIndexBuffer(i.i,`uint32`),e.drawIndexed(i.n,r,0,0,n)}},s=Math.max(6,dn-Math.round(Math.log2(this.frameData[78]*4))),c=(e,t=s)=>{e.setIndexBuffer(this.gridIdx.full,`uint32`),e.drawIndexed(this.gridIdx.fullN,1,0,0,0),e.setIndexBuffer(this.gridIdx.ring,`uint32`),e.drawIndexed(this.gridIdx.ringN,t-1,0,0,1)},u=(e,t=`clear`)=>({view:e.createView(),loadOp:t,storeOp:`store`,clearValue:[0,0,0,1]}),d=e.beginRenderPass({colorAttachments:[],depthStencilAttachment:{view:this.shadow.createView(),depthClearValue:1,depthLoadOp:`clear`,depthStoreOp:`store`}});d.setPipeline(this.p.shadow),d.setBindGroup(0,this.shadowGroup),o(d),d.end();let f=this.sceneGroup(`land`),p=this.sceneGroup(`sky`),m=e.beginRenderPass({colorAttachments:[u(r.a)],depthStencilAttachment:{view:r.depth.createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});m.setBindGroup(0,f),m.setPipeline(this.p.terrain),m.setBindGroup(1,this.cached(`paving`,()=>l(this.d,this.p.terrain,1,{0:(this.city?.streets.map??this.blankRoad).createView(),1:(this.city?.lights?.atlas??this.blankRoad).createView()}))),c(m),m.setPipeline(this.p.objects),o(m),m.end();let h=(t,n,r,i=`clear`)=>{let a=e.beginRenderPass({colorAttachments:[u(n,i)]});a.setPipeline(t),r.forEach((e,t)=>a.setBindGroup(t,e)),t===this.p.up&&a.setBlendConstant([.55,.55,.55,1]),a.draw(3),a.end()};h(this.p.back,r.b,[p,this.post.back]),e.copyTextureToTexture({texture:r.depth},{texture:r.depth2},[r.w,r.h]);let g=e.beginRenderPass({colorAttachments:[u(r.b,`load`)],depthStencilAttachment:{view:r.depth.createView(),depthLoadOp:`load`,depthStoreOp:`store`}});g.setPipeline(this.p.water),g.setBindGroup(0,this.sceneGroup(`water`)),g.setBindGroup(1,this.post.water),c(g,Math.min(s,this.outer?11:9)),g.end();let _=this.frameNumber&1,v=e.beginRenderPass({colorAttachments:[u(r.cloud),u(r.motion)]});v.setPipeline(this.p.clouds),v.setBindGroup(0,p),v.setBindGroup(1,this.post.clouds),v.draw(3),v.end();let y=e.beginRenderPass({colorAttachments:[u(r.history[_]),u(r.ranges[_])]});y.setPipeline(this.p.temporal),y.setBindGroup(0,this.post[`resolve`+_]),y.draw(3),y.end(),h(this.p.over,r.c,[p,this.post[`over`+_]]);let b=this.frameData[228]+this.frameData[229]+this.frameData[230]>0?this.frameData[231]:0;if(this.sim.sea&&(this.sim.sea.height>.42||b)&&t.clearance<920){let t=e.beginRenderPass({colorAttachments:[u(r.c,`load`)],depthStencilAttachment:{view:r.depth.createView(),depthReadOnly:!0}});t.setPipeline(this.p.spray),t.setBindGroup(0,this.sceneGroup(`water`)),t.draw(4,36864+3072*b),t.end()}let x=n.temperature<1&&Math.hypot(...n.wind)>5&&(this.sim.totals?.snowDepth??0)>.002;if(t.clearance<95&&(x||n.liquid>.35||n.hail>.08||n.graupel>.09)){let t=e.beginRenderPass({colorAttachments:[u(r.c,`load`)],depthStencilAttachment:{view:r.depth.createView(),depthReadOnly:!0}});t.setPipeline(this.p.impacts),t.setBindGroup(0,f),t.draw(4,x?20480:16384),t.end()}if(n.volume||n.rainHere>.001||n.snow>.002){let i=e.beginRenderPass({colorAttachments:[u(r.c,`load`)],depthStencilAttachment:{view:r.depth.createView(),depthReadOnly:!0}});i.setPipeline(this.p.rain),i.setBindGroup(0,p),i.setBindGroup(1,this.cached(`ice`,()=>l(this.d,this.p.rain,1,{0:(this.weather?.atmos.ice??this.vol).createView(),1:(this.weather?.outer.ice??this.vol).createView()})));let a=n.snow>.018&&t.clearance<580?28672:0,o=n.liquid>3.15&&t.clearance<580?28672:0;i.draw(4,20480+a+o),i.end()}let S=n.flash;if(S.power>.014&&S.segments>0){this.lastStrike!==S.id&&(this.d.queue.writeBuffer(this.lines,0,S.lines,0,S.segments*8),this.lastStrike=S.id);let t=e.beginRenderPass({colorAttachments:[u(r.c,`load`)],depthStencilAttachment:{view:r.depth.createView(),depthReadOnly:!0}});t.setPipeline(this.p.bolt),t.setBindGroup(0,this.cached(`bolt`,()=>l(this.d,this.p.bolt,0,{0:this.frameBuf,1:this.lines,2:this.vol.createView(),3:(this.weather?.outer.vol??this.vol).createView(),4:this.sLin}))),t.draw(4,S.segments),t.end()}for(let e=0;e<r.mips.length;e++)h(this.p.down,r.mips[e],[this.post[`down${e}`]]);for(let e=r.mips.length-1;e>0;e--)h(this.p.up,r.mips[e-1],[this.post[`up${e}`]],`load`);h(this.p.tone,r.ldr,[this.post.tone]),h(this.p.fxaa,this.gpu.context.getCurrentTexture(),[this.post.fxaa])}};export{rr as Renderer};