/**
 * 作品展示（1.113）· 网页里的 3D 世界：悬崖海景庄园、雪見の湯。
 *
 * 读的是作品本身的模型（Blender 导出的 FBX），光照在离线时用路径追踪算好、存在顶点颜色里（两套：天亮 / 天黑），
 * 所以浏览器只要画三角形，不用实时算光，手机也转得动。不依赖 three.js，只在访客点「进去转转」之后才下载。
 * - 拖动转视角；整屏打开后上下也能拖、两指或滚轮拉近；方向键和 +/− 也行；
 * - 天空、海面、池水、雪花在着色器里画；时间滑杆在两套光照之间过渡；
 * - 离开视口、切走标签页时停帧；减少动态效果时没有自转、水波和雪花，只在操作时重画。
 * 文件格式见 decodeModel() 和 docs/showcase.md。decodeModel 和相机计算导出给单元测试。
 */

export type V3 = [number, number, number];
/** orbit：绕着目标点转（看外观）；look：站在原地转头（看室内） */
export interface View {
  id: string;
  label: string;
  eye: V3;
  at: V3;
  /** 16:9 画面的竖直视角（度） */
  fov: number;
  mode: 'orbit' | 'look';
  /** 这个位置在室外（下雪） */
  out?: boolean;
  /** 没有窗户的房间：不管外面几点，都用开着灯的那套光 */
  lit?: boolean;
}

interface Sky {
  hz: V3;
  ze: V3;
  gl: V3;
  sun: V3;
  sea: V3;
  expo: number;
}
export interface World {
  file: string;
  bytes: number;
  views: View[];
  /** [天亮那套, 天黑那套] */
  sky: [Sky, Sky];
  /** 水面颜色（池子 / 温泉），两套 */
  water: [V3, V3];
  sea: boolean;
  fog: boolean;
  snow: boolean;
  /** 温泉冒热气的地方：[x, 水面高, z, 半径] */
  steam?: [number, number, number, number];
  /** 环绕时相机不能低于这个高度 */
  floor: number;
}

export const WORLDS: Record<'villa' | 'yukimi', World> = {
  villa: {
    file: 'villa.m3d',
    bytes: 932965,
    sea: true,
    fog: false,
    snow: false,
    floor: -20,
    water: [
      [0.035, 0.15, 0.18],
      [0.02, 0.2, 0.235],
    ],
    sky: [
      { hz: [0.88, 0.62, 0.47], ze: [0.15, 0.24, 0.41], gl: [1.5, 0.78, 0.36], sun: [0.985, 0.115, -0.13], sea: [0.1, 0.15, 0.2], expo: 0.62 },
      { hz: [0.03, 0.042, 0.075], ze: [0.006, 0.01, 0.024], gl: [0.02, 0.03, 0.05], sun: [0.3, 0.6, -0.7], sea: [0.004, 0.008, 0.016], expo: 1.8 },
    ],
    views: [
      { id: 'aerial', label: '外观', eye: [62, 26, 48], at: [-6, -2, 2], fov: 36, mode: 'orbit' },
      { id: 'living', label: '客厅', eye: [-13.2, 1.2, 1.5], at: [20, -3, 1.5], fov: 62, mode: 'look' },
      { id: 'pool', label: '泳池', eye: [7, 0.7, 12.5], at: [8, 0.1, -10], fov: 58, mode: 'look' },
      { id: 'suite', label: '主卧', eye: [-5.2, 6.2, 5], at: [-10, 4.8, 8.6], fov: 60, mode: 'look' },
      { id: 'cinema', label: '影音室', eye: [-5.9, -2.1, 5.8], at: [-14, -2.5, 5.8], fov: 62, mode: 'look', lit: true },
    ],
  },
  yukimi: {
    file: 'yukimi.m3d',
    bytes: 1900108,
    sea: false,
    fog: true,
    snow: true,
    steam: [1, 0.4, -13.5, 5],
    floor: 7,
    water: [
      [0.024, 0.044, 0.05],
      [0.03, 0.052, 0.056],
    ],
    sky: [
      { hz: [0.41, 0.33, 0.36], ze: [0.085, 0.1, 0.18], gl: [0.46, 0.22, 0.13], sun: [-0.55, 0.1, -0.83], sea: [0.07, 0.065, 0.1], expo: 1.15 },
      { hz: [0.02, 0.029, 0.058], ze: [0.005, 0.0085, 0.023], gl: [0.02, 0.03, 0.05], sun: [0.4, 0.7, 0.3], sea: [0.02, 0.025, 0.045], expo: 1.7 },
    ],
    views: [
      { id: 'overview', label: '外观', eye: [30, 22, 40], at: [2, 0, -6], fov: 42, mode: 'orbit', out: true },
      { id: 'gate', label: '正门', eye: [0.4, 1.7, 28.5], at: [0, 1.75, 8], fov: 52, mode: 'look', out: true },
      { id: 'hall', label: '大厅', eye: [6.6, 1.7, -0.6], at: [-3.5, 1, 8], fov: 68, mode: 'look' },
      { id: 'onsen', label: '露天温泉', eye: [-7.4, 2, -7], at: [4, 0.6, -17], fov: 62, mode: 'look', out: true },
      { id: 'lookout', label: '观景台', eye: [4.6, 9.2, -47], at: [0, 1.5, -10], fov: 58, mode: 'look', out: true },
    ],
  },
};

