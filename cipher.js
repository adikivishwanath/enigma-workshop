/* Enigma I cipher engine. No drawing here: only letters in, letters out, and a record of the route. */
window.Enigma=(()=>{
const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ',mod=n=>((n%26)+26)%26,ix=c=>A.indexOf(c);
const ROT={I:['EKMFLGDQVZNTOWYHXUSPAIBRCJ','Q'],II:['AJDKSIRUXBLHWTMCQGZNPYFVOE','E'],III:['BDFHJLCPRTXVZNYEIWGAKMUSQO','V'],IV:['ESOVPZJAYQUIRHXLNFTGKDCMWB','J'],V:['VZBRGITYUPSDNHLXAWMJQOFECK','Z']};
const W={};for(const k in ROT){const f=[...ROT[k][0]].map(ix),inv=[];f.forEach((o,i)=>inv[o]=i);W[k]={f,inv,n:ix(ROT[k][1])}}
const UKW={B:'YRUHQSLDPXNGOKMIEBFZCWVJAT',C:'FVPJIAOYEDRZXWGCTKUQSBNMHL'},RF={};for(const k in UKW)RF[k]=[...UKW[k]].map(ix);
const ROWS=['QWERTZUIO','ASDFGHJK','PYXCVBNML'];

/* "AB CD" -> swap table, list of pairs, first problem found */
function parsePlugs(s){const pb=[...Array(26).keys()],pairs=[];let err='';
  for(const p of String(s||'').toUpperCase().replace(/[^A-Z]+/g,' ').trim().split(' ').filter(Boolean)){
    if(p.length!==2){err='Write each cable as two letters, like AB CD';continue}
    const a=ix(p[0]),b=ix(p[1]);
    if(a===b||pb[a]!==a||pb[b]!==b){err=`${p} uses a letter that already has a plug, so it was left out`;continue}
    pb[a]=b;pb[b]=a;pairs.push([a,b])}
  return{pb,pairs,err}}
/* move the rotors one key press; positions are [left, middle, right] */
function step(p,order){const nR=p[2]===W[order[2]].n,nM=p[1]===W[order[1]].n,mv=[nM,nM||nR,true];
  mv.forEach((m,i)=>{if(m)p[i]=mod(p[i]+1)});return{mv,nR,nM}}
/* one letter through the wires, keeping every hand-over */
function trace(c,p,cf){const st=[];let x=cf.pb[c];st.push({k:'plug',in:c,out:x},{k:'etw',in:x,out:x});
  for(const i of[2,1,0]){const s=p[i]-cf.ring[i],a=x;x=mod(W[cf.order[i]].f[mod(x+s)]-s);st.push({k:'rot',i,in:a,out:x})}
  {const a=x;x=RF[cf.refl][x];st.push({k:'ukw',in:a,out:x})}
  for(const i of[0,1,2]){const s=p[i]-cf.ring[i],a=x;x=mod(W[cf.order[i]].inv[mod(x+s)]-s);st.push({k:'rot',i,back:1,in:a,out:x})}
  st.push({k:'etw',back:1,in:x,out:x});const y=cf.pb[x];st.push({k:'plug',back:1,in:x,out:y});return{out:y,st}}
function record(c,pos,cf){const before=pos.slice(),info=step(pos,cf.order),r=trace(c,pos,cf);return{c,out:r.out,st:r.st,before,after:pos.slice(),info,cf}}
function encode(txt,start,cf){const p=start.slice();return[...txt].map(ix).filter(c=>c>=0).map(c=>record(c,p,cf))}
const text=(txt,start,cf)=>encode(txt,start,cf).map(r=>A[r.out]).join('');

/* Fast search: for one rotor order, try all 17,576 start positions against known text.
   Returns the first matching start or -1. Stops each try at the first wrong letter, as any real search would. */
function searchOrder(order,cf,ci,pi){const[l,m,r]=order.map(k=>W[k]),R=RF[cf.refl],pb=cf.pb,n=ci.length,[gl,gm,gr]=cf.ring;
  for(let s=0;s<17576;s++){let a=s/676|0,b=(s/26|0)%26,c=s%26,k=0;
    for(;k<n;k++){if(b===m.n){b=(b+1)%26;a=(a+1)%26}else if(c===r.n)b=(b+1)%26;c=(c+1)%26;
      const x=(c-gr+26)%26,y=(b-gm+26)%26,z=(a-gl+26)%26;let q=pb[ci[k]];
      q=(r.f[(q+x)%26]-x+26)%26;q=(m.f[(q+y)%26]-y+26)%26;q=(l.f[(q+z)%26]-z+26)%26;q=R[q];
      q=(l.inv[(q+z)%26]-z+26)%26;q=(m.inv[(q+y)%26]-y+26)%26;q=(r.inv[(q+x)%26]-x+26)%26;
      if(pb[q]!==pi[k])break}
    if(k===n)return s}
  return-1}
return{A,ROT,W,RF,UKW,ROWS,mod,ix,parsePlugs,step,trace,record,encode,text,searchOrder}})();
