/** Units: 1 = 10 mm. The jar stands on y = -5.6, its axis is x = z = 0, and it faces +z. */

// The jar, the honey and the press room, ray traced. The label is a separate mesh drawn on top.
export const JAR_VERT = /* glsl */ `varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0.9999, 1.0); }`;
export const JAR_FRAG = /* glsl */ `
precision highp float;
varying vec2 v;
uniform mat4 uInv; uniform vec3 uCam, uLamp; uniform float uTime, uSpin, uSlosh, uLabel, uGlow; uniform vec3 uWall, uWash; uniform float uWashed; uniform vec2 uSize; // uSize: label, in units
const float R = 3.6, FLOOR = -5.6;

float hash(float n){ return fract(sin(n * 91.345) * 47453.5453); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); float n = dot(i, vec3(1., 57., 113.));
  return mix(mix(mix(hash(n), hash(n+1.), f.x), mix(hash(n+57.), hash(n+58.), f.x), f.y), mix(mix(hash(n+113.), hash(n+114.), f.x), mix(hash(n+170.), hash(n+171.), f.x), f.y), f.z); }
float smin(float a, float b, float k){ float h = max(k-abs(a-b), 0.)/k; return min(a,b)-h*h*k*.25; }
float body(vec3 p){ vec2 q = vec2(length(p.xz), p.y); vec2 d = abs(vec2(q.x, q.y+.2)) - vec2(R-.9, 4.5); float b = length(max(d,0.)) + min(max(d.x,d.y),0.) - .9;
  vec2 e = abs(q-vec2(0.,5.2)) - vec2(2.9,.7); return smin(b, length(max(e,0.)) + min(max(e.x,e.y),0.), .6); }
float lid(vec3 p){ vec2 q = vec2(length(p.xz), p.y); float a = atan(p.x,p.z) + uSpin*0.; vec2 d = abs(q-vec2(0.,6.15)) - vec2(3.02 + .022*cos((a-uSpin)*96.)*smoothstep(.62,.3,abs(q.y-6.1)), .55); return length(max(d,0.)) + min(max(d.x,d.y),0.) - .16; }
float box(vec2 p, vec2 c, vec2 h, float s){ vec2 d = abs(p-c)-h; return smoothstep(s, -s, max(d.x,d.y)); }

// Studio: tall softboxes left and right, a window behind that lights the honey, a strip overhead.
vec3 studio(vec3 d){
  float az = atan(d.x, d.z), el = d.y; vec3 c = uWall*(.1+.13*smoothstep(-.4,.6,el));
  c += vec3(.55,.9,1.15)*1.5*box(vec2(az,el), vec2(-1.15,.12), vec2(.13,.62), .05);
  c += vec3(1.25,.42,.72)*1.5*box(vec2(az,el), vec2(1.28,.1), vec2(.2,.66), .07);
  c += vec3(1.,.93,.85)*1.6*box(vec2(az,el), vec2(-.62,.5), vec2(.05,.3), .03);
  float back = pow(max(0., -d.z), 2.);
  c += vec3(1.3,.95,.62)*1.75*back*smoothstep(-.75,.35,d.y)*smoothstep(1.,.1,d.y);
  c += vec3(1.,.95,.9)*.9*smoothstep(.75,.98,d.y);
  return c;
}
// The wall: one field of colour, with morning sun through a window and leaves moving across it.
float pane(vec2 p){ vec2 q = vec2(p.x+p.y*.42, p.y-p.x*.12); vec2 f = abs(fract(q/vec2(6.2,7.4))-.5); vec2 c = floor(q/vec2(6.2,7.4));
  float in_ = smoothstep(.46,.40,f.x)*smoothstep(.465,.41,f.y); return in_*step(abs(c.x+.5),1.6)*step(abs(c.y+.5),1.6); }
float leaves(vec2 p){ float s = 0.; for (int i = 0; i < 9; i++){ float k = float(i); vec2 o = vec2(-13.+k*2.7+sin(uTime*.5+k)*.35, 5.5+sin(k*2.3)*3.2+sin(uTime*.37+k*2.)*.25); float a = k*1.3+sin(uTime*.45+k)*.12; vec2 q = p-o; q = vec2(q.x*cos(a)-q.y*sin(a), q.x*sin(a)+q.y*cos(a)); float d = length(vec2(q.x*.42, q.y+q.x*q.x*.02)/vec2(1.,.62)); s = max(s, smoothstep(1.25,.75,d)); } return s; }
vec3 room(vec3 p){ float sun = pane(p.xy-vec2(uLamp.x*.06,0.))*(1.-.75*leaves(p.xy)); vec3 c = uWall*(.92+.05*smoothstep(-8.,12.,p.y)); return c*mix(vec3(.96,.94,1.), vec3(1.2,1.16,1.05), sun); }
vec2 cyl(vec3 ro, vec3 rd, float r){ float a = dot(rd.xz,rd.xz), b = dot(ro.xz,rd.xz), c = dot(ro.xz,ro.xz)-r*r, h = b*b-a*c; if (h < 0.) return vec2(1e5,-1e5); h = sqrt(h); return vec2(-b-h,-b+h)/a; }
float ell(vec3 ro, vec3 rd, vec3 r, out vec3 n){ vec3 o = ro/r, d = rd/r; float a = dot(d,d), b = dot(o,d), c = dot(o,o)-1., h = b*b-a*c; if (h < 0.) return -1.; float t = (-b-sqrt(h))/a; n = normalize((o+d*t)/r); return t; }
mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c,-s,s,c); }
const vec3 SIG = vec3(.04,.24,1.25);

vec3 honey(vec3 p, vec3 rd){
  vec2 c = cyl(p, rd, R-.16); float L = max(c.y, .02);
  if (rd.y < -.001) L = min(L, (-5.25-p.y)/rd.y);
  float top = 4.15 + uSlosh*p.x*.05 + .03*sin(p.x*1.7+uTime*.6);
  bool air = p.y > top;
  if (air) { vec3 d = studio(normalize(rd + vec3(0.,.1,0.))); return d*vec3(.2,.14,.08) + vec3(.02,.012,.005); }
  L = max(L, .02);
  vec3 q = p; q.xz = rot(uSpin)*q.xz; vec3 d = rd; d.xz = rot(uSpin)*d.xz;
  vec3 lq = uLamp; vec3 glow = vec3(0.);
  // The lamp soaks into the honey.
  for (int i = 0; i < 9; i++){ float t = L*(float(i)+.5)/9.; vec3 s = p+rd*t; vec3 w = s-lq; float perp = length(w.xy), deep = max(0., R-s.z);
    glow += exp(-SIG*(t*.9+deep*.8))*exp(-perp*perp*.16)*L/9.; }
  glow *= vec3(1.7,.62,.1)*.62*uGlow;
  // Pecans hang in it.
  float best = L; vec3 bn = vec3(0.); float id = -1.;
  for (int i = 0; i < 13; i++){ float k = float(i); float a = k*2.399, rr = 1.1+1.7*hash(k+2.);
    vec3 o = vec3(cos(a)*rr, -4.6+8.2*fract(k*.379+.1)+.05*sin(uTime*.3+k), sin(a)*rr); vec3 ro2 = q-o, rd2 = d; float t1 = k*1.7, t2 = k*.9+.4;
    ro2.xy = rot(t1)*ro2.xy; rd2.xy = rot(t1)*rd2.xy; ro2.yz = rot(t2)*ro2.yz; rd2.yz = rot(t2)*rd2.yz;
    vec3 n; float t = ell(ro2, rd2, vec3(.62,1.05,.42), n);
    if (t > 0. && t < best){ vec3 h = ro2+rd2*t; best = t; id = k; float ridge = sin(h.x*16.+sin(h.y*5.)*1.2)*.5+.5; n.x += (ridge-.5)*.5; n = normalize(n); n.yz = n.yz*rot(t2); n.xy = n.xy*rot(t1); n.xz = n.xz*rot(uSpin); bn = n*(.55+.45*ridge); } }
  vec3 exitP = p+rd*L, en = vec3(normalize(exitP.xz), 0.).xzy;
  vec3 outd = refract(rd, -en, 1.35); if (dot(outd,outd) < .01) outd = reflect(rd, -en);
  vec3 col = studio(outd)*exp(-SIG*L);
  // Swirls: honey is never quite even.
  float sw = n3(q*vec3(.9,.35,.9)+vec3(0.,uTime*.03,0.)+d*2.); col *= .75+.6*sw;
  float la = atan(exitP.x,exitP.z)-uSpin; la = mod(la+3.14159,6.28318)-3.14159;
  if (uLabel > .5 && abs(la)*R < uSize.x*.5 && abs(exitP.y) < uSize.y*.5) col = vec3(.42,.3,.16)*exp(-SIG*L)*(.25+.5*max(0.,-en.z));
  if (id >= 0.){ float li = max(0., dot(bn, normalize(vec3(uLamp.xy-(p+rd*best).xy, 5.))))*exp(-dot(uLamp.xy-(p+rd*best).xy, uLamp.xy-(p+rd*best).xy)*.12)*1.6 + .16 + .6*pow(max(0., 1.-abs(dot(normalize(bn+.001), -rd))), 2.);
    col = vec3(.62,.25,.09)*li*exp(-SIG*best*1.1); }
  for (int i = 0; i < 22; i++){ float k = float(i)+40.; float a = k*2.1, rr = 3.1*sqrt(hash(k)); vec3 o = vec3(cos(a)*rr, mod(hash(k+3.)*9.+uTime*.02*(1.+hash(k)),9.)-4.9, sin(a)*rr); float r = .035+.11*pow(hash(k+6.),3.);
    vec3 w = q-o; float b = dot(w,d), h = b*b-dot(w,w)+r*r; if (h > 0. && -b > 0. && -b < best){ float rim = 1.-sqrt(h)/r; col += exp(-SIG*(-b))*(vec3(1.2,.75,.3)*pow(rim,3.)*1.3 + vec3(1.)*smoothstep(.05,.0,abs(rim-.18))*.35); } }
  return col + glow*(id >= 0. ? exp(-best*.2)*.35 : 1.) + vec3(.10,.034,.004)*(1.-exp(-L*.3));
}

vec3 jar(vec3 ro, vec3 rd, inout bool hit){
  vec2 b = cyl(ro, rd, 3.75); hit = false; if (b.y < 0.) return vec3(0.);
  float t = max(b.x, 0.); float m = 1e5; bool isLid = false;
  for (int i = 0; i < 56; i++){ vec3 p = ro+rd*t; if (t > b.y+.1) break; float d1 = body(p), d2 = lid(p); m = min(d1,d2); isLid = d2 < d1; if (m < .003) { hit = true; break; } t += m*.95; }
  if (!hit) return vec3(0.);
  vec3 p = ro+rd*t; vec2 e = vec2(.004,0.);
  vec3 n = isLid ? normalize(vec3(lid(p+e.xyy)-lid(p-e.xyy), lid(p+e.yxy)-lid(p-e.yxy), lid(p+e.yyx)-lid(p-e.yyx))) : normalize(vec3(body(p+e.xyy)-body(p-e.xyy), body(p+e.yxy)-body(p-e.yxy), body(p+e.yyx)-body(p-e.yyx)));
  vec3 rf = reflect(rd,n); float fr = .04+.96*pow(1.-max(0.,dot(n,-rd)),5.);
  vec2 lw = uLamp.xy-p.xy; float lamp = exp(-dot(lw,lw)*.2)*uGlow;
  if (isLid){ vec3 g = vec3(.95,.66,.28); rf.xz += (n3(p*vec3(40.,1.,40.))-.5)*.1; return g*(studio(normalize(rf))*.9 + .03) + g*lamp*max(0.,n.z)*.55 + g*pow(max(0.,dot(rf,normalize(uLamp-p))),18.)*uGlow; }
  vec3 rr = refract(rd,n,1./1.36);
  vec3 c = honey(p-n*.12, rr)*(1.-fr);
  c += studio(rf)*(fr*1.1+.02) + vec3(1.,.92,.8)*pow(max(0.,dot(rf,normalize(uLamp-p))),220.)*2.4*uGlow;
  return c;
}

void main(){
  vec4 f = uInv*vec4(v,1.,1.); vec3 rd = normalize(f.xyz/f.w-uCam), ro = uCam; bool hit;
  vec3 c = jar(ro,rd,hit);
  if (!hit){
    // The wall stands behind the jar and curves into the floor.
    float tw = (-16.-ro.z)/min(rd.z,-.001); c = room(ro+rd*tw);
    float t = (FLOOR-ro.y)/rd.y;
    if (t > 0.){ vec3 p = ro+rd*t;
      vec3 fl = uWall*.95; float sun = pane(vec2(p.x+2.,p.z*.8-3.)); fl *= mix(vec3(.96,.94,1.), vec3(1.2,1.15,1.03), sun);
      // The jar's long morning shadow, with honey-coloured light inside it.
      vec2 ax = normalize(vec2(1.,.28)); float along = dot(p.xz,ax), across = dot(p.xz,vec2(-ax.y,ax.x)); float sh = smoothstep(R*1.12,R*.82,abs(across))*smoothstep(-R*.6,R*.4,along)*smoothstep(24.,6.,along);
      float ca = pow(1.-abs(sin(p.x*1.1+sin(p.z*1.3+uTime*.25)*1.3+uSpin*1.5)),4.)+pow(1.-abs(sin(p.z*1.6+sin(p.x*.9-uTime*.2)*1.5)),5.);
      vec3 amber = vec3(1.,.42,.03); fl = mix(fl, fl*vec3(.62,.5,.5)*.8+amber*(.12+.42*ca)*exp(-across*across*.16)*smoothstep(20.,2.,along), sh*.92);
      fl *= mix(.35,1.,smoothstep(R*.8,R*1.35,length(p.xz)));
      c = mix(fl, c, smoothstep(1.,-14.,p.z)); }
    gl_FragColor = vec4(pow(clamp(mix(c, uWash, uWashed),0.,1.), vec3(1./2.2)), 1.); return;
  }
  c = c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  c = mix(c, uWash, uWashed);
  gl_FragColor = vec4(pow(clamp(c,0.,1.), vec3(1./2.2)), 1.);
}`;

