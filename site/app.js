// Views and events.
'use strict';
const main=$('#main');
const PRE=()=>[['year1',301,312],['year5',253,312],['since',181,312],['all',3,323]];
const go=(c,attrs='')=>`<button type="button" class="go" data-a="scope" data-v="${esc(c)}"${attrs}>${esc(name(c))}</button>`;
const ord=n=>nf(n);
/* District figures have no news behind them. */
/* News is matched to regencies, so inside one the news map shows it among its neighbours. */
const byNews=()=>S.metric==='news'||isResp(S.metric),inReg=()=>['regency','district'].includes(level(S.scope));
const mapScope=()=>inReg()&&byNews()?S.scope.slice(0,2):S.scope,mapOnCode=()=>mapScope()===S.scope?S.scope:S.scope.slice(0,5);
function repItem(r){const k=famOf(r[5]),t=T(),day=new Date(r[1]+'T00:00:00').toLocaleDateString(loc(),{day:'numeric',month:'short',year:'numeric'});
  return`<li><a href="${safeUrl(r[4])}" target="_blank" rel="noopener noreferrer">${esc(r[2])}</a>${(S.lang==='en'?r[6]:r[7])?`<p>${esc(S.lang==='en'?r[6]:r[7])}</p>`:''}<div class="m"><span>${esc(r[3])}</span><span>${esc(day)}</span><span>${esc(name(r[0]))}</span>${k>=0?`<span><i class="sw" style="background:${FV(k)}"></i>${esc(t.acts[r[5]])}</span>`:''}</div></li>`}

/* Dashboard */
function headline(){
  const t=T(),c=S.scope,m=S.metric;
  if(c!=='ID'){const v=agg(c,'ev');return v?t.h_sub(name(c),nf(v)):t.h_none(name(c))}
  if(m==='season')return S.lang==='en'?'Floods come at different times of year across Indonesia':'Banjir datang pada waktu yang berbeda di seluruh Indonesia';
  const k=kids('ID',S.lv),b=[...k].sort((x,y)=>(agg(y,m)??-1)-(agg(x,m)??-1))[0],v=agg(b,m);
  if(!v)return S.lang==='en'?'No flood records in this period':'Tidak ada catatan banjir pada periode ini';
  if(S.lv==='district')return t.h_dist(name(b),name(parent(b)),t.m[m].toLowerCase(),fmt(m,v));
  if(m==='ev')return t.h_nat(name(b),pct(v/agg('ID','ev')));if(m==='news')return t.h_natn(name(b),pct(v/agg('ID','news')));
  if(isResp(m))return t.h_natr(name(b),t.m[m],pct(v));return t.h_nato(name(b),t.m[m].toLowerCase(),fmt(m,v));
}
function dText(c,m){const t=T();if(isFlood(m)&&S.to>FLOOD1)return t.partial;const d=delta(c,m);if(!d)return t.noprev;const p=span(d.a,d.b);return d.d===0?t.same(p):t.vs(deltaText(d),p)}
function kpis(){
  const t=T(),c=S.scope,L=level(c),rc=L==='district'?parent(c):c,f=fams(rc,S.from,S.to),n=coded(rc,S.from,S.to),b=f.indexOf(Math.max(...f)),pv=allOf('province');
  const r=c==='ID'?null:rankOf(c,'ev'),h=[];
  h.push([t.k_ev,fmt('ev',agg(c,'ev')),dText(c,'ev')]);
  h.push(r?[t.k_rank,agg(c,'ev')?ord(r.r):'–',t.among(r.n,name(r.p))]:[t.k_places,`${nf(allOf('regency').filter(x=>agg(x,'ev')>0).length)} ${t.of} 514`,t.k_placesn(pv.filter(x=>agg(x,'ev')>0).length)]);
  h.push([t.k_news,fmt('news',agg(rc,'news')),L==='district'?t.newsreg(name(rc)):dText(rc,'news')]);
  h.push(n?[t.k_resp,`<span class="t">${esc(t.m['r'+b])}</span>`,t.k_respn(pct(f[b]/n),nf(n)),1]:[t.k_resp,'–',t.nor.split('.')[0]+'.']);
  return h.map(([a,b,s,raw])=>`<div><dt>${esc(a)}</dt><dd${raw?' class="t"':''}>${raw?b:esc(b)}</dd><small>${esc(s)}</small></div>`).join('');
}
const crumb=()=>{const a=[];let c=S.scope;while(c){a.unshift(c);c=parent(c)}return a.map((x,i)=>i<a.length-1?`<button type="button" data-a="scope" data-v="${esc(x)}">${esc(name(x))}</button><span aria-hidden="true">/</span>`:`<span aria-current="location">${esc(name(x))}</span>`).join('')};
function lensHtml(){
  const t=T(),g=S.metric==='season'?'s':isFlood(S.metric)?'f':S.metric==='news'?'n':'r',o=m=>`<option value="${m}"${m===S.metric?' selected':''}>${esc(t.m[m])}</option>`;
  const id=S.lang!=='en',G=[['f',t.grpF,'ev'],['s',id?'Musim':'Season','season'],['n',id?'Berita':'News','news'],['r',t.grpR,'r0']];
  const pick=(i,l,h)=>`<label for="${i}">${l}<select id="${i}">${h}</select></label>`,opt=(v,n,on)=>`<option value="${v}"${on?' selected':''}>${n}</option>`,up=parent(S.scope);
  return`<button type="button" class="back${up?'':' home'}" data-a="${up?'scope':'zoom'}" data-v="${up?esc(up):0}">‹ ${esc(name(up||'ID'))}</button><div class="seg" role="group" aria-label="${t.show}">${G.map(([k,l,m])=>`<button type="button" data-a="lens" data-v="${m}" aria-pressed="${g===k}">${l}</button>`).join('')}</div>
  <details class="lay"${LAY?' open':''}><summary><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m10 2 8 4.5-8 4.5-8-4.5zM2 10.5l8 4.5 8-4.5M2 14l8 4.5 8-4.5"/></svg>${t.opts}</summary><div>${pick('base',t.base,['map','imagery','hybrid','atlas'].map(b=>opt(b,t.bases[b],GL.mode===b)).join(''))}${g==='f'||g==='r'?pick('metric',t.show,(g==='f'?FLOODM:['r0','r1','r2','r3','r4']).map(o).join('')):''}${S.scope==='ID'?pick('mlv',t.lvl,[['province',t.provinces],['regency',t.regencies],['district',t.dists]].map(([l,n])=>opt(l,n,S.lv===l)).join('')):''}<button type="button" class="btn" data-a="png">${t.png}</button></div></details>`;
}
let LAY=false;
const shortFmt=(m,v)=>m==='area'?nf(v,{notation:'compact',maximumFractionDigits:1}):fmt(m,v);
function keyHtml(x,M=S.metric,min){
  const t=T();if(M==='season')return`<div class="leg">${t.seasons.map((n,i)=>`<span><i style="background:${seasonCols()[i]}"></i>${n}</span>`).join('')}<span><i style="background:var(--land)"></i>${t.seasonNone}</span></div>${min?'':`<span>${t.seasonKey}</span>`}`;
  if(!x)return'';const b=x.br,n=b.length+1,col=i=>x.rp[b.length?Math.round(i*5/b.length):5],sh=v=>shortFmt(M,v);
  return`<div>${min?'':esc(t.m[M])+(M==='area'?' (km²)':'')}<ol>${Array.from({length:n},(_,i)=>`<li><i style="background:${col(i)}"></i>${i<n-1?`<span>${sh(b[i])}</span>`:''}</li>`).join('')}</ol></div><span class="nd"><i></i>${isResp(M)?t.few:t.nodata}</span>`;
}
function stripHtml(){const t=T(),[a,...r]=STORIES;
  return`<section class="strip"><div class="wrap"><div class="lead" data-a="story" data-v="${a.id}"><div class="mw">${['31','81'].map(c=>`<figure>${wheel(c,{dark:1,size:260})}<figcaption>${esc(name(c))}</figcaption></figure>`).join('')}</div><div><h2><button type="button" data-a="story" data-v="${a.id}">${esc(a.title())}</button></h2><p>${esc(a.dek())}</p></div></div><ul>${r.map(s=>`<li><button type="button" data-a="story" data-v="${s.id}"><b>${esc(s.title())}</b><span>${esc(s.dek())}</span></button></li>`).join('')}</ul></div></section>`}
