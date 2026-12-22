import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, PixelRatio, StyleSheet, View } from 'react-native';
import { useAzHareket } from './Gecis';
import type { HavaSahne } from './havaSahne';

/**
 * Canlı gökyüzü: tek parça gölgelendirici (GPU). Bulutlar fraktal gürültüyle büyür ve ışık yönüne göre
 * aydınlanır; yağmur, kar, sis, yıldız ve şimşek aynı çizimdedir. Yükü sınırlı tutmak için yarı çözünürlükte
 * ve saniyede 30 kare çizilir; sayfa odakta değilken ya da uygulama arkadayken durur. GPU açılamazsa altındaki
 * düz degrade görünür.
 */
const KOSE = `
attribute vec2 p;
varying vec2 uv;
void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;

const PARCA = `
precision highp float;
varying vec2 uv;
uniform float t, oran, bulut, yagmur, kar, sis, gece, firtina;
uniform vec2 gunes;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float gur(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);
}
float fbm(vec2 p){
  float v=0., a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6);
  for(int i=0;i<5;i++){ v+=a*gur(p); p=m*p; a*=.5; }
  return v;
}
float yagis(vec2 p, float olcek, float hiz){
  p.x+=p.y*.12; p*=vec2(olcek,olcek*.09);
  float s=floor(p.x); p.y+=t*hiz*(.7+.6*h21(vec2(s,3.)))+h21(vec2(s,7.))*20.;
  vec2 g=fract(p)-.5; float r=h21(vec2(s,floor(p.y)));
  return smoothstep(.06,0.,abs(g.x+(r-.5)*.6))*smoothstep(.5,.0,abs(g.y))*step(.45,r);
}
float tane(vec2 p, float olcek, float hiz){
  p*=olcek; p.y+=t*hiz; p.x+=sin(t*.5+p.y*.6)*.35;
  vec2 i=floor(p), g=fract(p)-.5; float r=h21(i);
  vec2 k=vec2(r-.5,h21(i+9.)-.5)*.6;
  return smoothstep(.10*(.5+r),.0,length(g-k))*step(.35,r);
}
void main(){
  vec2 p=vec2(uv.x*oran,uv.y);
  float kapali=clamp(bulut*.75+firtina*.35,0.,1.);
  vec3 ust=mix(vec3(.09,.42,.62),vec3(.26,.40,.47),kapali);
  vec3 alt=mix(vec3(.50,.83,.86),vec3(.60,.71,.74),kapali);
  ust=mix(ust,vec3(.02,.07,.15),gece); alt=mix(alt,vec3(.08,.24,.33),gece);
  ust=mix(ust,vec3(.10,.16,.22),firtina*.7); alt=mix(alt,vec3(.28,.36,.41),firtina*.7);
  vec3 c=mix(alt,ust,smoothstep(0.,1.,uv.y));
  vec2 gp=vec2(gunes.x*oran,gunes.y);
  float d=length(p-gp);
  vec3 isik=mix(vec3(1.,.93,.74),vec3(.80,.90,1.),gece);
  float acik=1.-kapali*.75;
  c+=isik*acik*(1.-gece*.55)*(.055/(d*d*9.+.05)*.42+.18*exp(-d*2.6));
  if(gece<.5){
    float a=atan(p.y-gp.y,p.x-gp.x);
    c+=isik*acik*.05*gur(vec2(a*5.+t*.05,t*.08))*exp(-d*1.4);
  }else{
    float ay=smoothstep(.062,.058,d)*(1.-.75*smoothstep(.062,.05,length(p-gp-vec2(.028,.016))));
    c=mix(c,vec3(.95,.97,1.),ay*acik);
    vec2 yp=p*34.; vec2 yi=floor(yp); float yr=h21(yi);
    float par=smoothstep(.07,0.,length(fract(yp)-.5-(vec2(yr,h21(yi+3.))-.5)*.7));
    c+=par*step(.86,yr)*(.45+.55*sin(t*(1.+yr*2.)+yr*40.))*acik*smoothstep(.15,.6,uv.y);
  }
  if(bulut>.01){
    vec2 q=vec2(p.x*1.35,p.y*2.3); q.x+=t*.022;
    float k=fbm(q+vec2(fbm(q*.9+t*.013)*.75,0.));
    float esik=mix(.66,.30,bulut);
    float yog=smoothstep(esik,esik+.26,k);
    float golge=fbm(q+(gp-p)*.22+vec2(0.,.18));
    vec3 par=mix(vec3(1.),vec3(.80,.86,.89),kapali*.8);
    vec3 kr=mix(vec3(.70,.80,.85),vec3(.36,.44,.50),clamp(firtina+yagmur*.5,0.,1.));
    par=mix(par,vec3(.30,.40,.50),gece*.85); kr=mix(kr,vec3(.09,.16,.24),gece*.85);
    vec3 bc=mix(par,kr,smoothstep(.25,.75,golge));
    bc+=isik*acik*.18*exp(-d*2.2);
    c=mix(c,bc,yog*(.55+.40*bulut)*smoothstep(-.05,.35,uv.y));
  }
  if(sis>.01){
    float s=fbm(vec2(p.x*1.1+t*.03,p.y*3.4-t*.01));
    c=mix(c,mix(vec3(.80,.86,.87),vec3(.22,.30,.36),gece),sis*(.35+.55*s)*(1.05-uv.y*.55));
  }
  if(yagmur>.01){
    float y=yagis(p,26.,2.6)*.5+yagis(p+3.1,44.,3.6)*.32+yagis(p+7.7,70.,4.4)*.2;
    c+=vec3(.75,.88,.95)*y*yagmur*.55;
  }
  if(kar>.01) c+=vec3(1.)*(tane(p,6.,.55)+tane(p+4.,10.,.7)*.8+tane(p+9.,17.,.9)*.6)*kar*.9;
  if(firtina>.01){
    float v=h21(vec2(floor(t*.55),2.));
    float cak=step(.72,v)*exp(-fract(t*.55)*9.)*(.6+.4*sin(t*60.));
    c+=vec3(.75,.85,1.)*cak*firtina*.65*(.4+uv.y);
  }
  c+=(h21(uv*913.+fract(t))-.5)*.012;
  gl_FragColor=vec4(c,1.);
}`;

interface Olcu {
  bulut: number;
  yagmur: number;
  kar: number;
  sis: number;
  gece: number;
  firtina: number;
}

/** Hava sahnesinden gölgelendirici değerleri. Bulutlu/yağışlı havada gece ayrıca saatten gelir. */
export function gokOlculeri(sahne: HavaSahne, saat: number): Olcu {
  const gece = saat < 7 || saat >= 19 ? 1 : 0;
  const o: Olcu = { bulut: 0.12, yagmur: 0, kar: 0, sis: 0, gece, firtina: 0 };
  if (sahne === 'bulut') o.bulut = 0.6;
  if (sahne === 'sis') Object.assign(o, { bulut: 0.5, sis: 1 });
  if (sahne === 'yagmur') Object.assign(o, { bulut: 0.95, yagmur: 1 });
  if (sahne === 'kar') Object.assign(o, { bulut: 0.8, kar: 1 });
  if (sahne === 'firtina') Object.assign(o, { bulut: 1, yagmur: 1, firtina: 1 });
  return o;
}

/** Güneş ya da ayın bandaki yeri: sabah solda alçak, öğlen tepede, akşam sağda alçak. */
export function gunesYeri(saat: number): [number, number] {
  const gunduz = saat >= 7 && saat < 19;
  const oran = gunduz ? (saat - 7) / 12 : ((saat - 19 + 24) % 24) / 12;
  return [0.16 + oran * 0.7, 0.56 + Math.sin(oran * Math.PI) * 0.26];
}

function derle(gl: ExpoWebGLRenderingContext) {
  const parca = (tur: number, kod: string) => {
    const s = gl.createShader(tur)!;
    gl.shaderSource(s, kod);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? '');
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, parca(gl.VERTEX_SHADER, KOSE));
  gl.attachShader(p, parca(gl.FRAGMENT_SHADER, PARCA));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? '');
  return p;
}

const KARE_MS = 1000 / 30;

export function Gokyuzu({
  sahne,
  saat,
  w,
  h,
}: {
  sahne: HavaSahne;
  /** Ondalıklı yerel saat (13.5 = 13:30). */
  saat: number;
  w: number;
  h: number;
}) {
  const az = useAzHareket();
  const [hazir, setHazir] = useState(false);
  const ciz = useRef<((t: number) => void) | null>(null);
  const olcu = useRef({ ...gokOlculeri(sahne, saat), gunes: gunesYeri(saat) });
  useEffect(() => {
    olcu.current = { ...gokOlculeri(sahne, saat), gunes: gunesYeri(saat) };
  }, [sahne, saat]);

  const kur = useCallback((gl: ExpoWebGLRenderingContext) => {
    try {
      const p = derle(gl);
      gl.useProgram(p);
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const yer = gl.getAttribLocation(p, 'p');
      gl.enableVertexAttribArray(yer);
      gl.vertexAttribPointer(yer, 2, gl.FLOAT, false, 0, 0);
      const u = (ad: string) => gl.getUniformLocation(p, ad);
      const U = {
        t: u('t'),
        oran: u('oran'),
        gunes: u('gunes'),
        bulut: u('bulut'),
        yagmur: u('yagmur'),
        kar: u('kar'),
        sis: u('sis'),
        gece: u('gece'),
        firtina: u('firtina'),
      };
      ciz.current = (t) => {
        const o = olcu.current;
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.uniform1f(U.t, t);
        gl.uniform1f(U.oran, gl.drawingBufferWidth / gl.drawingBufferHeight);
        gl.uniform2f(U.gunes, o.gunes[0], o.gunes[1]);
        for (const k of ['bulut', 'yagmur', 'kar', 'sis', 'gece', 'firtina'] as const)
          gl.uniform1f(U[k], o[k]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.flush();
        gl.endFrameEXP();
      };
      ciz.current(40);
      setHazir(true);
    } catch {
      ciz.current = null; // GPU yok ya da gölgelendirici derlenmedi: degrade kalır
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!hazir || az) return;
      let kare = 0;
      let son = 0;
      let on = AppState.currentState !== 'background';
      const dinle = AppState.addEventListener('change', (s) => (on = s === 'active'));
      const adim = (ms: number) => {
        kare = requestAnimationFrame(adim);
        if (!on || ms - son < KARE_MS) return;
        son = ms;
        ciz.current?.(40 + ms / 1000);
      };
      kare = requestAnimationFrame(adim);
      return () => {
        cancelAnimationFrame(kare);
        dinle.remove();
      };
    }, [hazir, az]),
  );

  const gece = saat < 7 || saat >= 19;
  // Yarı çözünürlük: küçük yüzeye çizilip büyütülür (yumuşak görüntüde fark edilmez, yük dörtte bire iner).
  const kucult = Math.max(1, PixelRatio.get() / 1.4);
  const gw = Math.ceil(w / kucult);
  const gh = Math.ceil(h / kucult);
  return (
    <View pointerEvents="none" style={{ width: w, height: h, overflow: 'hidden' }}>
      <LinearGradient
        colors={gece ? ['#06142A', '#153D54'] : ['#176B9E', '#80D3DB']}
        style={StyleSheet.absoluteFill}
      />
      {w > 0 && h > 0 ? (
        <GLView
          msaaSamples={0}
          onContextCreate={kur}
          style={{
            width: gw,
            height: gh,
            opacity: hazir ? 1 : 0,
            transform: [
              { translateX: (w - gw) / 2 },
              { translateY: (h - gh) / 2 },
              { scaleX: w / gw },
              { scaleY: h / gh },
            ],
          }}
        />
      ) : null}
    </View>
  );
}