// Bends the flat label round the jar, peels it from its right edge, and lays it flat in front of the camera.
const BEND = /* glsl */ `
uniform vec2 uSize; uniform float uSpin, uPeel, uLift; uniform mat4 uFlat;
const float R = 3.612;
void bend(vec2 m, out vec3 p, out vec3 n){ // m: units from the label's centre
  float a = m.x/R + uSpin; p = vec3(sin(a)*R, m.y, cos(a)*R); n = vec3(sin(a), 0., cos(a));
  if (uPeel > .0001){
    float w = uSize.x, front = w*.5+1.2-(w+5.5)*clamp(uPeel/.62,0.,1.)+m.y*.16, s0 = -w*.5;
    float th = s0/R+uSpin; vec2 q = vec2(sin(th),cos(th))*R; float tn = th; const int N = 44; float ds = (m.x-s0)/float(N);
    for (int i = 0; i < N; i++){ float s = s0+ds*(float(i)+.5); float k = mix(1./R, -mix(.42,.1,smoothstep(0.,6.,s-front)), smoothstep(-.35,.35,s-front)); tn += k*ds; q += vec2(cos(tn),-sin(tn))*ds; }
    vec3 pp = vec3(q.x, m.y, q.y), pn = vec3(sin(tn),0.,cos(tn));
    vec4 fp = uFlat*vec4(m, sin(m.x*.5+uPeel*9.)*(1.-smoothstep(.75,1.,uPeel))*.35, 1.); vec3 fn = normalize((uFlat*vec4(0.,0.,1.,0.)).xyz);
    float k = smoothstep(.34,1.,uPeel); k = k*k*(3.-2.*k); p = mix(pp, fp.xyz, k); n = normalize(mix(pn, fn, k)); }
  p += n*uLift;
}`;
const NOISE = /* glsl */ `float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }`;