// ---------------------------------------------------------------- 模型文件
export interface Chunk {
  /** 0 普通，1 水，2 玻璃，3 远山 */
  kind: number;
  lo: V3;
  size: V3;
  nv: number;
  /** 每个顶点 16 字节：u16×3 位置 + 2 空，rgb8 天亮 + 材质，rgb8 天黑 + 1 空 */
  verts: ArrayBuffer;
  index: Uint32Array;
}
/** 解开后的字节 → 几块网格。位置是相邻顶点的差（zigzag，高低字节分开放），颜色先存绿色再存红、蓝与绿的差，索引存「离目前最大编号多远」 */
export function decodeModel(buf: ArrayBuffer): Chunk[] {
  const dv = new DataView(buf);
  const by = new Uint8Array(buf);
  if (buf.byteLength < 8 || dv.getUint32(0, false) !== 0x4d334431) throw new Error('不是 M3D1 模型文件');
  const n = dv.getUint32(4, true);
  let o = 8;
  const out: Chunk[] = [];
  for (let c = 0; c < n; c++) {
    const kind = dv.getUint32(o, true);
    const nv = dv.getUint32(o + 4, true);
    const ni = dv.getUint32(o + 8, true);
    const f = (i: number) => dv.getFloat32(o + 12 + i * 4, true);
    const lo: V3 = [f(0), f(1), f(2)];
    const size: V3 = [f(3), f(4), f(5)];
    o += 36;
    if (o + nv * 13 + ni * 3 > buf.byteLength) throw new Error('模型文件不完整');
    const verts = new ArrayBuffer(nv * 16);
    const pos = new Uint16Array(verts);
    const col = new Uint8Array(verts);
    for (let j = 0; j < 3; j++) {
      let v = 0;
      for (let i = 0; i < nv; i++) {
        const z = by[o + i]! | (by[o + nv + i]! << 8);
        v = (v + ((z >>> 1) ^ -(z & 1))) & 0xffff;
        pos[i * 8 + j] = v;
      }
      o += nv * 2;
    }
    for (let s = 0; s < 2; s++) {
      let g = 0;
      let r = 0;
      let b = 0;
      const at = 8 + s * 4;
      for (let i = 0; i < nv; i++) {
        g = (g + by[o + i]!) & 255;
        r = (r + by[o + nv + i]!) & 255;
        b = (b + by[o + nv * 2 + i]!) & 255;
        const p = i * 16 + at;
        col[p] = (g + r) & 255;
        col[p + 1] = g;
        col[p + 2] = (g + b) & 255;
      }
      o += nv * 3;
    }
    for (let i = 0; i < nv; i++) col[i * 16 + 11] = by[o + i]!;
    o += nv;
    const index = new Uint32Array(ni);
    let top = 0;
    for (let i = 0; i < ni; i++) {
      const code = by[o + i]! | (by[o + ni + i]! << 8) | (by[o + ni * 2 + i]! << 16);
      const v = top - code;
      if (v < 0 || v >= nv) throw new Error('模型文件的索引越界');
      index[i] = v;
      if (code === 0) top++;
    }
    o += ni * 3;
    out.push({ kind, lo, size, nv, verts, index });
  }
  return out;
}

