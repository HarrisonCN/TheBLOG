// Snow globe. Three.js draws two pictures a frame: what is inside the globe (its own camera and target),
// then the night around it, with a glass sphere that bends the inner picture as water-filled glass would.
const T = await import('./three.module.min.js').catch(() => null);
const W = window.WORDS, $ = i => document.getElementById(i), root = document.documentElement;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- which device ---------- */
const ua = navigator.userAgent, touch = navigator.maxTouchPoints || 0, small = Math.min(screen.width, screen.height) < 600;
const os = /iPhone|iPod/.test(ua) ? 'iphone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? (small ? 'iphone' : 'ipad') // iPads say they are Macs
  : /Android|HarmonyOS|OpenHarmony/i.test(ua) ? 'android' : 'other';
const kind = os === 'iphone' ? 'phone' : os === 'ipad' ? 'tablet' : os === 'android' || (touch > 0 && matchMedia('(pointer:coarse)').matches) ? (small ? 'phone' : 'tablet') : 'desktop';
root.dataset.kind = kind; root.dataset.os = os;
if (/MicroMessenger/i.test(ua)) root.dataset.app = 'wechat';
const Q = { phone: { n: 20000, dpr: os === 'iphone' ? 2.5 : 2.1, env: 1024, flakes: 110 }, tablet: { n: 32000, dpr: 2, env: 1536, flakes: 170 }, desktop: { n: 46000, dpr: 2, env: 2048, flakes: 220 } }[kind];
if ((navigator.hardwareConcurrency || 8) <= 4 && os !== 'iphone' && os !== 'ipad') { Q.n = Math.round(Q.n * .7); Q.dpr = Math.min(Q.dpr, 1.6); }

/* ---------- words ---------- */
let lang = /^zh/i.test(navigator.language || 'zh') ? 'zh' : 'en';
let introKey = 'pre', cardKey = '', teaseN = -1, daysLeft = 0;
const say = () => W[lang];
function drawIntro() {
  const w = say(), k = w[introKey];
  $('t1').textContent = k.title + ((introKey === 'pre' || introKey === 'till') && daysLeft > 0 ? w.days(daysLeft) : '');
  $('t2').textContent = teaseN < 0 ? k.hint : w.tease[teaseN % w.tease.length];
  $('go').textContent = w.go;
}
function drawCard(shown) {
  const el = $('card'); el.replaceChildren(); if (!cardKey) return;
  const w = say(), k = w[cardKey], rows = [...k.lines.map(t => [t, '']), ...(k.big ? [[k.big, 'big']] : []), [k.sig, 'sig']];
  for (const [t, c] of rows) {
    const p = document.createElement('p'); if (c) p.className = c;
    p.setAttribute('aria-label', t); p.style.setProperty('--k', lang === 'zh' ? '70ms' : '110ms');
    const parts = lang === 'zh' && c !== 'sig' ? t.match(/.[，。、！？]?/gu) : t.match(/\S+\s*/g);
    parts.forEach((ch, i) => { const s = document.createElement('span'); s.textContent = ch; s.ariaHidden = 'true'; s.style.setProperty('--i', i); p.append(s); });
    if (shown) p.classList.add('show');
    el.append(p);
  }
  const b = document.createElement('button'); b.id = 'again'; b.className = 'glass'; b.textContent = w.again; b.onclick = () => shakeIt(); gloss(b);
  if (shown === 2) b.classList.add('on'); el.append(b);
}
function setLang(l) {
  lang = l; root.dataset.lang = l; root.lang = l === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('#lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === l));
  $('wait').textContent = say().load; drawIntro();
  const rows = [...$('card').querySelectorAll('p')], n = rows.filter(p => p.classList.contains('show')).length, on = $('again')?.classList.contains('on');
  drawCard(on ? 2 : 0); if (!on) [...$('card').querySelectorAll('p')].slice(0, n).forEach(p => p.classList.add('show'));
  relayout();
  const [t, ...b] = [$('peek').querySelector('b'), ...$('peek').querySelectorAll('button')], w = say().peek; t.textContent = w[0]; b.forEach((e, i) => { e.textContent = w[i + 1]; });
}
let relayout = () => {};
const gloss = b => b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.setProperty('--x', e.clientX - r.left + 'px'); b.style.setProperty('--y', e.clientY - r.top + 'px'); });
document.querySelectorAll('#lang button').forEach(b => { b.onclick = () => setLang(b.dataset.l); });
gloss($('go')); setLang(lang);

/* ---------- music box: Silent Night (1818, public domain), synthesised here ---------- */
const music = (() => {
  let ac, out, wet, on = true, next = 0, step = 0, timer;
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, hz = s => 440 * 2 ** ((N[s[0]] + 12 * (+s[1] + 1) - 69) / 12);
  const tune = 'G5 3 A5 1 G5 2 E5 6 G5 3 A5 1 G5 2 E5 6 D6 4 D6 2 B5 6 C6 4 C6 2 G5 6 A5 4 A5 2 C6 3 B5 1 A5 2 G5 3 A5 1 G5 2 E5 6 A5 4 A5 2 C6 3 B5 1 A5 2 G5 3 A5 1 G5 2 E5 6 D6 4 D6 2 F6 3 D6 1 B5 2 C6 6 E6 6 C6 3 G5 1 E5 2 G5 3 F5 1 D5 2 C5 12'.split(' ');
  const bars = 'C C C C G G C C F F C C F F C C G G C C C G C C'.split(' '), arp = { C: ['C4', 'G4', 'E5'], G: ['G3', 'D4', 'B4'], F: ['F3', 'C4', 'A4'] };
  const notes = []; let at = 0;
  for (let i = 0; i < tune.length; i += 2) { notes.push([at, tune[i], .16]); at += +tune[i + 1]; }
  bars.forEach((b, i) => arp[b].forEach((n, k) => notes.push([i * 6 + k * 2, n, .05])));
  notes.sort((a, b) => a[0] - b[0]);
  const ping = (f, t, v, len = 2.6) => {
    for (const [m, g, d] of [[1, 1, 1], [2.001, .32, .6], [4.02, .16, .28], [6.8, .05, .12]]) {
      const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f * m;
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v * g, t + .004); a.gain.exponentialRampToValueAtTime(1e-4, t + len * d);
      o.connect(a); a.connect(out); a.connect(wet); o.start(t); o.stop(t + len * d + .05);
    }
  };
  const U = .235, total = 24 * 6;
  function plan() { while (ac && next + notes[step][0] * U < ac.currentTime + .6) { ping(hz(notes[step][1]), next + notes[step][0] * U, notes[step][2]); if (++step === notes.length) { step = 0; next += (total + 6) * U; } } }
  return {
    start() {
      if (ac) { if (on) ac.resume(); return; }
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const master = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = .5; wet = ac.createGain(); wet.gain.value = .34;
        const len = ac.sampleRate * 3 | 0, ir = ac.createBuffer(2, len, ac.sampleRate);
        for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
        const rv = ac.createConvolver(); rv.buffer = ir; wet.connect(rv); rv.connect(out); out.connect(master); master.connect(ac.destination);
        next = ac.currentTime + .7; timer = setInterval(plan, 200); if (!on) ac.suspend(); else ac.resume();
      } catch { ac = null; }
    },
    chime(list, gap = .09, v = .1) { if (ac && on) list.forEach((n, i) => ping(hz(n), ac.currentTime + .03 + i * gap, v, 3)); },
    toggle() { on = !on; $('snd').setAttribute('aria-pressed', on); if (ac) on ? ac.resume() : ac.suspend(); else if (on) this.start(); },
    hush(h) { if (ac && on) h ? ac.suspend() : ac.resume(); }
  };
})();
$('snd').onclick = () => music.toggle();
document.addEventListener('visibilitychange', () => music.hush(document.hidden));

/* ---------- renderer ---------- */
let R = null;
if (T) try { R = new T.WebGLRenderer({ canvas: $('c'), antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); } catch { R = null; }
let shakeIt = () => {};
function flat() { // no 3D here: the words alone
  root.classList.add('flat'); $('wait').classList.add('off');
  const n = Date.now(), k = n >= W.xmasAt ? 'xmas' : n >= W.eveAt ? 'eve' : 'pre';
  introKey = k; if (k !== 'pre') { cardKey = k; $('intro').hidden = true; $('ui').querySelector('#card').classList.add('on'); drawCard(1); } else $('go').hidden = true;
  drawIntro();
}
if (!R) flat(); else {
let bad = ''; R.debug.onShaderError = (gl, prog, vs, fs) => { bad = bad || [vs, fs].map(x => gl.getShaderInfoLog(x)).join(' ').trim().slice(0, 300) || 'link'; console.error('shader', bad); };
R.autoClear = false; R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const HF = R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float') ? T.HalfFloatType : T.UnsignedByteType;
const rt = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: HF, format: T.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o });

/* full-screen passes */
const quad = new T.Mesh(new T.BufferGeometry(), null), flatScene = new T.Scene(), flatCam = new T.Camera(); quad.frustumCulled = false; flatScene.add(quad);
quad.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const pass = (frag, uniforms = {}, extra = {}) => new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, ...extra, vertexShader: 'varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vU;\n' + frag });
const blit = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(flatScene, flatCam); };