export const LABEL_VERT = /* glsl */ `${BEND} varying vec2 vUv; varying vec3 vP, vN; void main(){ vUv = uv; bend((uv-.5)*uSize, vP, vN); gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;

const LIGHT = /* glsl */ `
uniform vec3 uLamp, uEye; uniform float uSpot, uGlow, uFlatLight;
vec3 lit(vec3 alb, vec3 p, vec3 n, float gloss){
  vec3 V = normalize(uEye-p); vec3 L = normalize(uLamp-p); vec3 w = uLamp-p; vec3 perp = w-V*dot(w,V);
  float spot = exp(-dot(perp,perp)/(uSpot*uSpot)); float d = max(0.,dot(n,L));
  vec3 amb = vec3(.74,.72,.70) + vec3(.1,.16,.2)*max(0.,-n.x)*1.2 + vec3(.22,.08,.13)*max(0.,n.x)*1.2 + vec3(.1)*max(0.,n.y);
  vec3 c = alb*(amb + vec3(1.15,1.04,.9)*d*spot*uGlow*.42);
  c += vec3(1.,.95,.85)*pow(max(0.,dot(reflect(-L,n),V)),38.)*gloss*spot*uGlow;
  return mix(c, alb, uFlatLight);
}`;

export const LABEL_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMap, uInk; uniform vec2 uSize; uniform vec4 uInkBox, uLaser, uWord; uniform vec4 uBoxes[6]; uniform float uBoxOn[6]; uniform float uHalf, uRise, uTime, uOpen, uReveal, uDive;
varying vec2 vUv; varying vec3 vP, vN;
${NOISE}${LIGHT}
vec2 mmOf(vec2 u){ return vec2(u.x, 1.-u.y)*uSize*10.; }
float ink(vec2 mm){ vec2 q = (mm-uInkBox.xy)/uInkBox.zw; if (q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 0.; return smoothstep(.62,.38,texture2D(uInk, vec2(q.x,1.-q.y)).r); }
// One printing screen: a lattice of glossy dots of ink, sized by how much ink the picture wants there.
vec4 screen(vec2 mm, float ang, float freq, int ch, float px){
  float s = sin(ang), c = cos(ang); mat2 m = mat2(c,-s,s,c); vec2 g = m*mm*freq, i = floor(g)+.5, f = g-i; vec2 at = (i*m)/freq;
  vec3 k = textureLod(uMap, vec2(at.x/(uSize.x*10.), 1.-at.y/(uSize.y*10.)), 0.).rgb; float a = ch==0 ? 1.-k.r : ch==1 ? 1.-k.g : 1.-k.b; a = clamp(a*a*.35+a*.65,0.,1.);
  float r = min(.47, sqrt(a)*.52), l = length(f); float edge = px*freq*.8+.008; float mask = smoothstep(r+edge, r-edge, l)*step(.06,r);
  return vec4(clamp(f/(r+1e-3),-1.,1.)*m, r, mask);
}
// A dot of ink, lit like a little world: a bright limb and a dark side.
vec3 dot3(vec3 sheet, vec3 ink, vec4 s, vec3 n, vec3 tx, vec3 ld, vec3 V){
  vec2 q = s.xy; float z = sqrt(max(0.,1.-dot(q,q))); vec3 nn = normalize(tx*q.x-vec3(0.,1.,0.)*q.y+n*z); float day = smoothstep(-.25,.95,dot(nn,ld));
  vec3 c = ink*(.06+1.25*day) + vec3(1.,.96,.9)*pow(max(0.,dot(nn,normalize(ld+V))),70.)*.9 + ink*pow(1.-max(0.,dot(nn,V)),3.)*.5;
  return mix(sheet, c, s.w);
}
void main(){
  vec2 mm = mmOf(vUv); vec3 n = normalize(vN); if (!gl_FrontFacing){ float g = .5; vec3 c0 = lit(mix(vec3(.82,.77,.67), pow(texture2D(uMap,vUv).rgb,vec3(2.2)), .13), vP, -n, 0.); gl_FragColor = vec4(pow(c0, vec3(1./2.2)),1.); return; }
  vec3 tex = texture2D(uMap, clamp(vUv, vec2(.004,.008), vec2(.996,.992))).rgb; tex = pow(tex, vec3(2.2)); vec3 alb = tex; float gloss = .1;
  float px = length(fwidth(mm)); float near = smoothstep(.06,.006,px)*uDive;
  if (near > .001){
    // Paper fibres.
    float fib = vn(mm*vec2(9.,38.)+vn(mm*6.)*4.)*.5+vn(mm*vec2(60.,22.))*.5; vec3 paper = pow(vec3(.985,.945,.855),vec3(2.2))*(.8+.3*fib);
    vec3 tx = normalize(cross(vec3(0.,1.,0.),n)), V0 = normalize(uEye-vP), ld = normalize(normalize(uLamp-vP)+tx*.75+vec3(0.,.65,0.)); vec3 sheet = paper*.5;
    vec4 C = screen(mm,.26,uHalf,0,px), M = screen(mm,1.31,uHalf*1.02,1,px), Y = screen(mm,0.,uHalf*.98,2,px); vec2 o = vec2(-.035,.03);
    sheet *= 1.-.55*max(screen(mm-o,.26,uHalf,0,.02).w, screen(mm-o,1.31,uHalf*1.02,1,.02).w);
    sheet = dot3(sheet, vec3(1.,.55,.0), Y, n, tx, ld, V0); sheet = dot3(sheet, vec3(.9,.015,.22), M, n, tx, ld, V0); sheet = dot3(sheet, vec3(.0,.16,.85), C, n, tx, ld, V0);
    float lum = dot(tex,vec3(.3,.6,.1)); sheet = mix(sheet, paper, uRise); 
    alb = mix(alb, sheet, near); gloss = mix(gloss,.3,near);
    if (uRise > .01){ float sh = 0.; vec2 dir = normalize(vec2(-.8,-.55)); float jit = h2(gl_FragCoord.xy); for (int i=0;i<26;i++){ float t = (float(i)+jit)/26.; vec2 at = mm+dir*t*uRise*.95; float word = step(uWord.x-.1,at.x)*step(at.x,uWord.x+uWord.z+.1)*step(uWord.y-.2,at.y)*step(at.y,uWord.y+uWord.w+.2); sh = max(sh, ink(at)*(1.-t*.75)*(1.-word*uOpen)); } alb *= 1.-.86*sh*uRise; alb = mix(alb, vec3(.012,.01,.016), ink(mm)*(1.-uRise)); }
  }
  vec3 c = lit(alb, vP, n, gloss);
  vec3 V = normalize(uEye-vP); vec3 w = uLamp-vP; vec3 perp = w-V*dot(w,V); float spot = exp(-dot(perp,perp)/(uSpot*uSpot*.8));
  // The lamp finds what's wrong.
  for (int i=0;i<6;i++){ vec4 b = uBoxes[i]; if (b.z <= 0.) continue; vec2 d = abs(mm-(b.xy+b.zw*.5))-(b.zw*.5+.7); float q = length(max(d,0.))+min(max(d.x,d.y),0.)-.3; float on = max(uBoxOn[i], spot*uReveal);
    c = mix(c, c*vec3(1.,.42,.6), smoothstep(.05,-.05,q)*.6*on); c = mix(c, vec3(.95,.03,.25), clamp(smoothstep(.28,.12,abs(q))+exp(-max(q,0.)*1.3)*.28,0.,1.)*on); }
  // Measuring beams.
  if (uLaser.w > .001){ float wv = max(px*1.2,.012); vec3 pk = vec3(1.,.08,.36), cy = vec3(.25,.8,1.); float span = smoothstep(0.,.25,uLaser.w);
    c += pk*span*(exp(-abs(mm.y-uLaser.x)/wv)+exp(-abs(mm.y-uLaser.y)/wv))*1.6; float dash = step(.5,fract(mm.x*3.)); c += cy*span*exp(-abs(mm.y-uLaser.z)/wv)*dash*1.5; }
  c = mix(c, vec3(.012,.008,.014), smoothstep(6.,26.,length(uEye-vP)/max(uSpot,.02)/1.6)*uDive*.9);
  gl_FragColor = vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}`;