function dash(){
  const t=T();if(S.scope==='ID'&&S.lv==='district'&&byNews())S.lv='regency';if(GL.want!==S.base)GL.mode=GL.want=S.base;
  main.innerHTML=`<section class="hero"><div class="lens">${lensHtml()}</div><div class="map" id="map"></div></section>
  <section class="wrap when${isFlood(S.metric)?'':' yr'}">${isFlood(S.metric)?'<button type="button" class="playb" data-a="play" id="play"></button>':''}<div id="ts"></div><div class="key" id="key"></div></section>
  <section class="wrap sum"><div><nav class="crumb" aria-label="${t.browse}">${crumb()}</nav><h1>${esc(headline())}</h1><p class="per">${span(S.from,S.to)}</p></div><dl class="kpi">${kpis()}</dl></section>
  <section class="wrap panel"><div class="head"><h2>${esc(t.tl)}</h2><p>${esc(t.tlp)}</p></div><div class="tl" id="tl"></div><div style="margin-top:12px">${famKey()}</div><p class="note">${esc(t.growth)}${S.scope==='ID'?' '+esc(t.sumnote):''}</p></section>
  ${S.scope==='ID'?stripHtml():''}
  <div class="wrap cols"><section id="rank"></section><section id="resp"></section></div>
  <div class="wrap cols"><section id="sea"></section><section id="lat"></section></div>`;
  paintDash();
}
/* Margins that keep the places clear of the buttons on the map. */
const mapPad=()=>innerWidth<=860?{l:6,r:6,t:S.scope==='ID'?6:50,b:20}:{l:20,r:76,t:70,b:22};
let LASTK=null; // the last map view, so opening a place flies there
function mapOn(){const el=$('#map');if(!el)return;const hero=$('.hero');hero.style.setProperty('--top',hero.offsetTop+'px');
  const pad=mapPad(),sc=mapScope(),on=mapOnCode(),x=drawMap(el,{scope:sc,lv:S.lv,metric:S.metric,from:S.from,to:S.to,on,pad,br:playBr(),rp:S.metric==='season'?null:mapRamp(S.metric),sc:seasonCols(),start:!el._k&&LASTK?.W===el.clientWidth&&LASTK?.H===el.clientHeight?LASTK.vb:null});LASTK=el._k;
  if(!$('.zoom',el)){el.insertAdjacentHTML('beforeend',`<div class="zoom"><button type="button" data-a="zoom" data-v=".6" aria-label="${T().zin}" title="${T().zin}">+</button><input type="range" min="0" max="1" step="any" value="0" aria-label="Zoom"><button type="button" data-a="zoom" data-v="1.67" aria-label="${T().zout}" title="${T().zout}">−</button><button type="button" data-a="zoom" data-v="0" aria-label="${T().zr}" title="${T().zr}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5"/></svg></button></div><div class="scale" aria-hidden="true"></div>`);bindMap(el,setScope)}
  $('#key').innerHTML=keyHtml(x);
  if(x){GL.last=x;drawLive(el,{...x,pad,scope:sc,metric:S.metric,from:S.from,to:S.to,on})}
  if(el._k&&!el._k.raf)labels(el._k);if(GL.mode==='atlas')tour(el)}
