/* Sillok. Each scene has an editorial key independent of its date and record. */
(() => {
'use strict';
const db=SILL, dates=Object.keys(db.calendar), available=dates.filter(d=>keys(d).length);
const byId=id=>document.getElementById(id), feed=byId('feed'), mast=byId('mast'), dateButton=byId('date'), savedButton=byId('saved');
const panel=byId('panel'), head=byId('panel-head'), pane=byId('body'), foot=byId('panel-foot'), notice=byId('notice');
const initialKey=document.documentElement.dataset.entry, root=new URL(initialKey?'../../':'./',location.href);
const dayLink=byId('day-next');
const portable=!!byId('sources'), published=!portable && /^https?:$/.test(location.protocol);
const wide=matchMedia('(min-width:660px)'),margins=matchMedia('(min-width:1020px) and (min-width:62rem)');
const intro=['For 472 years, historians at Korea’s royal court recorded the affairs of the kingdom, day by day.',
             'Reading through those records, it’s easy to become interested in someone who was only mentioned in passing.'];
const aboutLead=[intro[0],'These stories follow ordinary people who appear in those records, sometimes only in passing.'];
const names='January February March April May June July August September October November December'.split(' ');
const months=[...new Set(dates.map(d=>d.slice(0,7)))];
const announcements=byId('status'), readings=new Map();
const say=msg=>{announcements.textContent=msg};
const localKeys={seen:'sillok.seen.1',saved:'sillok.saved.1'};
const stored=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(localKeys[key]))??fallback}catch{return fallback}};
function store(key,v){try{localStorage.setItem(localKeys[key],JSON.stringify(v));return true}catch{return false}}
function keys(d){return db.readings[d]||[]}
const valid=(d,k)=>Object.hasOwn(db.calendar,d)&&(!k||keys(d).includes(k));
const exists=k=>typeof k==='string'&&Object.hasOwn(db.scenes,k);
function seoul(){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const p=t=>parts.find(x=>x.type===t).value;
  return [p('year'),p('month'),p('day')].join('-')
}
const dateYear=d=>+d.slice(0,4), monthName=d=>names[+d.slice(5,7)-1];
const pretty=(d,brief=false)=> (brief?monthName(d).slice(0,3):monthName(d))+' '+Number(d.slice(-2));
const full=d=>pretty(d)+', '+dateYear(d);
function lunar(slot){
  const [m,n]=slot.replace(/^L/,'').split('-').map(Number);
  return (slot.startsWith('L')?'Leap month ':'Lunar month ')+m+', day '+n
}
const short=s=>s.length>60?s.slice(0,59).replace(/\s+\S*$/,'')+'…':s;
const title=k=>db.scenes[k].who||short(db.scenes[k].p[0]);
const annals=s=>db.books[s.id.slice(0,3)];
const recordLink=(id,korean=false)=>'https://sillok.history.go.kr/id/'+(korean?'k'+id.slice(1):id);
function today(){const d=seoul();return valid(d)?d:null}
function landing(){return today()||(seoul()>dates.at(-1)?dates.at(-1):dates[0])}
function savedList(){
  const l=stored('saved',[]);
  return Array.isArray(l)?l.filter(s=>s&&exists(s.k)&&valid(s.d,s.k)):[]
}
let saved=savedList(), seq=0, route, current, cursor, groups=[], expanded={}, lastY=0;
let popup='', selected='', listPos=0, menuMonth=0, timer, moment, lastAnchor, pause=false;
let nextPaint=0, autoHide=false, scrollDir=0, scrollRun=0;
const paths={
  bookmark:'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z',
  down:'m6 9 6 6 6-6',prev:'m15 6-6 6 6 6',next:'m9 6 6 6-6 6',close:'M6 6l12 12M6 18 18 6',
  shuffle:'M3 6h2c4 0 9 12 13 12h3m-3-3 3 3-3 3M3 18h2c1.5 0 3-1.5 5-4m4-4c2-2.5 3-4 5-4h2m-3-3 3 3-3 3',
  external:'M14 4h6v6m0-6L9 15M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4'
};
function icon(name){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
  svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 24 24');p.setAttribute('d',paths[name]);svg.append(p);return svg
}
function el(tag,cls='',txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n}
function button(cls,label,fn,aria){const b=el('button',cls,label);b.type='button';b.onclick=fn;if(aria)b.setAttribute('aria-label',aria);return b}
function symbol(cls,name,label,fn){const b=button('symbol '+cls,'',fn,label);b.append(icon(name));return b}
function link(label,url,inline=false){const a=el('a',inline?'inline':'',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';if(!inline)a.append(icon('external'));return a}
function toggleButton(label,target,fn,cls=''){
  target.hidden=true;target.id='block-'+(++seq);
  const b=button(cls,'',fn);b.append(el('span','',label),icon('down'));b.setAttribute('aria-controls',target.id);b.setAttribute('aria-expanded','false');return b
}
function reveal(b,section,on){b.setAttribute('aria-expanded',String(on));section.hidden=!on}
function keepVisible(target,control,solo){
  if(margins.matches&&!solo)return;
  const bounds=target.getBoundingClientRect(),top=solo?pane.getBoundingClientRect().top:mast.offsetHeight;
  const bottom=solo?pane.getBoundingClientRect().bottom:innerHeight;
  const dy=Math.min(bounds.bottom-bottom+16,control.getBoundingClientRect().top-top-7);
  if(dy>0)(solo?pane:window).scrollBy(0,dy)
}
function announceMarks(){
  savedButton.classList.toggle('on',!!saved.length);
  savedButton.setAttribute('aria-label','Saved entries, '+saved.length);
  for(const n of document.querySelectorAll('button.mark')){
    const k=n.dataset.key,yes=saved.some(x=>x.k===k);
    n.setAttribute('aria-pressed',String(yes));n.setAttribute('aria-label',(yes?'Remove bookmark for ':'Save ')+db.scenes[k].person)
  }
}
function bookmark(d,k){
  const ix=saved.findIndex(x=>x.k===k);
  const removed=ix<0?null:saved.splice(ix,1)[0];
  if(!removed)saved.unshift({d,k});
  const ok=store('saved',saved);announceMarks();
  if(removed&&(popup==='saved'||popup==='detail')){
    if(popup==='saved')listPos=pane.scrollTop;
    if(popup==='detail'){history.back()}else show('saved');pane.scrollTop=listPos;
    const undo=button('','Undo',()=>{
      if(!saved.some(x=>x.k===k))saved.splice(ix,0,removed);
      store('saved',saved);announceMarks();show('saved');pane.scrollTop=listPos
    });
    notice.replaceChildren(el('span','','Removed from saved'),undo);notice.hidden=false;
    clearTimeout(timer);timer=setTimeout(()=>notice.hidden=true,5200)
  }else{
    say(!ok?'Bookmarks will only last while this page is open.':removed?'Removed from saved':'Saved '+title(k))
  }
}
window.addEventListener('storage',e=>{if(e.key===localKeys.saved||!e.key){saved=savedList();announceMarks();if(popup==='saved'||popup==='detail')show('saved')}});

let localSources;
async function source(k){
  const m=k.slice(0,2);
  if(portable){
    if(!localSources)localSources=JSON.parse(byId('sources').textContent);
    return localSources[m][k]
  }
  if(!readings.has(m)){
    const url=new URL(db.sources[m],root);
    readings.set(m,fetch(url).then(r=>{if(!r.ok)throw Error('Record unavailable');return r.json()}).catch(e=>{readings.delete(m);throw e}))
  }
  return (await readings.get(m))[k]
}
function highlight(block,text,needle){
  const i=text.indexOf(needle);
  if(i<0){block.textContent=text;return}
  block.replaceChildren(text.slice(0,i),el('mark','',needle),text.slice(i+needle.length))
}
function recordPanel(section,d,k,level,setLevel,solo,focus=false){
  const s=db.scenes[k];
  const cite=el('div','',annals(s)+' · '+s.y), date=el('div','',lunar(s.lunar)+' · Entry '+Number(s.id.slice(-3)));
  const block=el('blockquote','original','Loading the record…');block.lang='lzh';
  const links=el('div','links');
  links.append(link('Original',recordLink(s.id)),link('Korean translation',recordLink(s.id,true)));
  section.replaceChildren(cite,date,block,links);
  if(s.other.length){
    const list=el('div','related');list.append(el('h3','',s.other.length===1?'Related record':'Related records'));
    for(const id of s.other){
      const row=el('div','links');row.append(link('Original · '+Number(id.slice(-3)),recordLink(id)),link('Korean translation',recordLink(id,true)));list.append(row)
    }
    section.append(list)
  }
  source(k).then(r=>{
    if(!block.isConnected)return;
    const reg=el('div','reg',r.reg);reg.lang='ko';date.after(reg);
    const more=button('','',()=>{
      level=level===3?2:3;setLevel(level);paint();
      if(level===3){
        const mark=block.querySelector('mark');
        if(mark&&(solo||!margins.matches||block.getBoundingClientRect().top>innerHeight-50))mark.scrollIntoView({block:'center'})
      }else section.scrollIntoView({block:'start'})
    });
    const paint=()=>{
      const all=level===3;more.textContent=all?'Show excerpt':'Full text';more.setAttribute('aria-expanded',String(all));
      block.id='passage-'+(++seq);more.setAttribute('aria-controls',block.id);
      let excerpt=r.zh;
      if(r.zh.length>190){
        const i=r.zh.indexOf(r.anchor);let lo=Math.max(0,i-60),hi=i+r.anchor.length+60;
        if(r.zh.charCodeAt(lo)>=0xdc00&&r.zh.charCodeAt(lo)<=0xdfff)lo--;
        if(r.zh.charCodeAt(hi)>=0xdc00&&r.zh.charCodeAt(hi)<=0xdfff)hi++;
        excerpt=(lo?'…':'')+r.zh.slice(lo,hi)+(hi<r.zh.length?'…':'')
      }
      highlight(block,all?r.text:excerpt,r.anchor);block.scrollTop=0;
      if(block.scrollHeight>block.clientHeight+2)block.tabIndex=0;else block.removeAttribute('tabindex');
      if(excerpt!==r.text)links.prepend(more);
      if(level===3&&block.scrollHeight>block.clientHeight){const mark=block.querySelector('mark');if(mark)block.scrollTop+=mark.getBoundingClientRect().top-block.getBoundingClientRect().top-block.clientHeight*.34}
    };
    paint();if(focus&&!section.hidden&&level!==3)keepVisible(section,section.previousElementSibling,solo)
  }).catch(()=>{
    block.lang='en';block.textContent='The passage couldn’t load. ';
    block.append(button('ref','Try again',()=>recordPanel(section,d,k,level,setLevel,solo,true)))
  })
}
function article(d,k,solo=false){
  const s=db.scenes[k],token=d+'/'+k;
  const row=el('article','entry'),meta=el('div','meta'),story=el('div','story'),aside=el('aside','source');
  row.dataset.key=k;row.setAttribute('aria-label',s.person);
  const mark=symbol('mark','bookmark','Save',()=>bookmark(d,k));mark.dataset.key=k;
  const pair=el('div','pair');
  pair.append(el('h2','',s.person),el('span','year',(dateYear(d)-s.y)+' years ago'));
  meta.append(pair,mark);
  s.p.forEach((p,i)=>story.append(el('p','',i===0&&s.opening?s.opening:p)));
  if(k==='04.659'){
    const note=el('aside','hist');
    note.append(el('h3','','Court historian · translated excerpt'),el('blockquote','','“If he had failed to make it across, would that not have been much the same as killing him?”'));story.append(note)
  }
  const context=el('div','context'),actions=el('div','actions'),record=el('section','record');
  let level=solo?0:expanded[token]||0;
  const summary=toggleButton(s.label||'From the '+annals(s),context,()=>update(level?0:1,summary),'summary');
  const details=toggleButton('View the record',record,()=>update(level>1?1:2,details));
  const share=button('share','Share entry',()=>shareEntry(d,k));
  actions.append(details,share);context.append(el('p','',s.why),actions,record);aside.append(summary,context);row.append(meta,story,aside);
  function setLevel(v){
    level=v;if(solo)return;
    if(v)expanded[token]=v;else delete expanded[token];remember()
  }
  function update(v,from){
    if(from)setLevel(v);
    reveal(summary,context,v>0);reveal(details,record,v>1);
    details.firstChild.textContent=v>1?'Hide the record':'View the record';
    if(v>1)recordPanel(record,d,k,v,setLevel,solo,!!from);
    if(from&&v===1&&from===summary)keepVisible(context,summary,solo);
    if(from&&!solo)remember()
  }
  update(level);return row
}

/* The header follows the reading date. Only explicit jumps change browser history. */
function showHeader(hide){
  autoHide=hide;mast.classList.toggle('away',hide);mast.classList.toggle('raised',!hide&&scrollY>5)
}
function groupAtTop(){
  const at=(autoHide?0:mast.offsetHeight)+16;
  let l=0,h=groups.length;
  while(l<h){const m=(l+h)>>1;if(groups[m].getBoundingClientRect().top<=at)l=m+1;else h=m}
  return groups[Math.max(0,l-1)]
}
function track(force=false){
  const n=groupAtTop();if(!n)return;
  if(force||current!==n.dataset.date){
    current=n.dataset.date;
    dateButton.firstElementChild.textContent=pretty(current,!wide.matches);
    dateButton.setAttribute('aria-label',full(current)+'. Choose a date')
  }
}
function append(count){
  const batch=document.createDocumentFragment();
  let added=0;
  while(cursor>=0&&added<count){
    const d=dates[cursor--],entries=keys(d);
    if(!entries.length&&d!==route.day)continue;
    const group=el('section','group'),prior=groups.at(-1)?.dataset.date;
    group.dataset.date=d;group.setAttribute('aria-label',full(d));
    if(prior){
      const big=prior.slice(0,7)!==d.slice(0,7);
      group.append(el('h2','divider'+(big?' month':''),dateYear(prior)!==dateYear(d)?full(d):pretty(d)))
    }
    if(!entries.length){
      const blank=el('div','blank');blank.append(el('h2','',pretty(d)),el('p','','No entries selected for this date.'));group.append(blank)
    }
    for(const k of entries)group.append(article(d,k));
    groups.push(group);batch.append(group);added++;
    if(dayLink&&entries.length)break
  }
  if(dayLink){
    // The viewer stops after one populated group, even on an empty date.
    while(cursor>=0&&!keys(dates[cursor]).length)cursor--;
    const next=dates[cursor];
    dayLink.href=next?new URL('?date='+next,root).href:root.href;
    dayLink.querySelector('span').textContent=next?'Continue on sillok.ajin.im':'Visit sillok.ajin.im';
    if(next)dayLink.setAttribute('aria-label','Continue on sillok.ajin.im from '+full(next));
    else dayLink.removeAttribute('aria-label');
    cursor=-1
  }
  if(!dayLink&&cursor<0&&!feed.querySelector('.bottom')){
    const end=el('footer','bottom');
    end.append(button('','About Sillok',()=>show('about')),button('','Back to top',()=>scrollTo(0,0)));batch.append(end)
  }
  feed.append(batch);announceMarks()
}
function anchor(){
  const group=groupAtTop();if(!group)return null;
  const row=[...group.children].reverse().find(n=>n.getBoundingClientRect().top<=mast.offsetHeight+28)||group.firstElementChild;
  return {date:group.dataset.date,key:row.dataset.key||'',bar:mast.offsetHeight,top:Math.round(row.getBoundingClientRect().top)}
}
function reposition(point){
  if(!point)return;
  const g=groups.find(x=>x.dataset.date===point.date);
  const n=point.key?[...g?.children||[]].find(x=>x.dataset.key===point.key):g?.firstElementChild;
  if(n)scrollBy(0,n.getBoundingClientRect().top-(point.bar&&Math.abs(point.top-point.bar)<2?mast.offsetHeight:point.top))
}
function state(){
  return {edition:1,route,expanded,anchor:anchor(),y:scrollY,hidden:autoHide}
}
function put(s,mode='replaceState',url){
  try{history[mode](s,'',url||location.href);return true}catch{return false}
}
function remember(){
  if(pause||popup||!route)return;
  lastAnchor=anchor();clearTimeout(moment);moment=setTimeout(()=>{if(!popup)put(state())},175)
}
function href(d,k){
  if(portable||!published)return location.href.split('#')[0]+'#'+d+(k?'/'+k:'');
  const url=new URL(k?'entry/'+encodeURIComponent(k)+'/':dayLink?'day.html':'./',root);
  if(k||d!==today())url.searchParams.set('date',d);
  return url.href
}
function draw(r,s){
  pause=true;clearTimeout(moment);cancelAnimationFrame(nextPaint);nextPaint=0;
  route=r;expanded=s?.expanded||{};current=r.day;groups=[];cursor=dates.indexOf(r.day);showHeader(false);
  document.title=r.shared?'Sillok · Korea, '+db.scenes[r.shared].y:'Sillok · 조선왕조실록';
  feed.replaceChildren();
  if(r.intro){
    const box=el('div','intro');for(const line of intro)box.append(el('p','',line));feed.append(box)
  }
  const depth=s?.anchor?cursor-dates.indexOf(s.anchor.date):0;
  append(Math.max(5,depth+4));scrollTo(0,0);
  if(s?.anchor&&s.y>0){reposition(s.anchor)}
  else if(!s&&r.shared){
    const target=[...groups[0].children].find(n=>n.dataset.key===r.shared);
    if(target)scrollBy(0,target.getBoundingClientRect().top-mast.offsetHeight)
  }
  showHeader(!!s?.hidden);lastY=scrollY;scrollRun=0;lastAnchor=anchor();
  if(s?.anchor&&s.y>0&&Object.values(expanded).some(v=>v>=2)){
    const initialY=scrollY;
    Promise.allSettled([...readings.values()]).then(()=>requestAnimationFrame(()=>{
      if(route!==r||scrollY!==initialY||popup)return;
      reposition(s.anchor);lastY=scrollY;track()
    }))
  }
  pause=false;track(true);say(full(current));
}
function navigate(d){
  clearTimeout(moment);
  const modal=popup&&history.state?.modal;
  if(!popup)put(state());
  clearPanel();
  draw({day:d});put(state(),modal?'replaceState':'pushState',href(d));feed.focus({preventScroll:true})
}
function openRoute(){
  const hash=location.hash.slice(1).split('/');
  const linkKey=initialKey||hash[1],d=new URL(location.href).searchParams.get('date')||hash[0];
  if(exists(linkKey))return {day:valid(d,linkKey)?d:db.first[linkKey],shared:linkKey};
  if(valid(d))return {day:d};
  const first=!stored('seen',false);
  if(first)store('seen',true);
  return {day:landing(),intro:first}
}
function scrolled(){
  nextPaint=0;if(pause||popup)return;
  const y=Math.max(0,scrollY),dy=y-lastY;
  if(Math.sign(dy)!==scrollDir){scrollRun=0;scrollDir=Math.sign(dy)}
  scrollRun+=dy;
  if(y<25||scrollRun<-6)showHeader(false);
  else if(scrollRun>16&&y>mast.offsetHeight)showHeader(true);
  lastY=y;
  if(dy>0&&cursor>=0&&byId('end').getBoundingClientRect().top<innerHeight+1350)append(5);
  track();remember()
}
addEventListener('scroll',()=>{if(!nextPaint)nextPaint=requestAnimationFrame(scrolled)},{passive:true});
let width=innerWidth;
addEventListener('resize',()=>{
  if(width!==innerWidth){
    width=innerWidth;if(!popup&&scrollY>0)reposition(lastAnchor);
    lastY=scrollY;track(true)
  }
});
mast.addEventListener('focusin',()=>showHeader(false));
addEventListener('pagehide',()=>{if(!popup)put(state())});
addEventListener('popstate',e=>{
  clearTimeout(moment);
  const snap=e.state;
  if(popup&&!snap?.modal){
    clearPanel();track(true);lastY=scrollY;return
  }
  if(popup&&snap?.modal){
    menuMonth=snap.menuMonth;selected=snap.selected;copyData=snap.copyData;
    const removing=popup==='detail'&&snap.modal==='saved'&&!notice.hidden;
    show(snap.modal,true);if(snap.modal==='saved')pane.scrollTop=listPos;
    if(removing)notice.hidden=false;
    return
  }
  if(snap?.edition&&valid(snap.route?.day,snap.route.shared)){
    draw(snap.route,snap);
    if(snap.modal){menuMonth=snap.menuMonth;selected=snap.selected;copyData=snap.copyData;show(snap.modal,true)}
  }else if(!location.hash||location.hash!=='#feed')draw(openRoute())
});

/* Native modal focus containment, escape and phone Back. */
function clearPanel(){
  clearTimeout(timer);notice.hidden=true;popup='';dateButton.setAttribute('aria-expanded','false');
  if(panel.open)panel.close();
  pane.replaceChildren();head.replaceChildren();foot.replaceChildren();lastY=scrollY
}
function closePanel(){
  if(history.state?.modal){history.back();return}
  clearPanel()
}
function panelTitle(t){
  const h=el('h2','',t);h.id='panel-title';head.append(h,symbol('','close','Close',closePanel))
}
function show(name,restoring=false){
  const wasOpen=panel.open;
  clearTimeout(moment);showHeader(false);track();
  if(!restoring){
    if(!wasOpen)put(state());
    const nested=(popup==='saved'&&name==='detail')||(popup==='detail'&&name==='copy');
    const entry={...state(),modal:name,menuMonth,selected,copyData:name==='copy'?copyData:undefined};
    put(entry,!wasOpen||nested?'pushState':'replaceState')
  }
  notice.hidden=true;popup=name;panel.className=name;
  pane.replaceChildren();head.replaceChildren();foot.replaceChildren();foot.hidden=true;
  dateButton.setAttribute('aria-expanded',String(name==='calendar'));
  if(name==='about')about();
  if(name==='calendar')calendar();
  if(name==='saved')list();
  if(name==='detail')detail();
  if(name==='copy')copyPanel();
  if(!wasOpen)panel.showModal();
  pane.scrollTop=0;head.querySelector('button:enabled')?.focus({preventScroll:true})
}
panel.addEventListener('cancel',e=>{e.preventDefault();closePanel()});
panel.addEventListener('click',e=>{
  if(e.target!==panel)return;
  const r=panel.getBoundingClientRect();
  if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)closePanel()
});
document.querySelector('.brand').onclick=()=>show('about');
dateButton.onclick=()=>{menuMonth=months.indexOf(current.slice(0,7));show('calendar')};
savedButton.onclick=()=>{listPos=0;show('saved')};
function calendar(){
  const m=months[menuMonth]||current.slice(0,7),yy=+m.slice(0,4),mm=+m.slice(-2),todayISO=today();
  const h=el('h2','',monthName(m));h.id='panel-title';h.setAttribute('aria-live','polite');h.append(el('span','',yy));
  const nav=el('nav');nav.setAttribute('aria-label','Change month');
  for(const n of [-1,1]){
    const b=symbol('',n<0?'prev':'next',n<0?'Previous month':'Next month',()=>{
      menuMonth+=n;show('calendar');
      const next=head.querySelectorAll('button')[n<0?0:1];
      if(!next.disabled)next.focus({preventScroll:true})
    });b.disabled=!months[menuMonth+n];nav.append(b)
  }
  head.append(h,nav);
  const week=el('div','week');week.setAttribute('aria-hidden','true');
  for(const s of ['Su','Mo','Tu','We','Th','Fr','Sa'])week.append(el('span','',s));
  const grid=el('div','days'),offset=new Date(Date.UTC(yy,mm-1,1)).getUTCDay();
  for(const d of dates.filter(x=>x.startsWith(m))){
    const n=Number(d.slice(-2)),empty=!keys(d).length;
    const b=button('day'+(empty?' empty':''),'',()=>navigate(d),full(d)+(empty?', no entries selected':''));
    b.dataset.day=d;b.append(el('span','',n));
    if(n===1)b.style.gridColumnStart=String(offset+1);
    b.setAttribute('aria-pressed',String(d===current));if(d===todayISO)b.setAttribute('aria-current','date');
    grid.append(b)
  }
  pane.append(week,grid);
  if(current.startsWith(m))pane.append(el('div','lunar',pretty(current,true)+' · '+lunar(db.calendar[current])));
  if(todayISO)foot.append(button('','Today',()=>navigate(landing())));
  const random=button('','Random day',()=>{
    const pool=available.filter(d=>d.startsWith(String(yy))&&d!==current);
    navigate(pool[Math.floor(Math.random()*pool.length)])
  });
  random.prepend(icon('shuffle'));foot.append(random);foot.hidden=false
}
function list(){
  panelTitle('Saved');
  if(!saved.length){
    pane.append(el('p','lede','No saved entries yet.'),el('p','small','Tap the bookmark beside a story to keep an entry here.'));return
  }
  const ul=el('ul','people');
  for(const {d,k} of saved){
    const row=el('li','person'),jump=button('open','',()=>{listPos=pane.scrollTop;selected=k;show('detail')});
    jump.append(el('span','',title(k)),el('small','',db.scenes[k].y));
    row.append(jump,symbol('remove','bookmark','Remove '+title(k),()=>bookmark(d,k)));ul.append(row)
  }
  pane.append(ul,el('p','small','Saved in this browser.'))
}
function detail(){
  const i=saved.findIndex(x=>x.k===selected);
  if(i<0){popup='saved';list();return}
  const back=button('','Saved',closePanel);
  back.id='panel-title';back.prepend(icon('prev'));
  const nav=el('nav','savednav');
  const move=n=>{selected=saved[i+n].k;show('detail')};
  const prev=symbol('','prev','Previous saved entry',()=>move(-1)),next=symbol('','next','Next saved entry',()=>move(1));
  prev.disabled=i===0;next.disabled=i===saved.length-1;
  nav.append(prev,el('span','',(i+1)+' / '+saved.length),next);head.append(back,nav);
  pane.append(article(saved[i].d,selected,true));announceMarks()
}
function about(){
  panelTitle('About Sillok');
  for(const line of aboutLead)pane.append(el('p','lede',line));
  pane.append(el('p','','Open the line beneath a story to see how it came to be recorded.'),
    el('p','small','Stories follow their lunar dates. When needed, leap months join their regular months and day 30 joins day 29. Years are counted from the year of the record to the reading date. Open the record to see the exact year. Today follows the date in Korea.'),
    el('p','small','The stories are English paraphrases of entries in the Annals of the Joseon Dynasty. Quoted passages are translated. Ages are given as recorded. Spacing in the original text has been normalised and the markup removed.'));
  const p=el('p','small','Original text from the National Institute of Korean History (국사편찬위원회), ');
  p.append(link('조선왕조실록 정보_실록원문',db.credit.source,true),' (2026), ',link(db.credit.licence,db.credit.licence_url,true),'.');
  const by=el('div','project','A project by ');by.append(link('Ajin Im','https://ajin.im/',true));
  pane.append(p,by,button('primary','Back to reading',closePanel))
}
let copyData;
async function shareEntry(d,k){
  const s=db.scenes[k],caption='Sillok · Korea, '+s.y;
  const text=caption+'\n\n'+s.p.join('\n\n')+'\n\n'+annals(s)+'\n'+recordLink(s.id);
  const payload=published?{title:caption,url:href(d,k)}:{title:caption,text};
  if(navigator.share){
    try{await navigator.share(payload);return}catch(e){if(e.name==='AbortError')return}
  }
  copyData={text:published?payload.url:text,caption,k};show('copy')
}
function copyPanel(){
  panelTitle('Share entry');
  pane.append(el('p','small',copyData.caption));
  if(published)pane.append(el('p','lede',db.scenes[copyData.k].p[0]));
  const box=el('textarea','copytext');box.value=copyData.text;box.readOnly=true;box.rows=published?2:8;
  box.setAttribute('aria-label',published?'Link to entry':'Entry and source');
  const copy=button('primary',published?'Copy link':'Copy entry',async()=>{
    box.select();
    try{await navigator.clipboard.writeText(copyData.text);copy.textContent='Copied'}
    catch{copy.textContent=document.execCommand?.('copy')?'Copied':'Select the text above to copy'}
  });
  copy.setAttribute('aria-live','polite');pane.append(box,copy)
}
try{history.scrollRestoration='manual'}catch{}
const restored=history.state;
if(restored?.edition&&valid(restored.route?.day,restored.route.shared)){
  draw(restored.route,restored)
}else draw(openRoute());
put(state());
})();