/** 能不能看 3D：WebGL2 + 浏览器自带的解压（iOS 16.4 起都有） */
export function canView(): boolean {
  if (typeof DecompressionStream === 'undefined' || typeof WebGL2RenderingContext === 'undefined') return false;
  // 有的机器有这个接口、但显卡用不了：先真的要一次，免得白下载模型
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}

async function download(src: string, bytes: number, onProgress: (p: number) => void): Promise<ArrayBuffer> {
  const res = await fetch(src);
  if (!res.ok || !res.body) throw new Error(`模型下载失败（${res.status}）`);
  let got = 0;
  const count = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform(chunk, ctl) {
      got += chunk.byteLength;
      onProgress(Math.min(1, got / bytes));
      ctl.enqueue(chunk);
    },
  });
  return new Response(res.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// ---------------------------------------------------------------- 相机
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** 从「站在哪、看向哪」得到偏航、俯仰、距离 */
export function aim(eye: V3, at: V3): { yaw: number; pitch: number; dist: number } {
  const d: V3 = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]];
  const dist = Math.hypot(...d);
  return { yaw: Math.atan2(d[0], -d[2]), pitch: Math.asin(d[1] / dist), dist };
}
export const forward = (yaw: number, pitch: number): V3 => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
/** 窄屏时放宽竖直视角，让左右不至于被裁得太多 */
export function fovFor(fov: number, aspect: number): number {
  const k = clamp(16 / 9 / aspect, 1, 2.6) ** 0.62;
  return 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * k);
}
/** 列主序 view-projection（相机在原点，位置在着色器里先减掉，远处不抖） */
function viewProj(yaw: number, pitch: number, fov: number, aspect: number): Float32Array {
  const f = forward(yaw, pitch);
  const r: V3 = [Math.cos(yaw), 0, Math.sin(yaw)];
  const u: V3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const t = 1 / Math.tan(fov / 2);
  const near = 0.08;
  const far = 4200;
  const a = (far + near) / (near - far);
  const b = (2 * far * near) / (near - far);
  const m = new Float32Array(16);
  for (let i = 0; i < 3; i++) {
    m[i * 4] = (r[i]! * t) / aspect;
    m[i * 4 + 1] = u[i]! * t;
    m[i * 4 + 2] = -f[i]! * a;
    m[i * 4 + 3] = f[i]!;
  }
  m[14] = b;
  return m;
}

