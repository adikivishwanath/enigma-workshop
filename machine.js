/* The 3D Enigma. Geometry comes from model.json (exported from blender/enigma.blend);
   everything that depends on the settings (rotor wires, cables, the current) is built here.
   Axes: X right, Y up, Z towards the operator. Units: centimetres. */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const {A,W,RF,ROWS,mod}=window.Enigma, D=2*Math.PI/26, V=(x,y,z)=>new THREE.Vector3(x,y,z);
const REDUCED=matchMedia('(prefers-reduced-motion: reduce)').matches;
const COL={};ROWS.forEach((r,j)=>[...r].forEach((c,i)=>COL[A.indexOf(c)]={x:(i-(r.length-1)/2)*2.72,j}));
const KEYZ=[8.2,10.9,13.6],LAMPZ=[-.75,1.75,4.25],PLUGY=[7.55,5.05,2.55],RC=3,AY=5.6,AZ=-8.6;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,smooth=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)};
/* contact j (A=0) sits at the top, B one place towards the back, and so on */
const onCircle=(j,x,r=RC)=>V(x,r*Math.cos(j*D),-r*Math.sin(j*D));
export const AMBER=0xffc21f,BLUE=0x4cc3ff;

/* ---- look of each Blender material on the page: colour (linear), roughness, metalness, extras */
const LOOK={oak:[[.92,.86,.80],.46,0,{map:'oak',normalMap:'oak_n',ns:.7,uv:1}],crackle:[[.013,.013,.0125],.46,0,{normalMap:'crackle_n',ns:.8}],leather:[[.09,.035,.015],.6,0,{normalMap:'crackle_n',ns:.25}],
 nickel:[[.62,.60,.56],.26,1],steel:[[.42,.42,.42],.34,1],brass:[[.78,.53,.22],.28,1],copper:[[.8,.4,.22],.3,1],zinc:[[.30,.31,.32],.52,.7],
 bakelite:[[.05,.022,.012],.32,0],black:[[.012,.012,.012],.34,0],white:[[.84,.82,.74],.5,0],ring:[[.70,.66,.55],.42,0],ink:[[.012,.012,.012],.5,0],lampink:[[.45,.43,.36],.5,0],
 film:[[.055,.052,.044],.42,0,{side:2}],battery:[[.10,.16,.13],.6,0],paper:[[1,1,1],.85,0],rubber:[[1,1,1],.75,0,{map:'braid'}],red:[[.55,.03,.02],.4,0],
 glass:[[1,1,1],.05,0,{op:.12}],bulb:[[1,.97,.9],.06,0,{op:.42}]};
const GHOST={oak:[0xd9a566,.55],crackle:[0x9fb0ae,.5],nickel:[0xd8dcda,.5],zinc:[0x9fb0ae,.45],steel:[0xc2ccd0,.75],black:[0x9fb0ae,.6],bakelite:[0xd6a184,.65],ring:[0xf1e8cf,.6],paper:[0xd8d0bb,.35],leather:[0xa07a5a,.4],film:[0x9fb0ae,.3],white:[0xffffff,.5],brass:[0xf0c060,.8]};
/* which pieces turn to glass in the internal view */
const SEE=(part,mat,name)=>part==='case'||part==='lid'||part==='cover'||(part==='keyboard'&&(mat==='crackle'||name==='part_keyboard:nickel'))||(part==='lamps'&&mat==='zinc')||(part==='plugboard'&&(mat==='black'||mat==='ink'))||part==='spindle'||/^k_(stem|foot)$/.test(name)||name==='part_switches:bakelite'||
  (/^rotor|ukw|etw/.test(part)&&mat!=='brass'&&!/letters|_text/.test(name));

/* how each part travels when the machine is opened: [offset, lid-style turn, start, end] on the 0..1 opening */
const EXP={lid:[[0,9,-15],-.10,0,.12],cover:[[0,15.5,-7],0,.08,.24],rotor2:[[6.6,8.5,1],0,.22,.38],rotor1:[[1.6,8.5,1],0,.27,.43],rotor0:[[-3.4,8.5,1],0,.32,.48],ukw:[[-7.6,8.5,1],0,.37,.53],etw:[[11.2,8.5,1],0,.42,.58],
  pawls:[[0,3.2,-6.5],0,.54,.66],battery:[[13,2.5,3],0,.60,.72],lamps:[[0,5.2,1.5],0,.66,.79],keyboard:[[0,4.6,7.5],0,.75,.89],plugboard:[[0,0,12.5],0,.86,1]};
export const OPENING=[['lid','The lid swings back'],['cover','The metal cover lifts off'],['rotor2','The right rotor comes out'],['rotor1','The middle rotor comes out'],['rotor0','The left rotor comes out'],['ukw','The reflector comes out'],['etw','The entry wheel comes out'],['pawls','The stepping pawls'],['battery','The battery'],['lamps','The lamp panel lifts out'],['keyboard','The keyboard lifts out'],['plugboard','The plugboard slides forward']].map(([k,t])=>[k,t,EXP[k][2],EXP[k][3]]);
/* a rotor taken apart along its own axis */
const APART={notch:-2.2,alpha:-.9,letters:-.9,finger:.6,ratchet:1.8,coreL:-3.3,coreR:3.1,hub:0,plates:-4.4,pins:4.4};