const tlOn=()=>{const el=$('#tl'),o={scope:S.scope,metric:S.metric,from:S.from,to:S.to,onPick:setPeriod};if(el){drawTimeline(el,o);S.metric==='season'?drawYear($('#ts'),S.scope):drawMonths($('#ts'),o)}playLabel()};
function paintDash(){mapOn();tlOn();rank();resp();sea();latest()}
function rank(){
  const el=$('#rank'),t=T(),m=S.metric==='season'?'ev':S.metric,k=[...kids(mapScope(),S.lv)],vs=new Map(k.map(c=>[c,agg(c,m)]));k.sort((a,b)=>(vs.get(b)??-1)-(vs.get(a)??-1));
  const mx=vs.get(k[0])||1,cut=S.rankAll?k.slice(0,600):k.slice(0,10),on=level(S.scope)==='district'||mapScope()!==S.scope?mapOnCode():null;if(on&&!cut.includes(on))cut.push(on);
  const col=isFlood(m)?'var(--ev)':m==='news'?'var(--news)':FV(+m[1]),L=level(k[0]);
  el.innerHTML=`<div class="head"><h2>${esc(t.rank(t.m[m]))}</h2></div><table class="rank"><thead><tr><th class="rk"><span class="sr">#</span></th><th>${t[L]}</th><th class="b"><span class="sr">${esc(t.m[m])}</span></th><th class="n">${esc(isResp(m)?'%':t.k_ev&&m==='ev'?(S.lang==='en'?'Events':'Peristiwa'):t.m[m])}</th><th class="n d">${t.change}</th></tr></thead><tbody>${cut.map(c=>{const v=vs.get(c),d=delta(c,m);return`<tr class="${c===on?'on':''}"><td class="rk">${k.indexOf(c)+1}</td><td>${go(c)}${S.scope==='ID'&&S.lv!=='province'?`<small>${esc(name(parent(c)))}</small>`:''}</td><td class="b"><i style="--c:${col};width:${(v||0)/mx*100}%"></i></td><td class="n">${fmt(m,v)}</td><td class="n d">${deltaText(d)}</td></tr>`}).join('')}</tbody></table><div class="acts">${k.length>10?`<button type="button" class="btn more" data-a="${k.length>600?'fulltable':'all'}">${S.rankAll?t.showless:t.showall(nf(k.length))}</button>`:''}<button type="button" class="btn more" data-a="rankcsv">${t.dl}</button></div><p class="note">${S.to<=FLOOD1||!isFlood(m)?`${t.change}: ${span(...prev())}.`:esc(t.partial)+'.'}</p>`;
}
function resp(){
  const el=$('#resp'),t=T(),c=level(S.scope)==='district'?parent(S.scope):S.scope,f=fams(c,S.from,S.to),n=coded(c,S.from,S.to),N=fams('ID',S.from,S.to),NN=coded('ID',S.from,S.to);
  if(!n){el.innerHTML=`<h2>${t.resp}</h2><p class="empty">${t.nor}</p>`;return}
  const mx=Math.max(...f.map(v=>v/n),...N.map(v=>v/NN))*1.05,yr=[];for(let y=15;y<=26;y++){const a=fams(c,y*12,y*12+11),k=coded(c,y*12,y*12+11);if(k>=MIN_CODED)yr.push([2000+y,a,k])}
  el.innerHTML=`<div class="head"><h2>${t.resp}</h2><p>${c==='ID'?t.respp.split('.')[0]+'.':t.respp}${level(S.scope)==='district'?' '+esc(t.newsreg(name(c)))+'.':''}</p></div><div class="rs">${f.map((v,k)=>`<button type="button" class="row" data-a="fam" data-v="${k}" aria-pressed="${S.metric==='r'+k}"><span class="l">${esc(t.m['r'+k])}</span><span class="t"><i style="width:${v/n/mx*100}%;background:${FV(k)}"></i>${c==='ID'?'':`<u style="left:${N[k]/NN/mx*100}%"></u>`}</span><span class="v">${pct(v/n)}<small>${nf(v)}</small></span></button>`).join('')}</div><p class="note">${t.rest(pct(1-f.reduce((a,b)=>a+b,0)/n))}</p>${yr.length>1?`<h3>${t.respy}</h3><div class="yrs" style="margin-top:12px">${yr.map(([y,a,k])=>`<div><span>${y}</span><p>${stack(a,k)}</p><span>${nf(k)}</span></div>`).join('')}</div>`:''}`;
}
function sea(){
  const el=$('#sea'),t=T(),m=S.metric==='news'?'news':isFlood(S.metric)&&!(S.metric==='days'&&S.scope==='ID')?S.metric:'ev',a=series(S.scope)[m],y0=m==='news'?15:12,rows=[];let mx=0;
  const v=[];for(let y=26;y>=y0;y--)for(let k=0;k<12;k++)v.push(a[y*12+k]);const b=classes(v),C=isDark()?RAMP[m==='news'?'news':'flood']:m==='news'?['#efeaf8','#d9cdf0','#b7a1dd','#9172c4','#6c4aa6','#43256f']:RAMPL.flood,s=season(S.scope);
  for(let y=26;y>=y0;y--)rows.push(`<span>${2000+y}</span>`+Array.from({length:12},(_,k)=>{const i=y*12+k,x=a[i];if(m==='news'?i<NEWS0:i>FLOODX)return'<div class="x"></div>';return`<button type="button" data-a="month" data-v="${i}" class="${i>=S.from&&i<=S.to?'in':''}" style="${x?`background:${C[b.length?Math.round(clsOf(x,b)*5/b.length):5]}`:''}" aria-label="${mLab(i)}: ${fmt(m,x)}" title="${mLab(i)}: ${fmt(m,x)}"></button>`}).join(''));
  el.innerHTML=`<div class="head"><h2>${t.sea}</h2><p>${t.seap}</p></div>${m==='ev'&&s?`<div class="seaw">${wheel(S.scope,{size:250})}<div><p><b>${s.clear?t.x_season(winLab(s.start),pct(s.share)):t.x_noclear(winLab(s.start),pct(s.share))}</b></p><p class="note">${t.wheelnote}</p></div></div>`:''}<div class="sea"><span></span>${MON().map(x=>`<span class="m">${x}</span>`).join('')}${rows.join('')}</div>`;
}
let latN=0;
async function latest(){
  const el=$('#lat'),t=T(),c=S.scope,my=++latN,fam=isResp(S.metric)?+S.metric[1]:null;
  el.innerHTML=`<div class="head"><h2>${t.lat}</h2></div><p class="empty">${t.loading}</p>`;
  try{await(c==='ID'?loadLatest():loadNews(c.slice(0,2)))}catch{if(my===latN&&el.isConnected)$('.empty',el).textContent=t.loadfail;return}
  if(my!==latN||!el.isConnected)return;const r=reports(c,S.from,S.to,{fam});
  el.innerHTML=`<div class="head"><h2>${t.lat}</h2>${level(c)==='district'?`<p>${esc(t.newsreg(name(parent(c))))}</p>`:''}${fam!=null?`<button type="button" class="btn" data-a="fam" data-v="${fam}">${t.clear}</button>`:''}</div>${r.length?`<ul class="rep">${r.slice(0,7).map(repItem).join('')}</ul><button type="button" class="btn more" data-a="view" data-v="news">${t.latall}</button>`:`<p class="empty">${t.norep}</p>`}`;
}