// The ink of the ingredients list, stacked in slices so letters stand up off the paper.
export const INK_VERT = /* glsl */ `${BEND} attribute float aLayer; uniform vec4 uInkBox; uniform float uTall, uRise; varying vec2 vMm; varying float vH; varying vec3 vP, vN;
void main(){ vMm = uInkBox.xy+vec2(uv.x,1.-uv.y)*uInkBox.zw; vH = aLayer; vec2 m = vec2(vMm.x/10.-uSize.x*.5, uSize.y*.5-vMm.y/10.); bend(m, vP, vN); vP += vN*aLayer*uTall*uRise; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const INK_FRAG = /* glsl */ `
precision highp float; uniform sampler2D uInk, uHidden; uniform vec4 uInkBox, uWord, uLaser; uniform float uRise, uOpen, uFocus; varying vec2 vMm; varying float vH; varying vec3 vP, vN;
${LIGHT}
float ink(vec2 mm){ vec2 q = (mm-uInkBox.xy)/uInkBox.zw; if (q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 0.; return 1.-texture2D(uInk, vec2(q.x,1.-q.y)).r; }
void main(){
  vec2 mid = uWord.xy+vec2(uWord.z*.5, uWord.w*.46); vec2 mm = vMm; float dy = mm.y-mid.y, gap = uOpen*.66, hid = 0., a = 0., inWord = 0.;
  if (mm.x > uWord.x-.2 && mm.x < uWord.x+uWord.z-.06){
    if (abs(dy) > gap){ float sy = dy-sign(dy)*gap; if (abs(sy) < uWord.w*.6){ a = ink(vec2(mm.x, mid.y+sy)); if (a > .5) inWord = 1.; } }
    else if (uOpen > .01){ vec2 q = vec2((mm.x-mid.x)/(uWord.z*.86)+.5, .5+dy/1.3); if (q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) hid = texture2D(uHidden, vec2(q.x,1.-q.y)).r; a = hid; }
  }
  if (inWord < .5 && hid < .5 && !(mm.x > uWord.x-.2 && mm.x < uWord.x+uWord.z-.06 && abs(dy) < uWord.w*.6)){ a = ink(mm); if (vH > mix(1.,.22,uFocus)) a = 0.; }
  if (a < .5) discard;
  vec3 col; float w = inWord*uFocus;
  if (hid > .5) col = vH > .965 ? vec3(1.,.98,.95) : mix(vec3(.25,.0,.07), vec3(1.,.5,.62), vH);
  else { vec3 side = mix(vec3(.004,.003,.006), vec3(.05,.035,.06), vH); vec3 hot = mix(vec3(.25,.0,.07), vec3(1.,.09,.36), vH*vH); col = mix(side, hot, w*.85);
    if (vH > .965) col = lit(mix(vec3(.028,.024,.034), vec3(1.,.2,.45)*.55, w), vP, normalize(vN), 1.4)+vec3(.02,.018,.03); 
    else col += mix(vec3(.9,.45,.12)*.10, vec3(0.), w)*vH; }
  if (uLaser.w > .001 && vH > .965){ float wv = .018; col += vec3(1.,.08,.36)*uLaser.w*(exp(-abs(vMm.y-uLaser.x)/wv)+exp(-abs(vMm.y-uLaser.y)/wv))*1.5; }
  gl_FragColor = vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
}`;