export async function createMachine(canvas,onProgress){
  /* ---------- load ---------- */
  const buf=async(url,cb)=>{const r=await fetch(url);if(!r.ok)throw new Error(url+' '+r.status);if(!cb||!r.body)return r.blob();
    const rd=r.body.getReader(),ch=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;cb(n)}return new Blob(ch)};
  const model=buf('model.json',onProgress).then(b=>b.text()).then(JSON.parse);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
  const TEX={};const loadTex=async(n,srgb)=>{const t=await new THREE.TextureLoader().loadAsync(`tex/${n}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;TEX[n]=t};
  const[data]=await Promise.all([model,loadTex('oak',1),loadTex('oak_n'),loadTex('crackle_n'),loadTex('braid',1),loadTex('ao')]);
  TEX.braid.repeat.set(1,1);
  const bin=Uint8Array.from(atob(data.bin),c=>c.charCodeAt(0)).buffer;

  /* ---------- scene, light ---------- */
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,1,1,600),controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.dampingFactor=.09;controls.minDistance=9;controls.maxDistance=190;controls.maxPolarAngle=1.62;
  {const s=new THREE.Scene(),pm=new THREE.PMREMGenerator(renderer);s.background=new THREE.Color(.30,.30,.29);
   const add=(c,i,w,h,p)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:2}));m.position.set(...p);m.lookAt(0,0,0);s.add(m)};
   add(0xfff1de,7,34,26,[-30,42,18]);add(0xdfeaff,4,20,34,[44,20,14]);add(0xffffff,3.2,50,8,[0,20,-46]);add(0xffffff,1.6,60,12,[0,12,52]);add(0x6b5a48,1,160,160,[0,-22,0]);
   scene.environment=pm.fromScene(s,.025).texture;pm.dispose()}
  const sun=new THREE.DirectionalLight(0xfff0dc,2.6);sun.position.set(-34,58,30);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.radius=5;sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;
  Object.assign(sun.shadow.camera,{left:-46,right:46,top:46,bottom:-46,near:10,far:150});scene.add(sun);
  const floorM=new THREE.ShadowMaterial({opacity:.34}),floor=new THREE.Mesh(new THREE.PlaneGeometry(500,500),floorM);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;floor.position.y=-.02;scene.add(floor);
  /* soft contact shadow under the box */
  const blob=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.shadowColor='rgba(0,0,0,.62)';x.shadowBlur=30;x.shadowOffsetX=1000;x.fillRect(58-1000,52,140,152);const m=new THREE.Mesh(new THREE.PlaneGeometry(56,68),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(0,-.01,0);m.raycast=()=>{};scene.add(m);return m})();

  /* ---------- build parts ---------- */
  const root=new THREE.Group();scene.add(root);const node={};
  for(const n of data.nodes){const g=new THREE.Group();g.name=n.n;g.position.set(...n.t);node[n.n]=g}
  for(const n of data.nodes)(n.p&&node[n.p]||root).add(node[n.n]);
  root.remove(node.tpl_plug);
  const partOf=o=>{for(;o;o=o.parent){const m=/^part_(\w+)$/.exec(o.name||'');if(m){if(m[1]==='flap')return'case';if(m[1]==='switches')return'keyboard';return m[1]}}return''};
  const parts={};for(const k of['case','lid','cover','keyboard','lamps','plugboard','battery','ukw','rotor0','rotor1','rotor2','etw','spindle','pawls']){const g=node['part_'+k];parts[k]={g,home:g.position.clone(),off:V(0,0,0),e:0}}
  const units=[];                                   // every drawable piece, with a solid and a glass version
  const ghostMat=(c,s)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:new THREE.Color(c)},o:{value:0},s:{value:s}},
    vertexShader:`varying vec3 n,v;void main(){vec4 p=vec4(position,1.);vec3 q=normal;
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      #endif
      p=modelViewMatrix*p;n=normalMatrix*q;v=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform vec3 c;uniform float o,s;varying vec3 n,v;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(c,o*(.035+s*pow(f,2.6)));}`});
  /* solid parts dissolve through a dot pattern. Unlike changing `transparent`, this needs no new shader, so there is no pause */
  const DOTS='#include <clipping_planes_fragment>\nif(fade>0.){if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<fade)discard;}';
  function dissolve(sh){sh.uniforms.fade=this.userData.fade;sh.fragmentShader='uniform float fade;\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>',DOTS)}
  function material(name,ao){const[c,r,m,x={}]=LOOK[name]||LOOK.black,t=new THREE.MeshStandardMaterial({roughness:r,metalness:m});t.userData.fade={value:0};t.onBeforeCompile=dissolve;t.color.setRGB(...c,THREE.LinearSRGBColorSpace);
    if(x.map)t.map=TEX[x.map];if(x.normalMap){t.normalMap=TEX[x.normalMap];t.normalScale.set(x.ns,x.ns)}if(x.side)t.side=x.side;if(x.op){t.transparent=true;t.opacity=x.op;t.depthWrite=false}
    if(ao){t.aoMap=TEX.ao;t.aoMap.channel=1;t.aoMapIntensity=1}return t}
  function unit(mesh,matName,name){const part=partOf(mesh)||'',u={mesh,part,name,base:LOOK[matName]?.[3]?.op||1,g:0,gt:0,ghost:null,see:SEE(part,matName,name),mat:matName};
    const[gc,gs]=GHOST[matName]||[0xaab6b4,.5];
    if(u.see||mesh.isMesh){const gm=ghostMat(gc,gs);let q;if(mesh.isInstancedMesh){q=new THREE.InstancedMesh(mesh.geometry,gm,mesh.count);q.instanceMatrix=mesh.instanceMatrix;q.frustumCulled=false}else q=new THREE.Mesh(mesh.geometry,gm);
      q.visible=false;q.renderOrder=3;q.raycast=()=>{};mesh.add(q);if(mesh.isInstancedMesh)q.matrixAutoUpdate=true;u.ghost=q}
    mesh.userData.u=u;units.push(u);return u}
  const geo=m=>{const q=new Uint16Array(bin,m.P,m.v*3),p=new Float32Array(m.v*3);for(let i=0;i<p.length;i++)p[i]=q[i]/65535*m.sz[i%3]+m.lo[i%3];
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));const n8=new Int8Array(bin,m.N,m.v*4),n=new Float32Array(m.v*3);for(let i=0;i<m.v;i++)for(let k=0;k<3;k++)n[i*3+k]=n8[i*4+k]/127;g.setAttribute('normal',new THREE.BufferAttribute(n,3));
    if(m.u!=null){const s=new Uint16Array(bin,m.u,m.v*2),t=new Float32Array(m.v*2);for(let i=0;i<t.length;i++)t[i]=s[i]/65535*m.usz[i%2]+m.ulo[i%2];g.setAttribute('uv',new THREE.BufferAttribute(t,2))}
    if(m.a!=null)g.setAttribute('uv1',new THREE.BufferAttribute(new Uint16Array(bin,m.a,m.v*2),2,true));
    g.setIndex(new THREE.BufferAttribute(m.x32?new Uint32Array(bin,m.x,m.i):new Uint16Array(bin,m.x,m.i),1));return g};
  const inst={},keyGlyph=[],lampGlyph=[],rotorBits=[{},{},{}],plugBits=[];let sheetMesh=null;
  const CORE=['coreL','coreR','hub','plates','pins'];
  for(const m of data.meshes){const g=geo(m);let h;
    if(/^rotor_/.test(m.n)){const k=m.n.slice(6);for(let i=0;i<3;i++){const me=new THREE.Mesh(g,material(m.m));me.castShadow=me.receiveShadow=true;node[(CORE.includes(k)?'core':'spin')+i].add(me);unit(me,m.m,m.n);rotorBits[i][k]=me}continue}
    if(m.at){const me=new THREE.InstancedMesh(g,material(m.m),26);me.frustumCulled=false;const mx=new THREE.Matrix4();m.at.forEach((t,i)=>me.setMatrixAt(i,mx.makeTranslation(...t)));me.userData.at=m.at;me.castShadow=!/film|b_|face/.test(m.n);me.receiveShadow=true;node[m.p].add(me);unit(me,m.m,m.n);inst[m.n]=me;continue}
    if(m.p==='tpl_plug'){plugBits.push([g,m.m]);continue}
    const me=new THREE.Mesh(g,material(m.m,m.a!=null));if(m.t)me.position.set(...m.t);me.castShadow=!/glyph|glass|text|sheet/.test(m.n);me.receiveShadow=true;node[m.p].add(me);const u=unit(me,m.m,m.n);
    if(h=/^k_glyph_(\w)/.exec(m.n)){const c=A.indexOf(h[1]);keyGlyph[c]=me;me.userData.y=m.t[1];me.userData.letter=c}
    if(h=/^l_glyph_(\w)/.exec(m.n)){lampGlyph[A.indexOf(h[1])]=me;me.userData.lamp=1}
    if(m.n==='lid_sheet')sheetMesh=me}
  for(const u of units)if(u.see===undefined)u.see=false;
  const rot=[0,1,2].map(i=>({spin:node['spin'+i],core:node['core'+i],a:0,t:0,ring:0,ringT:0,wires:null,bits:rotorBits[i]}));
  node.part_lid.rotation.x=-1.815;parts.lid.rx=-1.815;

  /* key sheet pinned inside the lid */
  const sheetC=document.createElement('canvas');sheetC.width=1000;sheetC.height=910;const sheetT=new THREE.CanvasTexture(sheetC);sheetT.colorSpace=THREE.SRGBColorSpace;sheetT.anisotropy=8;
  {const g=sheetMesh.geometry,p=g.attributes.position;g.computeBoundingBox();const b=g.boundingBox,uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){uv[i*2]=(p.getX(i)-b.min.x)/(b.max.x-b.min.x);uv[i*2+1]=(p.getZ(i)-b.min.z)/(b.max.z-b.min.z)}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));sheetMesh.material.map=sheetT;sheetMesh.material.needsUpdate=true}
  function drawSheet(rows){const x=sheetC.getContext('2d'),F='"Sofia Sans Semi Condensed","Arial Narrow",sans-serif';x.fillStyle='#e9dfc6';x.fillRect(0,0,1000,910);x.strokeStyle='#2a251c';x.lineWidth=5;x.strokeRect(26,26,948,858);x.fillStyle='#201c15';x.textAlign='left';x.font=`800 78px ${F}`;x.fillText('Tagesschlüssel',62,122);x.font=`500 38px ${F}`;x.fillText('Key sheet for today',62,176);
    rows.forEach(([de,en,v],i)=>{const y=280+i*122;x.lineWidth=2.5;x.beginPath();x.moveTo(26,y-66);x.lineTo(974,y-66);x.stroke();x.fillStyle='#201c15';x.textAlign='left';x.font=`700 42px ${F}`;x.fillText(en,62,y-8);x.fillStyle='#6b6049';x.font=`500 31px ${F}`;x.fillText(de,62,y+30);x.fillStyle='#9d2016';x.textAlign='right';x.font=`800 ${v.length>24?34:v.length>14?46:62}px ${F}`;x.fillText(v,944,y+12)});sheetT.needsUpdate=true;wake()}

  /* ---------- wires ---------- */
  function tubeMesh(curves,r,seg,mat,rad=5){let vN=0;const P=[],N=[],U=[],I=[];
    for(const c of curves){const g=new THREE.TubeGeometry(c,seg,r,rad,false),p=g.attributes.position.array,n=g.attributes.normal.array,u=g.attributes.uv.array,ix=g.index.array;for(const q of p)P.push(q);for(const q of n)N.push(q);for(const q of u)U.push(q);for(const q of ix)I.push(q+vN);vN+=p.length/3;g.dispose()}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return new THREE.Mesh(g,mat)}
  const curve=pts=>new THREE.CatmullRomCurve3(pts,false,'centripetal');
  /* one wire inside a rotor, in the rotor core's own space: from pin a (right face) to plate b (left face) */
  function rotorWire(a,b){let d=mod(b-a);if(d>13)d-=26;const pts=[];for(let i=0;i<=16;i++){const t=i/16,s=smooth(.08,.92,t),j=a+d*s,r=RC-Math.sin(Math.PI*t)*(.35+Math.abs(d)/13*1.15);pts.push(onCircle(j,1.12-2.44*t,r))}return curve(pts)}
  function ukwWire(a,b,k){const deep=-.55-(k%5)*.24,pts=[onCircle(a,-.1)];let d=mod(b-a);if(d>13)d-=26;for(let i=0;i<=14;i++){const t=i/14;pts.push(onCircle(a+d*smooth(0,1,t),deep,RC-Math.sin(Math.PI*t)*(.3+Math.abs(d)/13*1.5)))}pts.push(onCircle(b,-.1));return curve(pts)}
  const wireMat=()=>{const m=new THREE.MeshStandardMaterial({color:0xc9753c,roughness:.42,metalness:.55,transparent:true,opacity:0,emissive:0x6b3214,emissiveIntensity:.35});return m};
  const wires=[];const setWire=(m,part)=>{m.visible=false;m.raycast=()=>{};wires.push({m,part,o:0});return m};
  let ukwWires=null,setup=null,harness=null;
  const drop=m=>{if(!m)return;m.parent?.remove(m);m.geometry.dispose();m.material.dispose();const i=wires.findIndex(w=>w.m===m);if(i>=0)wires.splice(i,1)};
  const hash=i=>{const s=Math.sin(i*127.1+3.7)*43758.5;return s-Math.floor(s)};
  /* fixed wiring harness: key switch -> plugboard, plugboard -> entry wheel, key switch -> lamp */
  const SPREAD={ukw:-3.7,rotor0:-2.4,rotor1:-.9,rotor2:.6,etw:2.1};
  const sock=(l,up)=>V(COL[l].x,PLUGY[COL[l].j]+(up?.35:-.55),14.55),sw=l=>V(COL[l].x,6.1,KEYZ[COL[l].j]+.35),lug=l=>onCircle(l,0).add(V(2.9+SPREAD.etw+1.66,AY,AZ)),lampAt=l=>V(COL[l].x,7.25,LAMPZ[COL[l].j]);
  const H2=l=>{const a=sw(l),b=sock(l,0);return[a,V(a.x+.12,5.5,a.z+.25),V(a.x+.2,(5.2+b.y)/2,(a.z+14.2)/2),V(b.x+.06,b.y,14.05),b]};
  const H3=l=>{const a=sock(l,1),q=hash(l)*6.28,r=.25+.45*hash(l+40),b=lug(l),ox=Math.cos(q)*r,oy=Math.sin(q)*r;return[a,V(a.x-.1,a.y,14),V(a.x*.7+1.4,a.y*.45+.9,12.9),V(4.6+ox+a.x*.12,1.8+oy*.8,9),V(5.6+ox,1.75+oy*.8,1),V(6.0+ox*.8,2.4+oy,-3.6),V(b.x+.75,(b.y+3)/2+.6,(b.z-5)/2),V(b.x+.35,b.y,b.z),b]};
  const H4=l=>{const a=sw(l),b=lampAt(l),o=hash(l+9)*.5;return[a,V(a.x-.14,5.4,a.z-.5),V(a.x-.2+o*.3,4.7+o,(a.z+b.z)/2),V(b.x-.05,6,b.z+.2),b]};
  const BATP=V(8.2,8.9,-9.65),BATM=V(11,8.4,-9.65);
  const busIn=l=>{const a=sw(l);return[BATP,V(9.3,9.3,-6),V(12.7,8.6,0),V(12.75,6.6,a.z-1.2),V(12.3,6.62,a.z),V((12.3+a.x)/2,6.62,a.z),V(a.x,6.62,a.z)]};
  const busOut=l=>{const b=lampAt(l);return[V(b.x,8.2,b.z),V(b.x+.4,7.75,b.z+.3),V((b.x+12.4)/2,7.72,b.z+.3),V(12.5,7.7,b.z-.5),V(12.6,8.3,-5),BATM]};
  function buildHarness(){harness=setWire(tubeMesh([...Array(26).keys()].flatMap(l=>[curve(H2(l)),curve(H3(l)),curve(H4(l))]),.042,26,wireMat(),4),'harness');root.add(harness)}
  buildHarness();

  /* plugs and cables */
  const cables=new Map(),plugRoot=node.part_plugboard,PZ=node.part_plugboard.position.z;
  const plugMats=plugBits.map(([,m])=>material(m)),cableMat=()=>{const m=material('rubber');m.map=TEX.braid.clone();m.map.repeat.set(26,1);m.map.needsUpdate=true;return m};
  function cableCurve(a,b,i){const pa=V(COL[a].x,PLUGY[COL[a].j]-1.5,1.05),pb=V(COL[b].x,PLUGY[COL[b].j]-1.5,1.05),sp=Math.abs(pa.x-pb.x),mid=V((pa.x+pb.x)/2,1.28+(i%4)*.3,3.6+(i%5)*.5+sp*.13);
    const dn=p=>[p,V(p.x,Math.max(1.4,p.y-.7),1.25),V(p.x+(mid.x-p.x)*.10,Math.max(1.32,p.y-1.9),1.9+(i%3)*.2)];return curve([...dn(pa),mid,...dn(pb).reverse()])}
  function setPlugs(pairs){const want=new Set(pairs.map(p=>p.join('-')));
    for(const[k,c]of cables)if(!want.has(k)){c.tt=0;c.dead=true}
    pairs.forEach(([a,b],i)=>{const k=a+'-'+b,old=cables.get(k);if(old){old.tt=1;old.dead=false;return}
      const g=new THREE.Group();for(const l of[a,b]){const p=new THREE.Group();p.position.set(COL[l].x,PLUGY[COL[l].j],0);plugBits.forEach(([ge,mt],q)=>{const me=new THREE.Mesh(ge,material(mt));me.castShadow=me.receiveShadow=true;p.add(me);unit(me,mt,'plug').part='plugboard'});g.add(p)}
      const cv=cableCurve(a,b,i),t=new THREE.Mesh(new THREE.TubeGeometry(cv,60,.19,8),cableMat());t.castShadow=t.receiveShadow=true;g.add(t);unit(t,'rubber','cable').part='plugboard';plugRoot.add(g);cables.set(k,{g,cv,t:REDUCED?1:0,tt:1,a,b})});wake()}
  const cableOf=l=>{for(const c of cables.values())if(!c.dead&&(c.a===l||c.b===l))return c;return null};

  function setRotors(cf){setup=cf;
    rot.forEach((r,i)=>{const o=cf.order[i];if(r.o!==o){drop(r.wires);r.wires=setWire(tubeMesh(W[o].f.map((b,a)=>rotorWire(a,b)),.05,18,wireMat(),5),'rotor'+i);r.core.add(r.wires);r.o=o;r.bits.notch.rotation.x=-(W[o].n+8)*D}
      r.ringT=cf.ring[i]*D});
    if(ukwWires?.o!==cf.refl){drop(ukwWires);let k=0;const cs=[];RF[cf.refl].forEach((b,a)=>{if(a<b)cs.push(ukwWire(a,b,k++))});ukwWires=setWire(tubeMesh(cs,.05,26,wireMat(),5),'ukw');ukwWires.o=cf.refl;parts.ukw.g.add(ukwWires)}wake()}
  function setPositions(p,snap){rot.forEach((r,i)=>{const b=p[i]*D;r.t=b+2*Math.PI*Math.round((r.a-b)/(2*Math.PI));if(snap||REDUCED)r.a=r.t});wake()}

  /* ---------- keys, lamps, pawls ---------- */
  const keyDown=new Float32Array(26),keyT=new Float32Array(26),mx=new THREE.Matrix4();let pawl=null;
  function pressKey(c,hold=.16){keyT[c]=1;clearTimeout(pressKey[c]);pressKey[c]=setTimeout(()=>{keyT[c]=0;wake()},hold*1000);wake()}
  function stepAnim(info,dur){pawl={t:0,dur:REDUCED?.01:dur,mv:info.mv};wake()}
  const radial=(st)=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);st.forEach(([o,k])=>g.addColorStop(o,k));x.fillStyle=g;x.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t};
  const litDisc=new THREE.Mesh(new THREE.CircleGeometry(.93,40),new THREE.MeshBasicMaterial({map:radial([[0,'#fffbe6'],[.55,'#ffdf70'],[1,'#f5a91a']]),toneMapped:false}));litDisc.rotation.x=-Math.PI/2;litDisc.visible=false;litDisc.raycast=()=>{};
  const glowT=radial([[0,'rgba(255,216,120,.95)'],[.28,'rgba(255,190,70,.42)'],[1,'rgba(255,160,30,0)']]);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,transparent:true,toneMapped:false}));halo.scale.set(7.5,7.5,1);halo.visible=false;halo.renderOrder=20;halo.raycast=()=>{};scene.add(halo);
  const lampL=new THREE.PointLight(0xffc04a,0,22,1.7);scene.add(lampL);
  const inkLit=new THREE.MeshBasicMaterial({color:0x2b1700}),bulbLit=new THREE.Mesh(inst.b_fil.geometry,new THREE.MeshBasicMaterial({color:0xfff2c0,toneMapped:false}));bulbLit.scale.setScalar(2.2);bulbLit.visible=false;bulbLit.raycast=()=>{};node.part_lamps.add(bulbLit);
  let lit=-1,litMat=null;
  function light(c){if(lit>=0){lampGlyph[lit].material=litMat;lampGlyph[lit].userData.u.mesh=lampGlyph[lit]}lit=c;const on=c>=0;litDisc.visible=halo.visible=bulbLit.visible=on;lampL.intensity=on?150:0;
    if(on){const g=lampGlyph[c];litMat=g.material;g.material=inkLit;g.parent.add(litDisc);litDisc.position.copy(g.position);litDisc.position.y+=.006;const t=inst.b_fil.userData.at[c];bulbLit.position.set(t[0],t[1]-1.2,t[2])}wake()}

  /* ---------- the current ---------- */
  const curMat=(col,glow)=>new THREE.ShaderMaterial({transparent:true,depthWrite:!glow,blending:glow?THREE.AdditiveBlending:THREE.NormalBlending,uniforms:{c:{value:new THREE.Color(col)},p:{value:0},t:{value:0},L:{value:1},k:{value:1}},
    vertexShader:`varying float u;varying vec3 n,v;void main(){u=uv.x;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader:glow?`uniform vec3 c;uniform float p,k;varying float u;varying vec3 n,v;void main(){if(u>p)discard;float d=max(0.,dot(normalize(n),normalize(v)));gl_FragColor=vec4(c,.34*k*d*d*d);}`
      :`uniform vec3 c;uniform float p,t,L,k;varying float u;varying vec3 n,v;void main(){if(u>p)discard;float w=fract(u*L/2.2-t*1.5);float b=smoothstep(.0,.45,w)*smoothstep(1.,.62,w);float h=smoothstep(.9/L,0.,p-u);vec3 q=mix(c*.80,vec3(1.,.98,.9),clamp(b*.55+h,0.,1.));gl_FragColor=vec4(q,k);}`});
  const curG=new THREE.Group();curG.visible=true;scene.add(curG);let segs=[],curRec=null;
  const headS=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT,blending:THREE.AdditiveBlending,depthTest:false,depthWrite:false,transparent:true,toneMapped:false}));headS.scale.set(2.6,2.6,1);headS.visible=false;headS.renderOrder=21;headS.raycast=()=>{};scene.add(headS);
  function clearCurrent(){for(const s of segs)for(const m of s.ms){curG.remove(m);m.geometry.dispose();m.material.dispose()}segs=[];curRec=null;headS.visible=false;wake()}
  /* rotor contact in the page's own space, with the rotors where they will stand after the step */
  function buildCurrent(rec,sender){clearCurrent();curRec=rec;const cf=rec.cf,sh=i=>rec.after[i]-cf.ring[i],X=[-5,-1.9,1.2],off=k=>SPREAD[k];
    const inRotor=(i,c)=>{const M=new THREE.Matrix4().makeRotationX(sh(i)*D).setPosition(X[i]+off('rotor'+i),AY,AZ);return c.getPoints(24).map(p=>p.applyMatrix4(M))};
    const at=(k,x,a)=>onCircle(a,x).add(V(off(k)+(k==='ukw'?-6.7:2.9),AY,AZ)),s=rec.st,y=rec.out,xo=s[10].in,push=(...a)=>a;
    const plugWay=(from,to,back)=>{const c=from!==to&&cableOf(from);if(!c)return[sock(from,back),V(COL[from].x,PLUGY[COL[from].j]+(back?.35:-.55),15.15),V(COL[from].x,PLUGY[COL[from].j]+(back?-.55:.35),15.15),sock(from,!back)];
      let q=c.cv.getPoints(46).map(p=>p.add(V(0,0,PZ)));if(c.b===from)q.reverse();return[sock(from,back),V(COL[from].x,PLUGY[COL[from].j]-.3,16.2),...q,V(COL[to].x,PLUGY[COL[to].j]-.3,16.2),sock(to,!back)]};
    const rw=(i,a,b)=>{const j=mod(a+sh(i)),k=mod(b+sh(i));return[j,k]};
    const join=(i,dir)=>null;
    const paths=[null];
    paths.push([...busIn(rec.c),...curve(H2(rec.c)).getPoints(20)]);
    paths.push(plugWay(rec.c,s[0].out,0));
    paths.push([...curve(H3(s[1].in)).getPoints(50),at('etw',.0,s[1].in)]);
    for(const q of[2,3,4]){const i=s[q].i,[j,k]=rw(i,s[q].in,s[q].out),pts=inRotor(i,rotorWire(j,k)),a=onCircle(s[q].in,X[i]+off('rotor'+i)+1.65).add(V(0,AY,AZ));paths.push([a,...pts])}
    {const a=s[5].in,b=s[5].out,k=0,lo=Math.min(a,b),n=RF[cf.refl].slice(0,lo+1).filter((v,q)=>q<v).length-1;let p=ukwWire(lo,Math.max(a,b),n).getPoints(40);if(a!==lo)p.reverse();paths.push(p.map(v=>v.add(V(off('ukw')-6.7,AY,AZ))))}
    for(const q of[6,7,8]){const i=s[q].i,[k,j]=rw(i,s[q].in,s[q].out),pts=inRotor(i,rotorWire(j,k)).reverse(),e=onCircle(s[q].out,X[i]+off('rotor'+i)+1.65).add(V(0,AY,AZ));paths.push([onCircle(s[q].in,X[i]+off('rotor'+i)-1.45).add(V(0,AY,AZ)),...pts,e])}
    paths.push([at('etw',0,s[9].in),...curve(H3(s[9].in)).getPoints(50).reverse()]);
    paths.push(plugWay(xo,y,1));
    paths.push([...curve(H2(y)).getPoints(20).reverse(),...curve(H4(y)).getPoints(20),V(lampAt(y).x,8.4,lampAt(y).z),...busOut(y)]);
    /* close the small gaps between neighbours so the route reads as one unbroken line */
    for(let i=2;i<paths.length;i++){const a=paths[i-1],e=a[a.length-1];if(paths[i][0].distanceTo(e)>.02)paths[i].unshift(e.clone())}
    segs=paths.map((pts,i)=>{if(!pts)return{ms:[]};const q=[pts[0]];for(const p of pts)if(p.distanceTo(q[q.length-1])>.03)q.push(p);const c=new THREE.CatmullRomCurve3(q,false,'centripetal'),L=c.getLength(),n=clamp(Math.ceil(L*3.2),14,260),col=i<=7?AMBER:BLUE;
      const a=new THREE.Mesh(new THREE.TubeGeometry(c,n,.115,7),curMat(col,0)),b=new THREE.Mesh(new THREE.TubeGeometry(c,n,.42,8),curMat(col,1));a.renderOrder=8;b.renderOrder=9;for(const m of[a,b]){m.material.uniforms.L.value=L;m.visible=false;m.raycast=()=>{};curG.add(m)}return{ms:[a,b],c,L,col}});wake()}
  /* show stages 0..k-1 complete and stage k filled to t */
  function setCurrent(k,t){segs.forEach((s,i)=>{const p=i<k?1:i===k?t:0;for(const m of s.ms){m.visible=p>0;m.material.uniforms.p.value=p*1.0001}s.p=p});
    const s=segs[k];headS.visible=!!(s&&s.c&&t>0&&t<1);if(headS.visible){headS.position.copy(s.c.getPointAt(clamp(t)));headS.material.color.set(s.col===AMBER?0xffffff:0x9fdcff)}wake()}
  const colX=c=>COL[c].x;
  const headAt=(k,t)=>segs[k]?.c?segs[k].c.getPointAt(clamp(t)):null;

  /* ---------- views ---------- */
  let mode='closed',open=0,openT=0,openSp=0,spread=0,glass=0,sel=null,apart=0,apartT=0,inside=false,override={},night=0,nightT=0;
  const SHOT={closed:[[0,11,-1],[-17,54,66]],open:[[0,13.5,2],[-38,58,96]],internal:[[.6,5.2,1.2],[9,45,36]],step:[[-1.6,6,-7.6],[13,22,20]],front:[[0,4.8,9],[-3,30,41]],entry:[[2.5,5,2],[26,27,33]],rotors:[[-1.7,6.1,-8.2],[5.5,27.5,11.5]],fit:[[-1,12,-7],[13,37,38]],lamp:[[1,7,2],[8,41,33]],rings:[[-1.9,8,-8],[4,29,12]],plugs:[[0,5,14],[-4,13,43]],keys:[[.4,9,2],[-6,42,34]],windows:[[-1.7,9.6,-6.5],[-1.7,31,7]],sheet:[[0,26,-19],[0,34,34]]};
  let fly=null,userCam=false,away=0;
  const fit=()=>Math.max(1,1.32/camera.aspect);
  function shot(n,d=1.1,dx=0){const s=SHOT[n];if(!s)return;const t=V(...s[0]).add(V(dx,0,0)),p=V(...s[1]).add(V(dx*.8,0,0)).sub(t).multiplyScalar(n==='closed'||n==='open'||n==='internal'?fit():Math.max(1,1.15/camera.aspect)).add(t);goto(p,t,d)}
  function goto(p,t,d=1.1){userCam=false;if(REDUCED||!d){camera.position.copy(p);controls.target.copy(t);fly=null}else fly={p0:camera.position.clone(),t0:controls.target.clone(),p,t,k:0,d};wake()}
  controls.addEventListener('start',()=>{fly=null;userCam=true;wake()});controls.addEventListener('change',()=>wake());
  function setMode(m){mode=m;if(m!=='open'){openT=0;sel=null;apartT=0;inside=false}openSp=1/(REDUCED?.01:m==='open'?9:1.3);if(m==='open')openT=1;nightT=m==='internal'?1:0;override={};retarget();shot(m==='closed'?'closed':m,1.3)}
  function setOpen(v){openT=v;openSp=8;wake()}
  const target=u=>{if(sel){if(u.part!==sel)return[1,.30];if(inside&&u.see)return[1,1];return[0,1]}if(mode==='internal'&&u.see)return[1,u.part==='lid'?.35:u.part==='case'?.7:1];return[0,1]};
  function retarget(){for(const u of units){const[g,s]=target(u);u.gt=g;u.gs=s}for(const w of wires)w.t=(mode==='internal'&&!sel)||(sel===w.part&&(inside||apartT>0))?1:0;wake()}
  const box=new THREE.Box3(),sph=new THREE.Sphere();
  function partCentre(k){const p=parts[k];const save=p.g.position.clone(),e=EXP[k];p.g.position.copy(p.home);if(e&&mode==='open')p.g.position.add(V(...e[0]));p.g.updateMatrixWorld(true);box.makeEmpty();for(const u of units)if(u.part===k&&u.name!=='cable'){if(u.mesh.isInstancedMesh){u.mesh.computeBoundingBox();const b=u.mesh.boundingBox.clone().applyMatrix4(u.mesh.matrixWorld);box.union(b)}else box.expandByObject(u.mesh)}
    box.getBoundingSphere(sph);p.g.position.copy(save);p.g.updateMatrixWorld(true);return sph.clone()}
  const VIEWDIR={plugboard:[-.25,.35,1],battery:[-.3,.5,1],lid:[0,.25,1],rotor0:[.8,.42,.85],rotor1:[.8,.42,.85],rotor2:[.8,.42,.85],ukw:[.9,.35,.8],etw:[-.8,.35,.9],pawls:[.5,.4,-1],spindle:[.3,.7,1]};
  function select(k){sel=k;apartT=0;apart=0;inside=false;if(k&&mode==='open'){openT=1}retarget();if(!k){shot(mode==='closed'?'closed':mode);return}
    const s=partCentre(k),d=V(...(VIEWDIR[k]||[-.35,.95,1])).normalize(),r=Math.max(2.4,s.radius);goto(s.center.clone().add(d.multiplyScalar(r/Math.sin(camera.fov*Math.PI/360)*1.02*Math.max(1,1/camera.aspect))),s.center.clone())}
  function setApart(v){apartT=v;retarget();if(sel){const s=partCentre(sel),d=V(.62,.42,1).normalize(),r=s.radius*(1+v*.2);goto(s.center.clone().add(d.multiplyScalar(r/Math.sin(camera.fov*Math.PI/360)*Math.max(1,1/camera.aspect))),s.center.clone(),.9)}}
  function setInside(v){inside=v;retarget()}
  /* let a lesson step move single parts, for example lift only the cover */
  function lift(o){override=o||{};wake()}

  /* ---------- picking ---------- */
  const ray=new THREE.Raycaster(),mv=new THREE.Vector2();
  function pick(e){const b=canvas.getBoundingClientRect();mv.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(mv,camera);const hits=ray.intersectObject(root,true);
    for(const h of hits){const o=h.object,u=o.userData.u;if(!u)continue;const l=o.userData.letter??(/^k_/.test(u.name)?h.instanceId:undefined);if(l!=null&&mode!=='open')return{letter:l,part:u.part};
      if(mode==='internal')continue;if(sel&&u.part!==sel&&u.part==='case')continue;const r=/^rotor(\d)/.exec(u.part);return{part:u.part,rotor:r?+r[1]:null}}return null}

  /* ---------- labels ---------- */
  const TAG={lid:[0,2,33],cover:[0,.7,8],keyboard:[-12.4,12.4,8.2],lamps:[-12.4,9.4,1.7],plugboard:[-12.4,8.8,.6],battery:[9.6,9.2,-10],pawls:[-1,3.6,0],case:[14.3,8,4],spindle:[-9,4,0]},tag=V(0,0,0);
  function labelAt(k){if(!parts[k])return null;const t=TAG[k];if(t)tag.set(...t);else tag.set(k==='ukw'?-1:k==='etw'?.7:-.2,5.4,0);parts[k].g.localToWorld(tag);return project(tag)}
  /* label points for a rotor that has been taken apart */
  const bitX={};for(const k in rotorBits[0]){const g=rotorBits[0][k].geometry;g.computeBoundingBox();bitX[k]=[(g.boundingBox.min.x+g.boundingBox.max.x)/2,Math.min(4.9,g.boundingBox.max.y)]}
  function bitAt(i,k){tag.set(bitX[k][0]+APART[k]*apart,bitX[k][1]+.25,0);parts['rotor'+i].g.localToWorld(tag);return project(tag)}
  function project(p){const q=p.clone().project(camera);return{x:(q.x+1)/2*canvas.clientWidth,y:(1-q.y)/2*canvas.clientHeight,ok:q.z<1}}

  /* ---------- frame loop ---------- */
  let last=0,hot=0,tick=null,slow=0,frames=0;
  function wake(ms=700){hot=Math.max(hot,performance.now()+ms)}
  const to=(v,t,r,dt)=>{const n=v+(t-v)*(1-Math.exp(-r*dt));return Math.abs(t-n)<.0008?t:n};
  function update(dt){
    if(open!==openT){const s=openSp*dt*(openT<open&&mode==='open'?1:1);open=open<openT?Math.min(openT,open+s):Math.max(openT,open-s);wake()}
    spread=to(spread,mode==='internal'?1:0,5,dt);night=to(night,nightT,4,dt);apart=to(apart,apartT,5,dt);
    if(spread>0&&spread<1||night>0&&night<1||apart!==apartT)wake();
    for(const k in parts){const p=parts[k],e=EXP[k];if(!e)continue;const want=override[k]!=null?override[k]:ease(clamp((open-e[2])/(e[3]-e[2])));p.e=override[k]!=null||p.ov?to(p.e,want,4.5,dt):want;p.ov=override[k]!=null||Math.abs(p.e-want)>.001;if(p.ov)wake();
      p.g.position.set(p.home.x+e[0][0]*p.e+(SPREAD[k]||0)*spread,p.home.y+e[0][1]*p.e,p.home.z+e[0][2]*p.e);if(p.rx!=null)p.g.rotation.x=p.rx+e[1]*p.e}
    rot.forEach((r,i)=>{if(r.a!==r.t||r.ring!==r.ringT)wake();r.a=to(r.a,r.t,r.slow?4.2:13,dt);r.ring=to(r.ring,r.ringT,3,dt);r.spin.rotation.x=r.a;r.core.rotation.x=-r.ring;
      const x=sel==='rotor'+i?apart:0;for(const k in APART)r.bits[k].position.x=APART[k]*x;if(r.wires){r.wires.scale.x=1+x*3.55;r.wires.position.x=.13*x}});
    let kd=false;for(let c=0;c<26;c++){if(keyDown[c]!==keyT[c]){keyDown[c]=to(keyDown[c],keyT[c],keyT[c]?30:12,dt);kd=true;for(const n of['k_cap','k_rim','k_face','k_stem','k_foot']){const m=inst[n],t=m.userData.at[c];m.setMatrixAt(c,mx.makeTranslation(t[0],t[1]-.55*keyDown[c],t[2]));m.instanceMatrix.needsUpdate=true}keyGlyph[c].position.y=keyGlyph[c].userData.y-.55*keyDown[c]}}if(kd)wake();
    if(pawl){pawl.t+=dt/pawl.dur;const q=Math.min(1,pawl.t),up=smooth(0,.55,q)*(1-smooth(.62,1,q));for(let i=0;i<3;i++){const g=node['pawl'+i];g.position.y=up*1.0;g.rotation.x=pawl.mv[i]?0:-.10*up}if(q>=1)pawl=null;wake()}
    for(const u of units){if(u.g!==u.gt||u.s!==u.gs){u.g=to(u.g,u.gt,7,dt);u.s=to(u.s??1,u.gs??1,7,dt);const m=u.mesh.material;if(m!==inkLit){if(m.userData.fade)m.userData.fade.value=u.g;m.visible=u.g<.995}u.mesh.castShadow=u.shadow??(u.shadow=u.mesh.castShadow);if(u.g>.5)u.mesh.castShadow=false;
        if(u.ghost){u.ghost.visible=u.g>.01;u.ghost.material.uniforms.o.value=u.g*u.s}wake()}}
    for(const w of wires){w.o=to(w.o,w.t||0,6,dt);w.m.visible=w.o>.01;w.m.material.opacity=w.o*(w.part==='harness'?.34:.92)*(curRec&&mode==='internal'&&w.part!=='harness'?.5:1);if(w.o!==(w.t||0))wake()}
    for(const[k,c]of cables){c.t=to(c.t,c.tt,7,dt);c.g.position.z=(1-c.t)*7;c.g.visible=c.t>.02;if(c.t!==c.tt)wake();if(c.dead&&c.t<.03){plugRoot.remove(c.g);c.g.traverse(o=>{const i=units.findIndex(u=>u.mesh===o);if(i>=0)units.splice(i,1)});cables.delete(k)}}
    const shut=1-Math.max(parts.cover.e,night);  // the rotor bay is dark while the cover is on
    scene.environmentIntensity=.62-.36*night;sun.intensity=3.5-2.9*night;floorM.opacity=.26-.14*night;away=to(away,sel?1:0,6,dt);if(away>0&&away<1)wake();blob.material.opacity=(1-.35*night)*(1-away);floorM.opacity*=1-away;
    for(const u of units){if(u.mesh.material.aoMap)u.mesh.material.aoMapIntensity=1-.62*Math.max(Math.min(1,open*1.6),night);else if(/^(rotor|ukw|etw|spindle|pawls|battery|lamps)/.test(u.part))u.mesh.material.envMapIntensity=1-.72*shut}
    if(lit>=0){lampGlyph[lit].getWorldPosition(halo.position);halo.position.y+=.4;lampL.position.copy(halo.position);lampL.position.y+=1.1}
    if(fly){fly.k=Math.min(1,fly.k+dt/fly.d);const e=ease(fly.k);camera.position.lerpVectors(fly.p0,fly.p,e);controls.target.lerpVectors(fly.t0,fly.t,e);if(fly.k>=1)fly=null;wake()}
    const t=performance.now()/1000;let live=false;for(const s of segs)for(const m of s.ms)if(m.visible){m.material.uniforms.t.value=t%1000;live=true}if(live&&!REDUCED)wake(200);
    controls.update()}
  /* shadows cost more than everything else, so redraw them only when a part has moved, at most every third frame */
  let sig=0,stale=true,turn=0;
  function shadows(force){let q=open*3+spread*5+apart*7+cables.size;for(const k in parts)q+=parts[k].e*(k.length+1);for(const r of rot)q+=r.a*11+r.ring*13;for(let i=0;i<26;i++)q+=keyDown[i]*(i+17);for(const c of cables.values())q+=c.t*19;for(const u of units)if(u.mesh.castShadow)q+=.37;
    if(q!==sig){sig=q;stale=true}if(stale){wake(120);if(force||++turn%3===0){renderer.shadowMap.needsUpdate=true;stale=false}}}
  function frame(now){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000||.016);last=now;if(tick)tick(dt);if(now>hot)return;
    update(dt);shadows();renderer.render(scene,camera);api.onframe?.();
    /* older laptops: drop resolution once if frames are consistently slow */
    if(dt>.034)slow++;if(++frames===90){if(slow>55&&renderer.getPixelRatio()>1){renderer.setPixelRatio(1);resize()}else if(slow>70&&sun.shadow.mapSize.x>1024){sun.shadow.mapSize.set(1024,1024);sun.shadow.map?.dispose();sun.shadow.map=null;stale=true}frames=slow=0}}
  function resize(){const w=canvas.parentElement.clientWidth,h=canvas.parentElement.clientHeight;if(!w||!h)return;const a=camera.aspect;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(Math.abs(a-camera.aspect)>.02&&!userCam&&!fly)api.reframe?.();wake()}
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  const api={colX,parts,setRotors,setPositions,setPlugs,drawSheet,pressKey,stepAnim,light,buildCurrent,setCurrent,clearCurrent,headAt,setMode,setOpen,select,setApart,setInside,lift,shot,pick,labelAt,bitAt,project,wake,resize,
    slowRotors:v=>rot.forEach(r=>r.slow=v),spinTo:p=>{rot.forEach((r,i)=>{r.t=p[i]*D+2*Math.PI*Math.ceil((r.a-p[i]*D)/(2*Math.PI)+.4)});wake(3000)},
    get opened(){return open},get userCam(){return userCam},set tick(f){tick=f},steps:n=>{for(let i=0;i<n;i++){if(tick)tick(.033);update(.033)}shadows(true);renderer.render(scene,camera);api.onframe?.()},info:()=>({...renderer.info.render,programs:renderer.info.programs.length})};
  const ro=new ResizeObserver(resize);ro.observe(canvas.parentElement);resize();retarget();shot('closed',0);
  /* build every shader now, in the background where the browser can, so that no view change has to wait for one */
  api.start=async()=>{update(.016);const rec=window.Enigma.encode('A',[0,0,0],setup)[0];buildCurrent(rec);if(renderer.compileAsync)await Promise.race([renderer.compileAsync(scene,camera),new Promise(r=>setTimeout(r,20000))]);clearCurrent();shadows(true);renderer.render(scene,camera);requestAnimationFrame(frame)};
  return api}