/* Analysis */
function brief(){
  const t=T(),c=S.scope,L=level(c),rc=L==='district'?parent(c):c,ev=agg(c,'ev'),d=delta(c,'ev'),s=season(c),out=[];
  const sec=(h,body,viz='')=>out.push(`<section><div><h2>${h}</h2>${body}</div><div class="bz">${viz}</div></section>`),P=x=>`<p>${x}</p>`;
  {const r=c==='ID'?null:rankOf(c,'ev'),dy=agg(c,'days'),pe=c==='ID'?allOf('province'):kids(parent(c),L),o=[...pe].sort((a,b)=>agg(b,'ev')-agg(a,'ev')),i=c==='ID'?0:o.indexOf(c),from=Math.max(0,Math.min(o.length-7,i-3)),w=o.slice(from,from+7),mx=Math.max(1,agg(w[0],'ev'));
   sec(t.b_level,P(esc(t.x_level(name(c),nf(ev),span(S.from,S.to))))+(r&&ev?P(esc(t.x_rank(nf(r.r),r.n,name(r.p)))):'')+(dy!=null?P(t.x_days(nf(dy))):''),`<div class="hb">${w.map((x,j)=>`<div class="${x===c?'on':''}"><span>${from+j+1}</span>${go(x)}<p><i style="width:${agg(x,'ev')/mx*100}%"></i></p><b>${nf(agg(x,'ev'))}</b></div>`).join('')}</div>`)}
  {const x=d?(d.d>0?t.x_up:t.x_down):0,n=delta('ID','ev'),ys=[];for(let y=15;y<=25;y++)ys.push([String(2000+y),sum(series(c).ev,y*12,y*12+11),'var(--ev)']);
   sec(t.b_change,(d?P(esc(d.d===0?t.x_flat(nf(ev),span(d.a,d.b)):x(nf(d.y),nf(ev),span(d.a,d.b))))+(c!=='ID'&&n?P(t.x_nat(deltaText(n))):''):P(t.x_noprev))+`<p class="note">${t.growth}</p>`,columns(ys.map((r,i)=>[...r,`${r[0]}: ${nf(r[1])}`,i===0||i===ys.length-1?nf(r[1]):'']),{h:170}))}
  sec(t.b_season,s?P(s.clear?t.x_season(winLab(s.start),pct(s.share)):t.x_noclear(winLab(s.start),pct(s.share)))+P(t.x_peak(MON()[s.p.indexOf(Math.max(...s.p))],pct(Math.max(...s.p))))+`<p class="note">${t.wheelnote}</p>`:P(t.seasonFew),s?wheel(c,{size:300}):'');
  {const u=c==='ID'?allOf('province').flatMap(p=>unusual(p,2)).sort((a,b)=>b.z-a.z).slice(0,5):unusual(c,5),mx=Math.max(1,...u.map(x=>x.v));
   sec(t.b_unusual,u.length?P(c==='ID'?t.x_unID:t.x_un):P(t.x_unnone),`<div class="un">${u.map(x=>`<button type="button" data-a="monthat" data-v="${x.c}|${x.m}"><b>${c==='ID'?esc(name(x.c))+', ':''}${mLab(x.m)}</b><span class="ub"><i style="width:${x.v/mx*100}%"></i><u style="left:${x.exp/mx*100}%"></u></span><small>${t.x_unrow(nf(x.v),nf(Math.round(x.exp)))}</small></button>`).join('')}</div>`)}
  if(L!=='district'){const k=[...kids(c)].sort((a,b)=>agg(b,'ev')-agg(a,'ev')),tot=k.reduce((x,y)=>x+agg(y,'ev'),0);let a=0,i=0;while(i<k.length&&a<tot/2)a+=agg(k[i++],'ev');
   sec(t.b_where,tot?P(t.x_where(i,k.length,pct(a/tot),t.pl[level(k[0])]))+`<p>${k.slice(0,i).slice(0,8).map(x=>go(x)).join(', ')}${i>8?' …':''}</p>`:P(t.h_none(esc(name(c)))),`<div class="bmap" id="bmap"></div>`)}
  {const f=fams(rc,S.from,S.to),n=coded(rc,S.from,S.to),N=fams('ID',S.from,S.to),NN=coded('ID',S.from,S.to);let b;
   if(n>=MIN_CODED){const df=f.map((v,k)=>v/n-N[k]/NN);b=c==='ID'?f.indexOf(Math.max(...f)):df.indexOf(Math.max(...df))}
   sec(t.b_resp,b==null?P(t.x_respfew):c==='ID'?P(t.k_respn(pct(f[b]/n),nf(n))+': '+t.m['r'+b]+'.'):P(t.x_resp(t.m['r'+b],pct(f[b]/n),pct(N[b]/NN)))+(L==='district'?P(esc(t.newsreg(name(rc)))+'.'):''),b==null?'':`<div class="yrs">${(c==='ID'?[]:[[name(rc),f,n]]).concat([[name('ID'),N,NN]]).map(([l,a,k])=>`<div class="wide"><span>${esc(l)}</span><p style="height:30px">${stack(a,k)}</p><span>${nf(k)}</span></div>`).join('')}</div>${famKey()}`)}
  if(c!=='ID'){const q=similar(c);if(q.length)sec(t.b_sim,P(t.x_sim),`<div class="simw">${q.map(x=>`<figure>${wheel(x.c,{size:190})}<figcaption>${go(x.c)}<small>${t.x_simd(pct(x.d))}</small></figcaption></figure>`).join('')}</div>`)}
  main.innerHTML=`<section class="title"><div class="wrap"><nav class="crumb" aria-label="${t.browse}">${crumb()}</nav><h1>${esc(t.briefT(name(c)))}</h1><p>${t.briefP}</p><div class="tools"><label for="bp">${t.choose}</label><select id="bp">${placeOpts(L==='district'?parent(c):c,true)}</select></div></div></section><div class="wrap brief">${out.join('')}<div class="tools"><button type="button" class="btn" data-a="view" data-v="dash">${t.openIn}</button></div></div>`;
  const bm=$('#bmap');if(bm)drawMap(bm,{scope:c,lv:'province',metric:'ev',from:S.from,to:S.to,static:true,labels:4});
}
const placeOpts=(sel,nat)=>{const o=c=>`<option value="${c}"${c===sel?' selected':''}>${esc(name(c))}</option>`;return(nat?o('ID'):'')+`<optgroup label="${T().provinces}">${allOf('province').map(o).join('')}</optgroup>`+allOf('province').map(p=>`<optgroup label="${esc(name(p))}">${kids(p).map(o).join('')}</optgroup>`).join('')};

/* Stories */
let IO=null;
async function stories(){
  const t=T();try{await loadStories()}catch{main.innerHTML=`<p class="load wrap">${t.loadfail}</p>`;return}if(S.view!=='stories')return;
  const s=STORIES.find(x=>x.id===S.story);
  if(!s){main.innerHTML=`<section class="title"><div class="wrap"><h1>${t.storiesT}</h1><p>${t.storiesP}</p></div></section><div class="slist">${STORIES.map((x,i)=>`<article class="wrap"><button type="button" class="pv" data-a="story" data-v="${x.id}" tabindex="-1" aria-hidden="true"><span class="sv" id="pv${i}"></span></button><div><h2><button type="button" data-a="story" data-v="${x.id}">${esc(x.title())}</button></h2><p>${esc(x.dek())}</p><button type="button" class="btn" data-a="story" data-v="${x.id}">${t.read}</button></div></article>`).join('')}</div>`;
    const pv=[STORIES[0].steps[0].v,STORIES[1].steps[2].v,{tides:true,sm:1},{lag:null},{years:'ev',sm:1}];pv.forEach((v,i)=>storyViz($('#pv'+i),v.map?{map:{...v.map,labels:4}}:v));return}
  const nx=STORIES[(STORIES.indexOf(s)+1)%STORIES.length];
  main.innerHTML=`<article class="story"><header class="title"><div class="wrap"><nav class="crumb"><button type="button" data-a="view" data-v="stories">${t.back}</button></nav><h1>${esc(s.title())}</h1><p>${esc(s.dek())}</p></div></header><div class="tell"><div class="stage"><div class="sv" id="sv"></div></div><div class="steps">${s.steps.map((x,i)=>`<section data-i="${i}">${x.p()}</section>`).join('')}</div></div>
  <div class="wrap end"><div><h2>${t.srcs}</h2><ul>${s.src.map(k=>`<li><a href="${esc(SRC[k][1])}" target="_blank" rel="noopener noreferrer">${esc(SRC[k][0])}</a></li>`).join('')}</ul></div><div class="tools"><button type="button" class="btn solid" data-a="openstory" data-v="${s.id}">${t.openIn}</button><button type="button" class="btn" data-a="story" data-v="${nx.id}">${t.nexts}: ${esc(nx.title())}</button></div></div></article>`;
  if(s.id==='sumatra')await loadDistricts('11').catch(()=>{});
  const sv=$('#sv');if(!sv)return;let cur=-1;const show=i=>{if(i===cur||!sv.isConnected)return;cur=i;$$('.steps section').forEach((e,k)=>e.classList.toggle('now',k===i));storyViz(sv,s.steps[i].v)};stories.show=()=>{const i=cur;cur=-1;show(Math.max(0,i))};show(0);
  IO?.disconnect();IO=new IntersectionObserver(()=>{const mid=innerHeight*(innerWidth<=860?.72:.5);let b=0,bd=1e9;$$('.steps section').forEach((e,k)=>{const r=e.getBoundingClientRect(),d=Math.abs((r.top+r.bottom)/2-mid);if(d<bd){bd=d;b=k}});show(b)},{threshold:[0,.25,.5,.75,1]});$$('.steps section').forEach(e=>IO.observe(e));
}

