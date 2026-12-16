/* Prompt Keepers library sections. One script for every section page.
   The page holds its cards in <script id="lib" type="application/json">{"section":..., "items":[{"v":...,"x":{...}}]}</script>.
   Pages are written by build/build_site.py from data/library.json. */
{
const LIB=JSON.parse(document.getElementById('lib').textContent||'{}');
const SECTION=LIB.section||'',ITEMS=LIB.items||[],BASE=LIB.base||'../';
const ST=['new','reviewed','tried','keeper'];
const SL={new:'New',reviewed:'Reviewed',tried:'Tried',keeper:'Keeper'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const md=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/(^|\s)_(.+?)_(?=\s|$|[.,;:])/g,'$1<i>$2</i>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/(^|[\s(])(https?:\/\/[^\s<)]*[^\s<).,;:])/g,'$1<a href="$2" target="_blank" rel="noopener">$2</a>');
const safeUrl=u=>/^https?:\/\//.test(u||'')?u:'';
const st={view:''};
const RT=['works','built-in','untested','meh','keeper'],RL={works:'Works','built-in':'Real feature',untested:'Untested',meh:'Meh',keeper:'Keeper'};
const GS={untried:'Not tried',tried:'Tried',using:'Using',skip:'Skip',learning:'Learning',understood:'Got it',todo:'To do',doing:'Doing',done:'Done'};

const VC={videos:'sources',prompts:'prompts',tutorials:'tutorials',tools:'tools',habits:'habits',concepts:'concepts'};
const dirOf=f=>{const d=f.split('/')[0];return d==='videos'||d==='articles'||d==='data'?'sources':d};
const pageUrl=f=>BASE+dirOf(f)+'/'+f.split('/').pop().replace(/\.md$/,'')+'/';
const pageLink=f=>`<a class="pagelink" href="${esc(pageUrl(f))}">Full page</a>`;
const ttl=(t,link)=>link?`<a href="${esc(link)}" target="_blank" rel="noopener">${esc(t)}</a>`:esc(t);
const STAR='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.4l2.65 5.37 5.93.86-4.29 4.18 1.01 5.9L12 16.92l-5.3 2.79 1.01-5.9-4.29-4.18 5.93-.86z"/></svg>';
const starBtn=f=>`<button class="star" type="button" data-star="${esc(f)}" aria-pressed="${isStar(f)}" aria-label="${isStar(f)?'Unstar':'Star'} this card" title="Star">${STAR}</button>`;
const SHARE='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 14.5V3M7.8 7.2L12 3l4.2 4.2M8.5 10.5H6v10h12v-10h-2.5"/></svg>';
const shareBtn=f=>`<button class="shr" type="button" data-share="${esc(f)}" aria-label="Share this card" title="Share">${SHARE}</button>`;
let OPEN=new Set();
const plain=s=>String(s??'').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/\*\*|`/g,'').replace(/^\s*\[\d+:\d{2}\]\s*/,'').replace(/\s+/g,' ').trim();
const clip=(s,n=170)=>{if(s.length<=n)return s;const c=s.slice(0,n);return c.slice(0,Math.max(c.lastIndexOf(' '),60)).replace(/[\s,.;:(\-]+$/,'')+'…'};
const cid=k=>'c-'+String(k).replace(/[^a-z0-9]+/gi,'-');
const fold=(k,b)=>{const o=OPEN.has(k);return `<div class="brief">${b?`<p>${esc(clip(plain(b)))}</p>`:'<p></p>'}<button class="more" type="button" data-open="${esc(k)}" aria-expanded="${o}" aria-controls="${esc(cid(k))}-b">${o?'Show less':'Read more'}</button></div>`};
const isOpen=k=>OPEN.has(k)?' open':'';
function tcard(x){
 const w=sec(x,"what you'll make"),need=sec(x,'you need'),steps=sec(x,'steps'),tips=sec(x,'tips'),o=sec(x,'watch out'),t=sec(x,'things to try'),c=sec(x,'context worth knowing');
 const link=safeUrl(x.link),cu=safeUrl(x.creator_url),stl=GS[x.status]||x.status;
 const yt=/youtube\.com\/watch|youtu\.be\//.test(link);
 const ts=s=>{const m=s.match(/^\[(\d+):(\d{2})\]\s*/);if(!m)return md(s);const sec2=(+m[1])*60+(+m[2]);const at=yt?`<a class="ts" href="${esc(link+(link.includes('?')?'&':'?')+'t='+sec2+'s')}" target="_blank" rel="noopener">${m[1]}:${m[2]}</a>`:`<span class="ts">${m[1]}:${m[2]}</span>`;return at+' '+md(s.slice(m[0].length))};
 return `<article class="card tut${isOpen(x.file)}">
 <div class="head"><div class="ttl"><h2>${ttl(x.title,link)}</h2><div class="meta"><span class="kind">${esc(x.label)}</span>${x.creator?`<span>${cu?`<a href="${esc(cu)}" target="_blank" rel="noopener">${esc(x.creator)}</a>`:esc(x.creator)}</span>`:''}${x.format?`<span>${esc(x.format)}</span>`:''}${x.level?`<span>${esc(x.level)}</span>`:''}</div></div><div class="hr"><span class="stamp g-${esc(x.status)}">${esc(stl)}</span>${shareBtn(x.file)}${starBtn(x.file)}</div></div>
 ${fold(x.file,w.prose||steps.items[0]||'')}
 <div class="body" id="${esc(cid(x.file))}-b">
 ${w.prose?`<p class="lede">${md(w.prose)}</p>`:''}
 ${need.items.length?`<div class="part"><h3>You need</h3><ul>${need.items.map(i=>`<li>${md(i)}</li>`).join('')}</ul></div>`:''}
 ${x.cost?`<p class="cost"><b>Cost:</b> ${md(x.cost)}</p>`:''}
 ${steps.items.length?`<div class="part"><h3>Steps</h3><ol class="steps">${steps.items.map((i,n)=>`<li style="--i:${n}">${ts(i)}</li>`).join('')}</ol></div>`:''}
 ${t.todos.length?`<div class="part"><h3>Try</h3><ul class="todo">${t.todos.map(z=>`<li class="${z.done?'done':''}">${md(z.text)}</li>`).join('')}</ul></div>`:''}
 ${tips.items.length?`<details><summary>Tips</summary><ul>${tips.items.map(i=>`<li>${md(i)}</li>`).join('')}</ul></details>`:''}
 ${o.prose?`<details><summary>Watch out</summary><p>${md(o.prose)}</p></details>`:''}
 ${c.prose?`<details><summary>Context worth knowing</summary><p>${md(c.prose)}</p></details>`:''}
 </div>
 <div class="foot">${link?`<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">${yt?'Watch':'Open'}</a>`:'<span></span>'}${pageLink(x.file)}</div>
 </article>`;
}
function gcard(x){
 if(st.view==='tutorials')return tcard(x);
 const w=sec(x,'what it is'),y=sec(x,'why it matters'),o=sec(x,'watch out'),t=sec(x,'things to try');
 const link=safeUrl(x.link),stl=GS[x.status]||x.status;
 return `<article class="card${isOpen(x.file)}">
 <div class="head"><div class="ttl"><h2>${ttl(x.title,link)}</h2><div class="meta"><span class="kind">${esc(x.label)}</span></div></div><div class="hr"><span class="stamp g-${esc(x.status)}">${esc(stl)}</span>${shareBtn(x.file)}${starBtn(x.file)}</div></div>
 ${fold(x.file,w.prose||y.prose||'')}
 <div class="body" id="${esc(cid(x.file))}-b">
 ${w.prose?`<p class="lede">${md(w.prose)}</p>`:''}
 ${w.items.length?`<ul class="glist">${w.items.map(i=>`<li>${md(i)}</li>`).join('')}</ul>`:''}
 ${y.prose?`<div class="part"><h3>Why it matters</h3><p>${md(y.prose)}</p></div>`:''}
 ${t.todos.length?`<div class="part"><h3>Try</h3><ul class="todo">${t.todos.map(z=>`<li class="${z.done?'done':''}">${md(z.text)}</li>`).join('')}</ul></div>`:''}
 ${o.prose?`<details><summary>Watch out</summary><p>${md(o.prose)}</p></details>`:''}
 </div>
 <div class="foot">${link?`<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Open</a>`:'<span></span>'}${pageLink(x.file)}${x.source.length?`<span class="file">From: ${x.source.map(s=>safeUrl(s.link)?`<a href="${esc(s.link)}" target="_blank" rel="noopener">${esc(s.title)}</a>`:esc(s.title)).join(', ')}</span>`:''}</div>
 </article>`;
}
function pcard(p,i){
 const src=safeUrl(p.source_link);
 return `<article class="card pcard${isOpen(p.file)}">
 <div class="head"><div class="ttl"><h2>${esc(p.title)}</h2><div class="meta"><span class="kind">${esc(p.category)}</span></div></div><div class="hr"><span class="stamp r-${p.rating}">${RL[p.rating]}</span>${shareBtn(p.file)}${starBtn(p.file)}</div></div>
 ${fold(p.file,p.use||p.text)}
 <div class="body" id="${esc(cid(p.file))}-b">
 <pre class="ptext">${esc(p.text)}</pre>
 ${p.use?`<div class="part"><h3>Use it when</h3><p>${md(p.use)}</p></div>`:''}
 ${p.notes?`<details><summary>Notes</summary><p>${md(p.notes)}</p></details>`:''}
 </div>
 <div class="foot"><button class="copy" type="button" data-i="${i}">Copy prompt</button>${pageLink(p.file)}${p.source_title?`<span class="file">From: ${src?`<a href="${esc(src)}" target="_blank" rel="noopener">${esc(p.source_title)}</a>`:esc(p.source_title)}</span>`:''}</div>
 </article>`;
}
const sec=(e,n)=>(e.sections||{})[n]||{items:[],todos:[],prose:''};
function card(e){
 const t=sec(e,'key takeaways'),c=sec(e,'context worth knowing'),tr=sec(e,'things to try'),v=sec(e,'my notes / verdict');
 const link=safeUrl(e.link),cu=safeUrl(e.creator_url);
 const take=t.items.length?`<ol class="take">${t.items.map(i=>`<li>${md(i)}</li>`).join('')}</ol>`:`<p class="pending">${t.prose?md(t.prose):'Takeaways not captured yet.'}</p>`;
 return `<article class="card src${isOpen(e.file)}" id="${esc(e.file.replace(/[^a-z0-9]+/gi,'-'))}">
 <div class="head"><div class="ttl"><h2>${ttl(e.title,link)}</h2><div class="meta">${e.creator?`<span>${cu?`<a href="${esc(cu)}" target="_blank" rel="noopener">${esc(e.creator)}</a>`:esc(e.creator)}</span>`:''}${e.format?`<span>${esc(e.format)}</span>`:''}${e.added?`<span>Added ${esc(e.added)}</span>`:''}</div></div><div class="hr"><span class="stamp s-${e.status}">${SL[e.status]}</span>${shareBtn(e.file)}${starBtn(e.file)}</div></div>
 ${fold(e.file,t.items[0]||t.prose||c.prose||'')}
 <div class="tags">${e.tags.map(x=>`<button class="tag" type="button" data-t="${esc(x)}">${esc(x)}</button>`).join('')}</div>
 <div class="body" id="${esc(cid(e.file))}-b">
 <div class="part"><h3>Key takeaways</h3>${take}</div>
 ${tr.todos.length?`<div class="part"><h3>Things to try</h3><ul class="todo">${tr.todos.map(x=>`<li class="${x.done?'done':''}">${md(x.text)}</li>`).join('')}</ul></div>`:''}
 ${v.prose||v.items.length?`<div class="part"><h3>My verdict</h3><p>${md([v.prose,...v.items].filter(Boolean).join(' '))}</p></div>`:''}
 ${c.prose||c.items.length?`<details><summary>Context worth knowing</summary><p>${md(c.prose)}</p>${c.items.length?`<ul>${c.items.map(i=>`<li>${md(i)}</li>`).join('')}</ul>`:''}</details>`:''}
 </div>
 <div class="foot">${link?`<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">${/article/i.test(e.format)?'Read':'Watch'}</a>`:'<span></span>'}${pageLink(e.file)}</div>
 </article>`;
}

let STARS=new Set();try{STARS=new Set(JSON.parse(localStorage.getItem('pk-stars')||'[]'))}catch(_){}
const isStar=f=>STARS.has(f);
const saveStars=()=>{try{localStorage.setItem('pk-stars',JSON.stringify([...STARS]))}catch(_){}};

/* ---- What each card is, for the Type filter ---- */
const TOOL_GROUPS=['Skills and plugins','Claude features','Free apps','Other apps and services','Lists of tools'];
function toolGroup(l){const s=String(l||'').toLowerCase();
 if(/\blist\b/.test(s))return 'Lists of tools';
 if(s.includes('official feature'))return 'Claude features';
 const app=/not a claude|desktop app|windows app|open-source app|source-available app|framework|ai model|web app|search api|official google|official microsoft|tracker|token saver|hosted service|resource/.test(s);
 if(!app&&/skill|plugin|template|mcp|connector/.test(s))return 'Skills and plugins';
 return /open-source|source-available|free/.test(s)?'Free apps':'Other apps and services'}
const TYPE_OF={
 sources:z=>z.v==='tutorials'?'Step-by-step tutorials':'Videos and articles',
 prompts:z=>z.x.category?z.x.category[0].toUpperCase()+z.x.category.slice(1):'Other',
 tools:z=>toolGroup(z.x.label),
 habits:z=>z.v==='concepts'?'Ideas':'Habits',
 video:z=>({videos:'Videos and articles',tutorials:'Tutorials',prompts:'Prompts',tools:'Tools',habits:'Habits',concepts:'Ideas'})[z.v]};
const TYPE_ORDER={tools:TOOL_GROUPS,sources:['Videos and articles','Step-by-step tutorials'],habits:['Habits','Ideas'],video:['Videos and articles','Tutorials','Prompts','Tools','Habits','Ideas']};
const SKIP_TOPICS=new Set(['tools','claude','official']);
const words=z=>{const x=z.x;return [x.title,x.label,x.category,x.creator,x.format,x.text,x.use,x.notes,(x.tags||[]).join(' '),x.source_title,
 ...Object.values(x.sections||{}).flatMap(s=>[...(s.items||[]),s.prose,...(s.todos||[]).map(t=>t.text)]),...(Array.isArray(x.source)?x.source.map(s=>s.title):[])].join(' ').toLowerCase()};
ITEMS.forEach((z,i)=>{z.i=i;z.type=(TYPE_OF[SECTION]||(()=>''))(z);z.h=words(z);z.tags=(z.x.tags||[]).filter(t=>!SKIP_TOPICS.has(t));
 if(z.v==='prompts'&&!RT.includes(z.x.rating))z.x.rating='untested';if(z.v==='videos'&&!ST.includes(z.x.status))z.x.status='new'});
const P=ITEMS.filter(z=>z.v==='prompts').map(z=>z.x);

/* ---- Filters: only the ones that have a real choice ---- */
const count=(f)=>ITEMS.filter(f).length;
const types=(TYPE_ORDER[SECTION]||[...new Set(ITEMS.map(z=>z.type))].sort()).filter(t=>ITEMS.some(z=>z.type===t));
const tc={};ITEMS.forEach(z=>z.tags.forEach(t=>tc[t]=(tc[t]||0)+1));
const topics=Object.keys(tc).filter(t=>tc[t]>=2&&tc[t]<ITEMS.length).sort((a,b)=>tc[b]-tc[a]||a.localeCompare(b)).slice(0,14).sort();
const ratings=SECTION==='prompts'?RT.filter(r=>P.some(p=>p.rating===r)):[];
const hasDates=ITEMS.some(z=>z.x.added);
const S={q:'',type:'',topic:'',rate:'',star:false,sort:''};
const $=id=>document.getElementById(id);
const grid=$('grid'),q=$('q');
function fill(id,label,opts,all){const sel=$(id);if(!sel)return;const wrap=sel.closest('.fsel');
 if(opts.length<2){wrap.hidden=true;return}
 sel.innerHTML=`<option value="">${all} (${ITEMS.length})</option>`+opts.map(([v,t,n])=>`<option value="${esc(v)}">${esc(t)} (${n})</option>`).join('')}
fill('fType','Type',types.map(t=>[t,t,count(z=>z.type===t)]),'All');
fill('fTopic','Topic',topics.map(t=>[t,t.replace(/-/g,' '),tc[t]]),'All topics');
fill('fRating','Rating',ratings.map(r=>[r,RL[r],P.filter(p=>p.rating===r).length]),'All');
const SORTS=[...(hasDates?[['new','Newest first']]:[['default','Default order']]),['az','A to Z'],['star','Starred first']];
const sortsel=$('sortsel');sortsel.innerHTML=SORTS.map(([k,l])=>`<option value="${k}">${l}</option>`).join('');
try{const k=localStorage.getItem('pk2-sort-'+SECTION);if(SORTS.some(s=>s[0]===k))S.sort=k}catch(_){}
if(!S.sort)S.sort=SORTS[0][0];sortsel.value=S.sort;

/* Hide a stamp when every card of that kind has the same one (it tells nothing). */
const hide=[...new Set(ITEMS.map(z=>z.v))].filter(v=>{const vals=new Set(ITEMS.filter(z=>z.v===v).map(z=>z.v==='prompts'?z.x.rating:z.x.status));return vals.size<2});
grid.dataset.hide=hide.join(' ');

const render1=z=>(z.v==='videos'?card(z.x):z.v==='prompts'?pcard(z.x,z.i):z.v==='tutorials'?tcard(z.x):gcard(z.x)).replace('<article ',`<article data-v="${z.v}" `);
function render(){
 const ws=S.q.toLowerCase().split(/\s+/).filter(Boolean);
 let list=ITEMS.filter(z=>(!S.type||z.type===S.type)&&(!S.topic||z.tags.includes(S.topic))&&(!S.rate||z.x.rating===S.rate)&&(!S.star||isStar(z.x.file))&&ws.every(w=>z.h.includes(w)));
 const by={new:(a,b)=>String(b.x.added||'').localeCompare(String(a.x.added||'')),az:(a,b)=>a.x.title.localeCompare(b.x.title),star:(a,b)=>isStar(b.x.file)-isStar(a.x.file)}[S.sort];
 if(by)list=list.map(z=>z).sort((a,b)=>by(a,b)||a.i-b.i);
 const groupBy=SECTION!=='prompts'&&!S.type&&S.sort!=='az'&&S.sort!=='star'&&types.length>1&&!(SECTION==='sources'&&S.sort==='new');
 const empty=`<div class="empty">${S.star?'No starred cards here yet. Tap the star on a card to star it.':'Nothing matches. Try another word or clear the filters.'}</div>`;
 if(!list.length)grid.innerHTML=empty;
 else if(groupBy)grid.innerHTML=types.map(t=>{const g=list.filter(z=>z.type===t);return g.length?`<h2 class="grouph" id="g-${esc(t.toLowerCase().replace(/[^a-z0-9]+/g,'-'))}">${esc(t)}<b>${g.length}</b></h2>`+g.map(render1).join(''):''}).join('');
 else grid.innerHTML=list.map(render1).join('');
 $('count').textContent=`Showing ${list.length} of ${ITEMS.length}`;
 $('clear').hidden=!(S.q||S.type||S.topic||S.rate||S.star);
 $('staronly').setAttribute('aria-pressed',S.star);
 document.querySelectorAll('.fsel select').forEach(s=>s.closest('.fsel').classList.toggle('set',!!s.value&&s.id!=='sortsel'));
}
const setHash=()=>{const h=S.topic?'#topic='+S.topic:S.type?'#type='+encodeURIComponent(S.type):'';try{history.replaceState(null,'',h||location.pathname)}catch(_){}};
const on=(id,ev,fn)=>{const el=$(id);if(el)el.addEventListener(ev,fn)};
on('fType','change',e=>{S.type=e.target.value;setHash();render()});
on('fTopic','change',e=>{S.topic=e.target.value;setHash();render()});
on('fRating','change',e=>{S.rate=e.target.value;render()});
sortsel.addEventListener('change',()=>{S.sort=sortsel.value;try{localStorage.setItem('pk2-sort-'+SECTION,S.sort)}catch(_){}render()});
on('staronly','click',()=>{S.star=!S.star;render()});
q.addEventListener('input',()=>{S.q=q.value;render()});
on('clear','click',()=>{S.q=q.value='';S.type=S.topic=S.rate='';S.star=false;['fType','fTopic','fRating'].forEach(i=>{const s=$(i);if(s)s.value=''});setHash();render()});
grid.addEventListener('click',ev=>{const b=ev.target.closest('.tag');if(!b)return;const t=b.dataset.t;if(!topics.includes(t))return;S.topic=S.topic===t?'':t;$('fTopic').value=S.topic;setHash();render();window.scrollTo({top:0,behavior:'smooth'})});
grid.addEventListener('click',ev=>{const b=ev.target.closest('.star');if(!b)return;const f=b.dataset.star;STARS.has(f)?STARS.delete(f):STARS.add(f);saveStars();render();const nb=grid.querySelector(`.star[data-star="${CSS.escape(f)}"]`);if(nb)nb.focus()});
function toggleCard(c,force){const b=c.querySelector('.more');if(!b)return;const k=b.dataset.open,o=force??!c.classList.contains('open');c.classList.toggle('open',o);o?OPEN.add(k):OPEN.delete(k);b.setAttribute('aria-expanded',o);b.textContent=o?'Show less':'Read more'}
grid.addEventListener('click',ev=>{const m=ev.target.closest('.more');if(m){toggleCard(m.closest('.card'));return}
 const c=ev.target.closest('.card');if(!c||c.classList.contains('open'))return;if(ev.target.closest('a,button,input,select,summary,label'))return;if(String(getSelection()))return;toggleCard(c,true)});
grid.addEventListener('click',async ev=>{const b=ev.target.closest('.copy');if(!b)return;const ok=await copyText(ITEMS[+b.dataset.i].x.text);
 b.textContent=ok?'Copied':'Select the text to copy';b.classList.toggle('ok',ok);setTimeout(()=>{b.textContent='Copy prompt';b.classList.remove('ok')},1800)});
const SITE='https://promptkeepers.com/';
const findCard=f=>{const z=ITEMS.find(z=>z.x.file===f);return z?{v:z.v,x:z.x}:null};
const cardUrl=f=>SITE+dirOf(f)+'/'+f.split('/').pop().replace(/\.md$/,'')+'/';
const hexRgb=h=>{h=h.replace('#','');if(h.length===3)h=h.replace(/./g,'$&$&');const n=parseInt(h,16);return[n>>16&255,n>>8&255,n&255]};
const mixHex=(a,b,t)=>{const A=hexRgb(a),B=hexRgb(b);return'rgb('+A.map((v,i)=>Math.round(v*t+B[i]*(1-t))).join(',')+')'};
function wrapText(x,t,w,max){const out=[];for(const para of String(t||'').split('\n')){let line='';for(let word of para.split(/\s+/)){if(!word)continue;
  while(x.measureText(word).width>w&&word.length>1){let k=word.length-1;while(k>1&&x.measureText((line?line+' ':'')+word.slice(0,k)).width>w)k--;if(line&&x.measureText(line+' '+word.slice(0,k)).width>w){out.push(line);line='';continue}out.push((line?line+' ':'')+word.slice(0,k));line='';word=word.slice(k)}
  const tl=line?line+' '+word:word;if(x.measureText(tl).width<=w||!line)line=tl;else{out.push(line);line=word}}out.push(line)}
 while(out.length>1&&!out[out.length-1])out.pop();
 if(max&&out.length>max){out.length=max;let l=out[max-1];while(l&&x.measureText(l+'…').width>w)l=l.slice(0,-1);out[max-1]=l.replace(/[\s,.;:]+$/,'')+'…'}return out}
const pl=s=>plain(s).replace(/^\d+[.)]\s+/,'').replace(/\*([^*\s][^*]*)\*/g,'$1').replace(/(^|\s)_([^_]+)_(?=\s|$|[.,;:])/g,'$1$2');
function cardImage({v,x}){
 const cs=getComputedStyle(document.documentElement),col=(cs.getPropertyValue('--c-'+VC[v]).trim()||'#4d97d6');
 const W=1080,M=48,PAD=44,CW=W-2*M,IW=CW-2*PAD,ink='#1b1a19',hair='#dcdad5',soft=mixHex(col,'#ffffff',.16);
 const COND='"Cabin Condensed","Cabin",system-ui,sans-serif',SANS='"Cabin",system-ui,sans-serif',MONO='ui-monospace,Menlo,Consolas,monospace';
 let kind='',stamp='',bl=[];const pr=s=>pl(s.prose||s.items.join(' '));
 if(v==='prompts'){kind=x.category;stamp=RL[x.rating];bl.push({mono:x.text});if(x.use)bl.push({h:'Use it when',p:pl(x.use)})}
 else if(v==='videos'){kind=[x.creator,x.format].filter(Boolean).join(' · ');stamp=SL[x.status];const t=sec(x,'key takeaways');if(t.items.length)bl.push({h:'Key takeaways',ol:t.items.slice(0,3).map(pl)});else if(t.prose)bl.push({p:pl(t.prose)})}
 else{kind=x.label;stamp=GS[x.status]||x.status;const w=pr(sec(x,v==='tutorials'?"what you'll make":'what it is')),y=pr(sec(x,'why it matters'));if(w)bl.push({p:w});if(y)bl.push({h:'Why it matters',p:y})}
 const sp=(c,n)=>{if('letterSpacing' in c)c.letterSpacing=n+'px'};
 const run=(c,draw)=>{
  let y=M;const T=(s,X,Y,font,color)=>{if(!draw)return;c.font=font;c.fillStyle=color;c.fillText(s,X,Y)};
  c.textBaseline='alphabetic';
  if(draw){c.fillStyle='#f2f1ee';c.fillRect(0,0,W,c.canvas.height);c.fillStyle='rgba(0,0,0,.08)';c.fillRect(M+6,M+10,CW,c.canvas.height-2*M)}
  const top=y;y+=20;
  c.font='700 24px '+SANS;sp(c,1.5);const sw=stamp?c.measureText(stamp.toUpperCase()).width+34:0;sp(c,0);
  c.font='700 60px '+COND;const tl=wrapText(c,x.title,IW-(sw?sw+28:0),4);
  c.font='700 24px '+SANS;sp(c,1.5);const kl=kind?wrapText(c,kind.toUpperCase(),IW-(sw?sw+28:0),2):[];sp(c,0);
  const hh=PAD+tl.length*64+(kl.length?14+kl.length*32:0)+PAD-8;
  if(draw){c.fillStyle='#fff';c.fillRect(M,top,CW,c.canvas.height-2*M);c.fillStyle=col;c.fillRect(M,top,CW,20);c.fillStyle=soft;c.fillRect(M,y,CW,hh);c.fillStyle=ink;c.fillRect(M,y+hh,CW,4)}
  let hy=y+PAD+48;tl.forEach(l=>{T(l,M+PAD,hy,'700 60px '+COND,ink);hy+=64});
  if(kl.length){hy+=6;kl.forEach(l=>{c.font='700 24px '+SANS;sp(c,1.5);T(l,M+PAD,hy,'700 24px '+SANS,ink);sp(c,0);hy+=32})}
  if(sw&&draw){const sx=M+CW-PAD-sw,sy=y+PAD;c.fillStyle='#fff';c.fillRect(sx,sy,sw,48);c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(sx+1.5,sy+1.5,sw-3,45);c.font='700 24px '+SANS;sp(c,1.5);c.fillStyle=ink;c.fillText(stamp.toUpperCase(),sx+17,sy+33);sp(c,0)}
  y+=hh+4+PAD;
  bl.forEach((b,i)=>{if(i)y+=34;
   if(b.h){c.font='700 24px '+SANS;sp(c,1.5);T(b.h.toUpperCase(),M+PAD,y+22,c.font,ink);sp(c,0);y+=44}
   if(b.mono!=null){c.font='400 30px '+MONO;const ml=wrapText(c,b.mono,IW-56,14),bh=ml.length*44+52;if(draw){c.fillStyle=soft;c.fillRect(M+PAD,y,IW,bh);c.strokeStyle=hair;c.lineWidth=2;c.strokeRect(M+PAD+1,y+1,IW-2,bh-2)}let my=y+26+32;ml.forEach(l=>{T(l,M+PAD+28,my,'400 30px '+MONO,ink);my+=44});y+=bh}
   if(b.p){c.font='400 34px '+SANS;const pl=wrapText(c,b.p,IW,8);pl.forEach(l=>{T(l,M+PAD,y+34,'400 34px '+SANS,ink);y+=48})}
   if(b.ol){b.ol.forEach((it,k)=>{if(k)y+=14;c.font='400 32px '+SANS;const il=wrapText(c,it,IW-52,4);T((k+1)+'.',M+PAD,y+32,'700 32px '+SANS,col);il.forEach(l=>{T(l,M+PAD+52,y+32,'400 32px '+SANS,ink);y+=46})})}
  });
  y+=PAD;const fh=96;
  if(draw){c.fillStyle=ink;c.fillRect(M,y,CW,fh);c.font='700 26px '+SANS;sp(c,2);c.fillStyle='#fff';c.fillText('PROMPT KEEPERS',M+PAD,y+58);sp(c,0);c.font='700 30px '+SANS;c.textAlign='right';c.fillStyle=col;c.fillText('promptkeepers.com',M+CW-PAD,y+59);c.textAlign='left';
   c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(M+2,top+2,CW-4,y+fh-top-4)}
  return y+fh+M};
 const cv=document.createElement('canvas');cv.width=W;cv.height=10;const H=run(cv.getContext('2d'),false);cv.height=H;run(cv.getContext('2d'),true);return cv}
const pngFile=(cv,name)=>{const u=cv.toDataURL('image/png'),s=atob(u.slice(u.indexOf(',')+1)),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return new File([a],name,{type:'image/png'})};
let toastT;const toast=m=>{let t=document.getElementById('pktoast');if(!t){t=document.createElement('div');t.id='pktoast';t.setAttribute('role','status');document.body.appendChild(t)}t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),3200)};
const copyText=async t=>{try{await navigator.clipboard.writeText(t);return true}catch(_){const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}a.remove();return ok}};
grid.addEventListener('click',async ev=>{const b=ev.target.closest('.shr');if(!b)return;const c=findCard(b.dataset.share);if(!c)return;
 const url=cardUrl(c.x.file),title=c.x.title,text=title+'\n'+url,name=c.x.file.replace(/^.*\//,'').replace(/\.md$/,'')+'.png';
 let file=null;try{file=pngFile(cardImage(c),name)}catch(_){}
 try{
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],text});return}
  if(navigator.share&&!file){await navigator.share({title,text:title,url});return}
 }catch(e){if(e&&e.name==='AbortError')return}
 const ok=await copyText(text);
 if(file){const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
 toast(ok?(file?'Link copied and card image saved. Paste the link and attach the image.':'Link copied.'):'Could not share here. Link: '+url)});
if(document.fonts&&document.fonts.load){['700 60px "Cabin Condensed"','700 24px "Cabin"','400 34px "Cabin"'].forEach(f=>document.fonts.load(f).catch(()=>{}))}

/* ---- Links into the page: #card=<file>, #topic=<tag>, #type=<name>, ?type=<name>, or an old #<tag> ---- */
function fromLink(){
 const h=decodeURIComponent(location.hash.slice(1)),qs=new URLSearchParams(location.search);
 const m=h.match(/^card=(.+)$/);
 if(m){const f=m[1].replace(/\.md$/,'')+'.md';const z=ITEMS.find(z=>z.x.file===f);if(z){S.q=q.value='';S.type=S.topic=S.rate='';S.star=false;OPEN.add(f);render();
  const el=grid.querySelector(`.more[data-open="${CSS.escape(f)}"]`)?.closest('.card');
  if(el){el.classList.add('flash');requestAnimationFrame(()=>el.scrollIntoView({block:'start'}));setTimeout(()=>el.classList.remove('flash'),2600)}return}}
 const ty=(h.match(/^type=(.+)$/)||[])[1]||qs.get('type')||'';
 const tp=(h.match(/^topic=(.+)$/)||[])[1]||(topics.includes(h)?h:'');
 const tt=types.find(t=>t.toLowerCase()===ty.toLowerCase()||t.toLowerCase().startsWith(ty.toLowerCase()+' ')||(ty==='tutorials'&&t.includes('tutorial'))||(ty==='concepts'&&t==='Ideas'));
 S.type=ty&&tt?tt:'';S.topic=topics.includes(tp)?tp:'';
 if($('fType'))$('fType').value=S.type;if($('fTopic'))$('fTopic').value=S.topic;render()}
window.addEventListener('hashchange',fromLink);
{const sn=document.querySelector('.sn'),cur=sn&&sn.querySelector('[aria-current]');if(cur&&cur.offsetLeft+cur.offsetWidth>sn.clientWidth)sn.scrollLeft=cur.offsetLeft-16}
fromLink();
}
