(function(N){'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fmt=(v,d=0)=>v==null||!Number.isFinite(Number(v))?'—':Number(v).toLocaleString('es-PE',{maximumFractionDigits:d,minimumFractionDigits:d});
const cash=(v,c='PEN')=>v==null?'—':(c==='USD'?'US$ ':'S/ ')+fmt(v,2);
const pct=v=>v==null?'—':fmt(v,1)+'%';
const opt=(a,v,all)=>(all!==undefined?`<option value="">${esc(all)}</option>`:'')+a.map(x=>{let [k,t]=Array.isArray(x)?x:[x,x];return `<option value="${esc(k)}" ${String(k)===String(v)?'selected':''}>${esc(t)}</option>`}).join('');
const empty=s=>`<div class="empty">${esc(s||'Sin datos para esta selección.')}</div>`;
const note=s=>`<p class="note">${esc(s)}</p>`;
const table=(head,rows)=>rows.length?`<div class="tablewrap"><table><thead><tr>${head.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>typeof x==='object'&&x!==null?`<td class="${x.num?'num':''}">${x.html??esc(x.text)}</td>`:`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:empty();
const html=html=>({html});
const pill=(s,c='neutral')=>`<span class="pill ${c}">${esc(s)}</span>`;
const tlBadge=(light,label)=>{const k=String(light||'gris').toLowerCase();const cls=k==='verde'?'tl-verde':k==='amarillo'?'tl-amarillo':k==='naranja'?'tl-naranja':k==='rojo'?'tl-rojo':'neutral';return `<span class="pill ${cls}"><i class="tl-dot ${esc(k)}"></i>${esc(label||light)}</span>`};
const link=(id,name)=>html(`<button class="textlink" data-client="${esc(id)}">${esc(name)}</button>`);
function kpi(v,desc,delta){return `<div class="kpi-value">${esc(v)}</div>${delta!=null?`<span class="pill ${delta>=0?'good':'bad'}">${delta>=0?'+':''}${pct(delta)} vs. año anterior</span>`:''}${note(desc)}`}
function chart(points,{compare=false,type='bar',currency='',labelA='Actual',labelB='Año anterior'}={}){
  if(!points.length)return empty();
  if(type==='table')return table(['Periodo',labelA,...(compare?[labelB]:[])],points.map(x=>[x.label,fmt(x.a,2),...(compare?[fmt(x.b,2)]:[])]));
  const W=680,H=250,L=65,R=15,T=15,B=54,w=W-L-R,h=H-T-B;
  const vals=points.flatMap(p=>compare?[p.a,p.b]:[p.a]),max=Math.max(0,...vals)||1,min=Math.min(0,...vals),range=max-min||1,y=v=>T+(max-v)/range*h,step=w/points.length,x=i=>L+step*(i+.5);
  let svg=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de evolución">`;
  for(let i=0;i<=4;i++){let val=min+range*i/4,yy=y(val);svg+=`<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}"/><text x="${L-6}" y="${yy+4}" class="chart-label" text-anchor="end">${esc(fmt(val))}</text>`}
  for(const [k,cls,offset] of [['a','chart-a',compare?-1:0],...(compare?[['b','chart-b',1]]:[])]){
    if(type==='line'){svg+=`<polyline class="${cls} chart-line" points="${points.map((p,i)=>`${x(i)},${y(p[k])}`).join(' ')}"/>`;points.forEach((p,i)=>svg+=`<circle class="${cls}" cx="${x(i)}" cy="${y(p[k])}" r="3.2"><title>${esc(p.label)}: ${fmt(p[k],2)}</title></circle>`)}
    else{const bw=Math.min(25,step/(compare?2.6:1.7));points.forEach((p,i)=>svg+=`<rect class="${cls}" x="${x(i)-bw/2+offset*bw*.55}" y="${Math.min(y(p[k]),y(0))}" width="${bw}" height="${Math.abs(y(p[k])-y(0))}" rx="3"><title>${esc(p.label)}: ${fmt(p[k],2)}</title></rect>`)}
  }
  points.forEach((p,i)=>{if(i%Math.ceil(points.length/12)===0)svg+=`<text x="${x(i)}" y="${H-B+20}" class="chart-label" text-anchor="end" transform="rotate(-35 ${x(i)} ${H-B+20})">${esc(p.label)}</text>`});
  return `<div class="chart">${svg}</svg><div class="legend"><span><i class="swatch" style="background:#EA580C"></i>${esc(labelA)} ${esc(currency)}</span>${compare?`<span><i class="swatch" style="background:#D6C7B8"></i>${esc(labelB)}</span>`:''}</div></div>`;
}
function bars(a,format=fmt){if(!a.length)return empty();let max=Math.max(1,...a.map(x=>Math.abs(x.value)));return a.map(x=>`<div style="margin:9px 0"><div style="display:flex;justify-content:space-between;gap:10px;font-size:12px"><span>${esc(x.label)}</span><strong>${esc(format(x.value))}</strong></div><div class="bar"><i style="width:${Math.max(0,Math.min(100,Math.abs(x.value)/max*100))}%"></i></div></div>`).join('')}
N.ui={esc,fmt,cash,pct,opt,empty,note,table,html,pill,tlBadge,link,kpi,chart,bars};
N.register=(id,title,width,render,types=[])=>N.widgets[id]={id,title,width,render,types};
})(NB);