/* News */
async function news(){
  const t=T(),c=S.scope,fam=isResp(S.metric)?+S.metric[1]:null,my=++latN;
  main.innerHTML=`<section class="title"><div class="wrap"><nav class="crumb">${crumb()}</nav><h1>${t.newsT}</h1><p>${esc(t.newsP(name(level(c)==='district'?parent(c):c)))}${c==='ID'?' '+t.newsN:''}</p></div></section><div class="wrap page"><div class="tools"><label class="sr" for="np">${t.choose}</label><select id="np">${placeOpts(level(c)==='district'?parent(c):c,true)}</select><label class="sr" for="nq">${t.filter}</label><input id="nq" type="search" placeholder="${t.filter}" value="${esc(S.news.q)}"><label class="sr" for="nf">${t.grpR}</label><select id="nf"><option value="">${t.anyr}</option>${[0,1,2,3,4].map(k=>`<option value="${k}"${fam===k?' selected':''}>${esc(t.m['r'+k])}</option>`).join('')}</select><span id="nc" role="status"></span></div><div class="ncols"><div id="nl"><p class="empty">${t.loading}</p></div><aside id="ns"></aside></div></div>`;
  try{await(c==='ID'?loadLatest():loadNews(c.slice(0,2)))}catch{if(my===latN&&$('#nl'))$('#nl').innerHTML=`<p class="empty">${t.loadfail}</p>`;return}
  if(my===latN&&$('#nl'))newsList();
}
function newsList(){
  const t=T(),fam=isResp(S.metric)?+S.metric[1]:null,base=reports(S.scope,S.from,S.to,{q:S.news.q}),r=fam==null?base:base.filter(x=>famOf(x[5])===fam);
  $('#nc').textContent=t.cnt(nf(r.length));
  $('#nl').innerHTML=r.length?`<ul class="rep">${r.slice(0,S.news.n).map(repItem).join('')}</ul>${r.length>S.news.n?`<button type="button" class="btn more" data-a="morenews">${t.more}</button>`:''}`:`<p class="empty">${t.norep}</p>`;
  const src=new Map(),mo=new Map(),fc=[0,0,0,0,0];for(const x of r){src.set(x[3],(src.get(x[3])||0)+1);const m=isoM(x[1].slice(0,7));mo.set(m,(mo.get(m)||0)+1)}for(const x of base){const k=famOf(x[5]);if(k>=0)fc[k]++}
  const top=[...src].sort((a,b)=>b[1]-a[1]).slice(0,8),a=Math.max(NEWS0,S.from),n=S.to-a+1,by=n>24,rows=[];
  if(by)for(let y=Math.floor(a/12);y<=Math.floor(S.to/12);y++){let v=0;for(let k=0;k<12;k++)v+=mo.get(y*12+k)||0;rows.push([String(y).padStart(2,'0'),v,'var(--news)',`${2000+y}: ${nf(v)}`])}
  else for(let m=a;m<=S.to;m++)rows.push([n>12&&m%2?'':MON()[m%12],mo.get(m)||0,'var(--news)',`${mLab(m)}: ${nf(mo.get(m)||0)}`]);
  const fx=Math.max(1,...fc);
  $('#ns').innerHTML=S.scope==='ID'?`<h2>${t.byprov}</h2><ol class="src">${[...allOf('province')].sort((x,y)=>agg(y,'news')-agg(x,'news')).slice(0,12).map(c=>`<li>${go(c)}<span>${nf(agg(c,'news'))}</span></li>`).join('')}</ol>`:`${rows.length>1?`<h2>${by?t.byyear:t.bymonth}</h2>${columns(rows,{h:150})}`:''}<h2>${t.grpR}</h2><div class="fl">${fc.map((v,k)=>`<button type="button" data-a="nfam" data-v="${k}" aria-pressed="${fam===k}"><span>${esc(t.m['r'+k])}</span><b>${nf(v)}</b><i style="width:${v/fx*100}%;background:${FV(k)}"></i></button>`).join('')}</div><h2>${t.pubs}</h2><ol class="src">${top.map(([k,v])=>`<li>${esc(k)}<span>${nf(v)}</span></li>`).join('')}</ol>`;
}

/* Compare */
const CCOL=['#155e96','#c9534b','#8a6a00','#6c4aa6'];
function compare(){
  const t=T(),C=S.cmp,ms=['ev','days','area','cov','news'],best=m=>Math.max(...C.map(c=>agg(c,m)||0));
  const yrs=Array.from({length:11},(_,i)=>2015+i),Y=C.map(c=>yrs.map(y=>sum(series(c).ev,(y-2000)*12,(y-2000)*12+11))),mx=nice(Math.max(1,...Y.flat()));
  main.innerHTML=`<section class="title"><div class="wrap"><h1>${t.cmpT}</h1><p>${t.cmpP} ${span(S.from,S.to)}.</p></div></section><div class="wrap page"><div class="pick">${C.map((c,i)=>`<div style="--c:${CCOL[i]}"><b>${esc(name(c))}</b><button type="button" data-a="scopeview" data-v="${c}">${t.openIn}</button> ${C.length>1?`<button type="button" data-a="cmprm" data-v="${i}" aria-label="${t.remove} ${esc(name(c))}">${t.remove}</button>`:''}</div>`).join('')}${C.length<4?`<div style="--c:var(--line)"><label for="ca"><b>${t.add}</b></label><select id="ca"><option value=""></option>${placeOpts(null)}</select></div>`:''}</div>
  <div class="scroll"><table class="cmp"><thead><tr><th>${t.measure}</th>${C.map(c=>`<th class="n">${esc(name(c))}</th>`).join('')}</tr></thead><tbody>${ms.map(m=>`<tr><td>${esc(t.m[m])}</td>${C.map(c=>{const v=agg(c,m);return`<td class="n">${v&&v===best(m)?`<b>${fmt(m,v)}</b>`:fmt(m,v)}</td>`}).join('')}</tr>`).join('')}<tr><td>${t.usual}</td>${C.map(c=>`<td class="n">${esc(seasonText(c))}</td>`).join('')}</tr></tbody></table></div>
  <h2 style="margin-top:36px">${t.yearly}</h2><div id="cl" style="margin-top:12px"></div>
  <h2 style="margin-top:30px">${t.calendar}</h2><div class="simw four">${C.map(c=>`<figure>${wheel(c,{size:240})}<figcaption>${esc(name(c))}</figcaption></figure>`).join('')}</div>
  <h2 style="margin:30px 0 12px">${t.mix}</h2><div class="yrs">${C.map(c=>{const n=coded(c,S.from,S.to);return`<div class="wide"><span>${esc(name(c))}</span><p style="height:28px">${n>=MIN_CODED?stack(fams(c,S.from,S.to),n):`<small>${t.few}</small>`}</p><span>${nf(n)}</span></div>`}).join('')}</div>${famKey()}</div>`;
  lines($('#cl'),{x:yrs.map(String),series:C.map((c,i)=>({n:name(c),c:CCOL[i],v:Y[i]})),max:mx,step:mx/4,f:v=>nf(v,{notation:'compact',maximumFractionDigits:1}),h:340,every:innerWidth<700?2:1,label:t.yearly});
}

