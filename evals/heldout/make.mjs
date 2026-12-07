// Run: node make.mjs   -> pdf/<id>.pdf + truth.json. Needs ../../web/node_modules/@playwright/test and its chromium.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from '../../web/node_modules/@playwright/test/index.mjs';
import {CLEAN,FAULTY} from './labels.mjs';

const dir=new URL('.',import.meta.url).pathname; mkdirSync(dir+'pdf',{recursive:true});
const FONTS=['Helvetica Neue','Georgia','Gill Sans','Avenir Next','Times New Roman','Verdana','Optima','Baskerville','Trebuchet MS','Charter','Arial','Rockwell','Palatino','Cochin','Arial Narrow','Futura','Avenir','American Typewriter','Hoefler Text'];
const LAYS=['single','two','three','wrap','dark','beside','centre','side','pages','narrow','cols'];
const EMPH=['b','caps','col','bc','ul','b','hl'];
const ADV={b:'bold',caps:'CAPITALS',col:'colour',bc:'BOLD CAPITALS',ul:'underlined type',hl:'a shaded box'};
const BR=[['Hollin & Wray','Unit 4, Larkmoor Lane, Hexley, Norwich NR9 4QX'],['Fernside Larder','12 Tattersby Road, Ilmoor, Leeds LS29 7ZD'],['Copperpot','The Old Dairy Yard, Pennick Street, Bristol BS4 9XQ'],['Saltmarsh Kitchen','Quay House, Wrackline Way, Deal, Kent CT14 8ZY'],['Merrow Mill','3 Merrow Weir Lane, Ludlow, Shropshire SY8 2ZX'],['Juniper Row','27 Juniper Row, Glasgow G41 9QZ'],['Odd Acre','Acre Barn, Siddle Hill, Truro, Cornwall TR4 8XZ'],['Bellwether Foods','Unit 19, Thrapstone Park, Derby DE21 9ZQ'],['Little Quern','8 Quernstone Wynd, Edinburgh EH7 9XY'],['Tolley & Sons','41 Cobbler Gate, York YO31 9QX']];
const BG=['#fff','#fdf6e8','#eef4ea','#fff','#f3ecf7','#fff'], INK=['#1a1a1a','#2b2117','#13301f','#202438'];
const DEFDATE=['Best before end: see base of pack','Best before: 18 May 2027','Best before end: August 2027','Best before: see lid'];

// stable shuffle: interleave clean and faulty
const all=[...CLEAN,...FAULTY], order=all.map((_,i)=>(i*27+5)%64), labels=[];
order.forEach((src,i)=>{labels[i]={...all[src],id:'h'+String(i+1).padStart(2,'0'),i}});
assert.equal(labels.length,64); assert.equal(new Set(order).size,64);

const esc=s=>s.replace(/&/g,'&amp;');
const mark=(s,emph)=>esc(s).replace(/\*([^*]+)\*/g,(_,w)=>`<em>${/caps|bc/.test(emph)?w.toUpperCase():w}</em>`).replace(/\n/g,'<br>');
const r1=(x,n=1)=>x.toFixed(n);

function nutrition(L){
  if(!L.net) return '';
  const [f,s,c,g,fi,p,na]=L.net, u=L.unit||(Array.isArray(L.qty)&&L.qty[1]!=='g'?'ml':'g'), b=fi??0;
  const [kj,kc]=L.energy||[Math.round(37*f+17*c+17*p+8*b),Math.round(9*f+4*c+4*p+2*b)];
  let rows=[['Energy',`${kj} kJ / ${kc} kcal`],['Fat',r1(f)+' g'],['of which saturates',r1(s)+' g'],['Carbohydrate',r1(c)+' g'],['of which sugars',r1(g)+' g'],...(fi==null?[]:[['Fibre',r1(fi)+' g']]),['Protein',r1(p)+' g'],['Salt',(na<1?r1(na,2):r1(na))+' g']];
  if(L.nut) rows=L.nut(rows);
  return `<div class="nut"><table><tr><th>${L.i%2?'Typical values':'Nutrition'}</th><th>${L.per||`per 100${L.i%3?' ':''}${u==='g'?'g':'ml'}`}</th></tr>${rows.map(([a,v])=>`<tr><td${a.startsWith('of')?' class="sub"':''}>${a}</td><td>${v}</td></tr>`).join('')}</table></div>`;
}
const DRAW={ // simple pictures, shapes only
  'prawns':'<path d="M6 20a12 12 0 1 1 14 12" fill="none" stroke="#e8734a" stroke-width="6"/>','mussels':'<ellipse cx="18" cy="20" rx="8" ry="15" fill="#23304a"/><ellipse cx="20" cy="20" rx="4" ry="11" fill="#e79a4b"/>',
  'peanuts':'<circle cx="14" cy="12" r="8" fill="#c99a5b"/><circle cx="18" cy="26" r="9" fill="#c99a5b"/>','red pepper':'<path d="M8 10q10-8 20 0q4 16-10 24q-14-8-10-24" fill="#c8202f"/><rect x="16" y="2" width="4" height="7" fill="#3b7a32"/>',
  'strawberries':'<path d="M6 10h26q-2 18-13 26q-11-8-13-26" fill="#d4213d"/><path d="M8 10l11-7 11 7z" fill="#3b8a3a"/>','mushrooms':'<path d="M3 20a16 14 0 0 1 32 0z" fill="#a98660"/><rect x="14" y="20" width="10" height="14" fill="#e2d3bd"/>'};

