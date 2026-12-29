/* Page logic: typing, settings, the Open and Internal views, and the wiring diagram.
   The lesson is in lesson.js, the experiments below the machine are in weight.js, the 3D model is in machine.js. */
import {startLesson} from './lesson.js';
import {weight} from './weight.js';
const E=window.Enigma,{A,ix,mod}=E,$=id=>document.getElementById(id),el=(h)=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstChild};
const lab=$('lab'),ABC=[...A],LT=a=>a.map(i=>A[i]).join(' '),SIDE=['left','middle','right'];
const groups=s=>(s.match(/.{1,5}/g)||[]).join(' ');

/* ---------- state ---------- */
const DEF={order:['I','II','III'],ring:[0,0,0],refl:'B',plugs:'AR GK OX PL TV WZ',start:[0,0,0]};
const S={cf:null,start:[0,0,0],pos:[0,0,0],msg:[],mode:'closed',part:null,sound:false};
const makeCf=o=>{const p=E.parsePlugs(o.plugs);return{order:o.order.slice(),ring:o.ring.slice(),refl:o.refl,pb:p.pb,pairs:p.pairs,plugs:p.pairs.map(q=>A[q[0]]+A[q[1]]).join(' '),err:p.err}};
S.cf=makeCf(DEF);
/* until the 3D model has loaded (or if it cannot), every call to it does nothing */
let M=null;const m3=new Proxy({},{get:(_,k)=>{if(!M)return k==='opened'?0:()=>null;const v=M[k];return typeof v==='function'?v:v},set:(_,k,v)=>{if(M)M[k]=v;return true}});
const sheetRows=(cf,start)=>[['Walzenlage','Rotor order',cf.order.join('  ')],['Ringstellung','Ring settings',LT(cf.ring)],['Steckerverbindungen','Plugboard cables',cf.plugs||'none'],['Umkehrwalze','Reflector',cf.refl],['Grundstellung','Start position',LT(start)]];

/* ---------- sound: a short mechanical click, off until asked for ---------- */
let ac=null;function click(v=1){if(!S.sound)return;try{ac??=new AudioContext();const t=ac.currentTime,n=ac.sampleRate*.06|0,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/n*9);
  for(const[o,f,g]of[[0,1500,.5],[.07,620,.8]]){const s=ac.createBufferSource(),q=ac.createBiquadFilter(),a=ac.createGain();s.buffer=b;q.type='bandpass';q.frequency.value=f;q.Q.value=1.4;a.gain.value=g*v;s.connect(q).connect(a).connect(ac.destination);s.start(t+o)}}catch{}}

/* ---------- caption on the stage ---------- */
function cap(t,x=''){$('cap').hidden=!t;$('capT').textContent=t||'';$('capX').textContent=x}

/* ---------- the two fields, tape and rotor windows ---------- */
function moved(r){const{mv,nR,nM}=r.info;if(mv[0])return'All three rotors moved: the middle one stood on its notch and stepped a second time.';if(mv[1])return'The right rotor’s notch was in place, so the middle rotor moved too.';return'The right rotor moved one place, as it does for every key.'}
function show(r,hide){$('inL').textContent=r?A[r.c]:'–';const o=$('outL');o.textContent=r?hide?'…':A[r.out]:'–';o.classList.toggle('wait',!!(r&&hide));
  $('wins').textContent=LT(S.pos);$('winNote').textContent=r?`Before this key they showed ${LT(r.before)}. ${moved(r)}`:'These three letters are the start position.';
  $('tIn').textContent=groups(S.msg.map(q=>A[q.c]).join(''))||' ';$('tOut').textContent=groups(S.msg.map(q=>A[q.out]).join(''))||' ';for(const k of['tIn','tOut'])$(k).scrollTop=1e4;$('undo').disabled=!S.msg.length;save()}

/* ---------- pressing a key ---------- */
let lesson=null,run=null;
function press(c){
  if(lesson)return lesson.key(c);
  if(S.mode==='open')setMode('closed');
  if(run&&!run.done)finishRun();
  const r=E.record(c,S.pos,S.cf);S.msg.push(r);if(S.msg.length>400)S.msg.splice(0,1);click();
  if(S.mode==='internal'){startRun(r);show(r,true)}else{quick(r);show(r)}
  flat(r)}