const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.03+7.1)*.28+vn(p*4.1+3.7)*.17;}
`;
/* the night all around, painted once: sky, far pines, out-of-focus lights; then again, sharper, where the camera looks */
const envRT = rt(Q.env, Q.env / 2, { wrapS: T.RepeatWrapping }), farRT = rt(2048, 1024);
envRT.texture.mapping = T.EquirectangularReflectionMapping;
const paint = pass(NOISE + `
uniform vec4 uB;const float PI=3.14159265;
void main(){
  float az=mix(uB.x,uB.y,vU.x), el=mix(uB.z,uB.w,vU.y); vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));
  float up=max(el,0.);
  vec3 sky=mix(vec3(.040,.072,.165),vec3(.006,.011,.034),smoothstep(0.,.75,up));
  sky+=vec3(.20,.095,.050)*exp(-up*11.)*.55;
  float bd=(up-.20-.05*sin(az*3.+1.))*7.; sky+=vec3(.05,.10,.16)*exp(-bd*bd)*(.35+.65*fb(vec2(az*3.,up*4.)));
  vec3 md=normalize(vec3(-.62,.62,-.42)); float m=max(dot(d,md),0.); sky+=vec3(.55,.68,1.)*(pow(m,900.)*9.+pow(m,40.)*.10);
  vec2 sp=vec2(az,el)*70.; vec2 sc=floor(sp); float sr=h1(sc+3.1); if(sr>.93&&el>.06){vec2 o=vec2(h1(sc+9.),h1(sc+17.))-.5;sky+=vec3(.75,.85,1.)*smoothstep(.16,.0,length(fract(sp)-.5-o*.6))*(sr-.93)*9.;}
  // far pines, soft as if out of focus
  float tl=.022+.030*vn(vec2(az*7.+20.,1.)); for(int k=0;k<3;k++){float x=az*(17.+9.*float(k))+float(k)*.37,i=floor(x),t=1.-abs(fract(x)-.5)*2.;tl=max(tl,.022+(.030+.050*h1(vec2(i,float(k)+4.)))*pow(t,.8));}
  float tree=smoothstep(.016,-.016,el-tl); sky=mix(sky,vec3(.010,.020,.034),tree*.92);
  // ground, only seen upside down through the glass and in reflections
  vec3 g=mix(vec3(.060,.092,.185),vec3(.018,.030,.072),smoothstep(0.,1.1,-el)); g+=vec3(.16,.08,.045)*exp(el*9.)*.5;
  vec3 c=mix(g,sky,smoothstep(-.004,.004,el));
  c=mix(c,vec3(.058,.074,.138),exp(-abs(el)*24.)*.88);   // mist lying on the snow
  // strings of lights
  for(int i=0;i<104;i++){
    float f=float(i); float r=h1(vec2(f,1.7)),r2=h1(vec2(f,8.3)),r3=h1(vec2(f,4.1));
    float a=-PI*.5+(i<72?(f+.5+r*.5-36.)/36.*.62:(r-.5)*2.*PI);
    float s=mod(f,3.); float e=(s<1.?.115:s<2.?.205:.066)+.045*cos((a+s*.4)*9.)+.012*(r2-.5);
    if(i>=72)e=.03+.22*r2;
    float rad=mix(.0075,.0185,r3*r3)*(s<1.?1.25:1.);
    float da=a-az; da=mod(da+PI,2.*PI)-PI; float q=length(vec2(da*cos(e),e-el));
    if(q<rad*1.3){
      float disc=smoothstep(rad,rad*.86,q)*(.55+.45*smoothstep(rad*.5,rad,q));
      vec3 k=r<.64?vec3(1.,.60,.24):r<.80?vec3(1.,.17,.13):r<.90?vec3(.50,.72,1.):vec3(1.,.84,.60);
      c+=k*disc*mix(.35,1.25,r2);
    }
  }
  // small lamps on the pines, kept apart in alpha so that they can be lit later
  vec2 q=vec2(az,el)*108.,qi=floor(q),qj=vec2(h1(qi+2.3),h1(qi+6.1))*.6+.2; float lamp=step(.52,h1(qi+11.7))*smoothstep(.27,.06,length(q-qi-qj))*smoothstep(.55,.95,tree)*smoothstep(.006,.016,el);
  gl_FragColor=vec4(c,lamp);
}`, { uB: { value: new T.Vector4(-Math.PI, Math.PI, -Math.PI / 2, Math.PI / 2) } });
blit(paint, envRT); const FAR = [-Math.PI / 2 - .8, -Math.PI / 2 + .8, -.08, .62]; paint.uniforms.uB.value.set(...FAR); blit(paint, farRT);
const pm = new T.PMREMGenerator(R), envSpec = pm.fromEquirectangular(envRT.texture).texture; pm.dispose();
const ENV = `
uniform sampler2D uEnv;uniform float uDim;
vec3 env(vec3 d){return texture2D(uEnv,vec2(atan(d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5)).rgb*uDim;}
`;

/* ---------- outer scene ---------- */
const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 60), obj = new T.Group(); scene.add(obj); scene.environment = envSpec; scene.environmentIntensity = 2.2;
const U = { uEnv: { value: envRT.texture }, uDim: { value: 1 }, uT: { value: 0 }, uGlow: { value: new T.Vector3() }, uO: { value: obj.position }, uIP: { value: new T.Matrix4() }, uCam: { value: cam.position }, uFar: { value: farRT.texture },
  uIn: { value: null }, uX: { value: new T.Vector3() }, uY: { value: new T.Vector3() }, uFocus: { value: 0 }, uFin: { value: 0 } };
const FLOOR = -1.3;
const sky = new T.Mesh(quad.geometry, new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U,
  vertexShader: 'uniform mat4 uIP;uniform vec3 uCam;varying vec3 vD;void main(){vec4 w=uIP*vec4(position.xy,1.,1.);vD=w.xyz/w.w-uCam;gl_Position=vec4(position.xy,1.,1.);}',
  fragmentShader: NOISE + ENV + `
uniform vec3 uCam,uGlow,uO;uniform float uT,uFocus,uFin;varying vec3 vD;uniform sampler2D uFar;
float lit(float x){return smoothstep(0.,.12,uFin*1.25-.18-abs(x-.5)*1.7);}   // the forest lights up outwards
const vec3 WARM=vec3(.105,.052,.020);
vec3 seen(vec3 d){vec2 u=(vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)))-vec2(${FAR[0].toFixed(5)},${FAR[2].toFixed(3)}))/vec2(1.6,.70);
  if(u.x<.002||u.x>.998||u.y<.002||u.y>.998)return env(d); 
  vec4 v=texture2D(uFar,u); vec3 c=v.rgb; c+=max(c-.22,vec3(0.))*(.38*sin(uT*1.15+u.x*47.)*sin(uT*.73+u.y*39.+u.x*13.)+.25*uFin);   // distant lights breathe
  float on=lit(u.x);
  c+=v.a*on*(.70+.30*sin(uT*2.3+u.x*210.+u.y*90.))*mix(vec3(2.3,1.25,.46),vec3(2.2,.55,.30),step(.80,fract(floor(u.x*172.8)*.618)));
  float hz=max(u.y-.114,0.)*9.; c+=WARM*on*exp(-hz*hz);
  return c*uDim;}
