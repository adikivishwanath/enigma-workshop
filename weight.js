/* Below the machine: how many keys there are, a real key search, and the flaw that let people in. */
export function weight({E,$,groups,makeCf}){
  const{A,ix}=E,n=x=>x.toLocaleString('en-US');
  /* ---- key count: bar length is the number of digits */
  const K=[['Start positions of three rotors','17,576',4.24],['With every rotor order','1,054,560',6.02],['With ten plugboard cables: the Enigma key','158,962,555,217,826,360,000',20.2,1],['AES-128, used on the web today','340 million million million million million million',38.53]];
  $('ks').innerHTML=K.map(([t,v,w,h])=>`<div class="${h?'hot':''}"><p><span>${t}</span><b>${v}</b></p><i style="width:${(w/38.53*100).toFixed(1)}%"></i></div>`).join('');

  /* ---- brute force: the search is real, one rotor order per frame */
  const cf=makeCf({order:['IV','I','III'],ring:[5,14,2],refl:'B',plugs:'BQ CR DI EJ KW MT OS PX UZ GH'}),key=[11,4,20],plain='ATTACKBEGINSATDAWN',crib='ATTACK',ct=E.text(plain,key,cf),ci=[...ct].map(ix).slice(0,crib.length),pi=[...crib].map(ix);
  const R=Object.keys(E.ROT),orders=[];for(const a of R)for(const b of R)for(const c of R)if(a!==b&&b!==c&&a!==c)orders.push([a,b,c]);
  $('bfC').textContent=groups(ct);let on=false;
  $('bfB').onclick=()=>{if(on)return;on=true;$('bfB').disabled=true;$('bfX').textContent='';let i=0,ms=0,hits=[];
    const go=()=>{const o=orders[i],t=performance.now();let from=0;const s=E.searchOrder(o,cf,ci,pi);ms+=performance.now()-t;if(s>=0){const p=[s/676|0,(s/26|0)%26,s%26];hits.push([o,p,E.text(ct,p,{...cf,order:o})])}i++;$('bfN').textContent=n(i*17576);$('bfP').value=i*17576;
      $('bfS').textContent=`Trying rotors ${o.join(', ')} in all 17,576 positions`;if(i<orders.length)return setTimeout(go,28);
      const best=hits.find(h=>h[2]===plain)||hits[0],rate=orders.length*17576/Math.max(ms,1)*1000,years=1.5896e20/rate/3.156e7;
      $('bfS').textContent=`Found it: rotors ${best[0].join(', ')}, start ${best[1].map(q=>A[q]).join(' ')}. The message says ${best[2]}. The computing itself took ${ms<1000?Math.max(1,Math.round(ms))+' thousandths of a second':(ms/1000).toFixed(1)+' seconds'}.`;
      $('bfX').textContent=`Now take the cable settings away. At the same speed, this computer would need about ${n(+years.toPrecision(2))} years to try every key. That is the weight ten short cables add.`;$('bfB').disabled=false;$('bfB').textContent='Search again';on=false};go()};

  /* ---- crib dragging */
  const w='WETTERBERICHT',c2=makeCf({order:['II','V','III'],ring:[1,8,21],refl:'B',plugs:'AF BN CX DL EK GR HU MQ OZ SW'}),START=[4,12,5],at=8,msg='VONLUFTX'+w+'XHEUTEXSTURM',cc=E.text(msg,START,c2),places=cc.length-w.length+1,clash=p=>[...w].map((l,i)=>cc[p+i]===l),dead=[...Array(places).keys()].map(p=>clash(p).some(Boolean)),kill=dead.filter(Boolean).length;
  $('crR').max=places-1;$('crb').innerHTML=`<div>${[...cc].map(l=>`<b>${l}</b>`).join('')}</div><div class="w">${[...cc].map(()=>'<b></b>').join('')}</div><div>${dead.map(()=>'<u></u>').join('')}</div>`;const[r1,r2,r3]=$('crb').children,seen=new Set();
  function slide(){const p=+$('crR').value,k=clash(p);seen.add(p);[...r1.children].forEach((b,i)=>b.classList.toggle('bad',!!k[i-p]));[...r2.children].forEach((b,i)=>{const l=w[i-p]||'';b.textContent=l;b.className=l?k[i-p]?'bad':'':'e'});
    [...r3.children].forEach((u,i)=>{u.className=(seen.has(i)&&!dead[i]?'k':'')+(i===p?' cur':'');u.style.background=seen.has(i)&&dead[i]?'var(--bad)':''});$('crO').textContent=`place ${p+1} of ${places}`;
    const sc=$('crb').parentElement;sc.scrollLeft=p*33-sc.clientWidth*.12;
    const bad=k.map((v,i)=>v?w[i]:'').filter(Boolean),all=seen.size===places;$('crS').textContent=(bad.length?`Impossible here: ${[...new Set(bad)].join(' and ')} would have to turn into itself.`:'Possible here: no letter meets itself.')+(all?` You have checked every place. ${kill} of ${places} are ruled out without trying a single key. The word really begins at place ${at+1}.`:` Checked ${seen.size} of ${places} places.`)}
  $('crR').oninput=()=>{const p=+$('crR').value,l=slide.p??0;for(let i=Math.min(l,p);i<=Math.max(l,p);i++)seen.add(i);slide.p=p;slide()};slide();
}