function quick(r){m3.pressKey(r.c);m3.light(-1);m3.stepAnim(r.info,.24);m3.setPositions(r.after);setTimeout(()=>{if(S.mode==='closed'||lesson)m3.light(r.out)},90)}
function syncMachine(snap=true){m3.setRotors(S.cf);m3.setPositions(S.pos,snap);m3.setPlugs(S.cf.pairs);m3.drawSheet(sheetRows(S.cf,S.start))}
function retype(txt){S.pos=S.start.slice();S.msg=[...txt].map(ix).filter(c=>c>=0).map(c=>E.record(c,S.pos,S.cf));stopRun();const l=S.msg.at(-1);m3.setPositions(S.pos);m3.light(l&&S.mode==='closed'?l.out:-1);show(l);flat(l||null)}
const typed=()=>S.msg.map(r=>A[r.c]).join('');
$('undo').onclick=()=>retype(typed().slice(0,-1));$('again').onclick=()=>retype('');
$('typeF').onsubmit=e=>{e.preventDefault();const t=$('typeI').value.toUpperCase().replace(/[^A-Z]/g,'');if(!t)return $('typeI').focus();$('typeI').value='';$('typeI').blur();if(S.mode==='open')setMode('closed');retype('');let i=0;clearInterval(retype.t);
  retype.t=setInterval(()=>{if(i>=t.length||lesson||S.mode!=='closed'){clearInterval(retype.t);if(i<t.length)retype(t);return}press(ix(t[i++]))},t.length>40?70:190)};
$('kb').innerHTML=E.ROWS.map(r=>`<div>${[...r].map(c=>`<button data-k="${c}" aria-label="Key ${c}">${c}</button>`).join('')}</div>`).join('');$('kb').onclick=e=>{const k=e.target.dataset.k;if(k)press(ix(k))};

/* ---------- settings ---------- */
const opts=(a,v)=>a.map(x=>`<option${x===v?' selected':''}>${x}</option>`).join('');
function drawSet(){const c=S.cf;$('set').innerHTML=['Left rotor','Middle rotor','Right rotor'].map((n,i)=>`<label>${n}<select id="o${i}">${opts(Object.keys(E.ROT),c.order[i])}</select></label>`).join('')+['Left ring','Middle ring','Right ring'].map((n,i)=>`<label>${n}<select id="g${i}">${opts(ABC,A[c.ring[i]])}</select></label>`).join('')+['Left start','Middle start','Right start'].map((n,i)=>`<label>${n}<select id="s${i}">${opts(ABC,A[S.start[i]])}</select></label>`).join('')+
  `<label class="w">Plugboard cables, up to 13 pairs<input id="plg" autocomplete="off" spellcheck="false" value="${c.plugs}"></label><label class="w">Reflector<select id="rf">${opts(['B','C'],c.refl)}</select></label>`;$('setE').textContent=c.err||''}
$('set').onchange=e=>{const o=[0,1,2].map(i=>$('o'+i).value),m=/^o(\d)$/.exec(e.target.id);if(m){const i=+m[1],j=o.findIndex((x,k)=>k!==i&&x===o[i]);if(j>=0)o[j]=S.cf.order[i]}   // each rotor exists once: swap them
  apply({order:o,ring:[0,1,2].map(i=>ix($('g'+i).value)),start:[0,1,2].map(i=>ix($('s'+i).value)),plugs:$('plg').value,refl:$('rf').value},true)};
function apply(o,keep){const t=typed(),f=document.activeElement?.id;S.cf=makeCf(o);S.start=o.start.slice();drawSet();if(f&&$(f))$(f).focus();S.pos=S.start.slice();syncMachine(false);retype(keep?t:'')}
const rnd=n=>Math.floor(Math.random()*n);
$('rnd').onclick=()=>{const r=Object.keys(E.ROT).sort(()=>Math.random()-.5).slice(0,3),l=ABC.slice().sort(()=>Math.random()-.5);apply({order:r,ring:[rnd(26),rnd(26),rnd(26)],start:[rnd(26),rnd(26),rnd(26)],refl:'B',plugs:Array.from({length:10},(_,i)=>l[2*i]+l[2*i+1]).join(' ')},true)};
$('def').onclick=()=>apply(DEF,true);