function html(L){
  const i=L.i, font=L.font||FONTS[i%FONTS.length], emph=L.emph||EMPH[i%EMPH.length], lay=L.lay||LAYS[i%LAYS.length];
  Object.assign(L,{font,emph,lay});
  const dark=lay==='dark'&&L.theme!=='light', [bd,ad]=BR[(i*3)%BR.length], brand=L.brand||bd;
  const bg=dark?['#16261f','#1b1b24','#3a1420'][i%3]:L.theme==='light'?'#fff':BG[i%BG.length], ink=dark?'#fdf8ea':INK[i%INK.length];
  const hlCol=dark?'#ffd23f':['#c21d1d','#b3470a','#0a53b0'][i%3];
  const qreq=L.qtyReq||(L.qty?(n=>n<50?2:n<200?3:n<1000?4:6)(L.qty[1]==='litre'?L.qty[0]*1000:L.qty[0]):0);
  L.qh=L.qh||qreq+0.5; L.qreq=qreq;
  const qtxt=!L.qty?'':typeof L.qty==='string'?L.qty:L.qty[0]+(i%2?' ':L.qty[1]==='litre'?' ':'')+L.qty[1]; L.qtxt=qtxt;
  const date=L.date??DEFDATE[i%4], store=L.store??'Store in a cool, dry place. Once opened, keep airtight.';
  const addr=L.addr??`${i%2?'Made for':'Produced by'} ${brand} Ltd, ${ad}`;
  const ihead=L.ihead??['Ingredients:','INGREDIENTS','Ingredients'][i%3];
  const ingM=mark(L.allcaps?L.ing.toUpperCase():L.ing,emph);
  const head=ihead?`<b class="ih">${ihead}${ihead.endsWith(':')?'':':'}</b> `:'';
  let ing='';
  if(!L.noIng){
    if(L.raster==='tail'){const [a,b]=ingM.split('||'); ing=`<p class="ing">${head}${a}</p><p class="ing tail" data-raster>${b}</p>`}
    else if(L.raster==='over') ing=`<div style="position:relative"><p class="ing" style="position:absolute;inset:0">${head}${ingM}</p><p class="ing" data-raster style="position:relative;background:${bg}">${head}${mark(L.over,emph)}</p></div>`;
    else if(L.cover) ing=`<div style="position:relative"><p class="ing">${head}${ingM}</p><div class="sticker" style="position:absolute;right:0;bottom:0;width:100%;height:42%;background:#e23b2e;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;font-size:4mm">New crunchier recipe</div></div>`;
    else ing=`<p class="ing"${L.hide?` style="color:${bg}"`:''}${L.raster==='ing'?` data-raster style="background:${bg}"`:''}${L.outline==='ing'?' data-outline':''}>${head}${ingM}</p>`;
  }
  const hasAl=/\*/.test(L.ing), lg=/wheat|oats|barley|rye/i.test(L.ing)&&i%2;
  const adv=(L.adv===0||!hasAl||!ing)?'':`<p class="adv">Allergy advice: for allergens${lg?', including cereals containing gluten':''}, see ingredients in ${ADV[emph]}.</p>`;
  const extra=`${L.stmt?`<p class="stmt"><b>${L.stmt}</b></p>`:''}${adv}${L.mayc?`<p>${mark(L.mayc,emph)}</p>`:''}`;
  const pics=(L.pic||[]).map(p=>`<svg class="pic" viewBox="0 0 38 38">${DRAW[p]}</svg>`).join('');
  const front=`<div class="front"><div class="brand">${esc(brand)}</div><h1>${esc(L.name)}</h1><p class="desc">${esc(L.desc)}</p>${L.claim?`<p class="claim">${L.claim}</p>`:''}${pics}</div>`;
  const qty=qtxt?`<div class="q">${qtxt}</div>`:'', dt=date?`<p class="date">${date}</p>`:'', st=store?`<p>${store}</p>`:'', ar=addr?`<p class="addr">${esc(addr)}</p>`:'';
  let nut=nutrition(L); if(L.raster==='nut') nut=nut.replace('class="nut"',`class="nut" data-raster style="background:${bg}"`);
  const IN=`<div>${ing}${extra}</div>`, TL=`<div>${dt}${st}${ar}</div>`;
  const body={
    single:`${front}${IN}${nut}<div class="row">${TL}${qty}</div>`,
    two:`<div class="g2"><div>${front}${qty}${TL}</div><div>${IN}${nut}</div></div>`,
    three:`<div class="g3"><div>${front}${qty}</div><div>${IN}</div><div>${nut}${TL}</div></div>`,
    wrap:`<div class="g4"><div>${IN}</div><div class="mid">${front}${qty}</div><div>${nut}</div>${TL}</div>`,
    dark:`${front}<div class="g2"><div>${IN}${qty}</div><div>${nut}${TL}</div></div>`,
    beside:`${front}<div class="gb">${IN}${nut}</div><div class="row">${TL}${qty}</div>`,
    centre:`<div class="ctr">${front}${IN}${nut}${qty}${TL}</div>`,
    side:`<div class="gs"><div>${front}${qty}${nut}</div><div class="v">${i%2?IN:TL}</div><div>${i%2?TL:IN}</div></div>`,
    pages:`${front}${qty}</div><div class="lab p2">${IN}${nut}${TL}`,
    narrow:`<div class="gn"><div>${IN}</div><div>${front}${qty}${nut}${TL}</div></div>`,
    cols:`${front}<div class="mc">${ing}${extra}</div><div class="gb"><div>${TL}${qty}</div>${nut}</div>`}[lay];
  const page0={single:[100,70],two:[125,70],three:[155,70],wrap:[200,50],dark:[130,75],beside:[120,75],centre:[105,80],side:[130,80],pages:[100,70],narrow:[110,80],cols:[120,75]}[lay];
  L.page=L.page||page0;
  const em={b:'font-weight:700',caps:'',bc:'font-weight:700',col:`color:${hlCol}`+(i%2?';font-weight:700':''),ul:'text-decoration:underline;text-decoration-thickness:.18mm',hl:dark?'background:#fdf8ea;color:#16261f':'background:#ffe14a'}[emph];
  return `<!doctype html><meta charset="utf8"><style id="pg"></style><style>
*{box-sizing:border-box;margin:0}html,body{width:max-content;background:#fff;-webkit-print-color-adjust:exact}
.lab{position:relative;overflow:hidden;width:var(--w);height:var(--h);padding:4mm;background:${bg};color:${ink};font-family:"${font}";font-size:var(--fs);line-height:1.22;break-after:page;break-inside:avoid}.lab:last-child{break-after:auto}
p{margin-bottom:1.1mm}.front{margin-bottom:2mm}.brand{font-size:3.2mm;letter-spacing:.25mm;margin-bottom:.8mm;opacity:.999}h1{font-size:${['wrap','three'].includes(lay)?4.8:5.8}mm;line-height:1.08;margin-bottom:1mm}
.desc{font-size:max(3mm,var(--fs))}.claim{display:inline-block;border:.3mm solid;border-radius:3mm;padding:.5mm 2mm;font-size:3.2mm}
.pic{width:11mm;height:11mm;display:inline-block;margin-right:2mm}
em{font-style:normal;${em}}${L.allbold?'.ing{font-weight:700}':''}
.q{font-family:"${/Georgia|Hoefler/.test(font)?'Helvetica Neue':font}";font-size:var(--qfs);line-height:1.1;white-space:nowrap;margin-bottom:1.5mm;font-variant-numeric:lining-nums}
table{border-collapse:collapse;width:100%}td,th{padding:.25mm .8mm;border-bottom:.12mm solid;text-align:left;font-weight:400;white-space:nowrap}th{font-weight:700}td+td,th+th{text-align:right}td.sub{padding-left:2mm}.nut{margin-bottom:1.5mm}
.tail{margin-top:-1.1mm}
.row{display:flex;gap:3mm;justify-content:space-between;align-items:flex-end}.g2{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.g3{display:grid;grid-template-columns:1fr 1.1fr 1.1fr;gap:4mm}.g4{display:grid;grid-template-columns:1.2fr 1fr 1fr .8fr;gap:4mm}.mid{text-align:center}
.gb{display:grid;grid-template-columns:1.2fr 1fr;gap:4mm}.ctr{text-align:center}.ctr .nut{width:60mm;margin:1mm auto}.gs{display:grid;grid-template-columns:1.3fr ${i%2?46:24}mm 1fr;gap:4mm;height:100%}.v{writing-mode:vertical-rl;transform:rotate(180deg);height:calc(var(--h) - 8mm);width:${i%2?46:24}mm}
.gn{display:grid;grid-template-columns:33mm 1fr;gap:5mm}.gn .ing{text-align:justify;hyphens:none}.mc{columns:2;column-gap:5mm;margin-bottom:2mm}
</style><div class="lab">${body}</div>`;
}

