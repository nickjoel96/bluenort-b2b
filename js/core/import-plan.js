(function(N){'use strict';
const signature=a=>JSON.stringify(a.map(r=>JSON.stringify([r.id,r.client,r.date,r.invoice,r.advisor,r.product,r.qty,r.payment,r.currency,r.pen,r.usd])).sort());
function plan(state,incoming,mode){if(!['replace','merge'].includes(mode))throw Error('Modo de carga inválido.');if(!Array.isArray(incoming)||!incoming.length)throw Error('Archivo sin ventas.');
 const existing=state.source==='DEMO'?[]:state.rows,old=N.util.group(existing,r=>r.invoice),fresh=N.util.group(incoming,r=>r.invoice),incomingModel=N.model.build(incoming);if(!incomingModel.invoices.length)throw Error('No se encontraron facturas válidas.');
 const valid=new Set(incomingModel.invoices.map(i=>i.key));const invalid=[...fresh.keys()].filter(k=>!valid.has(k));const badRows=incoming.filter(r=>!r.date||!r.invoice||!r.id||!r.client||!r.advisor||!['PEN','USD'].includes(r.currency));
 if(invalid.length||badRows.length)throw Error(`Carga detenida: ${invalid.length} facturas excluidas y ${badRows.length} líneas con campos esenciales inválidos. Corrige el archivo; no se han cambiado tus datos.`);
 const newKeys=[],changed=[],unchanged=[],missing=[],shortened=[];for(const [k,a] of fresh){if(!old.has(k))newKeys.push(k);else if(signature(a)===signature(old.get(k)))unchanged.push(k);else {changed.push(k);if(a.length<old.get(k).length)shortened.push(k)}}for(const k of old.keys())if(!fresh.has(k))missing.push(k);
 const rows=mode==='merge'?existing.filter(r=>!fresh.has(r.invoice)).concat(incoming):incoming;
 const model=N.model.build(rows),base=state.source==='DEMO'?{...state,profiles:{},products:{},contacts:[],quotas:[],settings:{...N.defaults},master:N.masterData.empty()}:state;
 // Profiles remain independent; new observed clients receive provisional records only.
 const profiles={...base.profiles},products={...base.products};const newClients=[],newProducts=[];
 for(const i of model.invoices){if(!Object.hasOwn(profiles,i.id)&&/^\d{8}$|^\d{11}$/.test(i.id)){profiles[i.id]={name:i.client,source:'VENTAS',provisional:true};newClients.push(i.id)}else if(profiles[i.id]?.provisional&&profiles[i.id].source==='VENTAS'){/* preserve observed profile; never change current ownership */}}
 for(const p of model.products)if(!Object.hasOwn(products,p)&&!['__proto__','constructor','prototype'].includes(p)){products[p]={source:'VENTAS',provisional:true};newProducts.push(p)}
 const totals=c=>Math.round(model.invoices.filter(i=>i.currency===c&&i.amount!==null).reduce((a,i)=>a+i.amount,0)*100)/100;
 return {mode,rows,profiles,products,base,newKeys,changed,unchanged,missing,shortened,newClients,newProducts,model,pen:totals('PEN'),usd:totals('USD'),unvalued:model.invoices.filter(i=>i.amount===null).length};}
function commit(p,source){const entry={at:new Date().toISOString(),source,mode:p.mode,lines:p.rows.length,invoices:p.model.invoices.length,added:p.newKeys.length,changed:p.changed.length,unchanged:p.unchanged.length,missing:p.missing.length,shortened:p.shortened.length,unvalued:p.unvalued,pen:p.pen,usd:p.usd};return {...p.base,rows:p.rows,profiles:p.profiles,products:p.products,source,importLog:[...(p.base.importLog||[]),entry].slice(-100)}}
N.importPlan={plan,commit,signature};})(NB);