/* ---------- views ---------- */
const BTN={open:'bOpen',internal:'bInternal',decrypt:'bDecrypt'},CAMS={closed:[['closed','Whole machine'],['keys','Keys and lamps'],['windows','Rotor windows'],['plugs','Plugboard'],['sheet','Key sheet']],internal:[['internal','Everything'],['rotors','Rotors'],['entry','From the side'],['front','Plugboard']],open:[['open','All parts']]};
function setMode(m){if(m===S.mode&&!lesson)return;stopRun();if(lesson&&m!=='decrypt'){lesson.end();lesson=null;syncMachine(false)}
  S.mode=m;S.part=null;lab.dataset.mode=m;for(const k in BTN)$(BTN[k]).setAttribute('aria-pressed',k===m);
  for(const[k,id]of[['closed','pClosed'],['open','pOpen'],['internal','pInternal'],['decrypt','pDecrypt']])$(id).hidden=k!==m;$('panel').scrollTop=0;cap('');$('hint').textContent=HINT[m];$('lout').textContent=m==='decrypt'?'Decrypted letter':'Encrypted letter';
  const last=S.msg.at(-1);
  if(m==='decrypt'){lesson=startLesson({S,E,m3,$,cap,show,flat,dark,cams,quick,route,stageInfo,startRun,stopRun,finishRun,sheetRows,groups,LT,click,getRun:()=>run,leave:()=>setMode('closed')});return}
  dark(m==='internal');m3.setMode(m);cams(m);m3.light(m==='closed'&&last?last.out:-1);show(last);
  if(m==='open'){card();cap('Opening the machine')}
  if(m==='internal'){$('route').innerHTML='';if(last){const b=last.before;S.pos=last.after.slice();startRun(last);show(last,true)}else{cap('Press a key','The current will light up one wire at a time.');$('runP').textContent='Press a key. The current will light up one wire at a time.'}}
  m3.resize();save()}
const HINT={closed:$('hint').textContent,open:'Click any part to enlarge it.',internal:'Press a letter and follow the current.',decrypt:'Follow the lesson step by step.'};
function dark(v){lab.dataset.dark=v?1:0}
for(const k in BTN)$(BTN[k]).onclick=()=>setMode(S.mode===k?'closed':k);
function cams(m){$('cam').innerHTML=(CAMS[m]||[]).map(([k,n])=>`<button data-s="${k}">${n}</button>`).join('')+(m==='open'?'':`<button data-x="snd" aria-pressed="${S.sound}">Sound</button>`)+(document.fullscreenEnabled?'<button data-x="full">Full screen</button>':'')}
$('cam').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.s==='open'){pick(null)}else if(b.dataset.s)m3.shot(b.dataset.s);if(b.dataset.x==='snd'){S.sound=!S.sound;b.setAttribute('aria-pressed',S.sound);click()}
  if(b.dataset.x==='full'){if(document.fullscreenElement)document.exitFullscreen();else lab.requestFullscreen().catch(()=>b.remove())}};

/* ---------- Open: the parts ---------- */
const rotorText=i=>{const o=S.cf.order[i];return{t:`Rotor ${o}`,tag:`Rotor ${o}`,x:`This is the ${SIDE[i]} rotor. Inside, 26 wires join 26 spring pins on one face to 26 flat plates on the other, in a scrambled order. A letter goes in at one place and comes out at another.`,
  f:i===2?'It turns one place for every key you press, so the scramble is never the same twice in a row.':i===1?'It turns once for every 26 turns of the right rotor, and one extra time when it carries the left rotor along.':'It is the slowest. It moves about once in 650 keys.'}};