// ---------------------------------------------------------------- 着色器
const COMMON = `#version 300 es
precision highp float;
struct Sky{vec3 hz,ze,gl,sun,sea;float expo;};
uniform Sky uS[2];
uniform float uT,uTime,uFog,uSea;
uniform vec3 uEye;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
vec3 tone(vec3 c,float e){c*=e;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);return mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));}
vec3 up(Sky s,vec3 d){float h=max(d.y,0.);vec3 c=mix(s.hz,s.ze,pow(h,.45));float k=max(dot(d,normalize(s.sun)),0.);return c+s.gl*(pow(k,6.)*.35+pow(k,48.)*.9);}
vec3 sky2(vec3 d){return mix(tone(up(uS[0],d),uS[0].expo),tone(up(uS[1],d),uS[1].expo),uT)*mix(vec3(1),vec3(1.02,.94,1.10),4.*uT*(1.-uT)*(.4+.6*max(d.y,0.)));}
vec2 slope(vec2 p,float t){float e=.35;float a=vn(p*1.+t*.35)+.5*vn(p*2.3-t*.5),b=vn((p+vec2(e,0))*1.+t*.35)+.5*vn((p+vec2(e,0))*2.3-t*.5),c=vn((p+vec2(0,e))*1.+t*.35)+.5*vn((p+vec2(0,e))*2.3-t*.5);return vec2(a-b,a-c)/e;}
`;
const VS = `${COMMON}
uniform mat4 uVP;uniform vec3 uLo,uSize;
layout(location=0)in vec3 aP;layout(location=1)in vec4 aA;layout(location=2)in vec4 aB;
out vec3 vC,vW;flat out int vM;
void main(){vW=uLo+aP*uSize;vC=mix(aA.rgb,aB.rgb,uT);vM=int(aA.a*255.+.5);gl_Position=uVP*vec4(vW-uEye,1.);}`;
const FS = `${COMMON}
in vec3 vC,vW;flat in int vM;out vec4 o;
void main(){
 if(uSea>.5&&vW.y<-35.)discard;
 vec3 c=vC,d=vW-uEye;float ds=length(d);d/=ds;
 vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));vec3 an=abs(n);
 vec2 q=an.y>.6?vW.xz:an.x>an.z?vW.zy:vW.xy;
 float nearK=1.-smoothstep(9.,30.,ds);
 if(vM==2){float a=h21(vec2(floor(q.x/.16),3.));c*=1.+nearK*(.10*(vn(vec2(q.x*38.,q.y*2.2))-.5)+.09*(a-.5));}
 else if(vM==6){vec2 g=abs(fract(q/vec2(1.2,.6))-.5);float w=max(.5-g.x-.004/1.2,0.)*1.2;float w2=max(.5-g.y-.004/.6,0.)*.6;float j=1.-smoothstep(0.,.006+ds*.0012,min(w,w2));c*=1.+nearK*(.07*(fbm(q*5.)-.5)-.16*j);}
 else if(vM==9){vec2 g=abs(fract(q/vec2(.9,1.8))-.5);c*=1.+nearK*.10*(vn(vec2(q.x*90.,q.y*6.))-.5);c*=1.-nearK*.35*step(.468,g.x);}
 else if(vM==1){float f=fbm(q*vec2(.5,1.3));float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,.72);c*=.80+.38*f+.14*(vn(q*4.7)-.5);}
 else if(vM==7){c*=.975+.05*vn(q*7.);}
 else if(vM==8){c*=.84+.32*vn(q*2.6);}
 if(uSea>.5){float f=smoothstep(-33.6,-35.,vW.y+.5*vn(vW.xz*.6+uTime*.25));c=mix(c,mix(vec3(.93,.86,.80),vec3(.16,.19,.24),uT),f*.75);}
 if(uFog>.5){float f=1.-exp(-max(0.,ds-40.)*.00105);if(ds>120.)f=max(f,.92*exp(-max(0.,vW.y)*.012));c=mix(c,sky2(normalize(vec3(d.x,.03,d.z))),f);}
 o=vec4(c,1);}`;
const WATER = `${COMMON}
uniform vec3 uW[2];
in vec3 vC,vW;flat in int vM;out vec4 o;
void main(){vec3 d=normalize(vW-uEye);vec2 s=slope(vW.xz*1.5,uTime)*.10;vec3 g=cross(dFdx(vW),dFdy(vW));vec3 n=abs(normalize(g).y)>.6?normalize(vec3(s.x,1.,s.y)):normalize(g);if(dot(n,d)>0.)n=-n;
 float fr=.04+.96*pow(1.-abs(dot(n,d)),5.);vec3 r=reflect(d,n);r.y=abs(r.y);
 float ca=pow(vn(vW.xz*3.1+uTime*.4)*vn(vW.xz*2.3-uTime*.3+9.),1.5);
 vec3 a=tone(uW[0]*(1.+1.1*ca),uS[0].expo*1.5),b=tone(uW[1]*(1.+1.6*ca),uS[1].expo);
 o=vec4(mix(mix(a,b,uT),sky2(r),min(1.,fr*1.3+.04)),1);}`;