float hgt(vec2 p){return fb(p*.9)*.55+fb(p*3.1+4.)*.12;}
void main(){
  vec3 d=normalize(vD),c;
  if(d.y<-.0004){
    float t=(${FLOOR.toFixed(2)}-uCam.y)/d.y; vec2 p=uCam.xz+d.xz*t; float far=exp(-max(t-5.,0.)*.055);
    float e=.03+t*.002; float h0=hgt(p); vec3 n=normalize(vec3(h0-hgt(p+vec2(e,0.)),e*2.6,h0-hgt(p+vec2(0.,e))));
    float moon=max(dot(n,normalize(vec3(-.62,.55,-.35))),0.);
    vec3 s=vec3(.030,.048,.108)+vec3(.085,.125,.235)*moon;
    vec2 q=p-uO.xz; float r=length(q);
    s*=.20+.95*exp(-r*.30);                                                    // night closes in away from the globe
    s+=uGlow*(.38/(1.+r*r*.6))*(.55+.45*n.y)*smoothstep(.8,1.9,r);
    float rw=uFin*uFin*26.+.9, wd=(r-rw)/(.45+rw*.16);                             // a wave of warm light runs out over the snow
    s+=vec3(.62,.33,.13)*exp(-wd*wd)*smoothstep(0.,.03,uFin)*(1.-smoothstep(.45,.9,uFin))*(.45+.55*n.y);
    s+=vec3(.022,.012,.006)*smoothstep(rw,rw*.3,r)*smoothstep(0.,.1,uFin);
    s*=mix(.10,1.,smoothstep(.86,1.55,r));                                    // the globe's own shadow
    vec2 g=floor(p*16.); float sp=h1(g); vec2 o=p-(g+.2+.6*vec2(h1(g+5.),h1(g+9.)))/16.; vec2 dn=normalize(d.xz);
    float ap=length(vec2(dot(o,vec2(-dn.y,dn.x)),dot(o,dn)*d.y))/t; s+=step(.93,sp)*smoothstep(.0011,.0003,ap)*pow(.5+.5*sin(uT*1.1+sp*900.),5.)*far*vec3(.7,.82,1.)*1.3;
    c=mix((vec3(.058,.074,.138)+WARM*lit((atan(d.z,d.x)-(${FAR[0].toFixed(5)}))/1.6)*exp(d.y*22.))*uDim,s*uDim,far*smoothstep(.0,.05,-d.y));
  }else c=seen(d);
  gl_FragColor=vec4(c*mix(1.,.62,uFocus),1.);
}` }));
sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

/* lacquer and brass stand */
const lathe = (pts, seg = 128) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
const curve = (pts, n) => new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0)), false, 'catmullrom', .4).getPoints(n).map(p => [p.x, p.y]);
const lacquer = new T.MeshPhysicalMaterial({ color: 0x6b0f17, roughness: .42, metalness: 0, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1 });
const brass = new T.MeshStandardMaterial({ color: 0xd9a95c, roughness: .24, metalness: 1 });
const ring = (r, y, t, sq = 1) => { const g = new T.TorusGeometry(r, t, 20, 128); g.rotateX(Math.PI / 2); g.scale(1, sq, 1); g.translate(0, y, 0); return new T.Mesh(g, brass); };
const stand = new T.Group(); obj.add(stand);
stand.add(new T.Mesh(lathe([[.60, -.70], ...curve([[.745, -.735], [.765, -.80], [.775, -.90], [.83, -1.01], [.945, -1.085], [.975, -1.13]], 40)]), lacquer));
stand.add(new T.Mesh(lathe([[.90, -1.155], [1.0, -1.155], ...curve([[1.012, -1.165], [1.02, -1.20], [1.02, -1.25], [1.005, -1.29]], 16), [.98, FLOOR]]), lacquer));
stand.add(ring(.722, -.722, .034, 1.15), ring(.79, -.815, .010), ring(.985, -1.143, .017), ring(1.012, -1.285, .013));
const key = new T.DirectionalLight(0xffe2bd, 1.5); key.position.set(2.5, 3, 4); scene.add(key);
const rim = new T.DirectionalLight(0x9fc4ff, 2.2); rim.position.set(-4, 2.2, -2.5); scene.add(rim);
{ // gold lettering that follows the curve of the stand
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const x = c.getContext('2d');
  await Promise.race([Promise.all([document.fonts.load('200px "Globe Script"', 'My 0:123456789'), document.fonts.load('20px "Globe Kai"', '雪')]), new Promise(r => setTimeout(r, 5000))]).catch(() => {});
  x.font = '172px "Globe Script",cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('Merry Christmas  2026', 1024, 128);
  const tx = new T.CanvasTexture(c); tx.anisotropy = 8;
  const pts = curve([[.767, -.835], [.776, -.90], [.832, -1.01], [.86, -1.035]], 14).reverse().map(p => new T.Vector2(p[0] + .0035, p[1] + .002));
  const g = new T.LatheGeometry(pts, 64, -.62, 1.24), m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xffd08a, roughness: .3, metalness: 1, alphaMap: tx, transparent: true, depthWrite: false, emissive: 0x6b4518, emissiveMap: tx, side: T.DoubleSide }));
  m.renderOrder = 2; stand.add(m);
}
/* two baubles left in the snow */
for (const [x, z, r, col, me] of [[1.12, .92, .2, 0xa30d18, 0], [.80, 1.20, .125, 0xd9a95c, 1], [-1.2, .75, .15, 0x0f3d2c, 0]]) {
  const b = new T.Mesh(new T.SphereGeometry(r, 64, 48), me ? brass : new T.MeshPhysicalMaterial({ color: col, roughness: .3, clearcoat: 1, clearcoatRoughness: .04 }));
  b.position.set(x, FLOOR + r * .86, z); scene.add(b);
  const cap = new T.Mesh(new T.CylinderGeometry(r * .17, r * .19, r * .2, 24), brass); cap.position.set(x + r * .30, b.position.y + r * .97, z + r * .1); cap.rotation.z = -.3; scene.add(cap);
}

/* the glass */
const glass = new T.Mesh(new T.PlaneGeometry(2.16, 2.16), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
  vertexShader: 'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: ENV + `