const PARTS={lid:{t:'Lid with key sheet',tag:'Lid',x:'It protects the machine and holds spare lamps. In this model the day’s key sheet is pinned inside, so you can always see the secret settings.',f:'Real key sheets were kept apart from the machine and destroyed after use.'},
 cover:{t:'Top cover',tag:'Top cover',x:'A metal plate over the rotors and lamps. Three small windows show one letter of each rotor. The 26 round windows show which lamp is lit.',f:'Operators lifted it each day to put in the rotors named on the key sheet.'},
 ukw:{t:'Reflector',tag:'Reflector',x:'It joins the 26 contacts in 13 pairs and sends the current back through the rotors on another wire. In German it is called the Umkehrwalze, the turn-around wheel.',f:'It makes decrypting as easy as encrypting. It also means no letter can become itself, which helped the codebreakers.'},
 rotor0:null,rotor1:null,rotor2:null,
 etw:{t:'Entry wheel',tag:'Entry wheel',x:'It does not turn. Its 26 contacts pass the current from the plugboard to the right rotor, and back again at the end.',f:'On army machines it is wired in plain order: A to A, B to B.'},
 spindle:{t:'Spindle and lever',tag:'Spindle',x:'The three rotors slide onto this steel rod. The lever presses them together so that every pin touches a plate.',f:'Pull the lever and the whole stack comes out in one hand.'},
 pawls:{t:'Stepping pawls',tag:'Pawls',x:'Three metal fingers rise with every key press and push the rotors round. The right one always finds a tooth. The other two only catch when a notch is in place.',f:'This is why the machine changes its code with every letter.'},
 battery:{t:'Battery',tag:'Battery',x:'A 4.5 volt battery lights the lamps. There is no computer and no electronics: only switches, wires and lamps.',f:'The knob on the cover could switch to an outside supply when the battery was weak.'},
 lamps:{t:'Lamp panel',tag:'Lamps',x:'26 small bulbs, one under each letter window. The bulb that lights shows the encrypted letter.',f:'The machine does not print. One person typed while another wrote down the lamps.'},
 keyboard:{t:'Keyboard and switches',tag:'Keyboard',x:'26 keys, with no numbers, spaces or full stops. Each key first pushes the pawls, then closes a switch that lets the current in.',f:'A pressed key also cuts off its own lamp. That is another reason a letter can never light itself.'},
 plugboard:{t:'Plugboard',tag:'Plugboard',x:'A cable between two letters swaps them, once on the way in and once on the way out. Letters without a cable pass straight through.',f:'Ten cables can be placed in about 150 million million ways. Most of the possible keys come from here.'},
 case:{t:'Oak case',tag:'Oak case',x:'The case carries everything. The front flap folds down to reach the plugboard.',f:'The whole machine weighs about 12 kg and was made to be used in the field.'}};
const part=k=>/^rotor/.test(k)?rotorText(+k[5]):PARTS[k],KEYS=Object.keys(PARTS);
function drawParts(){$('parts').innerHTML=KEYS.map(k=>`<button data-p="${k}" aria-pressed="${S.part===k}">${part(k).tag}</button>`).join('')}
let inside=false,apart=false;
function card(){drawParts();const k=S.part;if(!k){$('card').innerHTML='<h2>14 parts</h2><p>Watch the machine open, or drag the slider yourself. Then click any part, here or on the model, to enlarge it.</p><div class="row"><button data-a="replay">Play it again</button></div>';return}
  const p=part(k),r=/^rotor/.test(k);$('card').innerHTML=`<h2>${p.t}</h2><p>${p.x}</p><p>${p.f}</p><div class="row">${r?`<button class="go" data-a="apart">${apart?'Put it together':'Take it apart'}</button>`:''}${r||k==='ukw'?`<button data-a="wires" aria-pressed="${inside}">${inside?'Hide the wires':'See the wires'}</button>`:''}<button data-a="next">Next part</button><button data-a="all">All parts</button></div>`}
function pick(k){S.part=k;inside=apart=false;m3.select(k);card();cap(k?part(k).t:'',k?'Drag to turn it. Scroll or pinch to come closer.':'');if(k)$('panel').scrollTop=0}
$('parts').onclick=e=>{const k=e.target.dataset.p;if(k)pick(k)};
$('card').onclick=e=>{const a=e.target.dataset.a;if(a==='replay'){m3.setOpen(0);setTimeout(()=>{S.mode==='open'&&m3.setMode('open')},900)}if(a==='all')pick(null);if(a==='next')pick(KEYS[(KEYS.indexOf(S.part)+1)%KEYS.length]);
  if(a==='wires'){inside=!inside;m3.setInside(inside);card()}if(a==='apart'){apart=!apart;m3.setApart(apart?1:0);cap(part(S.part).t,apart?'The ring with letters can be turned against the wiring. That is the ring setting.':'');card()}};
$('openR').oninput=e=>{if(S.part)pick(null);m3.setOpen(e.target.value/100);$('openO').textContent=e.target.value+'%'};
const BITS={plates:'26 flat plates',notch:'Notch ring',alpha:'Alphabet ring',finger:'Finger wheel',ratchet:'Ratchet, 26 teeth',pins:'26 spring pins'};