const GLASS = `${COMMON}
in vec3 vC,vW;flat in int vM;out vec4 o;
void main(){vec3 d=normalize(vW-uEye);vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(n,d)>0.)n=-n;float fr=.04+.96*pow(1.-abs(dot(n,d)),5.);vec3 r=reflect(d,n);r.y=abs(r.y);o=vec4(sky2(r)*fr*.8,1.-(1.-fr)*.95);}`;
const SKYVS = `${COMMON}
uniform vec3 uR,uU,uF;out vec3 vD;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;vD=uF+uR*p.x+uU*p.y;gl_Position=vec4(p,.99999,1);}`;
const SKYFS = `${COMMON}
in vec3 vD;out vec4 o;
vec3 air(vec3 d){vec3 c=sky2(d);float y=max(d.y,.0);vec2 q=d.xz/(y+.16);float cl=smoothstep(.48,.86,fbm(q*vec2(.55,1.15)+vec2(uTime*.004,3.)))*smoothstep(.0,.16,y);
 vec3 lit=mix(vec3(1.,.74,.58),vec3(.13,.16,.23),uT);c=mix(c,lit,cl*mix(.42,.35,uT));
 vec2 g=d.xz/(d.y+.35)*110.;vec2 id=floor(g);float s=h21(id);float st=step(.985,s)*smoothstep(.45,.0,length(fract(g)-.5))*smoothstep(.05,.35,d.y)*(1.-cl);c+=vec3(.75,.82,1.)*st*uT*uT*uT*(.35+.65*h21(id+7.));
 float k=dot(d,normalize(uS[0].sun));c=mix(c,vec3(1.,.95,.84),smoothstep(.99955,.9998,k)*(1.-smoothstep(.1,.4,uT))*uSea);return c;}
void main(){vec3 d=normalize(vD);
 if(d.y<0.){if(uSea>.5){float t=(-35.-uEye.y)/min(d.y,-1e-4);vec3 p=uEye+d*t;float fade=exp(-t*.0065)*.86+.14*exp(-t*.0012);vec2 s=(slope(p.xz*.16,uTime*.8)+.55*slope(p.xz*.55,uTime*1.3))*.34*fade;vec3 n=normalize(vec3(s.x,1.,s.y));vec3 r=reflect(d,n);r.y=abs(r.y);float fr=pow(1.-max(dot(-d,n),0.),5.);
   vec3 deep=mix(tone(uS[0].sea*vec3(.55,.8,1.),uS[0].expo),tone(uS[1].sea,uS[1].expo),uT);vec3 c=mix(deep,sky2(r),.10+.80*fr);
   float gs=pow(max(dot(r,normalize(uS[0].sun)),0.),220.);c+=vec3(1.,.78,.5)*gs*(1.-smoothstep(.1,.4,uT))*.9;c=mix(c,sky2(normalize(vec3(d.x,.004,d.z))),smoothstep(900.,5200.,t)*.85);o=vec4(c,1);return;}
  o=vec4(sky2(normalize(vec3(d.x,.03,d.z))),1);return;}
 o=vec4(uSea>.5?air(d):mix(sky2(d),air(d),smoothstep(0.,.2,d.y)),1);}`;
const SNOWVS = `${COMMON}
uniform mat4 uVP;uniform float uPx;layout(location=0)in vec3 aP;out float vA;
void main(){vec3 b=vec3(26.,15.,26.);vec3 p=aP*b;float sp=.75+fract(aP.x*91.7)*.7;p.y-=uTime*sp;p.x+=sin(uTime*.5+aP.z*40.)*.5+uTime*.22;p.z+=cos(uTime*.4+aP.x*50.)*.4;
 vec3 r=mod(p-uEye+b*.5,b)-b*.5;float ds=length(r);gl_Position=uVP*vec4(r,1.);gl_PointSize=clamp(uPx*.052*(.6+fract(aP.y*57.)*.8)/max(gl_Position.w,.2),1.6,uPx*.016);vA=smoothstep(.6,2.2,ds)*(1.-smoothstep(9.,13.,ds))*.95;}`;
const SNOWFS = `${COMMON}
in float vA;out vec4 o;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.12,d)*vA*mix(.75,.62,uT);o=vec4(mix(vec3(1.,.95,.93),vec3(.80,.86,.96),uT)*a,a);}`;

const STEAMVS = `${COMMON}
uniform mat4 uVP;uniform float uPx;uniform vec4 uAt;layout(location=0)in vec3 aP;out float vA;out float vS;
void main(){float k=fract(uTime*(.05+.03*aP.x)+aP.y);float a=aP.x*6.283,rr=sqrt(aP.z)*uAt.w;vec3 p=uAt.xyz+vec3(cos(a)*rr+.5*sin(uTime*.2+aP.y*9.)+k*.6,k*2.6,sin(a)*rr);
 gl_Position=uVP*vec4(p-uEye,1.);float w=max(gl_Position.w,.2);gl_PointSize=min(uPx*(1.1+1.7*k)/w,500.);vS=aP.y*30.;vA=smoothstep(0.,.25,k)*(1.-smoothstep(.35,1.,k))*smoothstep(1.2,3.5,w);}`;