uniform vec3 uCam,uO,uX,uY,uGlow;uniform sampler2D uIn;uniform float uFocus,uT;varying vec3 vP;
// a paned window and a slim strip of light, seen only as reflections on the glass
vec3 studio(vec3 r){
  vec3 n=normalize(vec3(-.70,.72,-.02)),a=normalize(cross(vec3(0.,1.,0.),n)),b=cross(n,a); float k=dot(r,n); vec3 c=vec3(0.);
  if(k>0.){vec2 q=vec2(dot(r,a),dot(r,b))/k; vec2 e=smoothstep(vec2(.30,.40),vec2(.275,.375),abs(q)); vec2 bar=smoothstep(vec2(.012),vec2(.028),abs(q)); c+=vec3(.80,.90,1.)*e.x*e.y*bar.x*bar.y*(1.25+.8*q.y);}
  n=normalize(vec3(.95,.14,-.16));a=normalize(cross(vec3(0.,1.,0.),n));b=cross(n,a);k=dot(r,n);
  if(k>0.){vec2 q=vec2(dot(r,a),dot(r,b))/k;c+=vec3(1.,.74,.46)*smoothstep(.075,.03,abs(q.x))*smoothstep(.95,.3,abs(q.y))*.85;}
  return c;
}
vec4 inner(vec3 p,vec3 d,vec3 F){float s=-dot(p,F)/dot(d,F);vec3 q=p+d*s;return texture2D(uIn,.5+.5*vec2(dot(q,uX),dot(q,uY))/1.012);}
void main(){
  vec3 ro=uCam-uO, rd=normalize(vP-uCam); float tb=-dot(ro,rd); vec3 cl=ro+rd*tb; float b=length(cl);
  float fw=max(fwidth(b),1e-4)*1.2, A=smoothstep(1.,1.-fw,b); if(A<=0.)discard; b=min(b,.99995);
  vec3 p=normalize(cl)*b-rd*sqrt(1.-b*b), n=p, F=normalize(ro);
  float cs=clamp(-dot(rd,n),0.,1.), fr=.035+.965*pow(1.-cs,5.);
  vec3 dg=refract(rd,n,1./1.333), dr=refract(rd,n,1./1.3300), db=refract(rd,n,1./1.3362);
  vec4 g=inner(p,dg,F); vec4 ir=inner(p,dr,F), ib=inner(p,db,F);
  vec3 ins=vec3(ir.r,g.g,ib.b); float al=g.a;
  vec3 p2=p-dg*2.*dot(p,dg), out2=refract(dg,-p2,1.333); if(dot(out2,out2)<.1)out2=reflect(dg,-p2);
  vec3 back=env(out2)*mix(.80,.36,uFocus);
  // the water holds a little light from whatever glows inside
  back+=uGlow*.10*(1.-b*b*.6);
  vec3 col=back*(1.-al)+ins;
  // the shell is thick: near the rim it bends light on its own
  float sh=smoothstep(.925,.985,b); vec3 rimc=env(refract(rd,n,1./1.12))*1.25+env(reflect(rd,n))*.35;
  col=mix(col,rimc+ins*.35,sh*.72); col*=1.-.38*smoothstep(.86,.95,b)*(1.-sh);
  vec3 r=reflect(rd,n); col=col*(1.-fr)+env(r)*fr*1.5+studio(r)*(.17+fr*1.2)*mix(1.,.6,uFocus);
  vec3 r2=reflect(dg,-p2); col+=studio(-r2)*vec3(.9,.95,1.)*.10*(1.-sh);
  col+=vec3(.62,.78,1.)*pow(clamp(dot(n,normalize(vec3(-.55,.75,-.35))),0.,1.),3.)*smoothstep(.80,1.,b)*.55*uDim;   // moonlight on the edge
  gl_FragColor=vec4(col,A);
}` }));
glass.renderOrder = 1; scene.add(glass);

/* flakes drifting past the lens */
{
  const n = Q.flakes, a = new Float32Array(n * 4), g = new T.BufferGeometry(); for (let i = 0; i < n * 4; i++) a[i] = Math.random();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('a', new T.BufferAttribute(a, 4));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uT: U.uT, uS: { value: 1 }, uA: { value: 1 }, uFocus: U.uFocus },
    vertexShader: `attribute vec4 a;uniform float uT,uS,uA;varying float v;void main(){float z=a.z*a.z;float s=mix(.0045,.030,z);
      vec2 p=vec2(fract(a.x+sin(uT*.23+a.w*30.)*.03+uT*.006*(a.w-.3)),fract(a.y-uT*mix(.018,.075,z)));
      gl_Position=vec4(p*2.2-1.1,0.,1.);gl_PointSize=max(s*uS,2.);v=mix(.62,.10,sqrt(z))*(.6+.4*a.w);}`,
    fragmentShader: 'varying float v;uniform float uFocus;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.78,.87,1.)*.8,smoothstep(1.,.25,r)*v*mix(1.,.6,uFocus));}' });
  const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts); U.flake = m.uniforms.uS;
}

/* ---------- inside the globe ---------- */
const inn = new T.Scene(), icam = new T.PerspectiveCamera(20, 1, .5, 40);
const rnd = Math.random, gau = () => (rnd() + rnd() + rnd() - 1.5) * .82;
const hill = (x, z) => -.565 + .055 * Math.exp(-(x * x + z * z) * 5) + .030 * Math.sin(x * 4.1 + 1.) * Math.cos(z * 3.7) + .010 * Math.sin(x * 11 + z * 7) - .05 * Math.max(0, x * x + z * z - .38);
{
  const seg = 128, rings = 56, p = [], ix = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) { const r = j / rings * .86, a = i / seg * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; p.push(x, hill(x, z), z); }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xe6efff, roughness: .92 })); m.receiveShadow = true; inn.add(m);
}
{ // one snowy pine, planted many times
  const p = [], c = [], ix = [], M = 26, tiers = 8, green = [.020, .075, .050], snow = [.80, .89, 1.];
  const put = (x, y, z, k) => { p.push(x, y, z); c.push(...green.map((v, i) => mix(v, snow[i], k))); return p.length / 3 - 1; };
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers, R0 = (1 - f) ** .92 * .36 + .035, y0 = .10 + f * .86, H = .26 * (1 - f * .45), rows = [[.04, H, .55], [.38, H * .56, .92], [.74, H * .20, .74], [1, 0, .40], [.72, H * .10, 0], [.1, H * .3, 0]], first = [];
    rows.forEach(([r, y, s], k) => { const st = p.length / 3; first.push(st); for (let i = 0; i < M; i++) { const jag = k === 3 ? (i % 2 ? .80 : 1.06) : k === 2 ? (i % 2 ? .93 : 1.03) : 1, a = (i + t * .5) / M * TAU, n = 1 + (rnd() - .5) * .12 * r; put(Math.cos(a) * r * R0 * jag * n, y0 + y - (k === 3 && !(i % 2) ? .022 : 0), Math.sin(a) * r * R0 * jag * n, clamp(s + (rnd() - .5) * .35 * (s > 0))); } });
    for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < M; i++) { const j = (i + 1) % M, a = first[k] + i, b = first[k] + j, d = first[k + 1] + i, e = first[k + 1] + j; ix.push(a, b, d, b, e, d); }
  }
  const tip = put(0, 1.15, 0, .9), st = p.length / 3; for (let i = 0; i < 8; i++) put(Math.cos(i / 8 * TAU) * .03, 1.0, Math.sin(i / 8 * TAU) * .03, .7); for (let i = 0; i < 8; i++) ix.push(tip, st + (i + 1) % 8, st + i);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  const spots = [[-.52, -.12, .40], [-.40, -.40, .52], [-.62, .16, .27], [-.17, -.60, .46], [.10, -.66, .38], [.30, -.58, .50], [.66, -.22, .36], [.55, -.44, .46], [-.36, .10, .20], [.70, .12, .22], [-.68, -.28, .30], [.0, -.52, .30], [-.46, .40, .17], [.20, -.44, .24]];
  const I = new T.InstancedMesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T.DoubleSide }), spots.length), o = new T.Object3D();
  spots.forEach(([x, z, s], i) => { o.position.set(x, hill(x, z) - .03 * s, z); o.rotation.set((rnd() - .5) * .06, rnd() * TAU, (rnd() - .5) * .06); o.scale.set(s * .92, s, s * .92); o.updateMatrix(); I.setMatrixAt(i, o.matrix); });
  I.castShadow = I.receiveShadow = true; inn.add(I);
}
const winMat = new T.MeshBasicMaterial({ color: new T.Color(2.6, 1.35, .48) });
{ // the little house
  const h = new T.Group(), wood = new T.MeshStandardMaterial({ color: 0x6d3a22, roughness: .8 }), dark = new T.MeshStandardMaterial({ color: 0x2b1710, roughness: .85 }), snow = new T.MeshStandardMaterial({ color: 0xeaf2ff, roughness: .9 });
  const add = (g, m, x = 0, y = 0, z = 0) => { const e = new T.Mesh(g, m); e.position.set(x, y, z); e.castShadow = e.receiveShadow = true; h.add(e); return e; }, box = (a, b, c) => new T.BoxGeometry(a, b, c);
  const s = new T.Shape([[-.105, 0], [.105, 0], [.105, .105], [0, .195], [-.105, .105]].map(a => new T.Vector2(...a)));
  const body = add(new T.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false }), wood, 0, 0, -.11); body.rotation.y = 0;
  for (let i = 0; i < 5; i++) for (const q of [-1, 1]) add(box(.004, .004, .222), dark, q * .106, .018 + i * .02, 0);
  const rf = new T.Shape(); rf.moveTo(-.150, .072); rf.quadraticCurveTo(-.158, .092, -.138, .108); rf.lineTo(-.02, .222); rf.quadraticCurveTo(0, .240, .02, .222); rf.lineTo(.138, .108); rf.quadraticCurveTo(.158, .092, .150, .072); rf.lineTo(0, .197); rf.closePath();
  add(new T.ExtrudeGeometry(rf, { depth: .27, bevelEnabled: true, bevelSize: .008, bevelThickness: .010, bevelSegments: 4, curveSegments: 10 }), snow, 0, 0, -.135);
  add(box(.036, .10, .036), new T.MeshStandardMaterial({ color: 0x8a4632, roughness: .9 }), .055, .215, -.04); const cap = add(new T.SphereGeometry(.027, 20, 12), snow, .055, .268, -.04); cap.scale.y = .5;
  const win = (x, y, z, w, hh, side) => { const g = new T.Group(); const a = new T.Mesh(new T.PlaneGeometry(w, hh), winMat); g.add(a); for (const [bw, bh] of [[.004, hh], [w, .004]]) { const b = new T.Mesh(box(bw, bh, .004), dark); g.add(b); } const sill = new T.Mesh(box(w + .014, .008, .016), snow); sill.position.set(0, -hh / 2 - .003, .005); g.add(sill); g.position.set(x, y, z); if (side) g.rotation.y = side * Math.PI / 2; h.add(g); };
  win(-.055, .062, .1115, .048, .048); win(.055, .062, .1115, .048, .048); win(0, .132, .1115, .034, .034); win(-.1065, .058, .03, .05, .046, -1); win(-.1065, .058, -.055, .05, .046, -1);
  add(box(.036, .068, .006), dark, 0, .034, .112);
  h.position.set(.43, hill(.43, -.10) - .008, -.10); h.rotation.y = -.42; h.scale.setScalar(1.18); inn.add(h);
}
{ // a little smoke from the chimney
  const n = 46, g = new T.BufferGeometry(), a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = i / n; a[i * 2 + 1] = rnd(); }
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('sm', new T.BufferAttribute(a, 2));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uT: U.uT, uPx: { value: 1 }, uOn: { value: 1 } },
    vertexShader: `attribute vec2 sm;uniform float uT,uPx,uOn;varying float v;void main(){float l=fract(sm.x+uT*.085);
      vec3 p=vec3(.475,-.235,-.175)+vec3(.10*l*l+.022*sin(l*9.+uT*.6+sm.y*3.)*l,l*.40,.03*sin(l*7.+sm.y*6.)*l);
      vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=max(2.,mix(.022,.115,sqrt(l))*uPx/-q.z);v=smoothstep(0.,.08,l)*(1.-l)*(1.-l)*.16*uOn;}`,
    fragmentShader: 'varying float v;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,0.,r)*v;gl_FragColor=vec4(vec3(.62,.70,.86)*a,a);}' });
  const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 2; inn.add(pts); U.smoke = m.uniforms;
}
const hemi = new T.HemisphereLight(0x86aaff, 0x1a2440, .75); inn.add(hemi);
const moon = new T.DirectionalLight(0xc3d8ff, 1.7); moon.position.set(-1.6, 2.1, .9); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); moon.shadow.radius = 5; moon.shadow.bias = -.0008; moon.shadow.normalBias = .01;
Object.assign(moon.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: .5, far: 5 }); inn.add(moon);
const lampA = new T.PointLight(0xff9a45, .05, 1.1, 2); lampA.position.set(.30, -.40, .16); inn.add(lampA);
const lampB = new T.PointLight(0xffa452, .02, 1.0, 2); lampB.position.set(.22, -.44, -.12); inn.add(lampB);
const lampC = new T.PointLight(0xffb060, 0, 1.8, 2); lampC.position.set(0, -.1, .42); inn.add(lampC); // tree or candle

/* ---------- the snow ---------- */
const N = Q.n, NT = Math.round(N * .42), NTree = Math.round(N * .84);
const A = { aS: new Float32Array(N * 4), aR: new Float32Array(N * 3), aA: new Float32Array(N * 4), aB: new Float32Array(N * 4), aT: new Float32Array(N * 3), aC: new Float32Array(N * 4), aW: new Float32Array(N * 3) };
const perm = new Uint32Array(N); for (let i = 0; i < N; i++) perm[i] = i; for (let i = N - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [perm[i], perm[j]] = [perm[j], perm[i]]; } // roles are shuffled, so drawing fewer thins all shapes evenly
for (let r = 0; r < N; r++) {
  const i = perm[r]; for (let k = 0; k < 4; k++) A.aS[i * 4 + k] = rnd();
  const q = Math.sqrt(rnd()) * .80, a = rnd() * TAU, x = Math.cos(a) * q, z = Math.sin(a) * q; A.aR.set([x, hill(x, z) + .003, z], i * 3);
  A.aW.set([r < NT ? 1 : 0, 0, .7 + rnd() * .6], i * 3);
}
{ // the tree: needles on drooping boughs, a garland, baubles, a star
  const put = (r, x, y, z, c, k, s) => { const i = perm[r]; A.aT.set([x, y, z], i * 3); A.aC.set([...c, k], i * 4); A.aW[i * 3 + 1] = 1; A.aW[i * 3 + 2] = s; };
  const Y0 = -.50, HT = 1.02, tiers = 11, wid = t => .385 * (1 - t) ** .88 + .012; let r = 0;
  const cg = Math.round(NTree * .075), cb = Math.round(NTree * .07), cs = Math.round(NTree * .028), cum = []; let sum = 0;
  for (let j = 0; j < tiers; j++) cum.push(sum += wid(j / tiers) + .03);
  const balls = []; for (let j = 0; j < 54; j++) { const t = (j + .5) / 54 * .9, a = j * 2.39996; balls.push([t, a, wid(t) * .97, j % 3 ? [1.5, .10, .08] : [1.6, .78, .26]]); }
  for (; r < cg; r++) { const f = r / cg, t = f ** .86 * .95, a = f * TAU * 6.2, q = wid(t) * 1.02 + gau() * .006; put(r, Math.cos(a) * q, Y0 + t * HT - .02 * Math.sin(f * 150) + gau() * .006, Math.sin(a) * q, r % 9 ? [1.15, .62, .24] : [2.6, 1.7, .85], 1, r % 9 ? .8 : 1.9); }
  for (let k = 0; k < cb; k++, r++) { const [t, a, q, c] = balls[k % balls.length], u = rnd() * 2 - 1, v = rnd() * TAU, s = Math.sqrt(1 - u * u), R0 = .017; put(r, Math.cos(a) * q + s * Math.cos(v) * R0, Y0 + t * HT - .015 + u * R0, Math.sin(a) * q + s * Math.sin(v) * R0, c.map(e => e * (.6 + .6 * (u * .5 + .5))), 1, .9); }
  for (let k = 0; k < cs; k++, r++) { let x, y; const a = rnd() * TAU, w = Math.abs(((a / TAU * 5) % 1) - .5) * 2, R0 = .066 * mix(.42, 1, w ** 1.25) * Math.sqrt(rnd()); x = Math.sin(a + Math.PI / 5) * R0; y = Math.cos(a + Math.PI / 5) * R0; put(r, x, Y0 + HT + .055 + y, gau() * .012, [2.4, 1.6, .7], 2, 1.); }
  for (; r < NTree; r++) {
    const p = rnd() * sum; let j = 0; while (cum[j] < p) j++; const t = j / tiers, nb = 9 + Math.round((1 - t) * 9), b = rnd() * nb | 0, s = rnd() ** .62, a = (b + (j % 2) * .5) / nb * TAU + gau() * .10 * (1.1 - s * .5), q = s * wid(t);
    const y = Y0 + t * HT + .085 * (1 - s) - .035 * s * s + gau() * .014, tip = clamp((s - .62) * 2.2 + gau() * .5), k = rnd();
    const g = [mix(.018, .075, k), mix(.105, .27, k), mix(.070, .165, k)]; put(r, Math.cos(a) * q, y, Math.sin(a) * q, g.map((v, n) => mix(v, [.78, .90, 1.02][n], tip * .85)), 0, .85 + rnd() * .5);
  }
}
/* flat shapes: words and digits, sampled from drawn text */
const PEN = document.createElement('canvas'), pen = PEN.getContext('2d', { willReadFrequently: true });
function ink(text, size, bold) {
  const f = `${size}px "Globe Script","Snell Roundhand",cursive`; pen.font = f; const w = Math.ceil(pen.measureText(text).width + size * .8), h = Math.ceil(size * 1.9);
  PEN.width = w; PEN.height = h; pen.font = f; pen.textBaseline = 'alphabetic'; pen.fillStyle = pen.strokeStyle = '#fff'; pen.lineWidth = bold; pen.lineJoin = 'round';
  pen.fillText(text, size * .4, size * 1.25); pen.strokeText(text, size * .4, size * 1.25);
  const d = pen.getImageData(0, 0, w, h).data, out = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 110) out.push([x, y]);
  let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (const [x, y] of out) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); }
  return { px: out, x0: a, x1: b, y0: c, y1: e, w: b - a, h: e - c };
}
// n points spread evenly over the ink
function spread(k, n) { const st = k.px.length / n, o = []; for (let i = 0; i < n; i++) { const [x, y] = k.px[Math.min(k.px.length - 1, (i + rnd()) * st | 0)]; o.push([x + rnd() - .5, y + rnd() - .5]); } return o; }
const shape = new Float32Array(NT * 4), ZT = .10;
const nameShape = (() => {
  const k = ink(W.name, 300, 7), w = 1.27, s = w / k.w, o = spread(k, NT).map(([x, y]) => [(x - (k.x0 + k.x1) / 2) * s, .13 - (y - (k.y0 + k.y1) / 2) * s]).sort((a, b) => a[0] - b[0]), f = new Float32Array(NT * 4);
  o.forEach(([x, y], i) => f.set([x, y, ZT + gau() * .016, 0], i * 4)); return f;
})();
const digits = (() => { // eight places: h h : m m : s s
  const size = 220, all = '0123456789:'.split('').map(c => ink(c, size, 5)), nC = Math.round(NT * .034), nD = Math.floor((NT - 2 * nC) / 6), sets = {};
  const cx = k => (k.x0 + k.x1) / 2, sort = (a, k) => { const x = cx(k), y = size * 1.25 - 62; return a.sort((p, q) => Math.atan2(p[1] - y, p[0] - x) - Math.atan2(q[1] - y, q[0] - x)); };
  '0123456789:'.split('').forEach((c, i) => { sets[c] = sort(spread(all[i], c === ':' ? nC : nD), all[i]).map(([x, y]) => [x - cx(all[i]), y]); });
  const dw = 96, cw = 58, tot = 6 * dw + 2 * cw, s = 1.24 / tot, base = size * 1.25;
  return str => { let r = 0, x = -tot / 2; for (const c of str) { const w = c === ':' ? cw : dw; for (const [px, py] of sets[c]) shape.set([(x + w / 2 + px) * s, .02 + (base - py) * s, ZT + ((r * 7919) % 97 / 97 - .5) * .03, 0], r++ * 4); x += w; }
    for (; r < NT; r++) shape.copyWithin(r * 4, (r - nD) * 4, (r - nD) * 4 + 4); return shape; };
})();
const candle = (() => { // stands in the snow; w marks the flame
  const f = new Float32Array(NT * 4), y0 = hill(0, .16) + .012, z0 = .16, top = -.02;
  for (let i = 0; i < NT; i++) {
    const u = i / NT, a = rnd() * TAU; let p;
    if (u < .25) { const t = rnd(), h = t ** .8, w = .056 * Math.sin(Math.PI * h ** .62) ** .9 * Math.sqrt(rnd()); p = [Math.cos(a) * w, top + .045 + h * .235, z0 + Math.sin(a) * w, 1 + (1 - w / .056)]; }
    else if (u < .27) p = [gau() * .003, top + rnd() * .05, z0, 0];
    else if (u < .72) { const h = rnd(), drip = h > .72 ? .010 * Math.max(0, Math.sin(a * 5 + 1)) : 0, w = .088 + drip + gau() * .002; p = [Math.cos(a) * w, mix(y0 + .03, top + .008 * Math.sin(a * 2), h), z0 + Math.sin(a) * w, 0]; }
    else if (u < .80) { const w = .088 * Math.sqrt(rnd()); p = [Math.cos(a) * w, top - .012 * (1 - w / .088), z0 + Math.sin(a) * w, .35]; }
    else if (u < .95) { const w = mix(.09, .215, Math.sqrt(rnd())); p = [Math.cos(a) * w, y0 + .012 + .10 * Math.max(0, w - .15) ** 1.1 * 5, z0 + Math.sin(a) * w, 0]; }
    else { const w = .13 + .25 * rnd() ** 1.6, b = (Math.floor(rnd() * 16) + gau() * .05) / 16 * TAU; p = [Math.cos(b) * w, top + .14 + Math.sin(b) * w, z0, .8]; }
    f.set(p, i * 4);
  }
  return f;
})();

const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(A.aR, 3));
for (const [k, n] of [['aS', 4], ['aR', 3], ['aA', 4], ['aB', 4], ['aT', 3], ['aC', 4], ['aW', 3]]) { const b = new T.BufferAttribute(A[k], n); if (k === 'aA' || k === 'aB') b.setUsage(T.DynamicDrawUsage); geo.setAttribute(k, b); }
const P = { uT: U.uT, uF: { value: 0 }, uSw: { value: 0 }, uTu: { value: 0 }, uL: { value: .15 }, uX: { value: 0 }, uM: { value: 1 }, uTr: { value: 0 }, uLi: { value: 0 }, uPx: { value: 1 }, uSp: { value: 0 } };
const snowMat = new T.ShaderMaterial({ uniforms: P, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
  vertexShader: `