/* ---------- labels that float over the model ---------- */
const tagPool=new Map();
function tags(list){const W=$('stage').clientWidth,H=$('stage').clientHeight,used=[],seen=new Set();
  for(const[k,t,p,btn]of list){if(!p||!p.ok||p.x<10||p.x>W-10||p.y<14||p.y>H-60)continue;let n=tagPool.get(k);if(!n||n.isB!==!!btn){n?.remove();n=document.createElement(btn?'button':'span');n.isB=!!btn;if(btn)n.onclick=()=>pick(k);$('tags').append(n);tagPool.set(k,n)}
    if(n.textContent!==t){n.textContent=t;n.w=0}n.hidden=false;if(!n.w){n.w=n.offsetWidth;n.h=n.offsetHeight}const x=Math.max(6,Math.min(W-n.w-6,p.x-n.w/2));let y=Math.max(5,p.y-n.h),ok=false;
    for(let i=0;i<5&&!ok;i++){ok=!used.some(u=>x<u[0]+u[2]+4&&x+n.w+4>u[0]&&y<u[1]+u[3]+3&&y+n.h+3>u[1]);if(!ok)y+=(i%2?1:-1)*(i+1)*(n.h+4)}
    if(!ok){n.hidden=true;continue}used.push([x,y,n.w,n.h]);n.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;seen.add(k)}
  for(const[k,n]of tagPool)if(!seen.has(k))n.hidden=true}
let shown=-1;
function onframe(){
  if(S.mode==='open'){const o=M.opened,v=Math.round(o*100);if(v!==shown){shown=v;if(document.activeElement!==$('openR')||o!==+$('openR').value/100)$('openR').value=v;$('openO').textContent=v+'%';if(!S.part){const s=OPENING.findLast(q=>o>q[2]+.005);cap(v>=100?'The machine is open':s?s[1]:'The machine is closed',v>=100?'Click any part to enlarge it.':'')}}
    if(S.part){const i=+S.part[5];tags(apart&&/^rotor/.test(S.part)?Object.keys(BITS).map(k=>['b'+k,BITS[k],M.bitAt(i,k)]):[])}else tags(KEYS.filter(k=>k!=='spindle'||o>.5).map(k=>[k,part(k).tag,M.labelAt(k),true]).filter(q=>o>.95||(OPENING.find(p=>p[0]===q[0])||[0,0,0,.9])[3]<=o))}
  else if(lab.dataset.dark==='1'){const c=S.lcf||S.cf;tags([['ukw','Reflector '+c.refl,M.labelAt('ukw')],...[2,1,0].map(i=>['rotor'+i,'Rotor '+c.order[i],M.labelAt('rotor'+i)]),['etw','Entry wheel',M.labelAt('etw')],['battery','Battery',M.labelAt('battery')]])}
  else tags([])}
let OPENING=[];

/* ---------- Internal: the current, stage by stage ---------- */
const DUR=[1.5,1.7,1.4,1.5,1.15,1.15,1.15,1.4,1.15,1.15,1.15,1.4,1.4,2],SHOTS=['rotors','internal','front','entry','rotors','rotors','rotors','rotors','rotors','rotors','rotors','entry','front','internal'];
function stageInfo(r,k){const s=r.st,cf=r.cf,rot=(q,i)=>`Rotor ${cf.order[i]}`,L=n=>A[n];
  if(k===0)return{n:'The rotors turn',a:r.before.map(L).join(''),b:r.after.map(L).join(''),x:'The key pushes the pawls before any current flows. '+moved(r)};
  if(k===1)return{n:'Battery to key',a:'+',b:L(r.c),x:`Key ${L(r.c)} closes its switch. Current leaves the battery and enters at ${L(r.c)}.`};
  if(k===13)return{n:'Lamp',a:L(r.out),b:'lights',x:`The current reaches lamp ${L(r.out)}, lights it, and returns to the battery. ${L(r.c)} has become ${L(r.out)}.`};
  const q=s[k-2],a=L(q.in),b=L(q.out);
  if(k===2||k===12)return{n:k===2?'Plugboard':'Plugboard again',a,b,x:a===b?`Socket ${a} has no cable, so the letter stays ${a}.`:`A cable joins ${a} and ${b}, so ${a} is swapped for ${b}.`};
  if(k===3||k===11)return{n:k===3?'Entry wheel':'Entry wheel again',a,b,x:k===3?`The fixed entry wheel hands the current to the right rotor at place ${a}.`:`Out of the rotors at place ${a}, and back down to the plugboard.`};
  if(k===7)return{n:`Reflector ${cf.refl}`,a,b,x:`A wire joins ${a} and ${b}. The current turns round here and goes back by a different path.`};
  return{n:rot(q,q.i)+(q.back?', backwards':''),a,b,x:q.back?`Now from left to right. The wire at place ${a} leads to place ${b}.`:`This ${SIDE[q.i]} rotor shows ${L(r.after[q.i])} in its window. In that position, its wire at place ${a} leads to place ${b}.`}}