const STEAMFS = `${COMMON}
in float vA;in float vS;out vec4 o;void main(){vec2 q=gl_PointCoord-.5;float n=fbm(q*3.2+vS+vec2(0,uTime*.06));float a=smoothstep(.5,.05,length(q))*smoothstep(.25,.75,n)*vA*.34;o=vec4(mix(vec3(.80,.74,.78),vec3(.52,.56,.66),uT)*a,a);}`;

// ---------------------------------------------------------------- 播放器
export interface Viewer {
  view(id: string): void;
  time(t: number): void;
  /** 整屏时上下也能拖、可以缩放 */
  free(on: boolean): void;
  destroy(): void;
}
interface Mesh {
  kind: number;
  vao: WebGLVertexArrayObject;
  n: number;
  lo: V3;
  size: V3;
}

export async function openWorld(stage: HTMLElement, name: keyof typeof WORLDS, src: string, still: boolean, onProgress: (p: number) => void, onLost: () => void): Promise<Viewer> {
  const w = WORLDS[name];
  const chunks = decodeModel(await download(src, w.bytes, onProgress));
  const canvas = document.createElement('canvas');
  canvas.className = 'w3__gl';
  canvas.tabIndex = 0;
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('这台设备打不开 WebGL2');

  const program = (vs: string, fs: string) => {
    const p = gl.createProgram();
    for (const [type, code] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`着色器编译失败：${gl.getShaderInfoLog(s) ?? ''}`);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`着色器链接失败：${gl.getProgramInfoLog(p) ?? ''}`);
    gl.useProgram(p);
    const loc = new Map<string, WebGLUniformLocation | null>();
    const u = (k: string) => {
      if (!loc.has(k)) loc.set(k, gl.getUniformLocation(p, k));
      return loc.get(k)!;
    };
    // 不随时间变的部分只传一次
    w.sky.forEach((s, i) => {
      for (const k of ['hz', 'ze', 'gl', 'sun', 'sea'] as const) gl.uniform3fv(u(`uS[${i}].${k}`), s[k]);
      gl.uniform1f(u(`uS[${i}].expo`), s.expo);
    });
    gl.uniform1f(u('uSea'), w.sea ? 1 : 0);
    gl.uniform1f(u('uFog'), w.fog ? 1 : 0);
    gl.uniform3fv(u('uW[0]'), w.water.flat());
    return { p, u };
  };
  const solid = program(VS, FS);
  const water = program(VS, WATER);
  const glass = program(VS, GLASS);
  const sky = program(SKYVS, SKYFS);
  const snow = w.snow && !still ? program(SNOWVS, SNOWFS) : null;
  const steam = w.steam && !still ? program(STEAMVS, STEAMFS) : null;

  const meshes: Mesh[] = chunks.map((c) => {
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, c.verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 16, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, c.index, gl.STATIC_DRAW);
    return { kind: c.kind, vao, n: c.index.length, lo: c.lo, size: c.size };
  });
  const empty = gl.createVertexArray();
  const FLAKES = 2600;
  const PUFFS = 34;
  let flakes: WebGLVertexArrayObject | null = null;
  if (snow || steam) {
    flakes = gl.createVertexArray();
    gl.bindVertexArray(flakes);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: FLAKES * 3 }, () => Math.random()), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  }

  // ---- 状态
  let v = w.views[0]!;
  let a = aim(v.eye, v.at);
  let yaw = a.yaw;
  let pitch = a.pitch;
  let zoom = 1;
  let vy = 0;
  let vp = 0;
  let t = 0;
  let tGoal = 0;
  let free = false;
  let visible = true;
  let idle = 0;
  let clock = 0;
  let raf = 0;
  let last = 0;
  let dead = false;
  const coarse = matchMedia('(pointer: coarse)').matches;
  let ratio = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2);
  let slow = 0;
  let calm = false;
  let drag = false;

  const resize = () => {
    const W = Math.max(1, Math.round(stage.clientWidth * ratio));
    const H = Math.max(1, Math.round(stage.clientHeight * ratio));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
  };
  const ro = new ResizeObserver(() => {
    resize();
    kick();
  });

  const limit = () => {
    zoom = clamp(zoom, 0.45, 1.6);
    if (v.mode === 'orbit') {
      const dist = a.dist * zoom;
      // pitch 是视线方向：负数 = 从上往下看
      pitch = clamp(pitch, -1.35, -Math.asin(clamp((w.floor - v.at[1]) / dist, -0.2, 0.9)));
    } else pitch = clamp(pitch, -1.1, 1.1);
  };
  const set = (id: string) => {
    v = w.views.find((x) => x.id === id) ?? w.views[0]!;
    a = aim(v.eye, v.at);
    yaw = a.yaw;
    pitch = a.pitch;
    zoom = 1;
    vy = vp = 0;
    idle = 0;
  };

  const draw = () => {
    const aspect = canvas.width / canvas.height;
    const fov = fovFor(v.mode === 'look' ? clamp(v.fov * (0.35 + 0.65 * zoom), 24, 78) : v.fov, aspect);
    const f = forward(yaw, pitch);
    const eye: V3 = v.mode === 'orbit' ? [v.at[0] - f[0] * a.dist * zoom, v.at[1] - f[1] * a.dist * zoom, v.at[2] - f[2] * a.dist * zoom] : v.eye;
    const m = viewProj(yaw, pitch, fov, aspect);
    const k = Math.tan(fov / 2);
    const r: V3 = [Math.cos(yaw), 0, Math.sin(yaw)];
    const u: V3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    const use = (p: typeof solid) => {
      gl.useProgram(p.p);
      gl.uniform1f(p.u('uT'), v.lit ? 1 : t);
      gl.uniform1f(p.u('uTime'), clock);
      gl.uniform3fv(p.u('uEye'), eye);
      gl.uniformMatrix4fv(p.u('uVP'), false, m);
    };
    const part = (p: typeof solid, kinds: number[]) => {
      use(p);
      for (const x of meshes) {
        if (!kinds.includes(x.kind)) continue;
        gl.uniform3fv(p.u('uLo'), x.lo);
        gl.uniform3fv(p.u('uSize'), x.size);
        gl.bindVertexArray(x.vao);
        gl.drawElements(gl.TRIANGLES, x.n, gl.UNSIGNED_INT, 0);
      }
    };
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    part(solid, [0, 3]);
    part(water, [1]);
    use(sky);
    gl.uniform3fv(sky.u('uF'), f);
    gl.uniform3fv(sky.u('uR'), r.map((x) => x * k * aspect));
    gl.uniform3fv(sky.u('uU'), u.map((x) => x * k));
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    part(glass, [2]);
    if (steam && w.steam && v.out) {
      use(steam);
      gl.uniform1f(steam.u('uPx'), canvas.height);
      gl.uniform4fv(steam.u('uAt'), w.steam);
      gl.bindVertexArray(flakes);
      gl.drawArrays(gl.POINTS, 0, PUFFS);
    }
    if (snow && v.out) {
      use(snow);
      gl.uniform1f(snow.u('uPx'), canvas.height);
      gl.bindVertexArray(flakes);
      gl.drawArrays(gl.POINTS, 0, FLAKES);
    }
    gl.depthMask(true);
  };

  const frame = (now: number) => {
    raf = 0;
    if (dead) return;
    if (!stage.isConnected) return destroy();
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    const moving = drag || Math.abs(vy) + Math.abs(vp) > 0.0004 || Math.abs(t - tGoal) > 0.001;
    // 没人动的时候 30 帧就够水波、雪花用了，省电
    if (!still && !moving && last && now - last < 30) return kick();
    if (last && now - last > (moving ? 34 : 70)) {
      // 连续偏慢就降一档清晰度，转起来先保证跟手；很慢的机器降到底，再慢就停掉水波和自转，只在操作时画
      const bad = now - last > 110;
      if (++slow > (bad ? 4 : 14)) {
        slow = 0;
        const low = bad ? 0.6 : 1;
        if (ratio > low) {
          ratio = Math.max(low, ratio - (bad ? 0.6 : 0.35));
          resize();
        } else if (bad) calm = true;
      }
    } else slow = Math.max(0, slow - 1);
    last = now;
    if (!still) clock += dt;
    if (!drag) {
      yaw += vy;
      pitch += vp;
      const d = Math.exp(-dt * 5);
      vy *= d;
      vp *= d;
      idle += dt;
      if (!still && idle > 2.5) yaw += (v.mode === 'orbit' ? 0.035 : 0.022 * Math.cos((idle - 2.5) * 0.35)) * dt * Math.min(1, (idle - 2.5) / 2);
    }
    limit();
    t = still || Math.abs(t - tGoal) < 0.002 ? tGoal : t + (tGoal - t) * (1 - Math.exp(-dt * 6));
    draw();
    if (visible && !document.hidden && (moving || !(still || calm))) kick();
    else last = 0;
  };
  const kick = () => {
    if (!raf && !dead && visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const touch = () => {
    idle = 0;
    kick();
  };

  // ---- 操作
  const pts = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  let moved = 0;
  const spread = () => {
    const [p, q] = [...pts.values()];
    return p && q ? Math.hypot(p.x - q.x, p.y - q.y) : 0;
  };
  const down = (e: PointerEvent) => {
    if (e.button) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* 指针已经抬起 */
    }
    drag = true;
    vy = vp = 0;
    pinch = spread();
    touch();
  };
  const move = (e: PointerEvent) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pts.size > 1) {
      const s = spread();
      if (free && pinch > 0 && s > 0) zoom *= pinch / s;
      pinch = s;
    } else {
      // 画面里的东西跟着手指走：绕着看是转建筑，站着看是转头，方向正好相反
      const k = v.mode === 'orbit' ? 0.0052 : -0.0034;
      vy = dx * k;
      yaw += vy;
      if (free || e.pointerType === 'mouse') {
        vp = dy * -k * (v.mode === 'orbit' ? 0.7 : 1);
        pitch += vp;
      }
      moved = e.timeStamp;
    }
    touch();
  };
  const end = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return;
    pinch = spread();
    drag = pts.size > 0;
    // 停住再松手就不带惯性
    if (still || e.timeStamp - moved > 80) vy = vp = 0;
    else {
      vy = clamp(vy, -0.05, 0.05);
      vp = clamp(vp, -0.03, 0.03);
    }
    touch();
  };
  const wheel = (e: WheelEvent) => {
    if (!free) return;
    e.preventDefault();
    zoom *= Math.exp(e.deltaY * 0.0012);
    touch();
  };
  const key = (e: KeyboardEvent) => {
    const s = 0.09;
    if (e.key === 'ArrowLeft') yaw -= s;
    else if (e.key === 'ArrowRight') yaw += s;
    else if (e.key === 'ArrowUp') pitch += v.mode === 'orbit' ? -s : s;
    else if (e.key === 'ArrowDown') pitch += v.mode === 'orbit' ? s : -s;
    else if (e.key === '+' || e.key === '=') zoom *= 0.9;
    else if (e.key === '-') zoom *= 1.1;
    else return;
    e.preventDefault();
    touch();
  };
  const lost = (e: Event) => {
    e.preventDefault();
    destroy();
    onLost();
  };
  const io = new IntersectionObserver((es) => {
    visible = es.some((x) => x.isIntersecting);
    kick();
  });
  const vis = () => kick();

  function destroy(): void {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    document.removeEventListener('visibilitychange', vis);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.remove();
    gl!.getExtension('WEBGL_lose_context')?.loseContext();
  }

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('keydown', key);
  canvas.addEventListener('webglcontextlost', lost);
  document.addEventListener('visibilitychange', vis);
  stage.append(canvas);
  resize();
  ro.observe(stage);
  io.observe(stage);
  limit();
  draw();
  kick();
  return {
    view: (id) => {
      set(id);
      limit();
      kick();
    },
    time: (x) => {
      tGoal = clamp(x, 0, 1);
      touch();
    },
    free: (on) => {
      free = on;
      canvas.style.touchAction = on ? 'none' : '';
      resize();
      kick();
    },
    destroy,
  };
}
