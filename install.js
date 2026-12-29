/* Install button (Chrome, Edge, Android) and offline copy. On iPhone and iPad: Share, then Add to Home Screen. */
{const b=document.getElementById('install');let ask=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;b.hidden=false});
addEventListener('appinstalled',()=>{b.hidden=true;ask=null});
b.onclick=async()=>{if(!ask)return;ask.prompt();await ask.userChoice;ask=null;b.hidden=true};
/* save the offline copy only once the machine is on screen, so it never slows the first visit */
if('serviceWorker'in navigator){const lab=document.getElementById('lab'),go=()=>navigator.serviceWorker.register('sw.js').catch(()=>{});
  const mo=new MutationObserver(()=>{if(lab.classList.contains('ready')){mo.disconnect();setTimeout(go,1500)}});mo.observe(lab,{attributes:true,attributeFilter:['class']})}}