function route(box,r,k,click){box.innerHTML=Array.from({length:14},(_,i)=>{const s=stageInfo(r,i);return`<li><button data-i="${i}" class="${i>7?'bk ':''}${i>k?'todo':i===k?'now':''}"${i===k?' aria-current="step"':''}><span>${s.n}</span><b>${s.a} → ${i===13&&k<13?'?':s.b}</b></button></li>`}).join('');box.onclick=e=>{const b=e.target.closest('button');if(b)click(+b.dataset.i)};
  const n=box.querySelector('.now'),p=$('panel');if(n&&k>0&&getComputedStyle(p).overflowY==='auto'){const d=n.getBoundingClientRect(),v=p.getBoundingClientRect();if(d.bottom>v.bottom-20||d.top<v.top+20)p.scrollTop+=d.top-v.top-v.height*.6}}
/* one run = one key press followed through all 14 stages. opt.box: where the list goes, opt.end: called when the lamp lights */
function startRun(r,opt={}){run={r,k:-1,t:0,play:true,one:false,done:false,...opt};m3.light(-1);m3.buildCurrent(r);m3.setCurrent(0,0);go(0,true)}
const spd=()=>+$('rSpeed').value;
function go(k,play,one){if(!run)return;run.k=k;run.t=0;run.play=play;run.one=!!one;run.stepped=false;const r=run.r,s=stageInfo(r,k);
  if(k===0){m3.light(-1);m3.setPositions(r.before,true)}else m3.setPositions(r.after);m3.slowRotors(k===0);
  if(k<13&&!run.done){m3.light(-1)}
  cap(k===0?s.n:k===13?`Lamp ${s.a} lights`:`${s.n}: ${s.a} → ${s.b}`,s.x);if(!run.box)$('runP').textContent=s.x;route(run.box||$('route'),r,k,i=>go(i,true,true));if($('rFollow').checked&&(k===0||!m3.userCam))m3.shot(SHOTS[k],1.1/Math.max(.7,spd()),k===2?m3.colX(r.c)*.75:k===12?m3.colX(r.out)*.75:0);playB()}
function playB(){$('rPlay').textContent=run?.play?'Pause':run?.done&&run.k===13?'Replay':'Play';$('rBack').disabled=!run||run.k<=0;$('rNext').disabled=!run||run.k>=13}
function tick(dt){if(!run||!run.play)return;const r=run.r;run.t+=dt*spd()/DUR[run.k];
  if(run.k===0&&!run.stepped&&run.t>.12){run.stepped=true;click();m3.pressKey(r.c,.5+13/spd());m3.stepAnim(r.info,DUR[0]*.75/spd());m3.setPositions(r.after)}
  if(run.k===13&&run.t>.5)lamp();
  if(run.k>0)m3.setCurrent(run.k,Math.min(1,run.t));
  if(run.t>=1){if(run.k===13){run.play=false;run.done=true;m3.setCurrent(13,1);lamp();if($('rFollow').checked&&!m3.userCam)m3.shot('internal',1.2);playB();const f=run.end;run.end=null;f?.()}else if(run.one){run.play=false;run.one=false;m3.setCurrent(run.k,1);playB()}else go(run.k+1,true)}}