attribute vec4 aS,aA,aB,aC;attribute vec3 aR,aT,aW;
uniform float uT,uF,uSw,uTu,uL,uX,uM,uTr,uLi,uPx,uSp;
varying vec4 vC;varying float vK;
float es(float x){x=clamp(x,0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}
vec3 fl(vec3 p,float t){return vec3(sin(p.y*3.1+t*1.1)+.5*sin(p.z*6.3-t*1.7),.7*sin(p.z*2.7+t*.9)+.5*sin(p.x*5.9+t*1.3),sin(p.x*3.3-t)+.5*sin(p.y*6.7+t*1.9));}
void turn(inout vec3 p,float a){float c=cos(a),s=sin(a);p.xz=mat2(c,s,-s,c)*p.xz;}
void main(){
  // loose snow: falls, and swirls when shaken
  float ph=fract(aS.y-uF*mix(.6,1.5,aS.x)), y=mix(-.64,.90,ph), ro=sqrt(aS.z)*sqrt(max(.02,.86-y*y));
  float th=aS.w*6.2832+uSw*(1.35-ro)*(.7+.6*aS.x)+.25*sin(uT*.5+aS.y*20.);
  vec3 p=vec3(ro*cos(th),y,ro*sin(th)); p+=fl(p*1.2+aS.xyz*.9,uT*1.5)*(.012+.10*uTu);
  float l=length(p); p*=min(1.,.945/max(l,.001));
  float edge=smoothstep(0.,.05,ph)*smoothstep(1.,.93,ph);
  float pick=fract(aS.x*7.31+aS.z*3.7), li=smoothstep(pick,pick+.07,uL*1.08);
  vec3 q=mix(aR,p,li); float up=li; float k=mix(1.,edge,li);
  vec3 col=mix(vec3(.62,.74,.95),vec3(.86,.93,1.)*1.05,li); float sz=mix(.0062,.0052+.0125*pow(fract(aS.w*9.7+aS.y*3.1),5.),li)*aW.z, add=0.;
  sz*=mix(1.,.62,uX*(1.-aW.x)); 
  // words, digits, candle
  float mm=es(uM*1.45-aS.z*.45); vec4 tx=mix(aA,aB,mm); float bump=mm*(1.-mm)*4.; tx.xyz+=fl(aB.xyz*3.+aS.xyz*2.,uT)*.035*bump*step(.002,distance(aA.xyz,aB.xyz));
  float e=aW.x*es(uX*2.25-(tx.x*.75+.5)*.85-aS.x*.4), a=e*(1.-e)*4.;
  float fm=min(tx.w,1.); tx.x+=fm*sin(uT*5.3+tx.y*16.)*.010*smoothstep(.02,.26,tx.y); tx.y+=fm*sin(uT*7.1)*.004; tx.xyz+=fl(tx.xyz*5.+aS.xyz*6.,uT*.7)*.0013;
  q=mix(q,tx.xyz,e)+fl(q*1.6+aS.xyz,uT*.8)*.075*a; k=mix(k,1.,e);
  vec3 word=vec3(1.,.95,.87)*(.72+.52*aS.x+.75*pow(.5+.5*sin(uT*1.6+aS.y*50.),8.)); vec3 fire=mix(vec3(1.7,.46,.08),vec3(2.4,1.55,.62),clamp(tx.w-1.,0.,1.))*(.9+.1*sin(uT*9.+aS.x*9.));
  word=mix(word,fire,smoothstep(.3,1.,tx.w)); col=mix(col,word,e); sz=mix(sz,mix(.0066,.0105,fm)*mix(1.,aW.z,.6),e); add=mix(add,.75*fm,e);
  // the tree
  float h=(aT.y+.5)/1.1, g=aW.y*es(uTr*2.4-h*.95-aS.z*.45), b=g*(1.-g)*4.; vec3 tr=aT; turn(tr,uSp);
  if(aC.w>1.5){float w=.55*sin(uT*.55);tr=vec3(aT.x*cos(w),aT.y,aT.x*sin(w)+aT.z);}
  q=mix(q,tr,g); turn(q,b*(1.1+.7*aS.x)); q.xz*=1.+.30*b;
  float lit=es(uLi*1.9-h*.85), tw=aC.w>.5?mix(.10,1.,lit)*(.62+.38*sin(uT*(1.2+2.*aS.x)+aS.y*44.)+(aC.w>1.5?.45:0.)):mix(.72,1.12,lit);
  col=mix(col,aC.rgb*tw,g); sz=mix(sz,(aC.w>.5?.0098:.0092)*aW.z,g); add=mix(add,aC.w>.5?.8*lit:0.,g); k=mix(k,1.,g);
  // light from the house and the tree falls on loose snow
  vec3 w=q-vec3(.30,-.38,.12); col+=vec3(1.,.48,.16)*.55*exp(-dot(w,w)*16.)*(1.-e)*(1.-g);
  vec4 mv=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*mv;
  float s=sz*uPx/-mv.z; k*=min(1.,s*s/2.9); gl_PointSize=max(s,1.7); vC=vec4(col,k); vK=add;
}`,
  fragmentShader: `varying vec4 vC;varying float vK;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.42,r)*vC.a;if(a<.004)discard;gl_FragColor=vec4(vC.rgb*a,a*(1.-vK));}` });
const snow = new T.Points(geo, snowMat); snow.frustumCulled = false; snow.renderOrder = 3; inn.add(snow);

/* change what the word particles spell */
let shapeNow = '';
const aA = geo.attributes.aA, aB = geo.attributes.aB, tweenM = { v: 1, sp: 1 };
function spell(name, src, sec) {
  if (name === shapeNow) return; shapeNow = name; const now = P.uM.value;
  for (let r = 0; r < NT; r++) { const i = perm[r] * 4, z = A.aS[i + 2]; let m = clamp(now * 1.45 - z * .45); m = m * m * m * (m * (m * 6 - 15) + 10); // carry on from wherever each flake is
    for (let k = 0; k < 4; k++) { A.aA[i + k] = mix(A.aA[i + k], A.aB[i + k], m); A.aB[i + k] = src[r * 4 + k]; } }
  aA.needsUpdate = aB.needsUpdate = true; P.uM.value = 0; tweenM.sp = 1 / sec;
}

/* ---------- bloom and finish ---------- */
let RT, IN, chain = [], bw = 0, bh = 0, scale = 1, drawn = N;
const DN = pass(`uniform sampler2D t;uniform vec2 p;uniform float f;vec3 s(vec2 o){vec3 c=texture2D(t,vU+o*p).rgb;if(f>.5){c=min(c,vec3(8.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55,1.5,l);c/=1.+l*.25;}return c;}
void main(){gl_FragColor=vec4(s(vec2(0.))*.5+(s(vec2(-1.))+s(vec2(1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.)))*.125,1.);}`, { t: { value: null }, p: { value: new T.Vector2() }, f: { value: 0 } });
const UP = pass(`uniform sampler2D t;uniform vec2 p;void main(){vec3 c=(texture2D(t,vU+vec2(-2.,0.)*p).rgb+texture2D(t,vU+vec2(2.,0.)*p).rgb+texture2D(t,vU+vec2(0.,-2.)*p).rgb+texture2D(t,vU+vec2(0.,2.)*p).rgb)/12.+(texture2D(t,vU+vec2(-1.,1.)*p).rgb+texture2D(t,vU+vec2(1.)*p).rgb+texture2D(t,vU+vec2(1.,-1.)*p).rgb+texture2D(t,vU+vec2(-1.)*p).rgb)/6.;gl_FragColor=vec4(c*.85,1.);}`,
  { t: { value: null }, p: { value: new T.Vector2() } }, { transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
const END = pass(`uniform sampler2D a,b;uniform float uT,uV,uE;uniform vec2 r;
vec3 tone(vec3 x){x*=uE;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=texture2D(a,vU).rgb+texture2D(b,vU).rgb*.20;vec2 q=(vU-.5)*vec2(1.,1.08);c*=1.-uV*smoothstep(.12,.62,dot(q,q)*1.6);
c=tone(c);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
vec2 s=gl_FragCoord.xy+fract(uT)*61.;float n=fract(52.9829189*fract(dot(s,vec2(.06711056,.00583715))));gl_FragColor=vec4(c+(n-.5)/255.,1.);}`, { a: { value: null }, b: { value: null }, uT: U.uT, uV: { value: .55 }, uE: { value: 1.0 }, r: { value: new T.Vector2() } });

/* ---------- placing the globe for each screen ---------- */
let VW = 1, VH = 1, view = 'port'; const at = { x: 0, y: 0, r: 100, vx: 0, vy: 0, vr: 0 }, goal = { x: 0, y: 0, r: 100 };
function place(reading) { // where the globe sits, in CSS pixels; the stand reaches 1.5 radii below its centre
  let r, x = VW / 2, y; const top = view === 'port' ? 60 : 34, words = $('intro').offsetTop || VH - 205;
  if (view === 'side') { r = Math.min(VH * .40, VW * .215); x = VW * .27; y = VH * .455; }
  else if (reading && view === 'land') { r = Math.min(VH * .325, VW * .205); x = VW * .30; y = VH * .455; }
  else if (reading) { r = Math.min(VW * .37, VH * (lang === 'zh' ? .18 : .155)); y = Math.max(top, VH * .07) + r; root.style.setProperty('--gb', y + r * 1.5 + 'px'); }
  else { r = Math.min(VW * (view === 'port' ? .43 : .22), (words - top - 12) / 2.56); y = mix(top + r, words - 12 - r * 1.54, .62); }
  goal.x = x; goal.y = y; goal.r = r;
}
let reading = false;
function resize() {
  VW = root.clientWidth || innerWidth; VH = window.innerHeight; view = VH < 520 && VW > VH * 1.2 ? 'side' : VW / VH > 1.08 ? 'land' : 'port'; root.dataset.view = view;
  const cap = kind === 'phone' ? 3.0e6 : 5.2e6; let d = Math.min(devicePixelRatio || 1, Q.dpr) * scale; d = Math.min(d, Math.sqrt(cap / (VW * VH)));
  bw = Math.max(2, Math.round(VW * d)); bh = Math.max(2, Math.round(VH * d)); R.setPixelRatio(1); R.setSize(bw, bh, false);
  place(false); const r0 = goal.r; place(true); const big = Math.max(r0, goal.r), n = clamp(Math.round(big * 2 * d * 1.16 / 32) * 32, 256, 1800); place(reading); if (reading) fit();
  RT?.dispose(); IN?.dispose(); chain.forEach(c => c.dispose()); chain = [];
  RT = rt(bw, bh, { depthBuffer: true, samples: 4 }); IN = rt(n, n, { depthBuffer: true, samples: 4 }); U.uIn.value = IN.texture;
  let w = bw, h = bh; for (let i = 0; i < 6 && Math.min(w, h) > 12; i++) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); chain.push(rt(w, h)); }
  U.flake.value = Math.min(bw, bh * 1.2); if (!at.set) { Object.assign(at, goal); at.set = true; }
}
relayout = () => { place(reading); if (reading) fit(); }; document.fonts.ready.then(relayout);
const ro = new ResizeObserver(() => resize()); ro.observe($('c')); resize();

/* ---------- hands on the glass ---------- */
const S = { x: 0, y: 0, z: 0, vx: 0, vy: 0, yaw: 0, vyaw: 0, roll: 0, vroll: 0 }; let grab = null, energy = 0, mx = 0, my = 0;
const cvs = $('c');
cvs.addEventListener('pointerdown', e => { if (grab) return; grab = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, sum: 0, t: performance.now() }; try { cvs.setPointerCapture(e.pointerId); } catch {} });
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { mx = e.clientX / VW * 2 - 1; my = e.clientY / VH * 2 - 1; }
  if (!grab || e.pointerId !== grab.id) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y; grab.x = e.clientX; grab.y = e.clientY; const d = Math.hypot(dx, dy); grab.sum += d; energy = Math.min(1.4, energy + d / at.r * .42);
});
const drop = e => { if (!grab || e.pointerId !== grab.id) return; const g = grab; grab = null; const tap = g.sum < 9 && performance.now() - g.t < 500 && Math.hypot(e.clientX - at.x, e.clientY - at.y) < at.r * 1.25;
  if (telling()) { if (tap) nudge(); } else if (phase === 'count') { if (tap || g.sum > at.r * .5) scatter(tap); } else if (tap) shakeIt(); else if (g.sum > at.r * .5) begin(); };
// once the story has begun, a touch only rocks the globe; the "again" button is the one way to start over
const telling = () => phase !== 'idle' && phase !== 'count', nudge = () => { if (!calm) S.vx += 1.1; energy = Math.max(energy, .3); };
addEventListener('pointerup', drop); addEventListener('pointercancel', drop); cvs.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (e.key === ' ' && e.target === document.body) { e.preventDefault(); telling() ? nudge() : phase === 'count' ? scatter(1) : shakeIt(); } });

/* ---------- the story ----------
   count: snow spells the time left.  idle: waits for a shake.  storm > show > read > (tree) > done */
let phase = '', pt = 0, peek = '', act = 'pre', jolt = 0, lastSec = '';
const real = () => { const n = Date.now(); return n >= +W.xmasAt ? 'xmas' : n >= +W.eveAt ? 'eve' : 'pre'; };
const stageNow = () => peek || real();
const left = to => { const s = Math.max(0, Math.ceil((to - Date.now()) / 1000)); return { s, days: Math.floor(s / 86400), str: [s / 3600 % 24, s / 60 % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':') }; };
function set(p) { phase = p; pt = 0; }
const showIntro = k => { introKey = k; drawIntro(); $('intro').classList.remove('off'); };
const hideIntro = () => $('intro').classList.add('off');
let timers = [];
const later = (sec, f) => timers.push([sec, f]);
function closeCard() { const c = $('card'); if (c.classList.contains('on')) { c.classList.add('out'); const was = cardKey; setTimeout(() => { if (c.classList.contains('out') && cardKey === was) { c.classList.remove('on', 'out'); c.replaceChildren(); cardKey = ''; } }, 800); } reading = false; place(false); }
function rest() { // the quiet state for the stage we are in
  timers = []; act = stageNow(); teaseN = -1; closeCard();
  if (act === 'pre') { set('count'); showIntro('pre'); } else { set('idle'); showIntro(act); }
}
function scatter(kick) { // the countdown blows apart and gathers again; nothing restarts
  music.start(); if (kick && !calm) jolt = 1; energy = Math.max(energy, 1.1); if (act === 'pre') { teaseN++; drawIntro(); } set('count'); pt = -2.3;
}
function begin() { // a shake was let go
  music.start(); timers = []; energy = Math.max(energy, 1.05); const st = stageNow();
  if (st === 'pre') { teaseN++; drawIntro(); set('count'); pt = -2.3; return; }
  act = st; closeCard(); hideIntro(); set('storm');
}
shakeIt = () => { if (!calm) jolt = 1; energy = 1.25; if (navigator.vibrate) try { navigator.vibrate(18); } catch {} begin(); };
$('go').onclick = () => shakeIt();
/* shaking the phone itself: two hard swings within .7 s. During the blessing it only rocks the globe, like a tap. iPhones ask first, so ask only once the story has been seen */
{ let mean = 0, peak = 0, side = 0, quiet = 0, asked = false; const listen = () => addEventListener('devicemotion', e => {
    const a = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity; if (!a || a.x == null || document.hidden) return;
    const f = Math.abs(a.x) > Math.abs(a.y) ? a.x : a.y, now = performance.now(); mean += (f - mean) * .08; const v = f - mean;
    if (Math.abs(v) < 11 || now < quiet) return; const sg = Math.sign(v);
    if (side && sg !== side && now - peak < 700) { side = 0; quiet = now + 1400; if (phase === 'count') scatter(1); else if (phase === 'idle' || phase === 'done') shakeIt(); else nudge(); } else { side = sg; peak = now; }
  });
  const need = window.DeviceMotionEvent?.requestPermission;
  if (window.DeviceMotionEvent && !need && kind !== 'desktop') listen();
  if (need) document.addEventListener('click', e => { if (asked || phase !== 'done' || !e.target.closest('#again')) return; asked = true; need.call(DeviceMotionEvent).then(r => { if (r === 'granted') listen(); }).catch(() => {}); }, true); }
// sound that a shake could not start by itself begins with the next touch
addEventListener('pointerup', () => { if (telling()) music.start(); });
function openCard(k) { cardKey = k; const c = $('card'); c.classList.remove('out'); c.classList.add('on'); drawCard(0); reading = true; place(true); fit(); }
function fit() { const c = $('card'); for (let f = 1; f > .62; f -= .04) { c.style.setProperty('--f', f); if (!(c.scrollHeight > c.clientHeight + 1)) break; } }
const row = i => { const p = $('card').querySelectorAll('p')[i]; if (p) p.classList.add('show'); };
const pace = k => (lang === 'zh' ? [2.5, 3.0, 3.0] : [2.7, 3.3, 3.3])[k] ?? 3;
function tellStory() {
  const n = say()[act].lines.length; let t = .5;
  openCard(act); for (let i = 0; i < n; i++) { later(t, () => row(i)); t += pace(i); }
  if (act === 'eve') { later(t, () => row(n)); t += 5.5; later(t, () => { closeCard(); act = 'eve'; set('count'); showIntro('till'); }); }
  else { later(t - .8, () => set('tree')); }
}
function tick(dt) {
  pt += dt; for (const x of timers) x[0] -= dt; const due = timers.filter(x => x[0] <= 0); if (due.length) { timers = timers.filter(x => x[0] > 0); due.forEach(x => x[1]()); }
  // the clock moves the story on by itself
  if (!peek) { const st = real(); if (st !== act && phase !== '' && (st === 'xmas' || act === 'pre')) { act = st; timers = []; closeCard(); hideIntro(); energy = 1.25; if (!calm) jolt = 1; set('storm'); } }
  if (phase === 'count') {
    const L = left(act === 'pre' ? W.eveAt : W.xmasAt); if (L.days !== daysLeft) { daysLeft = L.days; drawIntro(); }
    if (L.str !== lastSec || !shapeNow.startsWith('#')) { lastSec = L.str; spell('#' + L.str, digits(L.str), shapeNow.startsWith('#') ? .62 : 2.2); if (L.s % 60 === 0 || !$('clock').textContent) $('clock').textContent = L.str; }
  }
  if (phase === 'storm' && !grab && pt > (calm ? .4 : 1.55)) { if (act === 'eve') spell('candle', candle, .01); else spell('name', nameShape, .01); set('show'); }
  if (phase === 'show' && pt > (act === 'eve' ? 2.3 : 2.7)) { set('read'); music.chime(act === 'eve' ? ['G5', 'C6', 'E6'] : ['C6', 'E6', 'G6', 'C7']); tellStory(); }
  if (phase === 'tree' && pt > 2.6) { set('done'); music.chime(['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'], .11); const n = say()[act].lines.length; later(.5, () => row(n)); later(1.9, () => row(n + 1)); later(3.6, () => $('again')?.classList.add('on')); }
}

/* ---------- a peek for the sender: hold the little star ---------- */
{ let h; const s = $('star'); s.addEventListener('click', () => { if (!held2) $('peek').hidden = true; held2 = false; }); let held2 = false; const stop = () => { clearTimeout(h); s.classList.remove('hold'); };
  s.addEventListener('pointerdown', () => { s.classList.add('hold'); h = setTimeout(() => { held2 = true; stop(); $('peek').hidden = false; readout(); }, 2400); });
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) s.addEventListener(e, stop); s.addEventListener('contextmenu', e => e.preventDefault());
  [...$('peek').querySelectorAll('button')].forEach((b, i) => { b.onclick = () => { $('peek').hidden = true; peek = ['eve', 'xmas', ''][i]; if (i === 2) rest(); else shakeIt(); }; });
}

/* ---------- every frame ---------- */
const ease = (o, k, to, up, down, dt) => { const v = o[k].value; o[k].value = v < to ? Math.min(to, v + dt / up) : Math.max(to, v - dt / down); };
const glide = (o, k, to, rate, dt) => { o[k].value += (to - o[k].value) * (1 - Math.exp(-rate * dt)); };
const spring = (o, k, v, to, w, z, dt) => { o[v] += ((to - o[k]) * w * w - 2 * z * w * o[v]) * dt; o[k] += o[v] * dt; };
const v1 = new T.Vector3(), v2 = new T.Vector3(), up = new T.Vector3(0, 1, 0), F = new T.Vector3(), iq = new T.Quaternion();
let last = 0, night = 1, cg = 0, born = calm ? 9 : 0, home = calm ? 1 : 0;
function frame(now) {
  if (bad) { $('wait').classList.add('off'); R.setAnimationLoop(null); flat(); $('info').textContent = bad; return; }
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (raw <= 0) return; const dt = Math.min(raw, .05), t = U.uT.value += dt;
  tick(Math.min(raw, .25)); pace2(raw);
  /* opening: out of the dark, the window comes on, the globe draws near */
  born += dt; const open = clamp((born - .25) / 3.4), dawn = mix(.10, 1, open * open * (3 - 2 * open)), slow = born < 5 ? mix(1.15, 2.9, clamp((born - 2.6) / 2.4)) : 2.9;
  { const w = born - 1.15; home = w < 0 ? 0 : w > .9 ? 1 : w < .08 ? .8 : w < .20 ? .1 : w < .30 ? .7 : w < .42 ? .3 : .3 + .7 * (w - .42) / .48; }
  /* what the snow is doing */
  const wild = clamp(energy), word = phase === 'show' || phase === 'read' || phase === 'tree' || (phase === 'count' && pt > 0 && !(grab && energy > .5));
  if (!grab) energy *= Math.exp(-dt * (phase === 'storm' ? .55 : 1.5)); else energy *= Math.exp(-dt * .5);
  const treeOn = phase === 'tree' || phase === 'done'; if (P.uTr.value >= 1 && !word) P.uX.value = 0;
  ease(P, 'uX', word ? 1 : (treeOn ? 1 : 0), calm ? .8 : phase === 'count' ? 2.2 : 2.7, .95, dt); if (phase === 'done' && P.uTr.value >= 1) P.uX.value = 0;
  ease(P, 'uTr', treeOn ? 1 : 0, calm ? 1 : 3.4, 1.1, dt); ease(P, 'uLi', phase === 'done' ? 1 : 0, 2.4, .5, dt); P.uM.value = Math.min(1, P.uM.value + dt * tweenM.sp);
  glide(P, 'uL', phase === 'storm' || wild > .35 ? 1 : word ? .52 : treeOn ? .34 : .20, phase === 'storm' || wild > .35 ? 3.2 : .7, dt); glide(P, 'uTu', calm ? wild * .2 : wild, wild > P.uTu.value ? 6 : 1.6, dt);
  P.uSw.value += dt * (.05 + (calm ? .4 : 3.4) * P.uTu.value); P.uF.value += dt * (.055 + .05 * P.uTu.value); P.uSp.value += dt * .20;
  glide(U, 'uFocus', phase === 'show' || phase === 'read' || phase === 'count' ? (phase === 'count' ? .7 : 1) : 0, 1.4, dt);
  /* light */
  const eveOn = act === 'eve' ? 1 : 0; night += ((eveOn ? .62 : 1) - night) * (1 - Math.exp(-dt * .8)); const nd = night * dawn; U.uDim.value = nd; scene.environmentIntensity = 2.2 * nd; moon.intensity = 1.7 * mix(.55, 1, (night - .62) / .38) * mix(.25, 1, dawn); key.intensity = 1.5 * dawn; rim.intensity = 2.2 * dawn; hemi.intensity = .75 * mix(.3, 1, dawn);
  winMat.color.setRGB(2.6 * home + .02, 1.35 * home + .015, .48 * home + .01);
  U.uFin.value = phase === 'done' && P.uLi.value > .8 ? Math.min(1, U.uFin.value + dt / (calm ? 1 : 4.6)) : Math.max(0, U.uFin.value - dt / .8);
  const fl = 1 + .06 * Math.sin(t * 9.1) + .05 * Math.sin(t * 14.7), cand = (cg += ((shapeNow === 'candle' ? clamp(P.uX.value * 2 - 1) : 0) - cg) * (1 - Math.exp(-dt * 3))) * fl, tl = P.uLi.value;
  lampC.intensity = cand * .16 + tl * .26; lampC.position.set(0, cand > tl ? .14 : .05, cand > tl ? .22 : .5); lampA.intensity = .05 * (1 + .5 * eveOn) * home; lampB.intensity = .02 * (1 + .5 * eveOn) * home;
  const wv = P.uX.value * (phase === 'read' || phase === 'show' || phase === 'count' ? 1 : 0); U.uGlow.value.set(.20 + .10 * wv + .28 * tl + .34 * cand, .125 + .08 * wv + .15 * tl + .16 * cand, .075 + .08 * wv + .05 * tl + .05 * cand);
  /* the globe in the hand */
  const h = 1 / 120; let px = 0, py = 0; if (grab) { const f = d => Math.tanh(d / at.r * .9) * .42; px = f(grab.x - grab.x0); py = -f(grab.y - grab.y0); }
  if (jolt > 0) { jolt = Math.max(0, jolt - dt / .95); const j = Math.sin((1 - jolt) * TAU * 4) * jolt; px += j * .15; py += Math.abs(j) * .05; }
  for (let s = dt; s > 0; s -= h) { const q = Math.min(h, s); spring(S, 'x', 'vx', px, grab ? 24 : 15, grab ? .85 : .34, q); spring(S, 'y', 'vy', Math.max(py, -.02), grab ? 24 : 16, grab ? .85 : .5, q); spring(S, 'yaw', 'vyaw', px * 1.5 + mx * .10, 8, .55, q); spring(S, 'roll', 'vroll', -S.vx * .055, 14, .5, q);
    spring(at, 'x', 'vx', goal.x, slow, 1, q); spring(at, 'y', 'vy', goal.y, slow, 1, q); spring(at, 'r', 'vr', goal.r, slow, 1, q); }
  S.y = Math.max(S.y, 0); S.roll = clamp(S.roll, -.22, .22);
  obj.position.set(S.x, S.y, 0); obj.rotation.set(0, S.yaw + Math.sin(t * .23) * .05, S.roll, 'YXZ'); obj.updateMatrixWorld();
  /* cameras */
  const tanF = Math.tan(cam.fov * Math.PI / 360), a = VH / 2 / tanF / at.r, dist = Math.sqrt(a * a + 1); cam.position.set(mx * .16, dist * .062 - my * .06, dist); cam.aspect = VW / VH; cam.lookAt(0, 0, 0);
  cam.setViewOffset(VW, VH, VW / 2 - at.x, VH / 2 - at.y, VW, VH); cam.updateMatrixWorld(); U.uIP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
  F.copy(cam.position).sub(obj.position); const D = F.length(); F.divideScalar(D); U.uX.value.crossVectors(up, F).normalize(); U.uY.value.crossVectors(F, U.uX.value); glass.position.copy(obj.position); glass.lookAt(cam.position);
  iq.copy(obj.quaternion).invert(); icam.position.copy(F).multiplyScalar(D).applyQuaternion(iq); icam.up.copy(up).applyQuaternion(iq); icam.fov = Math.atan(1.012 / D) * 360 / Math.PI; icam.near = Math.max(.1, D - 1.2); icam.far = D + 1.3; icam.updateProjectionMatrix(); icam.lookAt(0, 0, 0);
  U.smoke.uPx.value = P.uPx.value; U.smoke.uOn.value = home;
  P.uPx.value = icam.projectionMatrix.elements[5] * IN.height / 2;
  /* draw */
  R.setRenderTarget(IN); R.clear(); R.render(inn, icam);
  R.setRenderTarget(RT); R.clear(); R.render(scene, cam);
  let src = RT; chain.forEach((c, i) => { DN.uniforms.t.value = src.texture; DN.uniforms.p.value.set(1 / src.width, 1 / src.height); DN.uniforms.f.value = i ? 0 : 1; blit(DN, c); src = c; });
  for (let i = chain.length - 1; i > 0; i--) { UP.uniforms.t.value = chain[i].texture; UP.uniforms.p.value.set(.5 / chain[i].width, .5 / chain[i].height); blit(UP, chain[i - 1]); }
  END.uniforms.a.value = RT.texture; END.uniforms.b.value = chain[0].texture; blit(END, null);
}
/* keeps it smooth: if frames run long, draw a little less; if that does not help (battery saver), put it back */
let fr = [], tries = 0, before = 0, held = false; const gi = R.getContext().getExtension('WEBGL_debug_renderer_info'), stats = window.__globe = { kind, os, fps: 0, gpu: gi ? R.getContext().getParameter(gi.UNMASKED_RENDERER_WEBGL) : '', get scale() { return scale; }, get drawn() { return drawn; }, get buffer() { return [bw, bh, IN.width]; }, get phase() { return phase; } };
function pace2(raw) {
  if (raw > .25) { fr = []; return; } fr.push(raw); if (fr.length < 50) return; const s = [...fr].sort((a, b) => a - b), mid = s[25]; fr = []; stats.fps = Math.round(1 / mid);
  if (held || phase === 'storm') return;
  if (before && tries >= 2 && mid > before * .9) { held = true; scale = 1; resize(); return; }
  if (mid > .0205 && tries < 5) { if (!before) before = mid; tries++; scale *= .84; resize(); if (tries > 2) { drawn = Math.round(drawn * .8); geo.setDrawRange(0, drawn); } }
}

function readout() { // shown only in the hidden panel
  if ($('peek').hidden || bad) return; const g = stats.gpu.replace(/^ANGLE \(|\)$/g, '').split(',').slice(0, 2).join(' ').slice(0, 44);
  $('info').textContent = `${stats.fps || '…'} fps · ${bw}×${bh} (${Math.round(scale * 100)}%) · ${drawn} 粒\n${kind} / ${os}${root.dataset.app ? ' / ' + root.dataset.app : ''} · ${VW}×${VH} @${devicePixelRatio}\n${g}`; setTimeout(readout, 500);
}

/* ---------- go ---------- */
moon.updateMatrixWorld(); R.shadowMap.needsUpdate = true;
cvs.addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 300); });
rest(); if (act === 'pre') pt = calm ? 0 : -2.6;
if (!calm) { at.r = goal.r * .34; at.y = goal.y + goal.r * .10; $('intro').classList.add('off'); setTimeout(() => { if (phase === 'idle' || phase === 'count') $('intro').classList.remove('off'); }, 2500); }
requestAnimationFrame(t => { last = t - 16; frame(t); $('c').classList.add('on'); $('wait').classList.add('off'); });
}
