(() => {
  'use strict';
  const $=id=>document.getElementById(id), host='https://yestersites-webring.jamesmweeksjr.chatgpt.site';
  const catalog=new Map(), localRows=window.GrubMembers;
  const tracks={nightshift:'station-id.wav',modem:'art/hold-music.wav',orbit:'horn.wav'};
  for (const row of localRows) {
    const base=host+'/members/'+row.slug+'/';
    catalog.set(base,{base,title:row.title,listed:false,subjects:[],sound:tracks[row.slug]?base+tracks[row.slug]:''});
  }
  const nativeFeed=/YesterNeighborhood\/1/.test(navigator.userAgent) && !!window.ReactNativeWebView;
  const parameters=new URLSearchParams(location.search);
  const mode=['playable','ring'].includes(parameters.get('mode'))?parameters.get('mode'):'all';
  const pool=$('discover-pool'), dial=$('feed-mode');
  pool.value=dial.value=mode;
  for(const control of [pool,dial])control.onchange=()=>{
    location.assign(location.pathname+(control.value==='all'?'':'?mode='+control.value));
  };
  const prefs=window.YesterPreferences, read=window.readYesterSetting;
  function list(key){const data=read(key,[]);return Array.isArray(data)?data.filter(v=>typeof v==='string'):[];}
  function record(key){const data=read(key,{});return data && typeof data==='object' && !Array.isArray(data)?data:{};}
  const tuning={likes:list('yester.likes'),skips:list('yester.skips')};
  const follows=record('yester.follows'), seenEditions=record('yester.seen-editions');
  const feed=new NeighborhoodFeed(catalog,mode,tuning), stations=[];
  const sessionId=crypto.randomUUID();
  let stationId=0,station=-1,visits=[],places=[],index=-1,undo=null;
  let manualMute=prefs.quiet,frame=null,loading=false,currentSound='',soundEnabled=false;
  let recent=read('yester.travel-log',[]);
  recent=Array.isArray(recent)?recent.filter(entry=>entry && typeof entry.title==='string' && clean(entry.url)).slice(0,40):[];
  let noticeTimer;
  function msg(text){
    const status=$('status');
    status.textContent=text;
    clearTimeout(noticeTimer);
    const visible=/copied|Enter a YesterSites|No more sites|only available|Stopped/i.test(text);
    status.className=visible?'notice':'visually-hidden';
    if(visible)noticeTimer=setTimeout(()=>{status.className='visually-hidden';},3500);
  }
  function store(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
  let saved=read('yester.bookmarks',[]);
  if(!Array.isArray(saved))saved=[];
  saved=saved.filter(entry=>entry && typeof entry.title==='string' && clean(entry.url));
  const current=()=>visits[index];
  function clean(raw){
    try {
      if (!raw) return null;
      const u=new URL(raw,location.origin);
      const sub=/^([a-z0-9-]{1,40})\.yestersites\.com$/.exec(u.hostname);
      if(sub && u.protocol==='https:' && !u.username && !u.password && !u.port && !['www','android','retropage','mail','smtp','pop','imap','ftp','api','admin','accounts','studio','assets','ns1','ns2'].includes(sub[1])){
        return clean('/members/'+sub[1]+u.pathname+u.search+u.hash);
      }
      if (u.origin===host || u.origin===location.origin) {
        const kept=u.search.slice(1).split('&').filter(part=>!['surfer','yester-standby'].includes(part.split('=')[0]));
        u.search=kept.join('&');
      }
      if(u.origin===location.origin && localRows.some(r=>u.pathname.startsWith('/'+r.slug+'/')))u.pathname='/members'+u.pathname;
      if(u.origin===location.origin && /^\/members\/[a-z0-9-]+\//.test(u.pathname))return new URL(u.pathname+u.search+u.hash,host).href;
      if(u.username || u.password || !['https:','http:'].includes(u.protocol))return null;
      if (u.origin===location.origin || (u.origin===host && !/^\/members\/[a-z0-9-]+\//.test(u.pathname))) return null;
      if (u.href.length > 8192) return null;
      return u.href;
    }catch{return null;}
  }
  function publicLink(url){
    if(!url)return '';
    const u=new URL(url),match=/^\/members\/([a-z0-9-]+)\/(.*)$/.exec(u.pathname);
    return u.origin===host && match?'https://'+match[1]+'.yestersites.com/'+match[2]+u.search+u.hash:url;
  }
  function baseOf(url){return typeof url==='string' && url.match(/^https:\/\/[^/]+\/members\/[a-z0-9-]+\//)?.[0];}
  function site(url){return catalog.get(baseOf(url));}
  function viewerUrl(url){const link=new URL(location.pathname,location.origin);
    if(mode!=='all')link.searchParams.set('mode',mode);
    link.searchParams.set('url',publicLink(url));return link;
  }
  function tool(id,icon,label,title){
    const el=$(id);
    el.querySelector('.glyph').className='glyph g-'+icon;
    el.querySelector('span').textContent=label;
    el.title=title;el.setAttribute('aria-label',title);
  }
  const grip=$('dock-handle'), menu=$('more-panel');
  const keys=$('page-keys');
  const nativeMenu=typeof menu.hidePopover==='function';
  const menuOpen=()=>nativeMenu?menu.matches(':popover-open'):!menu.hidden;
  function closeMenu(){
    if(nativeMenu)menu.hidePopover();
    else{menu.hidden=true;$('more').setAttribute('aria-expanded','false');}
  }
  if(!nativeMenu){
    menu.hidden=true;$('more').setAttribute('aria-expanded','false');
    $('more').onclick=()=>{
      if(menuOpen()){closeMenu();return;}
      placeMenu();menu.hidden=false;$('more').setAttribute('aria-expanded','true');
      menu.querySelector('select').focus();
    };
    document.addEventListener('pointerdown',e=>{
      if(menuOpen() && !menu.contains(e.target) && !$('more').contains(e.target))closeMenu();
    });
    document.addEventListener('keydown',e=>{
      if(menuOpen() && e.key==='Escape'){closeMenu();$('more').focus();}
    });
  }
  function placeMenu(){
    const rect=$('more').getBoundingClientRect();
    menu.style.right=Math.max(4,innerWidth-rect.right)+'px';
    menu.style.bottom=Math.max(0,innerHeight-rect.top+3)+'px';
    menu.style.maxHeight=Math.max(60,rect.top-10)+'px';
  }
  menu.addEventListener('beforetoggle',e=>{if(e.newState==='open')placeMenu();});
  window.addEventListener('resize',()=>{if(menuOpen())placeMenu();});
  // Close before opening a dialog so keyboard focus can return to More.
  menu.addEventListener('click',e=>{
    if(e.target.closest('button,a')){closeMenu();$('more').focus({preventScroll:true});}
  },true);
  window.addEventListener('blur',()=>setTimeout(()=>{
    if(document.activeElement?.tagName==='IFRAME')closeMenu();
  },0));
  function setBar(show){
    const moveFocus=!show && ($('bar').contains(document.activeElement) || keys.contains(document.activeElement));
    $('bar').hidden=!show;
    keys.hidden=!show;
    grip.setAttribute('aria-expanded',String(show));
    grip.title='Flick up for the next site. '+(show?'Tap or pull down to fold controls.':'Tap or pull up slowly for controls.');
    if(!show)closeMenu();
    if(moveFocus)grip.focus({preventScroll:true});
  }
  let idleTimer;
  function toggleKeys(){
    if(document.querySelector('dialog[open]') || document.fullscreenElement)return;
    closeMenu();
    keys.hidden=!keys.hidden;
    activity();
  }
  function activity(){
    clearTimeout(idleTimer);
    if(!prefs.idle)return;
    idleTimer=setTimeout(()=>{
      if(turn || settle || handleStart || keys.querySelector(':focus-visible') || (finePointer && keys.matches(':hover')) || document.querySelector('dialog[open]') || menuOpen() || $('address')===document.activeElement || $('bar').querySelector(':focus-visible'))return;
      setBar(false);
    },6000);
  }
  const finePointer=matchMedia('(hover: hover) and (pointer: fine)').matches;
  keys.addEventListener('pointerleave',activity);
  keys.addEventListener('click',activity);
  keys.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();setBar(false);}
  });
  for(const event of ['pointermove','pointerdown','keydown','focusout'])document.addEventListener(event,activity,{passive:true});
  document.addEventListener('close',activity,true);
  window.addEventListener('ring-preference',activity);
  activity();
  function update(){
    const url=current(), row=site(url),marked=saved.some(b=>clean(b.url)===url);
    for(const id of ['stop','mark','share'])$(id).disabled=!url;
    if(document.activeElement!==$('address'))$('address').value=publicLink(url);
    $('caption').textContent=row?.title||'Member site';$('prev').disabled=index<1 && station<1;
    const ahead=index<visits.length-1;tool('next','next',ahead?'Forward':'Next',ahead?'Forward one page':'Next site');
    const liked=tuning.likes.includes(baseOf(url));
    $('like').disabled=!baseOf(url);
    $('like').setAttribute('aria-pressed',String(liked));
    $('like').title=liked?'Unlike this site':'Like this site for more like it';
    $('like').setAttribute('aria-label',$('like').title);
    $('skip').disabled=!row?.listed;
    $('display-address').textContent=url?new URL(publicLink(url)).host:'';
    $('mark').querySelector('span').textContent=marked?'Saved':'Save';
    $('mark').title=marked?'Remove bookmark':'Bookmark this page';
    $('mark').setAttribute('aria-label',$('mark').title);
    $('mark').setAttribute('aria-pressed',String(marked));
    tool('stop',loading?'stop':'reload',loading?'Stop':'Reload',loading?'Stop loading':'Reload this page');
    tool('sound',manualMute?'mute':'sound',manualMute?'Unmute':'Mute',manualMute?'Unmute site sound':'Mute site sound');
    $('sound').setAttribute('aria-pressed',String(manualMute));
    if(url){
      $('full-browser').hidden=!nativeFeed;
      $('open-app').hidden=nativeFeed || !/Android/i.test(navigator.userAgent);
      if(parameters.get('shared')==='1' && !$('open-app').hidden){$('open-app').textContent='Open in app';$('undo-feed').after($('open-app'));}
      if(!$('open-app').hidden)$('open-app').href='intent://browse?url='+encodeURIComponent(publicLink(url))+'#Intent;scheme=yester;package=world.roddy.yester;S.browser_fallback_url='+encodeURIComponent(viewerUrl(url).href)+';end';
      const link=viewerUrl(url),next=link.pathname+link.search;
      const state={yester:stations[station].id,index,url};
      if(history.state?.yester!==state.yester || history.state.index!==index || location.pathname+location.search!==next){
        if(history.state?.yester?.startsWith(sessionId+'/') && !restoringHistory)history.pushState(state,'',next);
        else history.replaceState(state,'',next);
      }
    }
  }
  let restoringHistory=false;
  window.addEventListener('popstate',e=>{
    const url=clean(new URL(location.href).searchParams.get('url')||'');if(!url)return;
    restoringHistory=true;
    try{
      const i=stations.findIndex(entry=>entry.id===e.state?.yester);
      if(i>=0 && stations[i].visits[e.state.index]===url){stations[i].index=e.state.index;activateStation(i);load();}
      else navigate(url);
    }finally{restoringHistory=false;}
  });
  window.addEventListener('member-domains-ready',update);
  const radio=$('radio');
  function silence(){radio.pause();radio.removeAttribute('src');radio.load();}
  function play(){
    if(!soundEnabled || !currentSound) return;
    if(radio.getAttribute('src')!==currentSound)radio.src=currentSound;
    const requested=currentSound;
    radio.play().catch(error=>{
      if(requested!==currentSound || !soundEnabled || error.name==='AbortError')return;
      if(error.name==='NotAllowedError'){soundEnabled=false;manualMute=true;frameSound();update();msg('Playback needs another tap on Unmute.');}
      else msg('This soundtrack is unavailable.');
    });
  }
  function track(value){
    if(value===currentSound)return;
    silence();currentSound=value;play();
  }
  function push(url){
    if(current()===url)return;
    visits.splice(index+1);places.splice(index+1);visits.push(url);index++;
    stations[station].index=index;
  }
  function newStation(url){return {id:sessionId+'/'+(++stationId),visits:[url],places:[],index:0};}
  function activateStation(i){
    station=i;
    const entry=stations[i];visits=entry.visits;places=entry.places;index=entry.index;
    feed.visited(baseOf(current()));
  }
  function navigate(raw){
    const url=clean(raw);if(!url)return false;
    if(baseOf(url)!==baseOf(current())){
      stations.splice(station+1,Infinity,newStation(url));
      activateStation(station+1);
    }else push(url);
    load();return true;
  }
  const viewport=$('view'), strip=document.createElement('div');
  strip.className='page-strip';
  viewport.prepend(strip);
  let previousFrame=null, nextFrame=null, turn=null, settle=null, handleStart=null;
  const spares=new Map();
  let lastPainted=null;
  function uncover(){
    if(!lastPainted)return;
    lastPainted.classList.remove('held-page');
    if(![frame,previousFrame,nextFrame].includes(lastPainted))lastPainted.remove();
    lastPainted=null;
  }
  function isFresh(page){return !page.editionTime || !(site(page.pageUrl)?.updated>page.editionTime);}
  function takeSpare(url,offset){
    const page=spares.get(url);
    if(page){
      spares.delete(url);if(!isFresh(page)){page.remove();return null;}
      position(page,offset);
    }
    return page;
  }
  function send(page,data){
    page?.contentWindow?.postMessage(data,new URL(page.src).origin);
  }
  function frameSound(){
    send(frame,{surfer:'sound',enabled:soundEnabled,muted:manualMute});
  }
  function configurePage(page,active){
    if(!page.ready)return;
    send(page,{surfer:'page-state',active});
    if(!active){send(page,{surfer:'page-gestures',enabled:false});return;}
    configureGestures();
    frameSound();
    track(page.ready.sound || site(current())?.sound || '');
  }
  function makeFrame(url,offset){
    const page=document.createElement('iframe'),u=new URL(publicLink(url));
    const member = new URL(url).origin===host;
    if(member) u.search += (u.search?'&':'?')+'surfer=1'+(offset?'&yester-standby=1':'');
    page.external = !member;
    page.pageUrl=url;page.editionTime=site(url)?.updated||0;
    page.title=pageName(url);
    page.setAttribute('sandbox',page.external?'allow-scripts allow-forms':'allow-same-origin allow-scripts allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox');
    page.referrerPolicy='no-referrer';
    if(!page.external)page.allow='autoplay; fullscreen *; gamepad *; picture-in-picture';
    position(page,offset);
    page.addEventListener('load',()=>{
      page.loaded=true;
      if(page===frame){uncover();loading=false;update();msg('Ready');remember(current());}
      if(page.isConnected)warm();
    });
    page.src=u.href;
    strip.append(page);
    return page;
  }
  function position(page,offset){
    page.dataset.slot=String(offset);
    page.style.transform='translateX('+offset*100+'%)';
    page.inert=offset!==0;
    page.tabIndex=offset?-1:0;
    if(offset)page.setAttribute('aria-hidden','true');else page.removeAttribute('aria-hidden');
  }
  function destination(direction){
    const entry=stations[station+direction];
    if(entry)return entry.visits[entry.index];
    const here=baseOf(current()),plan=feed.plan(here);
    let base=plan[0];
    if(direction<0){
      if(mode==='ring'){
        const ordered=[...catalog.values()].filter(r=>r.listed && r.base!==here && !tuning.skips.includes(r.base)).map(r=>r.base).sort();
        base=ordered.filter(url=>url<here).at(-1)||ordered.at(-1);
      }else base=plan.length>1?plan.at(-1):null;
    }
    return base && (mode!=='playable' && prefs.edition==='text'?base+'text.html':base);
  }
  const conserve=navigator.connection?.saveData || ['slow-2g','2g'].includes(navigator.connection?.effectiveType) || navigator.deviceMemory<=2;
  function warm(){
    if(!frame)return;
    function neighbor(page,direction){
      const url=destination(direction);
      if(page && page.pageUrl===url && isFresh(page))return page;
      if(page && page!==lastPainted)page.remove();
      if(!url || (conserve && !frame.ready && !frame.loaded))return null;
      return takeSpare(url,direction)||makeFrame(url,direction);
    }
    nextFrame=neighbor(nextFrame,1);previousFrame=neighbor(previousFrame,-1);
    // Spend spare bandwidth only after the active page and the next turn have loaded.
    const upcoming=feed.queue.map(url=>mode!=='playable' && prefs.edition==='text'?url+'text.html':url)
      .filter(url=>![current(),nextFrame?.pageUrl,previousFrame?.pageUrl].includes(url)).slice(0,2);
    for(const [url,page] of spares)if(!upcoming.includes(url) || !isFresh(page)){page.remove();spares.delete(url);}
    if(conserve || !frame.loaded || !nextFrame?.loaded || turn || settle)return;
    for(const url of upcoming){
      if(!spares.has(url))spares.set(url,makeFrame(url,2));
      if(!spares.get(url).loaded)break;
    }
  }
  function load(reload=false){
    cancelTurn();
    const url=current(),old=frame,candidates=[...new Set([frame,previousFrame,nextFrame,lastPainted].filter(Boolean))];
    function claim(url){
      const i=candidates.findIndex(page=>page.pageUrl===url && isFresh(page));
      if(i!==-1)return candidates.splice(i,1)[0];
    }
    frame=(!reload && (claim(url)||takeSpare(url,0))) || makeFrame(url,0);
    previousFrame=claim(destination(-1));nextFrame=claim(destination(1));
    if(!lastPainted && old && old!==frame && (old.ready||old.loaded) && !frame.ready && !frame.loaded){
      lastPainted=old;old.classList.add('held-page');old.inert=true;old.setAttribute('aria-hidden','true');
    }
    if(lastPainted && ![frame,previousFrame,nextFrame].includes(lastPainted))position(lastPainted,3);
    for(const page of candidates)if(page!==lastPainted)page.remove();
    if(frame.ready||frame.loaded)uncover();
    if(old!==frame && old?.isConnected)configurePage(old,false);
    for(const [offset,page] of [[-1,previousFrame],[0,frame],[1,nextFrame]])if(page)position(page,offset);
    track('');loading=!frame.loaded;
    update();msg(loading?'Opening '+frame.title+'…':'Ready');
    if(frame.ready || frame.loaded)remember(url);
    configurePage(frame,true);
    if(frame.ready && places[index])send(frame,{surfer:'restore-place',url:frame.ready.url,place:places[index]});
    warm();
  }
  let queuedTurn;
  function advance(direction){
    const url=destination(direction);
    if(!url && refreshing){
      const waiting={entry:stations[station],page:current()};
      queuedTurn=waiting;
      refreshing.then(()=>{
        if(queuedTurn===waiting && stations[station]===waiting.entry && current()===waiting.page)advance(direction);
      }).catch(()=>{if(queuedTurn===waiting)msg('Grub is offline. Try Next again.');});
      return false;
    }
    queuedTurn=null;
    if(!url){msg('No more sites in this selection.');return false;}
    if(stations[station+direction])activateStation(station+direction);
    else if(direction<0){
      stations.unshift(newStation(url));activateStation(0);
    }else return navigate(url);
    load();return true;
  }
  function historyStep(step){
    index+=step;stations[station].index=index;load();
  }
  function forward(){if(index<visits.length-1)historyStep(1);else advance(1);}
  function back(){if(index>0)historyStep(-1);else if(station>0)advance(-1);}
  window.addEventListener('message',e=>{
    const page=[frame,previousFrame,nextFrame,...spares.values()].find(p=>p && e.source===p.contentWindow);
    if(!page || page.external || e.origin!==new URL(page.src).origin || !e.data)return;
    const d=e.data;
    if(d.surfer==='ready'){
      const url=clean(d.url);
      if(!url || new URL(publicLink(url)).origin!==e.origin)return;
      page.ready={url:d.url,sound:typeof d.sound==='string' && /^https:\/\//.test(d.sound)?d.sound:''};
      if(page===frame){
        uncover();
        if(url!==current()){page.pageUrl=url;push(url);load();return;}
        remember(url);
      }
      const entry=stations[station+Number(page.dataset.slot)];
      if(entry?.visits[entry.index]===url && entry.places[entry.index])send(page,{surfer:'restore-place',url:d.url,place:entry.places[entry.index]});
      configurePage(page,page===frame);
      if(page===frame)warm();
      return;
    }
    if(page!==frame)return;
    if(d.surfer==='blank-tap'){toggleKeys();return;}
    if(d.surfer==='page-drag'){pageDrag(d);return;}
    if(d.surfer==='swipe'){if(prefs.gestures){advance(d.forward?1:-1);tick();}return;}
    const url=clean(d.url);
    if(!url)return;
    if(d.surfer==='reading-place' && url===current() && Number.isFinite(d.place?.y) && d.place.y>=0){
      const {y,top,path}=d.place;
      places[index]=Array.isArray(path) && path.length<=24 && path.every(i=>Number.isInteger(i)&&i>=0) && Number.isFinite(top)?{y,top,path}:{y};
    }
    if(d.surfer==='link')navigate(url);
  });
  $('next').onclick=forward;$('prev').onclick=back;
  $('stop').onclick=()=>{
    if(!loading)return load(true);
    cancelTurn();frame=previousFrame=nextFrame=lastPainted=null;spares.clear();strip.replaceChildren();
    track('');loading=false;update();msg('Stopped. Select Reload to try again.');
  };
  $('address-form').onsubmit=e=>{
    e.preventDefault();const v=$('address').value.trim(), row=[...catalog.values()].find(x=>x.title.toLowerCase()===v.toLowerCase()||new URL(x.base).pathname.split('/').filter(Boolean).at(-1)===v);
    if(row || !v.includes(':') && !v.startsWith('/')) {
      if(row){$('address').blur();return navigate(row.base);}
    }
    const candidate=/^[\w.-]+\.[a-z]{2,}(?:\/|$)/i.test(v)?'https://'+v:v;
    if(clean(candidate)){$('address').blur();navigate(candidate);}
    else{msg('Enter a YesterSites URL or a listed site name.');$('address').select();}
  };
  $('sound').onclick=()=>{
    manualMute=!manualMute;soundEnabled=!manualMute;update();frameSound();
    if(!soundEnabled){radio.pause();msg('Sound muted.');}
    else{play();msg(currentSound?'Sound on.':'Site media sound enabled.');}
  };
  const shelf=$('shelf');
  let librarySection='saved';
  function pageName(url){
    const row=site(url);
    return row?.title||new URL(publicLink(url)).hostname.split('.')[0];
  }
  function remember(url){
    if(!url)return;
    const display=publicLink(url);
    if(prefs.launch==='resume')store('yester.last-page',display);
    const row=site(url);
    if(frame && !frame.editionTime && row?.updated)frame.editionTime=row.updated;
    if(row && (follows[row.base] || follows[row.creatorKey]) && frame?.editionTime>(seenEditions[row.base]||0)){
      seenEditions[row.base]=frame.editionTime;store('yester.seen-editions',seenEditions);
    }
    if(!prefs.log)return;
    const title=pageName(url);
    if(recent[0]?.url===display && recent[0].title===title)return;
    recent=[{url:display,title},...recent.filter(entry=>entry.url!==display)].slice(0,40);
    store('yester.travel-log',recent);
  }
  function showLibrary(section){
    librarySection=section;
    const row=site(current()),travel=section==='recent';
    for(const [id,key,label] of [['follow-site',row?.base,'site'],['follow-creator',row?.creatorKey,'creator']]){
      const button=$(id);button.disabled=!row?.listed || !key;
      button.textContent=(follows[key]?'Unfollow ':'Follow ')+(label==='creator'?(row?.creator||label):label);
      button.setAttribute('aria-pressed',String(!!follows[key]));
      button.onclick=()=>{
        if(follows[key])delete follows[key];else follows[key]={since:Date.now(),label:label==='site'?row.title:row.creator};
        store('yester.follows',follows);showLibrary(section);
      };
    }
    $('updates-heading').hidden=section!=='updates';
    $('show-following').setAttribute('aria-pressed',String(section==='following'));
    $('show-updates').setAttribute('aria-pressed',String(section==='updates'));
    let rows=travel?recent:saved;
    if(section==='updates')rows=[...catalog.values()].filter(r=>{
      const subscriptions=[follows[r.base],follows[r.creatorKey]].filter(Boolean);
      return r.listed && subscriptions.length && r.updated>Math.max(seenEditions[r.base]||0,Math.min(...subscriptions.map(f=>f.since)));
    }).sort((a,b)=>b.updated-a.updated).map(r=>({title:r.title,url:r.updateUrl||r.base}));
    if(section==='following')rows=Object.entries(follows).map(([key,f])=>({title:f.label,key,url:catalog.get(key)?.base ||
      [...catalog.values()].find(r=>r.creatorKey===key)?.base}));

    $('show-saved').setAttribute('aria-pressed',String(!travel));
    $('show-recent').setAttribute('aria-pressed',String(travel));
    $('clear-recent').hidden=!travel || !rows.length;
    $('saved-list').replaceChildren();
    $('empty').hidden=!!rows.length;
    $('empty').textContent=travel?(prefs.log?'No pages in the travel log yet.':'The travel log is switched off in Settings.'):'No bookmarks yet.';
    if(section==='updates')$('empty').textContent=Object.keys(follows).length?'You’re caught up.':'Follow a site or creator to see new editions here.';
    if(section==='following')$('empty').textContent='No subscriptions on this device yet.';
    for(const entry of rows){
      const li=document.createElement('li'),go=document.createElement('button');
      const title=document.createElement('span'),path=document.createElement('span');
      title.className='visit-label';title.textContent=entry.title;
      path.className='visit-path';path.textContent=entry.key?.startsWith('/creators/')?'Creator subscription':entry.url?publicLink(clean(entry.url)).slice(8):'Site subscription';
      go.append(title,path);
      go.disabled=!entry.url;go.onclick=()=>{shelf.close();navigate(entry.url);};
      li.append(go);
      if(section==='saved' || section==='following'){
        const remove=document.createElement('button');remove.textContent='Remove';
        remove.setAttribute('aria-label','Remove '+entry.title);
        remove.onclick=()=>{
          if(entry.key){delete follows[entry.key];store('yester.follows',follows);}
          else{saved=saved.filter(b=>b!==entry);store('yester.bookmarks',saved);}
          showLibrary(section);update();
          ($('saved-list').querySelector('button')||$('show-saved')).focus();
        };
        li.append(remove);
      }
      $('saved-list').append(li);
    }
  }
  $('show-updates').onclick=()=>showLibrary('updates');
  $('show-following').onclick=()=>showLibrary('following');
  $('show-saved').onclick=()=>showLibrary('saved');
  $('show-recent').onclick=()=>showLibrary('recent');
  $('clear-recent').onclick=()=>{recent=[];store('yester.travel-log',recent);showLibrary('recent');$('show-recent').focus();};
  $('mark').onclick=()=>{
    const url=current();
    if(saved.some(b=>clean(b.url)===url))saved=saved.filter(b=>clean(b.url)!==url);
    else saved.push({url:publicLink(url),title:pageName(url)});
    if(!store('yester.bookmarks',saved))msg('Bookmarks only available during this visit.');
    update();
  };
  $('bookmarks').onclick=()=>{showLibrary(librarySection);shelf.showModal();refreshDirectory().catch(()=>{});};
  $('like').onclick=()=>{
    const base=baseOf(current());if(!base)return;
    const liked=tuning.likes.includes(base);
    tuning.likes=liked?tuning.likes.filter(value=>value!==base):[...tuning.likes,base];
    store('yester.likes',tuning.likes);feed.queue=[];warm();update();
    msg(liked?'Site like removed.':'Site liked.');
  };
  $('skip').onclick=()=>{
    const row=site(current());if(!row?.listed || tuning.skips.includes(row.base))return;
    const original=stations[station],oldForward=stations.splice(station+1);
    tuning.skips.push(row.base);store('yester.skips',tuning.skips);
    feed.queue=[];warm();advance(1);
    undo=()=>{
      tuning.skips=tuning.skips.filter(base=>base!==row.base);store('yester.skips',tuning.skips);
      feed.queue=[];
      const i=stations.indexOf(original);
      if(i<0){warm();return;}
      if(oldForward.length)stations.splice(i+1,Infinity,...oldForward);
      activateStation(i);load();
    };
    $('undo-feed').hidden=false;update();msg('Skipped '+row.title+'.');
  };
  $('reset-tuning').onclick=()=>{
    tuning.likes=[];tuning.skips=[];store('yester.likes',[]);store('yester.skips',[]);
    feed.queue=[];undo=null;$('undo-feed').hidden=true;
    if(current()){warm();update();}else{viewport.querySelector('.retry-feed')?.remove();start();}
    $('settings-result').textContent='Discovery tuning reset';
  };
  $('undo-feed').onclick=()=>{undo?.();undo=null;$('undo-feed').hidden=true;update();msg('Undone.');};
  $('full-browser').onclick=()=>{if(nativeFeed && current())window.ReactNativeWebView.postMessage(JSON.stringify({type:'browser',ticket:window.yesterTicket,url:publicLink(current())}));};
  const shareBox=$('share-box');
  let sharePage, shareHref;
  function nativeAction(type,url){
    window.ReactNativeWebView.postMessage(JSON.stringify({type,ticket:window.yesterTicket,url}));
  }
  $('share').onclick=()=>{
    if(!current())return;
    const link=viewerUrl(current());link.searchParams.set('shared','1');
    shareHref=link.href;
    sharePage={url:publicLink(current()),title:pageName(current()).slice(0,160)};
    $('share-title').textContent=sharePage.title;
    $('share-address').textContent=sharePage.url;
    $('manual-copy').hidden=true;
    $('system-share').hidden=!nativeFeed && typeof navigator.share!=='function';
    $('share-result').textContent=frame?.external?'Last known address for this outside page.':'';
    setBar(true);shareBox.showModal();
    if(nativeFeed && window.yesterShareBridge===1)window.ReactNativeWebView.postMessage(JSON.stringify({type:'sheet',ticket:window.yesterTicket,open:true}));
  };
  shareBox.addEventListener('close',()=>{
    activity();
    if(nativeFeed && window.yesterShareBridge===1)window.ReactNativeWebView.postMessage(JSON.stringify({type:'sheet',ticket:window.yesterTicket,open:false}));
  });
  $('copy-page').onclick=async()=>{
    try {
      if(nativeFeed && window.yesterShareBridge===1){nativeAction('copy',shareHref);return;}
      await navigator.clipboard.writeText(shareHref);
      $('share-result').textContent='Copied';
    } catch {
      $('manual-copy').hidden=false;$('share-url').value=shareHref;$('share-url').select();
      $('share-result').textContent='Select and copy the link.';
    }
  };
  $('system-share').onclick=async()=>{
    if(nativeFeed){nativeAction('share',shareHref);return;}
    try {await navigator.share({title:sharePage.title,url:shareHref});}
    catch(error){if(error.name!=='AbortError')$('share-result').textContent='Use Copy link to share this page.';}
  };
  $('buddy-share').onclick=()=>{
    const buddy=new URL('https://buddy.roddy.world/share/');
    buddy.hash=new URLSearchParams({...sharePage,theme:document.body.dataset.theme}).toString();
    if(nativeFeed && window.yesterShareBridge===1){nativeAction('buddy',buddy.href);return;}
    window.open(buddy.href,'_blank','noopener,noreferrer');
  };
  function tick(){if(prefs.tactile)navigator.vibrate?.(12);}
  function cancelTurn(){
    if(turn)cancelAnimationFrame(turn.paint);
    settle?.cancel();settle=null;turn=null;
    strip.style.transform='';
  }
  function finishTurn(direction){
    if(!turn)return;
    cancelAnimationFrame(turn.paint);
    const from=turn.painted, width=turn.width, to=-direction*width;
    turn=null;
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.min(225,100+125*Math.abs(to-from)/width);
    const transform=x=>'translate3d('+x+'px,0,0)';
    strip.style.transform=transform(to);
    const animation=strip.animate([{transform:transform(from)},{transform:transform(to)}],{duration,easing:'cubic-bezier(.2,.7,.25,1)'});
    settle=animation;
    animation.onfinish=()=>{
      if(settle!==animation)return;
      if(direction){tick();advance(direction);}else cancelTurn();
    };
  }
  function pageDrag(sample){
    if(settle)return;
    if(!prefs.gestures || !frame || document.querySelector('dialog[open]') || sample.phase==='cancel'){finishTurn(0);return;}
    const {dy,elapsed,held,phase}=sample;
    if(!['move','end'].includes(phase) || ![sample.dx,dy,elapsed].every(Number.isFinite) || elapsed<0 || typeof held!=='boolean')return;
    // Older member pages report pointer coordinates relative to their own frame.
    const dx=Number.isFinite(sample.dragX)?sample.dragX:
      Number.isFinite(sample.localDx)?sample.localDx+(turn?.painted||0):sample.dx;
    const distance=Math.abs(dx),dir=dx<0?1:-1,page=dir>0?nextFrame:previousFrame;
    if(!turn && (distance<9 || distance<=Math.abs(dy)*1.25))return;
    if(!turn)turn={width:strip.clientWidth,target:0,painted:0,paint:0};
    const width=turn.width;
    turn.target=page?Math.max(-width,Math.min(width,dx)):0;
    if(!turn.paint && phase==='move'){
      turn.paint=requestAnimationFrame(()=>{
        turn.paint=0;
        turn.painted=turn.target;
        strip.style.transform='translate3d('+turn.painted+'px,0,0)';
      });
    }
    const threshold=Math.min(176,Math.max(80,width*.38));
    const flick=!held && distance>=38 && distance/Math.max(elapsed,1)>=.58;
    if(held && page && distance>=threshold)finishTurn(dir);
    else if(phase==='end')finishTurn(page && (distance>=threshold || flick)?dir:0);
  }
  let handleDragged=false;
  grip.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    clearTimeout(idleTimer);
    handleStart={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp};
    handleDragged=false;
    grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener('pointerup',e=>{
    if(handleStart?.id!==e.pointerId)return;
    const dy=e.clientY-handleStart.y,dx=e.clientX-handleStart.x,ms=Math.max(1,e.timeStamp-handleStart.time);
    handleDragged=Math.max(Math.abs(dy),Math.abs(dx))>=12;
    if(!handleDragged || Math.abs(dy)<=Math.abs(dx))return;
    if(prefs.gestures && dy<=-34 && ms<=300 && -dy/ms>=.55){if(advance(1))tick();}
    else setBar(dy<0);
  });
  grip.addEventListener('pointercancel',()=>{handleDragged=true;});
  grip.addEventListener('lostpointercapture',()=>{handleStart=null;activity();});
  grip.addEventListener('click',e=>{
    if(!handleDragged || e.detail===0){
      const open=$('bar').hidden || keys.hidden;
      setBar(open);
      if(open && e.detail===0)$('like').focus({preventScroll:true});
    }
    handleDragged=false;activity();
  });
  function configureGestures(){
    if(frame)frame.contentWindow?.postMessage({surfer:'page-gestures',enabled:prefs.gestures},new URL(frame.src).origin);
  }
  window.addEventListener('resize',cancelTurn);
  window.addEventListener('ring-preference',e=>{
    if(e.detail==='gestures'){cancelTurn();configureGestures();}
    if(e.detail==='edition' && frame){
      cancelTurn();
      warm();
    }
  });
  window.addEventListener('pagehide',()=>radio.pause());
  $('address').addEventListener('keydown',e=>{
    if(e.key==='Escape'){$('address').value=publicLink(current());$('address').blur();}
  });
  window.addEventListener('keydown',e=>{
    if(e.altKey && e.key.toLowerCase()==='l' && !document.querySelector('dialog[open]')){
      e.preventDefault();setBar(true);$('address').focus();$('address').select();return;
    }
    if(e.ctrlKey || e.altKey || e.metaKey || e.shiftKey)return;
    if(e.target.closest('input,textarea,select,button,summary,a,details,[contenteditable]')||document.querySelector('dialog[open]'))return;
    if(e.key==='ArrowRight')forward();else if(e.key==='ArrowLeft')back();});
  window.addEventListener('ring-preference',e=>{
    if(e.detail==='quiet'){
      manualMute=prefs.quiet;
      if(manualMute){soundEnabled=false;radio.pause();}
      frameSound();update();
    }
    if(e.detail==='launch' && prefs.launch==='resume' && current())store('yester.last-page',publicLink(current()));
    if(e.detail==='fold' && matchMedia('(max-width: 640px)').matches)setBar(!prefs.fold);
  });
  const explicit=clean(new URLSearchParams(location.search).get('url')||'');
  const previous=prefs.launch==='resume' && clean(read('yester.last-page',''));
  let refreshing;
  function refreshDirectory(){
    if(refreshing)return refreshing;
    refreshing=(async()=>{
      const rows=[],cursors=new Set();let cursor;
      do{
        const u=new URL('/api/directory',host);if(cursor)u.searchParams.set('cursor',cursor);
        const data=await window.fetchGrubDirectoryPage(u.href);
        rows.push(...data.sites);cursor=data.nextCursor;
        if(cursor && cursors.has(cursor))throw Error('Repeated directory page.');
        cursors.add(cursor);
      }while(cursor);
      for(const row of catalog.values())row.listed=false;
      for(const m of rows){
        if(m.listed!==true || !/^[a-z0-9-]{1,40}$/.test(m.slug))continue;
        const base=host+'/members/'+m.slug+'/',update=clean(m.updateUrl||'');
        catalog.set(base,{base,title:m.title,creator:m.creator,creatorKey:m.creatorUrl,updated:Date.parse(m.updatedAt)||0,
          subjects:[...new Set([...(m.categories||[]),...(m.tags||[]),...(m.keywords||[]).slice(0,3)])],
          playable:(m.capabilities||[]).includes('playable'),listed:true,updateUrl:baseOf(update)===base?update:base,
          sound:catalog.get(base)?.sound||''});
      }
      if(current() && (frame?.ready || frame?.loaded))remember(current());
      if(current()){warm();update();}if(shelf.open)showLibrary(librarySection);
    })().finally(()=>{refreshing=null;});
    return refreshing;
  }
  if(explicit)navigate(explicit);
  else msg('Tuning in to Grub…');
  async function start(){
    try{
      await refreshDirectory();
      if(current())return;
      const resume=site(previous);
      const base=resume?.listed && (mode!=='playable'||resume.playable)?previous:destination(1);
      if(base){navigate(base);return;}
      msg('No sites in this selection. Try a different Discover mode.');
    }catch{if(current())return;msg('Grub is offline.');}
    const retry=document.createElement('button');retry.className='retry-feed';retry.textContent='Retry discovery';
    retry.onclick=()=>{retry.remove();start();};viewport.append(retry);
  }
  start();
  if(prefs.fold && matchMedia('(max-width: 640px)').matches)setBar(false);
})();
