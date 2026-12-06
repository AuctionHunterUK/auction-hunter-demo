/* Browser-only fictional selections and auction progression. No external feed or email. */
(() => {
  const KEY = 'auctionSavvySimulatedLiveV1';
  const data = window.ASLiveCatalogue;
  const valid = new Set(data.lots.map(l => l.id));
  let memory;
  let storageAvailable = true;
  const fresh = () => ({version:1, selected:[], mode:'ready', tick:0, cursors:Object.fromEntries(data.auctions.map(a=>[a.id,a.initial]))});
  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      const s = raw ? JSON.parse(raw) : fresh();
      if(s.version!==1 || !Array.isArray(s.selected) || !['ready','running','paused','disconnected','ended'].includes(s.mode))return fresh();
      s.selected = [...new Set(s.selected.filter(id=>valid.has(id)))];
      s.tick = Number.isSafeInteger(s.tick)&&s.tick>=0?s.tick:0;
      s.cursors = Object.fromEntries(data.auctions.map(a=>[a.id,Math.max(0,Math.min(a.order.length,Number.isSafeInteger(s.cursors?.[a.id])?s.cursors[a.id]:a.initial))]));
      memory=s; return s;
    } catch { storageAvailable=false;return memory||fresh(); }
  }
  function write(s) {memory=s;try{localStorage.setItem(KEY,JSON.stringify(s));}catch{storageAvailable=false;}window.dispatchEvent(new Event('as-live-change'));}
  function status(lot,s=read()) {
    const a=data.auctions.find(a=>a.id===lot.houseKey), index=a.order.findIndex(l=>l.id===lot.id), cursor=s.cursors[a.id];
    if(!a.today)return {kind:'upcoming',label:'Demo tomorrow',remaining:null,auction:a};
    if(s.mode==='disconnected')return {kind:'disconnected',label:'Connection lost · simulation',remaining:null,auction:a};
    if(s.mode==='ended'||cursor>=a.order.length)return {kind:'ended',label:'Auction ended',remaining:null,auction:a};
    if(index<cursor)return {kind:'passed',label:'Lot passed',remaining:null,auction:a};
    if(s.mode==='ready')return {kind:'waiting',label:'Demo today · not started',remaining:index-cursor,auction:a};
    return {kind:index===cursor?'now':'next',label:index===cursor?'On now':s.mode==='paused'?'Simulation paused':'Auction underway',remaining:index-cursor,auction:a};
  }
  function updateBadges(){
    const s=read(),chosen=data.lots.filter(l=>s.selected.includes(l.id));
    const today=chosen.filter(l=>status(l,s).auction.today&&!['passed','ended'].includes(status(l,s).kind));
    const underway=['running','paused'].includes(s.mode)&&today.length>0;
    document.querySelectorAll('.live-nav').forEach(a=>{
      a.classList.toggle('has-today',today.length>0);a.classList.toggle('is-live',underway);
      const badge=a.querySelector('.live-nav-badge');badge.textContent=today.length?String(today.length):'';badge.hidden=!badge.textContent;
      const description=`Live${today.length?', '+today.length+' selected lots to follow today':''}${underway?', Live now':''} — simulation`;
      a.setAttribute('aria-label',description);a.title=description;
    });
    document.querySelectorAll('.lot-reminder-trigger').forEach(b=>{
      const id=b.closest('.card-shell')?.querySelector('.card')?.getAttribute('href')?.split('#')[1];
      b.classList.toggle('is-followed',s.selected.includes(id));
      b.title=s.selected.includes(id)?'Following in simulated Live — reminder information':'Reminder information and simulated Live selection';
    });
  }
  window.ASLive={KEY,data,read,status,get storageAvailable(){return storageAvailable;},toggle(id){if(!valid.has(id))return;const s=read();s.selected=s.selected.includes(id)?s.selected.filter(x=>x!==id):[...s.selected,id];write(s);},examples(){const s=read();s.selected=[...new Set([...s.selected,...data.lots.filter(l=>data.auctions.slice(0,3).some(a=>a.id===l.houseKey)).slice(0,6).map(l=>l.id)])];write(s);},mode(mode){if(!['ready','running','paused','disconnected','ended'].includes(mode))return;const s=read();s.mode=mode;write(s);},reset(){const s=fresh();s.selected=read().selected;write(s);},advance(id){const s=read();if(!['running','paused'].includes(s.mode))return;if(!id)s.tick++;for(const a of data.auctions){if(a.today&&(id?a.id===id:s.tick%a.period===0))s.cursors[a.id]=Math.min(a.order.length,s.cursors[a.id]+1);}if(data.auctions.filter(a=>a.today).every(a=>s.cursors[a.id]>=a.order.length))s.mode='ended';write(s);}};
  window.addEventListener('as-live-change',updateBadges);
  window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null)window.dispatchEvent(new Event('as-live-change'));});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',updateBadges);else updateBadges();
})();
