/* Одна фотография + одна сглаженная карта. Без накопления кадров и смешивания глубины разных сцен. */
import { packSceneUniforms } from "./zone-scenes.js";

const VERT = "attribute vec2 a;varying vec2 vUv;void main(){vUv=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPhoto,uDepth;
uniform vec2 uCam,uCrop;
uniform float uT,uSceneVis,uRatio;
uniform vec3 uAcc,uAcc2;
uniform vec4 uFrame;
uniform vec4 uSky,uWater,uAtmos,uSpecial;
uniform vec4 uFires[3],uFlags[2],uFlagDir[2],uBeams[3],uBeamOpt[3],uLights[4];
varying vec2 vUv;

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<2;i++){v+=a*noise(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return v;}


float fade(float outside,float inside,float v){return 1.-smoothstep(inside,outside,v);}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
/* перевод UV текущего кадра в универсальные координаты десктопного фото (0..1) */
vec2 toScene(vec2 p){return vec2(uCrop.x+p.x*uCrop.y,p.y);}

/* пыль, пепел и летящие искры в воздухе */
vec2 motes(vec2 s,float sc,float fall,float wind,float sd,float sz){
  vec2 q=s*vec2(uRatio,1.)*sc+vec2(-uT*wind,uT*fall)+sd;
  vec2 id=floor(q),f=fract(q)-.5;float h=hash(id+sd);
  vec2 o=(vec2(hash(id+3.1),hash(id+7.7))-.5)*.6+.12*vec2(sin(uT*.7+h*30.),cos(uT*.6+h*20.));
  float k=fade(sz,0.,length(f-o))*(.52+.48*sin(uT*1.3+h*40.));
  return vec2(k*step(.74,h)*step(h,.976),k*step(.976,h));
}


void main(){
  // Отступ 2.6% по краям больше предельного смещения. Шаг в долях ЭКРАНА, а не ширины текстуры.
  vec2 s=vUv;
  vec2 uv=uFrame.xy + ((s-.5)/1.055+.5)*uFrame.zw;
  float d=texture2D(uDepth,uv).r;
  float nearWeight=mix(d,smoothstep(.015,.88,d),.42);
  vec2 p=uv+uFrame.zw*uCam*(nearWeight-.30);
  vec2 sp=toScene(p);
  float sv=uSceneVis;

  /* Развевающиеся флаги и знамёна: деформация строго внутри полотнища с креплением у древка */
  float flagShade=0.;
  for(int i=0;i<2;i++){
    vec4 fl=uFlags[i],fd=uFlagDir[i];
    if(fl.z<=0.)continue;
    vec2 rel=(sp-fl.xy)/fl.zw;
    if(abs(rel.x)<1.15&&abs(rel.y)<1.15){
      float mask=(1.-smoothstep(.76,1.08,abs(rel.x)))*(1.-smoothstep(.76,1.08,abs(rel.y)));
      float dist=fd.x>1.5 ? clamp((1.-rel.y)*.5,0.,1.)
        : fd.x<0. ? clamp((rel.x+1.)*.5,0.,1.) : clamp((1.-rel.x)*.5,0.,1.);
      float pin=smoothstep(.04,.35,dist);
      float ph=dist*fd.z-uT*fd.w+rel.y*2.4;
      float wv=sin(ph)+.45*sin(ph*1.85+1.3)+.2*cos(ph*.7-uT*1.1);
      float amp=fd.y*pin*mask*sv*.42;
      if(fd.x>1.5) p.x+=wv*amp/max(uCrop.y,.35);
      else{ p.y+=wv*amp*.85; p.x+=cos(ph)*amp*.28/max(uCrop.y,.35); }
      flagShade+=wv*pin*mask*.11*sv;
    }
  }


  // Рябь в отражениях вместо движения контура земли.
  float wet=fade(uWater.x,uWater.x-.12,sp.y)*uWater.y;
  float ripple=0.;
  if(wet>.01){
    ripple=sin(sp.y*225.+uT*2.2+noise(sp*vec2(12.,36.)+vec2(uT*.32,0.))*5.);
    if(uWater.z>.5) p.x+=ripple*.00074*wet/uCrop.y;
  }
  sp=toScene(p);
  vec3 c=texture2D(uPhoto,p).rgb*(1.+flagShade);
  c*=1.+wet*ripple*.09*smoothstep(.08,.32,lum(c));

  // Медленные тени облаков в небе, без второго сдвинутого силуэта зданий.
  float sky=fade(.19,.02,d)*smoothstep(uSky.z-.06,uSky.z+.12,sp.y)*uSky.x;
  if(sky>.005){
    vec2 wind=uSky.w>.5 ? vec2(.55-sp.y,sp.x-.5) : vec2(1.,0.);
    float cloud=fbm(sp*vec2(5.,8.)-wind*uSky.y*uT*1.65);
    c*=1.+(cloud-.375)*.36*sky;
  }
  /* Живые костры и горящие бочки: языки пламени, пульсирующий свет и летящие искры */
  for(int i=0;i<3;i++){
    vec4 f=uFires[i];
    if(f.w<=0.)continue;
    vec2 df=(sp-f.xy)*vec2(1.78,1.);
    float dist=length(df);
    if(dist>f.z*4.)continue;
    float flk=.78+.22*sin(uT*8.7+float(i)*2.3)+.14*sin(uT*15.3+float(i)*5.1)+.12*noise(vec2(uT*7.5,float(i)*9.));
    /* тёплый отсвет костра на окружении */
    float glow=exp(-dist*dist/(f.z*f.z*3.6))*flk*f.w*.29*sv;
    c+=vec3(1.,.44,.12)*glow;
    /* процедурные языки пламени, тянущиеся вверх */
    if(dist<f.z*2.6){
      vec2 fq=df/f.z;
      float fn1=fbm(vec2(fq.x*3.4,fq.y*2.8-uT*4.4)+float(i)*7.);
      float fn2=noise(vec2(fq.x*7.5+sin(uT*6.+fq.y*4.)*.6,fq.y*5.5-uT*7.2));
      float shape=fade(.88,-.15,length(vec2(fq.x*(1.35+max(0.,fq.y)*.85),(fq.y-.22)*.72)));
      float flame=clamp((shape+.52*(fn1-.42)+.25*(fn2-.5))*1.45,0.,1.)*smoothstep(-.55,.05,fq.y);
      vec3 fcol=mix(vec3(.95,.22,.03),vec3(1.,.74,.22),clamp(flame*1.35,0.,1.));
      fcol=mix(fcol,vec3(1.,.96,.78),smoothstep(.65,.95,flame));
      c+=fcol*flame*flame*.52*f.w*flk*sv*fade(1.42,.54,length(vec2(fq.x*1.5,fq.y-.35)));
      /* поднимающиеся от костра искры */
      vec2 eq=vec2(fq.x*4.2+sin(uT*1.6+fq.y*2.)*.55,fq.y*3.2-uT*2.3);
      vec2 eid=floor(eq),ef=fract(eq)-.5;
      float eh=hash(eid+float(i)*19.);
      float ep=fade(.16,0.,length(ef-(vec2(hash(eid+2.1),hash(eid+6.3))-.5)*.55));
      float emask=smoothstep(-.1,.3,fq.y)*(1.-smoothstep(1.2,2.4,fq.y))*exp(-fq.x*fq.x*.85);
      c+=vec3(1.,.68,.24)*ep*step(.76,eh)*emask*1.65*f.w*sv;
    }
  }

  /* Объёмные лучи прожекторов с плавным сканированием и пылью в луче */
  for(int i=0;i<3;i++){
    vec4 b=uBeams[i],bo=uBeamOpt[i];
    if(bo.z<=0.)continue;
    vec2 db=(sp-b.xy)*vec2(1.78,1.);
    float r=length(db);
    if(r<b.w*1.15){
      float ang=b.z+sin(uT*.48+float(i)*2.1)*bo.y;
      vec2 dir=vec2(cos(ang),sin(ang));
      float proj=dot(db,dir);
      if(proj>0.){
        float perp=abs(db.x*dir.y-db.y*dir.x);
        float halfW=.012+proj*tan(bo.x);
        float cone=fade(halfW,halfW*.18,perp)*fade(b.w,0.,proj)*smoothstep(0.,.02,proj);
        float dust=.72+.28*noise(sp*vec2(9.,11.)+vec2(-uT*.28,uT*.12)+float(i)*4.);
        vec3 bcol=bo.w>1.5 ? vec3(.48,.94,1.) : bo.w>.5 ? vec3(1.,.93,.76) : vec3(.84,.92,1.);
        c+=bcol*cone*dust*bo.z*.34*sv;
      }
      /* вспышка линзы в точке прожектора */
      float lens=exp(-r*r/.00035)*bo.z*.32*sv;
      vec3 lcol=bo.w>1.5 ? vec3(.65,1.,1.) : vec3(1.,.96,.86);
      c+=lcol*lens;
    }
  }

  /* Фонари, мигающие красные маячки, аварийные лампы и блики солнца/луны */
  for(int i=0;i<4;i++){
    vec4 lt=uLights[i];
    if(lt.w<.5)continue;
    vec2 dl=(sp-lt.xy)*vec2(1.78,1.);
    float r=length(dl);
    if(r<lt.z*3.2){
      float mode=lt.w;
      if(mode<1.5){
        /* тёплый фонарь + анаморфный блик */
        float flk=.84+.16*sin(uT*5.2+float(i)*3.1)+.08*sin(uT*13.7+float(i));
        float halo=exp(-r*r/(lt.z*lt.z))*flk;
        float flare=exp(-abs(dl.y)*90.)*exp(-abs(dl.x)/(lt.z*1.7))*.35*flk;
        c+=vec3(1.,.74,.36)*(halo*.34+flare*.3)*sv;
      }else if(mode<2.5){
        /* мигающий красный авиационный маячок */
        float cyc=fract(uT*.58+float(i)*.31);
        float blink=smoothstep(0.,.07,cyc)*(1.-smoothstep(.12,.34,cyc));
        float coreR=exp(-r*r/(lt.z*lt.z*.18));
        float haloR=exp(-r*r/(lt.z*lt.z*1.8));
        c+=vec3(1.,.14,.08)*(coreR*.71+haloR*.29)*blink*sv;
      }else if(mode<3.5){
        /* холодная люминесцентная лампа с редким подмигиванием */
        float n=noise(vec2(uT*16.,float(i)*7.3));
        float flick=n<.1 ? .25 : .88+.12*sin(uT*3.5+float(i));
        float halo=exp(-r*r/(lt.z*lt.z*1.2))*flick;
        c+=vec3(.45,.92,1.)*halo*.25*sv;
      }else{
        /* солнце / луна / ядро неба */
        float pulse=.88+.12*sin(uT*.9+float(i));
        float halo=exp(-r*r/(lt.z*lt.z*1.6))*pulse;
        c+=mix(vec3(1.,.78,.45),uAcc2,.3)*halo*.26*sv;
      }
    }
  }

  /* Уникальные сценовые эффекты каждой группировки */
  float stype=uSpecial.w;
  if(stype>.5&&sv>.01){
    if(stype<1.5){
      /* Военные: вращающиеся лопасти Ми-24 (главный + хвостовой винт) и навигационный строб */
      vec2 hd=(sp-uSpecial.xy)*vec2(1.78,1.);
      /* главный несущий винт в перспективе (эллипс) */
      vec2 re=vec2(hd.x/uSpecial.z,hd.y/(uSpecial.z*.19));
      float rr=length(re);
      if(rr<1.15){
        float ang=atan(re.y,re.x);
        /* 5 лопастей на высокой скорости вращения */
        float blades=pow(abs(cos(ang*2.5-uT*10.)),2.4);
        float blades2=pow(abs(cos(ang*5.-uT*8.)),4.);
        float disc=fade(1.08,.75,rr)*smoothstep(.06,.22,rr);
        float glint=smoothstep(.6,1.,sin(ang-uT*9.))*.35+.65;
        c=mix(c,c*.7+vec3(.26,.31,.28),disc*blades*.46*sv);
        c+=vec3(.82,.9,.86)*disc*blades2*.34*glint*sv;
      }
      /* хвостовой винт */
      vec2 td=(sp-(uSpecial.xy+vec2(.055,-.018)))*vec2(1.78,1.);
      float tr=length(td);
      if(tr<.026){
        float ta=atan(td.y,td.x);
        float tb=pow(abs(cos(ta*1.5-uT*11.)),2.);
        float tdisc=fade(.024,.005,tr);
        c+=vec3(.72,.8,.76)*tdisc*tb*.34*sv;
      }
      /* мигающий красный навигационный огонь на корпусе Ми-24 */
      vec2 nd=(sp-(uSpecial.xy+vec2(.006,-.036)))*vec2(1.78,1.);
      float nc=fract(uT*.85);
      float nb=smoothstep(0.,.05,nc)*(1.-smoothstep(.08,.22,nc));
      c+=vec3(1.,.18,.1)*exp(-dot(nd,nd)/.000045)*1.2*nb*sv;
    }else if(stype<2.5){
      /* Учёные: живая аномалия «Электра» — пульсирующее ядро и трещащие молнии */
      vec2 ed=(sp-uSpecial.xy)*vec2(1.78,1.);
      float er=length(ed);
      if(er<uSpecial.z*1.7){
        float ea=atan(ed.y,ed.x);
        float pulse=.75+.25*sin(uT*5.5)+.2*noise(vec2(uT*18.,2.1));
        float coreE=exp(-er*er/(uSpecial.z*uSpecial.z*.08))*pulse;
        float arcA=abs(sin(ea*3.+noise(vec2(er*22.,floor(uT*14.)*3.1))*5.5));
        float arcB=abs(sin(ea*4.-noise(vec2(er*18.,floor(uT*11.+2.)*4.7))*6.2));
        float bolt=(fade(.09,0.,arcA)+fade(.07,0.,arcB)*.8)*fade(uSpecial.z*1.35,.01,er)*smoothstep(.01,.05,er);
        float snap=step(.35,noise(vec2(uT*16.,ea)));
        c+=vec3(.32,.92,1.)*(coreE*.62+bolt*(.45+.55*snap)*.65)*sv;
      }
      /* отражение вспышек Электры в болотной воде */
      if(sp.y<uWater.x){
        float rx=abs(sp.x-uSpecial.x);
        float refE=exp(-rx*rx/.0035)*fade(uWater.x,uWater.x-.35,sp.y)*(.6+.4*sin(uT*11.+sp.y*40.));
        c+=vec3(.2,.82,1.)*refE*.18*sv;
      }
    }else if(stype<3.5){
      /* Монолит: пульсирующее ядро выброса за ЧАЭС + вспышки молний в тучах */
      vec2 md=(sp-uSpecial.xy)*vec2(1.78,1.);
      float mr=length(md);
      float pulse=.78+.22*sin(uT*1.8)+.14*sin(uT*4.7);
      c+=vec3(1.,.64,.24)*exp(-mr*mr/(uSpecial.z*uSpecial.z*.45))*.28*pulse*sv;
      /* периодические вспышки молний слева и справа в штормовых облаках */
      float fL=pow(max(0.,sin(uT*1.3+noise(vec2(floor(uT*.7),1.3))*6.)),18.);
      float fR=pow(max(0.,sin(uT*1.1+2.5+noise(vec2(floor(uT*.6+3.),4.1))*6.)),20.);
      float gL=exp(-dot((sp-vec2(.22,.58))*vec2(1.78,1.),(sp-vec2(.22,.58))*vec2(1.78,1.))/.022);
      float gR=exp(-dot((sp-vec2(.77,.56))*vec2(1.78,1.),(sp-vec2(.77,.56))*vec2(1.78,1.))/.022);
      c+=vec3(.78,.52,1.)*(gL*fL+gR*fR)*.29*sv;
    }else if(stype<4.5){
      /* Долг: поднимающийся дым из заводских труб на фоне багрового заката */
      vec2 sd=sp-uSpecial.xy;
      if(sd.y>-.06&&sd.y<.34&&abs(sd.x)<.24){
        float plume=smoothstep(-.04,.06,sd.y)*(1.-smoothstep(.16,.32,sd.y))
          *exp(-pow(abs(sd.x+sd.y*.42)/.065,2.));
        float sn=fbm(vec2(sp.x*11.+uT*.28,sp.y*12.-uT*.35));
        c=mix(c,vec3(.07,.04,.05),plume*smoothstep(.3,.82,sn)*.48*sv);
      }
    }else if(stype<5.5){
      /* Ренегаты: мистическое зелёное свечение болотной аномалии и отблеск в воде */
      vec2 gd=(sp-uSpecial.xy)*vec2(1.78,1.);
      float gp=.72+.28*sin(uT*2.2)+.15*sin(uT*5.4);
      float gg=exp(-dot(gd,gd)/(uSpecial.z*uSpecial.z*.55))*gp;
      c+=vec3(.16,1.,.48)*gg*.34*sv;
      if(sp.y<uWater.x){
        float rx=abs(sp.x-uSpecial.x);
        float rw=exp(-rx*rx/.0028)*fade(uWater.x,uWater.x-.32,sp.y)*gp;
        c+=vec3(.14,.92,.46)*rw*.16*sv;
      }
    }else{
      /* Рассвет и Чистое небо: плавно летящие силуэты птиц в рассветном небе */
      for(int b=0;b<2;b++){
        float fb=float(b);
        vec2 bp=vec2(fract(uSpecial.x-uT*(.012+fb*.004)+fb*.12),uSpecial.y+.04*sin(uT*.7+fb*3.)+fb*.04);
        vec2 bd=(sp-bp)*vec2(1.78,1.);
        if(abs(bd.x)<.025&&abs(bd.y)<.018){
          float flap=sin(uT*(5.5+fb*1.4)+fb*2.)*.0045;
          float wy=abs(bd.y-(abs(bd.x)*(.28+flap*22.)-bd.x*bd.x*8.));
          float bird=fade(.0024,.0007,wy)*fade(.022,.004,abs(bd.x));
          c=mix(c,vec3(.08,.1,.14),bird*fade(.24,.03,d)*.56*sv);
        }
      }
    }
  }

  /* Солнечная/лунная дорожка на воде */
  if(uWater.w>=0.&&sp.y<uWater.x&&uWater.y>.05){
    float rx=abs(sp.x-uWater.w);
    float shim=pow(max(0.,sin(sp.y*150.+uT*2.2+noise(sp*vec2(26.,42.)+uT*.5)*6.)),3.);
    float colW=exp(-rx*rx/.0032)*fade(uWater.x,uWater.x-.28,sp.y);
    c+=mix(vec3(1.,.82,.5),uAcc2,.25)*colW*shim*.22*sv;
  }


  // Стелющаяся дымка в среднем плане. В помещении вместо неё остаются пылинки в свете ламп.
  float band=smoothstep(.12,.38,p.y)*fade(.66,.34,p.y)*fade(.8,.1,d);
  if(band>.01){
    float mist=fbm(sp*vec2(5.,9.)+vec2(-uT*.047,uT*.011)+uCam*3.);
    vec3 tint=mix(vec3(.52,.56,.61),uAcc,.28);
    c=mix(c,tint,band*mist*.32*uAtmos.x*(1.-uAtmos.z));
  }
  vec2 dust=motes(s+uCam*.98,11.,-.07,.10,1.,.031);
  c+=mix(vec3(1.,.82,.63),uAcc2,.3)*dust.x*uAtmos.y*.53;
  c+=vec3(1.,.54,.23)*dust.y*uAtmos.y*.66;
  gl_FragColor=vec4(c,1.);
}`;

/* Сглаживаем карту один раз при загрузке вместо многократной выборки в каждом пикселе.
   На резкой границе глубины переход в несколько пикселей снижает растяжение кромок. */
function soften(image) {
  const c = document.createElement("canvas");
  c.height = 64;
  c.width = Math.round((c.height * image.naturalWidth) / image.naturalHeight);
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, c.width, c.height);
  // Два коротких прохода 1:2:1, в том числе в Safari без CanvasFilter. Карта монохромная.
  const { width: w, height: h } = c;
  const pixels = ctx.getImageData(0, 0, w, h);
  const data = pixels.data;
  const rows = new Uint8Array(w * h);
  for (let i = 0; i < rows.length; i++) {
    const j = i * 4;
    rows[i] = (data[i % w ? j - 4 : j] + 2 * data[j] + data[(i + 1) % w ? j + 4 : j]) >> 2;
  }
  for (let i = 0; i < rows.length; i++) {
    const value = (rows[i < w ? i : i - w] + 2 * rows[i] + rows[i + w < rows.length ? i + w : i]) >> 2;
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = value;
  }
  ctx.putImageData(pixels, 0, 0);
  return c;
}

export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    depth: false,
    stencil: false,
    antialias: false,
    powerPreference: "low-power"
  });
  if (!gl) return null;
  const program = gl.createProgram();
  const quad = gl.createBuffer();
  const textures = [];
  function dispose() {
    textures.forEach(t => gl.deleteTexture(t));
    gl.deleteBuffer(quad);
    if (!gl.isContextLost()) gl.useProgram(null);
    gl.deleteProgram(program);
    if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
  function attach(type, text) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  const location = name => gl.getUniformLocation(program, name);
  try {
    attach(gl.VERTEX_SHADER, VERT);
    attach(gl.FRAGMENT_SHADER, FRAG);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    for (const [unit, name] of ["uPhoto", "uDepth"].entries()) {
      const texture = gl.createTexture();
      textures.push(texture);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(location(name), unit);
    }
  } catch (e) {
    dispose();
    throw e;
  }
  const time = location("uT"),
    camera = location("uCam"),
    strength = location("uSceneVis");
  let first = true;
  return {
    dispose,
    setScene(theme, photo, depth, portrait) {
      for (const [unit, image] of [photo, soften(depth)].entries()) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      }
      gl.uniform3fv(location("uAcc"), theme.accent);
      gl.uniform3fv(location("uAcc2"), theme.accent2);
      const { crop, ...scene } = packSceneUniforms(theme.key, portrait);
      gl.uniform2fv(location("uCrop"), crop);
      for (const [key, data] of Object.entries(scene)) {
        const id = "u" + key[0].toUpperCase() + key.slice(1) + (data.length > 4 ? "[0]" : "");
        gl.uniform4fv(location(id), data);
      }
      first = true;
    },
    resize(width, height, frame) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform1f(location("uRatio"), width / height);
      gl.uniform4fv(location("uFrame"), frame);
      first = true;
    },
    draw(t, x, y, intensity) {
      gl.uniform1f(time, t);
      gl.uniform2f(camera, x, y);
      gl.uniform1f(strength, intensity);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (first && gl.getError() !== gl.NO_ERROR) throw new Error("WebGL: первый кадр");
      first = false;
    }
  };
}