/* Table */
function tableRows(){
  const q=S.table,ms=['ev','days','area','cov','news'],k=q.lv==='district'?allOf('district').filter(c=>c.startsWith(q.prov+'.')):allOf(q.lv),s=q.q.toLowerCase();
  const r=k.map(c=>{const o={c,name:name(c),p:name(parent(c))};for(const m of ms)o[m]=q.lv==='district'&&m==='news'?null:agg(c,m);const n=q.lv==='district'?0:coded(c,S.from,S.to);const f=n>=MIN_CODED?fams(c,S.from,S.to):null;o.top=f?f.indexOf(Math.max(...f)):null;return o}).filter(o=>!s||(o.name+' '+o.p+' '+o.c).toLowerCase().includes(s));
  return r.sort((a,b)=>{const x=a[q.sort],y=b[q.sort];return(typeof x==='string'?x.localeCompare(y):(x??-1)-(y??-1))*q.dir});
}
function table(){
  const t=T(),q=S.table;
  main.innerHTML=`<section class="title"><div class="wrap"><h1>${t.tabT}</h1><p>${t.tabP} ${span(S.from,S.to)}.</p></div></section><div class="wrap page"><div class="tools"><label class="sr" for="tl0">${t.lvl}</label><select id="tl0">${['province','regency','district'].map(l=>`<option value="${l}"${q.lv===l?' selected':''}>${t[l]}</option>`).join('')}</select>${q.lv==='district'?`<label for="tp">${t.in}</label><select id="tp">${allOf('province').map(c=>`<option value="${c}"${c===q.prov?' selected':''}>${esc(name(c))}</option>`).join('')}</select>`:''}<label class="sr" for="tq">${t.search}</label><input id="tq" type="search" value="${esc(q.q)}" placeholder="${t.place}"><button type="button" class="btn" data-a="csv">${t.csv}</button><button type="button" class="btn" data-a="dl">${t.dl}</button></div><div id="tb"></div></div>`;
  tableBody();
}
function tableBody(){
  const t=T(),q=S.table,r=tableRows(),pg=50,max=Math.max(0,Math.ceil(r.length/pg)-1);q.page=Math.min(q.page,max);const a=q.page*pg,v=r.slice(a,a+pg),cols=[['name',t[q.lv]],['p',t.parent],['ev',t.m.ev],['days',t.m.days],['area',t.m.area],['cov',t.m.cov],['news',t.m.news],['top',t.topr]];
  $('#tb').innerHTML=`<div class="scroll" tabindex="0" role="region" aria-label="${t.tabT}"><table class="dt"><thead><tr>${cols.map(([k,l],i)=>`<th class="${i>1&&i<7?'n':''}"${q.sort===k?` aria-sort="${q.dir>0?'ascending':'descending'}"`:''}><button type="button" data-a="sort" data-v="${k}">${esc(l)}${q.sort===k?(q.dir>0?' ↑':' ↓'):''}</button></th>`).join('')}</tr></thead><tbody>${v.map(o=>`<tr><td>${go(o.c)}</td><td>${esc(o.p)}</td>${['ev','days','area','cov','news'].map(m=>`<td class="n">${fmt(m,o[m])}</td>`).join('')}<td>${o.top==null?'–':`<span style="display:flex;gap:7px;align-items:center"><i class="sw" style="background:${FV(o.top)}"></i>${esc(t.m['r'+o.top])}</span>`}</td></tr>`).join('')}</tbody></table></div>${r.length?'':`<p class="empty">${t.nodata}</p>`}<div class="tools"><button type="button" class="btn" data-a="page" data-v="-1"${q.page?'':' disabled'}>${t.prev}</button><span>${r.length?t.page(nf(a+1),nf(a+v.length),nf(r.length)):''}</span><button type="button" class="btn" data-a="page" data-v="1"${q.page<max?'':' disabled'}>${t.next}</button></div>`;
}
function methods(){const t=T();main.innerHTML=`<section class="title"><div class="wrap"><h1>${t.tabs.methods}</h1></div></section><div class="wrap page meth">${METHODS[S.lang].map(([h,b])=>`<section><h2>${h}</h2>${b}</section>`).join('')}<section><h2>${t.src}</h2><ul>${Object.values(SRC).map(([n,u])=>`<li><a href="${u}" target="_blank" rel="noopener noreferrer">${esc(n)}</a></li>`).join('')}<li><a href="https://www.gdeltproject.org/" target="_blank" rel="noopener noreferrer">GDELT Project</a></li><li><a href="https://github.com/cahyadsn/wilayah" target="_blank" rel="noopener noreferrer">cahyadsn/wilayah</a></li></ul></section></div>`}