const glyphs=JSON.parse(readFileSync(dir+'glyphs.json'));
const browser=await chromium.launch({executablePath:process.env.CHROME||process.env.HOME+'/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell'}), ctxs={};
const truth=[], seen={};
try{
for(const L of labels){
  const doc=html(L), dpi=L.dpi||96;
  const ctx=ctxs[dpi]??=await browser.newContext({viewport:{width:1000,height:900},deviceScaleFactor:dpi/96});
  const page=await ctx.newPage(); await page.setContent(doc);
  const xh=L.xh||1.35+(L.i%4)*.05;
  const fit=await page.evaluate(({font,qh,xh,page})=>{
    const c=document.createElement('canvas').getContext('2d'); c.font=`400 1000px "${font}"`;
    const xr=c.measureText('x').actualBoundingBoxAscent/1000, q=document.querySelector('.q'), qf=q?getComputedStyle(q).fontFamily:font;
    c.font=`400 1000px ${q?qf:`"${font}"`}`; const dr=c.measureText('1').actualBoundingBoxAscent/1000;
    const R=document.documentElement.style, set=(w,h)=>{R.setProperty('--w',w+'mm');R.setProperty('--h',h+'mm')};
    R.setProperty('--fs',xh/xr+'mm');R.setProperty('--qfs',qh/dr+'mm');
    const ok=()=>[...document.querySelectorAll('.lab')].every(l=>{const b=l.getBoundingClientRect(),m=7; const inside=r=>r.width===0||(r.left>=b.left+m&&r.right<=b.right-m&&r.top>=b.top+m&&r.bottom<=b.bottom-m);
      for(const e of l.querySelectorAll('*')) if(!e.closest('svg')&&!e.matches('.gs,.g2,.g3,.g4,.gb,.gn,.row')&&!inside(e.getBoundingClientRect())) return false;
      // column children must stay in their own cell
      for(const e of l.querySelectorAll('.g2>*,.g3>*,.g4>*,.gb>*,.gn>*,.gs>*,.row>*,.mc')) {const p=e.getBoundingClientRect(); for(const k of e.querySelectorAll('*')){const r=k.getBoundingClientRect(); if(r.left<p.left-1||r.right>p.right+1||r.top<p.top-1||r.bottom>p.bottom+1&&!e.matches('.g4>*')) return false}}
      return true});
    let [w,h]=page; set(w,h); let n=0; while(!ok()&&n<400){ n++; h+=2; if(h>page[1]+34){h=page[1];w+=5} set(w,h)}
    document.getElementById('pg').textContent=`@page{size:${w}mm ${h}mm;margin:0}`;
    return {w,h,xr,dr,ok:ok(),text:document.body.innerText};
  },{font:L.font,qh:L.qh,xh,page:L.page});
  assert(fit.ok&&fit.w<=260,`${L.id} ${L.name} does not fit (${fit.w}x${fit.h})`);
  if(fit.xr<.3||fit.xr>.65||fit.dr<.5) console.log('odd metrics',L.id,L.font,fit.xr,fit.dr);
  if(L.raster==='all') await page.$eval('.lab',e=>e.setAttribute('data-raster',''));
  for(const el of await page.$$('[data-raster]')){
    const png=(await el.screenshot()).toString('base64');
    await el.evaluate((e,png)=>{const r=e.getBoundingClientRect(),lab=e.classList.contains('lab');e.removeAttribute('data-raster'); e.innerHTML=`<img alt="" src="data:image/png;base64,${png}" style="display:block;width:${r.width}px;height:${r.height}px">`; if(lab) e.style.padding=0; e.style.height=r.height+'px'},png);
  }
  if(L.outline) await page.evaluate(g=>{for(const e of document.querySelectorAll('[data-outline]')){
    e.style.fontKerning='none'; e.style.fontVariantLigatures='none'; const b=e.getBoundingClientRect(); let out='';
    const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),c=document.createElement('canvas').getContext('2d');
    while(w.nextNode()){const t=w.currentNode,cs=getComputedStyle(t.parentElement),fs=parseFloat(cs.fontSize),k=cs.fontWeight>=600?'700':'400';c.font=`${k} ${fs}px ${cs.fontFamily}`;const m=c.measureText('x');
      for(let i=0;i<t.length;i++){const r=document.createRange();r.setStart(t,i);r.setEnd(t,i+1);const q=r.getBoundingClientRect(),d=g[k][t.data[i]]; if(!d)continue;
        const base=q.top+q.height*m.fontBoundingBoxAscent/(m.fontBoundingBoxAscent+m.fontBoundingBoxDescent); out+=`<path transform="translate(${q.left-b.left} ${base-b.top}) scale(${fs/1000})" d="${d}"/>`}}
    e.innerHTML=`<svg width="${b.width}" height="${b.height}" viewBox="0 0 ${b.width} ${b.height}" style="display:block" fill="currentColor">${out}</svg>`}},glyphs);
  await page.pdf({path:`${dir}pdf/${L.id}.pdf`,preferCSSPageSize:true,printBackground:true});
  await page.close();

  // answer key + self-checks
  const area=Math.round(fit.w*fit.h/100);
  assert(L.small?area<78:area>84||!L.xh,`${L.id} area ${area}`);
  const lim=L.small?.9:1.2, xf=(L.f||[]).some(f=>f[0]==='xheight'), qf=(L.f||[]).some(f=>f[0]==='qty-height');
  assert(xf?xh<=lim-.08:xh>=lim+.08,L.id+' xheight'); if(L.qreq) assert.equal(qf,L.qh<L.qreq-.3,L.id+' qty-height');
  const low=fit.text.toLowerCase().replace(/\s+/g,' ').replace(/hazel- ?nuts/g,'hazel-nuts');
  const faults=(L.f||[]).map(([check,target,note,alsoAccept])=>{
    if(check==='qty-height') target=L.qtxt;
    if(check==='xheight') note+=` (computed from ${L.font} metrics)`;
    const abs=/missing|^UK address$|^per 100|conditions|heading|^date mark|list$|table$|label$|small text/i;
    if(/allergen-(emph|ref|stat|claim)|date-wording|nutr-arith|qty-height/.test(check)) assert(low.includes(target.toLowerCase()),`${L.id} target "${target}" not printed`);
    else if(!abs.test(target)&&!/^(part|nutr-missing)/.test(check)) { if(!low.includes(target.toLowerCase())) console.log('check target',L.id,L.name,check,target); }
    seen[check]=(seen[check]||0)+1; return {check,target,note,...(alsoAccept?.length?{alsoAccept}:{})}});
  if(L.f&&!faults.length) throw L.id;
  truth.push({id:L.id,pdf:`pdf/${L.id}.pdf`,pack:{foodName:L.name,largestFaceCm2:area,pictured:L.pic||[]},faults,cleanFor:L.cf||[]});
}
}finally{await browser.close()}
writeFileSync(dir+'truth.json',JSON.stringify(truth,null,1));
console.log(truth.length,'labels;',truth.filter(t=>!t.faults.length).length,'clean'); console.log(seen);