function lamp(){if(run.lit)return;run.lit=true;m3.light(run.r.out);if(!run.box)show(run.r)}
function finishRun(){if(!run)return;m3.setPositions(run.r.after);const f=run.end;run.end=null;run.play=false;run.done=true;run.lit=false;lamp();m3.setCurrent(13,1);run.k=13;f?.()}
function stopRun(){m3.clearCurrent();if(run){run=null;m3.slowRotors(false);m3.setPositions(S.pos)}playB()}
$('rPlay').onclick=()=>{if(!run)return;if(run.done&&run.k===13){run.done=run.lit=false;return go(0,true)}run.play=!run.play;run.one=false;if(run.play&&run.t>=1)go(run.k+1,true);playB()};
$('rNext').onclick=()=>run&&run.k<13&&go(run.k+(run.t>0||run.play?1:0),true,true);$('rBack').onclick=()=>run&&run.k>0&&go(run.k-1,true,true);

/* ---------- wiring diagram ---------- */
let flatR=null;
function flat(r){flatR=r||flatR||E.encode('H',S.start,S.cf)[0];drawFlat()}
function drawFlat(){const r=flatR,svg=$('flat'),W=svg.clientWidth,H=480;if(!r||!W)return;const cf=r.cf,sh=i=>r.after[i]-cf.ring[i],top=54,g=(H-top-12)/25,y=c=>top+c*g,s=r.st;svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const wide=(W-128)/6.46,bw=wide*.86,X={ukw:8,r0:8+wide*1.12,r1:8+wide*2.24,r2:8+wide*3.36,etw:8+wide*4.48,pb:8+wide*5.6},end=W-66,box=(k,t,d,w=bw)=>`<rect x="${X[k]}" y="${top-12}" width="${w}" height="${H-top}" rx="6"/><text class="h" x="${X[k]+w/2}" y="16" text-anchor="middle">${t}</text><text class="d" x="${X[k]+w/2}" y="34" text-anchor="middle">${d}</text>`;
  const cv=(x1,a,x2,b)=>`M${x1} ${y(a).toFixed(1)}C${(x1+(x2-x1)*.4).toFixed(1)} ${y(a).toFixed(1)} ${(x1+(x2-x1)*.6).toFixed(1)} ${y(b).toFixed(1)} ${x2} ${y(b).toFixed(1)}`,arc=(a,b)=>{const x=X.ukw+bw,q=Math.min(bw*1.2,18+Math.abs(a-b)*7);return`M${x} ${y(a).toFixed(1)}C${x-q} ${y(a).toFixed(1)} ${x-q} ${y(b).toFixed(1)} ${x} ${y(b).toFixed(1)}`},hl=(x1,x2,c)=>`M${x1} ${y(c).toFixed(1)}H${x2}`;
  let h=box('ukw','Reflector '+cf.refl,'turns round')+[0,1,2].map(i=>box('r'+i,'Rotor '+cf.order[i],`shows ${A[r.after[i]]}`)).join('')+box('etw','Entry wheel','fixed',bw)+box('pb','Plugboard',cf.pairs.length+(cf.pairs.length===1?' cable':' cables')),d='';
  E.RF[cf.refl].forEach((b,a)=>{if(a<b)d+=arc(a,b)});for(let i=0;i<3;i++)for(let a=0;a<26;a++)d+=cv(X['r'+i]+bw,a,X['r'+i],mod(E.W[cf.order[i]].f[mod(a+sh(i))]-sh(i)));cf.pb.forEach((b,a)=>d+=cv(X.pb+bw,a,X.pb,b));h+=`<path d="${d}"/>`;
  const f=[],b=[];f.push(hl(X.pb+bw,end-6,r.c),cv(X.pb+bw,s[0].in,X.pb,s[0].out),hl(X.r2+bw,X.pb,s[1].in));for(const q of[2,3,4]){const i=s[q].i;f.push(cv(X['r'+i]+bw,s[q].in,X['r'+i],s[q].out),hl(i?X['r'+(i-1)]+bw:X.ukw+bw,X['r'+i],s[q].out))}f.push(arc(s[5].in,s[5].out));
  for(const q of[6,7,8]){const i=s[q].i;b.push(hl(i?X['r'+(i-1)]+bw:X.ukw+bw,X['r'+i],s[q].in),cv(X['r'+i],s[q].in,X['r'+i]+bw,s[q].out))}b.push(hl(X.r2+bw,X.pb,s[9].in),cv(X.pb,s[10].in,X.pb+bw,s[10].out),hl(X.pb+bw,end-6,r.out));
  h+=`<path class="fb" d="${b.join('')}"/><path class="fa" d="${f.join('')}"/>`;
  h+=ABC.map((c,i)=>i===r.c||i===r.out?`<text x="${end}" y="${y(i)+6}" style="font-size:19px;fill:var(--${i===r.c?'in':'back'})">${c} ${i===r.c?'key':'lamp'}</text>`:Math.abs(i-r.c)<1||Math.abs(i-r.out)<1?'':`<text class="d" x="${end}" y="${y(i)+5}">${c}</text>`).join('');svg.innerHTML=h;
  $('flatP').textContent=`You pressed ${A[r.c]} and got ${A[r.out]}. Follow the line from right to left, round the reflector, and back. Press ${A[r.out]} with the rotors in this position and the same line gives ${A[r.c]}.`}