/* State changes */
/* Playing walks through the chosen period, by month, or by year when it is long. One colour scale serves the whole run, and the chosen period comes back at the end. */
let PLAY=null;
const yearly=()=>Math.min(S.to,FLOOD1)-S.from>=36;
function playLabel(){const b=$('#play'),t=T();if(!b)return;b.textContent=PLAY?'■ '+span(S.from,S.to):yearly()?t.playy:t.play;PLAY?b.setAttribute('aria-label',t.stop):b.removeAttribute('aria-label')}
function stopPlay(keep){if(!PLAY)return;clearInterval(PLAY.id);if(!keep)[S.from,S.to]=PLAY.was;PLAY=null;playLabel()}
function playSteps(){
  const to=Math.min(S.to,FLOOD1),a=S.from<to?S.from:Math.max(FLOOD0,to-11),out=[];
  if(yearly())for(let m=to;m-11>=a;m-=12)out.unshift([m-11,m]);else for(let m=a;m<=to;m++)out.push([m,m]);return out;
}
function playBr(){
  if(!PLAY||!isFlood(S.metric))return null;const k=S.scope+S.lv+S.metric;
  if(PLAY.key!==k){PLAY.key=k;PLAY.br=classes(kids(S.scope,S.lv).flatMap(c=>PLAY.steps.map(([a,b])=>agg(c,S.metric,a,b))))}return PLAY.br;
}
const VIEWS={dash,stories,brief,news,compare,table,methods};
function chrome(){
  const t=T();document.documentElement.lang=S.lang;$('#skip').textContent=t.skip;$('#tabs').setAttribute('aria-label',t.nav);
  $('#tabs').innerHTML=Object.entries(t.tabs).map(([k,v])=>`<button type="button" data-a="view" data-v="${k}"${S.view===k?' aria-current="page"':''}>${v}</button>`).join('');
  {const n=$('#tabs'),e=$('[aria-current]',n);if(e&&n.scrollWidth>n.clientWidth)n.scrollLeft=e.offsetLeft-n.offsetLeft-(n.clientWidth-e.offsetWidth)/2}
  $$('.lang button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.l===S.lang));$('.lang').setAttribute('aria-label',t.lang);{const e=$('.theme');e.setAttribute('aria-label',isDark()?t.light:t.dark);e.title=isDark()?t.light:t.dark}
  $('#q').placeholder=t.search;$('#q-l').textContent=t.search;$('#presets').setAttribute('aria-label',t.period);
  $('#presets').innerHTML=PRE().map(([k,a,b])=>`<button type="button" data-a="preset" data-v="${a}-${b}" aria-pressed="${S.from===a&&S.to===b}">${t[k]}</button>`).join('');
  $('#from').value=mIso(S.from);$('#to').value=mIso(S.to);$('label[for=from]').textContent=t.from;$('label[for=to]').textContent=t.toM;$('#to-w').textContent=t.to;$('#share').textContent=t.share;$('#cal').setAttribute('aria-label',t.period);
  $('.bar').hidden=S.view==='stories'||S.view==='methods';
  $('#foot').innerHTML=`<div><p>${t.foot1} <a href="https://faizkrisnadi.com" target="_blank" rel="noopener noreferrer">Faiz Krisnadi</a>.</p><p>${t.foot2}</p></div><p>${t.src}: <a href="https://zenodo.org/records/18647054" target="_blank" rel="noopener noreferrer">Groundsource</a>, <a href="https://www.gdeltproject.org/" target="_blank" rel="noopener noreferrer">GDELT</a>, <a href="https://github.com/cahyadsn/wilayah" target="_blank" rel="noopener noreferrer">cahyadsn/wilayah</a></p>`;
}
let busy=0;
async function render(o={}){
  const my=++busy,c=S.scope,L=level(c),need=[];hideTip();
  if(S.view!=='stories'&&(L==='regency'||L==='district'))need.push(loadDistricts(c.slice(0,2)));
  if(S.view==='dash'&&c==='ID'&&S.lv==='district')need.push(loadAllDistricts());
  if(S.view==='table'&&S.table.lv==='district')need.push(loadDistricts(S.table.prov));
  chrome();
  try{await Promise.all(need)}catch{if(my===busy)main.innerHTML=`<p class="load wrap">${T().loadfail}</p>`;return}
  if(my!==busy)return;IO?.disconnect();IO=null;
  document.title=S.view==='dash'?`${name(c)} | Flood Explorer`:`${T().tabs[S.view]} | Flood Explorer`;
  await VIEWS[S.view]();
  const u=toUrl();if(location.search+location.hash!==u.replace(/^[^?#]*/,''))history[o.replace?'replaceState':'pushState'](null,'',u);
  if(o.top)scrollTo(0,0);if(o.focus)main.focus({preventScroll:true});
}
const isTop=()=>$('.bar').getBoundingClientRect().top<=0;
function setScope(c){if(!c||c===S.scope&&level(c)!=='country')return;stopPlay();S.scope=c;S.rankAll=false;S.news.n=30;const v=['dash','brief','news'].includes(S.view);if(!v)S.view='dash';render({top:!v||scrollY>420})}
function setPeriod(a,b,keep){if(!keep)stopPlay();S.from=a;S.to=b;S.news.n=30;if(S.view==='dash'){chrome();const f=document.activeElement?.dataset?.a==='month'?S.from:null;$('.sum h1').textContent=headline();$('.per').textContent=span(a,b);$('.kpi').innerHTML=kpis();mapOn();tlOn();if(!keep){rank();resp();sea();latest();if(f!=null)$(`[data-a=month][data-v="${f}"]`)?.focus({preventScroll:true});history.replaceState(null,'',toUrl())}}else render({replace:true})}
const toast=s=>{const e=$('#toast');e.textContent=s;e.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('show'),2200)};
const copy=async(s,ok)=>{try{await navigator.clipboard.writeText(s);toast(ok)}catch{toast(T().copyfail)}};
const A={
  view:v=>{stopPlay();S.view=v;S.story=null;if(S.metric==='season'&&v!=='dash')S.metric='ev';render({top:1,focus:1})},
  scope:setScope,scopeview:c=>{S.view='dash';S.scope=c;render({top:1,focus:1})},
  lens:v=>{stopPlay();S.metric=v;const y=scrollY;render({replace:true}).then(()=>{scrollTo(0,y);$(`[data-a=lens][data-v=${v}]`)?.focus({preventScroll:true})})},
  preset:v=>{const[a,b]=v.split('-').map(Number);setPeriod(a,b)},
  month:v=>setPeriod(+v,+v),monthat:v=>{const[c,m]=v.split('|');S.view='dash';S.scope=c;S.from=S.to=+m;S.metric='ev';render({top:1,focus:1})},
  zoom:v=>{if(GL.mode!=='atlas'&&GL.map){if(+v)GL.map.easeTo({zoom:GL.map.getZoom()+(+v<1?1:-1)});else{GL.fit=null;glPaint()}}else zoomBy($('#map'),+v)},all:()=>{S.rankAll=!S.rankAll;rank()},
  fam:v=>{const m='r'+v;S.metric=S.metric===m?'ev':m;const y=scrollY;render({replace:true}).then(()=>scrollTo(0,y))},
  story:v=>{S.view='stories';S.story=v;render({top:1,focus:1})},
  openstory:v=>{Object.assign(S,STORIES.find(s=>s.id===v).open,{view:'dash',story:null});render({top:1,focus:1})},
  nfam:v=>{const m='r'+v;S.metric=S.metric===m?'ev':m;S.news.n=30;render({replace:true})},
  morenews:()=>{S.news.n+=30;newsList()},cmprm:v=>{S.cmp.splice(+v,1);render({replace:true})},
  sort:v=>{const q=S.table;if(q.sort===v)q.dir*=-1;else{q.sort=v;q.dir=v==='name'||v==='p'?1:-1}q.page=0;tableBody();$(`[data-a=sort][data-v=${v}]`)?.focus()},
  page:v=>{S.table.page+=+v;tableBody();$('#tb').scrollIntoView({block:'start'})},
  csv:async()=>{const{csvCell}=await import('./explorer-utils.mjs?v='+VER);copy(['code,name,within,from,to,flood_events,flood_days,cumulative_area_km2,largest_share_covered,news_reports',...tableRows().map(o=>[o.c,rawName(o.c),parent(o.c)==='ID'?'Indonesia':rawName(parent(o.c)),mIso(S.from),mIso(S.to),o.ev,o.days,Math.round(o.area*10)/10,Math.round(o.cov*1e5)/1e5,o.news].map(csvCell).join(','))].join('\n'),T().csvd)},
  dl:()=>saveCsv(tableRows().map(o=>o.c),S.table.lv==='district'?'district-'+S.table.prov:S.table.lv),
  rankcsv:()=>saveCsv(kids(mapScope(),S.lv),S.scope==='ID'?S.lv:mapScope()),
  fulltable:()=>{Object.assign(S.table,{lv:'district',page:0,q:''});S.view='table';render({top:1,focus:1})},
  png:()=>saveMap().catch(e=>{console.error(e);toast(T().pngfail)}),
  play:()=>{
    if(PLAY){const p=[S.from,S.to];stopPlay(1);return setPeriod(...p)}
    const steps=playSteps(),slow=yearly();let i=0;PLAY={steps,was:[S.from,S.to],id:setInterval(()=>{if(!$('#tl'))return stopPlay();if(++i<steps.length)setPeriod(...steps[i],1);else setPeriod(...PLAY.was)},slow?1100:900)};setPeriod(...steps[0],1)}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled){e.preventDefault();A[b.dataset.a](b.dataset.v)}if(!e.target.closest('.find'))hits([])});
document.addEventListener('change',e=>{const i=e.target.id,v=e.target.value;
  if(i==='metric'){stopPlay();S.metric=v;render({replace:true}).then(()=>$('#metric')?.focus({preventScroll:true}))}
  else if(i==='base'){S.base=GL.want=GL.mode=v;try{localStorage.setItem('fx-base',v)}catch{}history.replaceState(null,'',toUrl());mapOn()}
  else if(i==='mlv'){S.lv=v;S.pinLv=true;S.rankAll=false;render({replace:true}).then(()=>$('#mlv')?.focus({preventScroll:true}))}
  else if(i==='from'||i==='to'){const m=isoM(v);if(m==null||m<FLOOD0||m>=NM)return void chrome();let a=i==='from'?m:S.from,b=i==='to'?m:S.to;if(a>b)i==='from'?b=a:a=b;setPeriod(a,b)}
  else if(i==='bp'||i==='np')setScope(v);else if(i==='nf'){S.metric=v===''?'ev':'r'+v;S.news.n=30;render({replace:true})}
  else if(i==='ca'&&v){if(!S.cmp.includes(v))S.cmp.push(v);render({replace:true})}
  else if(i==='tl0'){S.table.lv=v;S.table.page=0;render({replace:true})}else if(i==='tp'){S.table.prov=v;S.table.page=0;render({replace:true})}});
let deb;document.addEventListener('input',e=>{const i=e.target.id;if(i==='nq'){clearTimeout(deb);deb=setTimeout(()=>{S.news.q=e.target.value;S.news.n=30;newsList()},150)}if(i==='tq'){clearTimeout(deb);deb=setTimeout(()=>{S.table.q=e.target.value;S.table.page=0;tableBody()},150)}if(i==='q')find(e.target.value)});
document.addEventListener('toggle',e=>{if(e.target.classList?.contains('lay'))LAY=e.target.open},true);
document.addEventListener('pointerdown',e=>{const l=$('.lay[open]');if(l&&!l.contains(e.target))l.open=false});
$('.theme').onclick=()=>{const t=isDark()?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('fx-theme',t)}catch{}repaint()};
const repaint=()=>{const y=scrollY;render({replace:true}).then(()=>scrollTo(0,y))};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>{if(!document.documentElement.dataset.theme)repaint()});
$('.lang').onclick=e=>{const l=e.target.dataset.l;if(l){S.lang=l;try{localStorage.setItem('fx-lang',l)}catch{}render({replace:true})}};
$('#cal').onclick=()=>{const o=$('.bar').classList.toggle('open');$('#cal').setAttribute('aria-expanded',o)};$('#share').onclick=()=>copy(location.href,T().copied);$('#home').onclick=()=>{Object.assign(S,{view:'dash',scope:'ID',pinLv:false,lv:'province',metric:'ev',from:301,to:312,story:null});render({top:1})};
/* Search */
let H=[],hi=-1,INDEX=null;
function find(q){
  q=q.trim().toLowerCase();if(q.length<2)return hits([]);
  INDEX??=['province','regency','district'].flatMap((l,i)=>allOf(l).map(c=>[c,(rawName(c)+' '+(i?'':EN[c]||'')).toLowerCase(),i]));
  const s=x=>{const w=x[1].replace(/^(kabupaten administrasi|kota administrasi|kabupaten|kota|daerah khusus ibukota|daerah istimewa) /,'');return(w===q||x[1]===q?0:w.startsWith(q)?1:(' '+x[1]).includes(' '+q)?2:3)*10+x[2]};
  hits(INDEX.filter(x=>x[1].includes(q)).map(x=>[s(x),x[0]]).sort((a,b)=>a[0]-b[0]).slice(0,12).map(x=>x[1]),q);
}
function hits(a,q){H=a;hi=a.length?0:-1;const u=$('#hits'),n=!a.length&&q;u.hidden=!a.length&&!n;$('#q').setAttribute('aria-expanded',!u.hidden);u.innerHTML=a.map((c,i)=>`<li role="option" id="h${i}" data-c="${esc(c)}" aria-selected="${i===hi}">${esc(name(c))}<span>${esc(T()[level(c)])}${level(c)==='province'?'':', '+esc(name(parent(c)))}</span></li>`).join('')||(n?`<li aria-disabled="true">${S.lang==='en'?'No place with that name':'Tidak ada wilayah dengan nama itu'}</li>`:'');mark()}
const mark=()=>{$$('#hits [role=option]').forEach((e,i)=>e.setAttribute('aria-selected',i===hi));hi>=0?$('#q').setAttribute('aria-activedescendant','h'+hi):$('#q').removeAttribute('aria-activedescendant');$('#h'+hi)?.scrollIntoView({block:'nearest'})};
const pickHit=c=>{$('#q').value='';hits([]);setScope(c)};
$('#q').onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(H.length){hi=(hi+(e.key==='ArrowDown'?1:-1)+H.length)%H.length;mark()}}else if(e.key==='Enter'&&H[hi])pickHit(H[hi]);else if(e.key==='Escape')hits([])};
$('#hits').onclick=e=>{const c=e.target.closest('li')?.dataset.c;if(c)pickHit(c)};
addEventListener('popstate',()=>{stopPlay();setLang();readHash();render({replace:true})});
/* Phones change height as their toolbars slide away, so only wide screens react to it. */
let rz,rw=innerWidth,rh=innerHeight;addEventListener('resize',()=>{if(innerWidth===rw&&(innerHeight===rh||innerWidth<=860||S.view!=='dash'))return;rw=innerWidth;rh=innerHeight;clearTimeout(rz);rz=setTimeout(()=>{if(S.view==='dash'){mapOn();tlOn()}else if(S.view==='stories'&&S.story)stories.show?.();else if(['compare','brief','stories'].includes(S.view))VIEWS[S.view]()},150)});
/* An address that names a language wins over the saved choice. */
function setLang(){const q=new URLSearchParams(location.search).get('lang');let l=q;if(!l&&!location.hash)try{l=localStorage.getItem('fx-lang')}catch{}S.lang=l==='en'?'en':'id'}
(async()=>{setLang();$('#load').textContent=T().loading;
  try{await loadBase()}catch(e){console.error(e);$('#load').textContent=T().loadfail;return}
  if(!readHash()&&!readOldLink(new URLSearchParams(location.search)))try{const b=localStorage.getItem('fx-base');if(BASES[b])S.base=b}catch{}
  await render({replace:true});document.documentElement.dataset.state='ready'})();
