(() => {
  const api=window.ASLive, grid=document.getElementById('live-grid'), nodes=new Map();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let pointerInside=false, touching=false, scrolling=false, scrollTimer=null, pending=false, timer=null;
  const qs=id=>document.getElementById(id);
  const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const blocked=()=>pointerInside||touching||scrolling||grid.contains(document.activeElement);
  function createCard(lot){
    const shell=el('article','card-shell');shell.dataset.id=lot.id;
    const a=el('a','card');a.href='../finds/?lot='+encodeURIComponent(lot.id);a.setAttribute('aria-label',`View ${lot.title} in Lots`);
    const image=el('div','card-img'),img=el('img','');img.src=lot.image;img.alt=lot.title;img.width=400;img.height=400;img.loading='lazy';image.append(img);
    const tip=el('span','lot-link-tip','In an Easy Live partnership, clicking would open this exact lot on Easy Live Auction. This demo lot is fictional.');
    tip.id='live-lot-link-tip-'+lot.id;tip.setAttribute('role','tooltip');image.append(tip);
    a.setAttribute('aria-describedby',tip.id);
    const resetTip=()=>a.classList.remove('lot-link-tip-dismissed');
    a.addEventListener('mouseleave',resetTip);a.addEventListener('blur',resetTip);
    const position=el('div','live-position');position.append(el('span','live-number'),el('span','live-unit'));
    const state=el('div','live-state');
    const body=el('div','card-body');body.append(el('p','title',lot.title),el('p','house-line',lot.house));
    const meta=el('div','meta');meta.append(el('span','lot-number','Lot '+lot.number),el('span','estimate',lot.estimate));body.append(meta);
    a.append(image,position,state,body);
    shell.append(a);return shell;
  }
  function rank(info){return {now:0,next:1,waiting:1,upcoming:2,passed:3,ended:4,disconnected:2}[info.kind];}
  function render(){
    const s=api.read(),chosen=api.data.lots.filter(l=>s.selected.includes(l.id));
    qs('followed-count').textContent=chosen.length?String(chosen.length):'';
    const todayCount=chosen.filter(l=>api.status(l,s).auction.today).length;
    qs('today-selection-summary').textContent=`${todayCount} selected ${todayCount===1?'lot':'lots'} today · demo schedule`;
    qs('live-empty').hidden=chosen.length>0;grid.hidden=!chosen.length;
    qs('storage-warning').hidden=api.storageAvailable;
    const statusText={ready:'Ready · demo sales have not started',running:'Live now · simulated auctions advancing',paused:'Live now · simulation paused',disconnected:'Disconnected · positions unknown',ended:'Today’s simulated auctions have ended'}[s.mode];
    if(qs('sim-status').textContent!==statusText)qs('sim-status').textContent=statusText;
    qs('sim-toggle').textContent=s.mode==='running'?'Pause demo':s.mode==='ready'?'Start demo':s.mode==='ended'?'Restart demo':s.mode==='disconnected'?'Reconnect demo':'Resume demo';
    qs('sim-toggle').disabled=!chosen.length;
    qs('sim-step').disabled=!['running','paused'].includes(s.mode);
    qs('sim-disconnect').textContent=s.mode==='disconnected'?'Reconnect demo':'Disconnect demo';
    for(const [id,node] of nodes){if(!s.selected.includes(id)){if(node.contains(document.activeElement))qs('sim-toggle').focus({preventScroll:true});node.remove();nodes.delete(id);}}
    const previous=[...grid.children].map(n=>n.dataset.id);
    for(const lot of chosen){
      let node=nodes.get(lot.id);if(!node){node=createCard(lot);nodes.set(lot.id,node);grid.append(node);}
      const info=api.status(lot,s);node.className='card-shell live-'+info.kind;node.dataset.status=info.kind;
      node.querySelector('.live-number').textContent=info.kind==='now'?'On now':info.remaining===null?'—':String(info.remaining);
      node.querySelector('.live-unit').textContent=info.remaining!==null&&info.kind!=='now'?'lots to go':'';
      node.querySelector('.live-state').textContent=info.kind==='now'?(s.mode==='paused'?'Simulation paused':'Demo auction underway'):info.label;
      node.querySelector('.card').setAttribute('aria-label',`${lot.title}, ${info.kind==='now'?'On now':info.remaining!==null?info.remaining+' lots to go':info.label}. View in Lots`);
    }
    const sorted=[...chosen].sort((a,b)=>{const x=api.status(a,s),y=api.status(b,s);return rank(x)-rank(y)||(x.remaining??Infinity)-(y.remaining??Infinity)||(previous.indexOf(a.id)<0?999:previous.indexOf(a.id))-(previous.indexOf(b.id)<0?999:previous.indexOf(b.id));});
    const desired=sorted.map(l=>l.id),current=[...grid.children].map(n=>n.dataset.id);
    pending=s.mode!=='disconnected'&&desired.join()!==current.join();
    if(pending&&!blocked()){
      const old=new Map([...nodes].map(([id,n])=>[id,n.getBoundingClientRect()]));
      for(const lot of sorted)grid.append(nodes.get(lot.id));
      if(!reduce.matches)for(const lot of sorted){const node=nodes.get(lot.id),a=old.get(lot.id),b=node.getBoundingClientRect();if(a&&(a.x!==b.x||a.y!==b.y))node.animate([{transform:`translate(${a.x-b.x}px,${a.y-b.y}px)`},{transform:'translate(0,0)'}],{duration:280,easing:'ease-out'});}
      pending=false;
    }
    qs('sort-status').textContent=pending?'Order held while you browse':'Closest lots first';
    for(const a of api.data.auctions.filter(a=>a.today)){
      const row=qs('auction-'+api.data.auctions.indexOf(a));
      const current=a.order[s.cursors[a.id]];
      row.querySelector('span').textContent=`${a.name} · ${s.mode==='ready'?'ready':s.mode==='disconnected'?'position unknown':s.mode==='ended'||!current?'ended':'current lot '+current.number}`;
      row.querySelector('button').disabled=!['running','paused'].includes(s.mode)||!current;
    }
    if(s.mode==='running'&&!timer)timer=setInterval(()=>{if(document.visibilityState==='visible')api.advance();},2500);
    if(s.mode!=='running'&&timer){clearInterval(timer);timer=null;}
  }
  for(const a of api.data.auctions.filter(a=>a.today)){
    const row=el('div','auction-control');row.id='auction-'+api.data.auctions.indexOf(a);row.append(el('span',''));
    const button=el('button','','Advance this auction');button.type='button';button.setAttribute('aria-label','Advance '+a.name);button.addEventListener('click',()=>api.advance(a.id));row.append(button);qs('auction-controls').append(row);
  }
  const holdAnimations=()=>grid.querySelectorAll('.card-shell').forEach(n=>n.getAnimations().forEach(a=>a.pause()));
  const release=()=>{if(blocked())return;grid.querySelectorAll('.card-shell').forEach(n=>n.getAnimations().forEach(a=>a.play()));if(pending)render();};
  grid.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){pointerInside=true;holdAnimations();}});
  grid.addEventListener('pointerleave',()=>{pointerInside=false;release();});
  grid.addEventListener('pointerdown',()=>{touching=true;holdAnimations();});
  window.addEventListener('pointerup',()=>{touching=false;release();});
  window.addEventListener('pointercancel',()=>{touching=false;release();});
  grid.addEventListener('focusin',holdAnimations);
  grid.addEventListener('focusout',()=>setTimeout(release,0));
  const holdScroll=()=>{scrolling=true;holdAnimations();clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{scrolling=false;release();},200);};
  qs('cards-area').addEventListener('scroll',holdScroll,{passive:true});
  window.addEventListener('scroll',holdScroll,{passive:true});
  window.addEventListener('as-live-change',render);
  qs('sim-toggle').addEventListener('click',()=>{const mode=api.read().mode;if(mode==='ended')api.reset();api.mode(mode==='running'?'paused':'running');});
  qs('sim-step').addEventListener('click',()=>api.advance());qs('sim-reset').addEventListener('click',()=>api.reset());
  qs('sim-end').addEventListener('click',()=>api.mode('ended'));
  qs('sim-disconnect').addEventListener('click',()=>api.mode(api.read().mode==='disconnected'?'paused':'disconnected'));
  qs('example-lots').addEventListener('click',()=>api.examples());qs('empty-examples').addEventListener('click',()=>api.examples());
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape')grid.querySelectorAll('.card').forEach(card=>{
      if(card.matches(':hover, :focus-visible'))card.classList.add('lot-link-tip-dismissed');
    });
  });
  render();
  // Reuse the existing Lots tile configuration; do not introduce a new credential.
  window.auctionSavvyLeafletReady.then(async ready=>{
    if(!ready)return;
    const map=L.map('map',{center:[54.2,-2.5],zoom:6}),points=api.data.lots.map(l=>[l.coords.lat,l.coords.lng]);
    map.fitBounds(points,{padding:[30,30]});
    if(map.getZoom()>8)map.setZoom(8);
    try{
      const source=await (await fetch('../finds/index.html')).text();
      const url=source.match(/L\.tileLayer\('([^']+)'/)[1];
      L.tileLayer(url,{subdomains:'abcd',maxZoom:19,attribution:'&copy; OSM &copy; CARTO'}).on('tileerror',()=>{qs('live-map-note').textContent='Detailed map tiles could not load in this preview. Lot monitoring still works.';qs('live-map-note').hidden=false;}).addTo(map);
    }catch{qs('live-map-note').textContent='Detailed map could not load. Lot monitoring still works.';qs('live-map-note').hidden=false;}
    const marker=L.marker([0,0],{icon:L.divIcon({className:'',html:'<div class="pin-highlighted"></div>',iconSize:[16,16],iconAnchor:[8,8]})});
    const info=el('div','lot-map-card');map.getContainer().append(info);
    function positionInfo(){
      if(!info.classList.contains('visible'))return;
      const point=map.latLngToContainerPoint(marker.getLatLng()),size=map.getSize();
      const width=Math.min(238,Math.max(180,size.x-24));info.style.width=width+'px';
      const height=info.offsetHeight;let top=point.y+20;
      if(top+height>size.y-12)top=point.y-height-20;
      info.style.left=Math.round(Math.max(12,Math.min(point.x-width/2,size.x-width-12)))+'px';
      info.style.top=Math.round(Math.max(44,Math.min(top,size.y-height-12)))+'px';
    }
    map.on('move zoom resize',positionInfo);
    const show=node=>{if(!node)return;const lot=api.data.lots.find(l=>l.id===node.dataset.id);marker.setLatLng([lot.coords.lat,lot.coords.lng]).addTo(map);info.replaceChildren(el('div','lot-map-card-name',lot.house),el('div','lot-map-card-address',lot.location),el('div','lot-map-card-sale','Fictional auction · Lot '+lot.number));info.classList.add('visible');positionInfo();qs('map-panel').dataset.highlighted=lot.id;};
    const hide=()=>{map.removeLayer(marker);info.classList.remove('visible');delete qs('map-panel').dataset.highlighted;};
    grid.addEventListener('pointerover',e=>show(e.target.closest('.card-shell')));grid.addEventListener('pointerleave',hide);
    grid.addEventListener('focusin',e=>show(e.target.closest('.card-shell')));grid.addEventListener('focusout',e=>{if(!grid.contains(e.relatedTarget))hide();});
    window.addEventListener('as-live-change',()=>{if(qs('map-panel').dataset.highlighted&&!api.read().selected.includes(qs('map-panel').dataset.highlighted))hide();});
  }).catch(()=>{qs('live-map-note').textContent='Map could not load. Lot monitoring still works.';qs('live-map-note').hidden=false;});
})();