const flatRO=new ResizeObserver(drawFlat);flatRO.observe($('flat'));

/* ---------- keyboard and pointer ---------- */
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&e.target.type!=='range'&&e.target.type!=='checkbox')return;
  if(/^[a-z]$/i.test(e.key)){if(!e.repeat){e.preventDefault();if(scrollY>lab.offsetHeight*.6)lab.scrollIntoView({behavior:'smooth'});press(ix(e.key.toUpperCase()))}return}
  if(e.key==='Escape'){if(S.part)pick(null);else if(S.mode!=='closed')setMode('closed')}
  if(e.target.type==='range')return;const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d&&lesson)lesson.step(d);else if(d&&S.mode==='internal')$(d>0?'rNext':'rBack').click()});
{const c=$('view');let p=null,hov=0;c.addEventListener('pointerdown',e=>p=[e.clientX,e.clientY]);c.addEventListener('pointerup',e=>{if(!p||Math.hypot(e.clientX-p[0],e.clientY-p[1])>6)return p=null;p=null;const h=M?.pick(e);if(!h)return;if(h.letter!=null&&S.mode!=='open')press(h.letter);else if(S.mode==='open'&&PARTS[h.part]!==undefined)pick(h.part)});
  c.addEventListener('pointermove',e=>{if(!M||p||e.pointerType!=='mouse'||performance.now()-hov<110)return;hov=performance.now();const h=M.pick(e);c.style.cursor=h&&(S.mode==='open'||h.letter!=null)?'pointer':'grab'})}

/* ---------- keep the state when the page reloads for a new version ---------- */
const state=()=>({v:1,order:S.cf.order,ring:S.cf.ring,refl:S.cf.refl,plugs:S.cf.plugs,start:S.start,text:typed(),mode:S.mode==='decrypt'?'closed':S.mode});let snap=0;
function save(){if(!snap){snap=1;window.claude?.hot?.snapshot?.(state)}}
async function boot(d){
  try{if(d&&d.v===1){S.cf=makeCf(d);S.start=d.start.slice()}}catch{}
  S.pos=S.start.slice();drawSet();cams('closed');weight({S,E,$,groups,makeCf});retype(d&&typeof d.text==='string'?d.text:'HELLO');
  try{const mod3=await import('./machine.js');OPENING=mod3.OPENING;const total=+$('loadP').dataset.t||2900000;
    M=await mod3.createMachine($('view'),n=>{$('loadP').value=Math.min(1,n/total);$('loadT').textContent=`Loading the 3D machine, ${(n/1e6).toFixed(1)} of ${(total/1e6).toFixed(1)} MB`});
    M.onframe=onframe;M.tick=tick;M.reframe=()=>{if(!run&&!S.part&&!lesson)M.shot(S.mode==='decrypt'?'closed':S.mode,0)};syncMachine();$('loadT').textContent='Preparing the 3D machine';$('loadP').removeAttribute('value');performance.mark('built');await M.start();performance.mark('compiled');const l=S.msg.at(-1);if(S.mode==='closed'&&l)M.light(l.out);
    if(lesson)lesson.redraw();else if(S.mode!=='closed'){const m=S.mode;S.mode='closed';setMode(m)}else if(d?.mode==='open'||d?.mode==='internal')setMode(d.mode);lab.classList.add('ready');if(/^#debug$/.test(location.hash))window.M=M;
    document.fonts?.ready.then(()=>M.drawSheet(sheetRows(S.cf,S.start)))
  }catch(e){console.error(e);$('loadP').remove();$('loadT').textContent='The 3D model could not start in this browser. Typing, the lesson and the wiring diagram below still work.';}}
const hot=window.claude?.hot;if(hot?.ready)hot.ready(boot);else boot(hot?.data||{});
