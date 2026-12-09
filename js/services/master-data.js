(function(N){'use strict';
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase().replace(/\s+/g,' '),txt=v=>String(v??'').trim(),present=v=>v!==null&&v!==undefined&&v!=='';
function id(v){let s=txt(v).replace(/\s/g,'');if(/^\d+$/.test(s))return s;if(/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(s)&&Number.isSafeInteger(Number(s)))return String(Number(s));return s}
const number=v=>present(v)&&Number.isFinite(Number(v))?Number(v):null;
function date(v){if(typeof v==='number')return new Date(Date.UTC(1899,11,30)+Math.floor(v)*86400000).toISOString().slice(0,10);const s=txt(v);return /^\d{4}-\d{2}-\d{2}/.test(s)?s.slice(0,10):''}
const month=v=>/^\d{4}-\d{2}$/.test(txt(v))?txt(v):date(v).slice(0,7);
const currency=v=>({'S/':'PEN','US$':'USD','SOLES':'PEN','DOLARES':'USD'})[norm(v)]||norm(v);
const safeKey=k=>k&& !['__proto__','constructor','prototype'].includes(k);
const empty=()=>({schema:1,source:'',importedAt:'',advisors:[],vendors:[],catalogs:{},costs:[],rates:[],companyTargets:[],assignments:[],conflicts:[],currentCosts:[],mora:[],negativeBase:[],creditScores:[]});
function classify(p,unit){const equipment=/TANQUE|VACIO|BOMBA|KIT |MANGUERA|PISTOLA|SURTIDOR|FILTRO|CONTOMETRO|EMBUDO/.test(p);const brand=p.includes('NORBLUE')?'NORBLUE':p.includes('STORM')?'STORM':p.includes('LUKOIL')?'LUKOIL':'OTROS';return {brand,category:equipment?'Equipos / envases':brand==='NORBLUE'&&unit==='LT'?'DEF':brand==='STORM'||p.includes('ANTIFREEZE')?'Refrigerante':/AQUAFLEX|MULTIS/.test(p)?'Grasas':/LUKOIL|AZOLLA|FLUIDMATIC|DYNATRANS|PNEUMA|POWER|RUBIA|TRAXIUM|TRANS\.|DACNIS/.test(p)?'Lubricantes':'Otros'}}
const clientFields={code:2,name:4,advisor:0,vendor:1,segment:5,contact:6,phone:7,latitude:8,longitude:9,zone:11,address:12,creditLimit:13,email:14,retentionAgent:15,notes:16};
function fromMatrices(m,source='Sistema de ventas y cobranzas'){
 for(const k of ['CARTERA','PARAMETROS 2.0','HISTORIAL COSTOS','METAS MENSUALES APP','HISTORIAL ASIGNACIONES'])if(!Array.isArray(m[k]))throw Error('Falta hoja '+k);
 if(norm(m.CARTERA[0]?.[3])!=='RUC'||norm(m['PARAMETROS 2.0'][0]?.[13])!=='PRODUCTOS VENTAS'||norm(m['HISTORIAL COSTOS'][0]?.[2])!=='PRODUCTO'||norm(m['METAS MENSUALES APP'][0]?.[0])!=='PERIODO'||norm(m['HISTORIAL ASIGNACIONES'][0]?.[0])!=='ID CAMBIO')throw Error('Encabezados de maestros incompatibles.');
 const master=empty(),profiles={},products={},groups=new Map;master.source=source;master.importedAt=new Date().toISOString();
 function record(r,i){const k=id(r[3]);if(!r.some(present))return;if(!/^\d{8}$|^\d{11}$/.test(k)){master.conflicts.push({table:'clientes',key:k||'(vacío)',field:'id',values:[txt(r[4])],rows:[i+1],reason:'Identificador inválido; no incorporado'});return}const o={};for(const [f,j] of Object.entries(clientFields)){if(!present(r[j]))continue;o[f]=['creditLimit','latitude','longitude'].includes(f)?number(r[j]):f==='phone'?id(r[j]):['advisor','vendor','segment','zone'].includes(f)?norm(r[j]):txt(r[j]);}if(o.segment&&!o.sector)o.sector=o.segment;if(!groups.has(k))groups.set(k,[]);groups.get(k).push({row:i+1,o})}
 m.CARTERA.slice(1).forEach((r,i)=>record(r,i+1));
 for(const [k,a] of groups){let o={};for(const f of [...Object.keys(clientFields),'sector']){let vs=[...new Set(a.map(x=>x.o[f]).filter(present))];if(vs.length===1)o[f]=vs[0];if(vs.length>1&&f!=='sector')master.conflicts.push({table:'clientes',key:k,field:f,values:vs,rows:a.map(x=>x.row),reason:'Valores incompatibles en CARTERA; campo pendiente'});}profiles[k]=o;}
 // CLIENTES 2.0 is a secondary source: compare, never silently override CARTERA.
 for(const [i,r] of (m['CLIENTES 2.0']||[]).entries()){if(i===0)continue;const k=id(r[1]),o=profiles[k];if(!o)continue;for(const [f,j] of Object.entries({code:0,name:2,advisor:3,vendor:4,segment:5,contact:6,phone:7,zone:8,creditLimit:9,retentionAgent:10,notes:11})){if(!present(r[j])||!present(o[f]))continue;const v=f==='creditLimit'?number(r[j]):f==='phone'?id(r[j]):txt(r[j]);if(norm(v)!==norm(o[f]))master.conflicts.push({table:'clientes',key:k,field:f,values:[o[f],v],rows:[i+1],reason:'Diferencia con CLIENTES 2.0; prevalece CARTERA'});}}
 const par=m['PARAMETROS 2.0'];let fxStart=par.findIndex(r=>norm(r[0])==='PERIODO'&&norm(r[2])==='TIPO DE CAMBIO');
 const top=j=>{let a=[];for(const r of par.slice(1)){if(!present(r[j]))break;a.push(norm(r[j]))}return [...new Set(a)]};master.advisors=top(0);master.vendors=top(1);master.catalogs={payment:top(2),cities:top(3),segments:top(5),documentTypes:top(6)};
 for(const r of par.slice(1)){const p=norm(r[13]);if(!safeKey(p))continue;const unit=norm(r[17]),factor=number(r[16]);if(!unit||!norm(r[15])||!(factor>0))continue;const c=classify(p,unit);products[p]={...c,presentation:txt(r[14]),saleUnit:norm(r[15]),conversionFactor:factor,resultUnit:unit,factor:c.category==='DEF'&&unit==='LT'?factor:null,classificationStatus:'Propuesta',source:'PARAMETROS 2.0'};if(number(r[19])!==null)master.currentCosts.push({product:p,cost:number(r[19]),currency:currency(r[20]),effective:date(r[21]),notes:txt(r[22])});}
 for(const r of m['HISTORIAL COSTOS'].slice(1)){if(!norm(r[2])||number(r[3])===null)continue;master.costs.push({period:month(r[0]),effective:date(r[1]),product:norm(r[2]),cost:number(r[3]),currency:currency(r[4]),rate:number(r[5]),pen:number(r[6]),origin:txt(r[7]),notes:txt(r[8])})}
 if(fxStart>=0)for(const r of par.slice(fxStart+1)){let p=month(r[0]);if(!p)continue;master.rates.push({period:p,rate:number(r[2]),status:norm(r[3]),notes:txt(r[6])})}
 for(const r of m['METAS MENSUALES APP'].slice(1)){const p=month(r[0]);if(!p)continue;for(const [metric,j,unit] of [['facturacion',1,'PEN'],['urea',6,'LT'],['refrigerantes',7,'GL'],['grasas_aceites',8,'GL'],['utilidad_bruta',9,'PEN'],['materiales',16,'PEN']]){const target=number(r[j]);if(target!==null)master.companyTargets.push({period:p,metric,unit,target,status:norm(r[4]),notes:txt(r[5])})}}
 for(const r of m['HISTORIAL ASIGNACIONES'].slice(1)){if(!txt(r[0]))continue;master.assignments.push({key:txt(r[0]),effective:date(r[2]),id:id(r[4]),code:txt(r[3]),oldAdvisor:norm(r[6]),newAdvisor:norm(r[7]),oldVendor:norm(r[8]),newVendor:norm(r[9]),notes:txt(r[11]),correctSales:norm(r[13])})}
 // Optional commercial risk sheets from sistema_ventas.xlsx (MOROSIDAD, BASE NEGATIVA, HISTORICO SCORE CLIENTES)
 if(Array.isArray(m['MOROSIDAD'])&&m['MOROSIDAD'].length>1){
  const mh=m['MOROSIDAD'][0].map(norm),ix=k=>mh.findIndex(v=>v===k||v.includes(k));
  const iRuc=ix('RUC'),iFac=ix('FACTURA'),iSit=ix('SITUACION'),iSal=ix('SALDO PENDIENTE'),iDia=ix('DIAS DE ATRASO'),iMon=ix('MONEDA'),iPri=ix('PRIORIDAD'),iAcc=ix('ACCION SUGERIDA');
  if(iRuc>=0)for(const r of m['MOROSIDAD'].slice(1)){const k=id(r[iRuc]);if(!/^\d{8}$|^\d{11}$/.test(k))continue;master.mora.push({id:k,invoice:txt(r[iFac]),status:norm(r[iSit]),balance:number(r[iSal])||0,daysLate:number(r[iDia])||0,currency:currency(r[iMon]),priority:norm(r[iPri]),action:txt(r[iAcc])});}
 }
 if(Array.isArray(m['BASE NEGATIVA'])&&m['BASE NEGATIVA'].length>1){
  const bh=m['BASE NEGATIVA'][0].map(norm),ix=k=>bh.findIndex(v=>v===k||v.includes(k));
  const iRuc=ix('RUC'),iMot=ix('MOTIVO'),iAcc=ix('ACCION COMERCIAL'),iEst=ix('ESTADO'),iDia=ix('DIAS MORA');
  if(iRuc>=0)for(const r of m['BASE NEGATIVA'].slice(1)){const k=id(r[iRuc]);if(!/^\d{8}$|^\d{11}$/.test(k))continue;master.negativeBase.push({id:k,reason:txt(r[iMot]),action:txt(r[iAcc]),status:norm(r[iEst]),daysLate:number(r[iDia])||0});}
 }
 if(Array.isArray(m['HISTORICO SCORE CLIENTES'])&&m['HISTORICO SCORE CLIENTES'].length>1){
  const sh=m['HISTORICO SCORE CLIENTES'][0].map(norm),ix=k=>sh.findIndex(v=>v===k||v.includes(k));
  const iCut=ix('FECHA CORTE'),iCod=ix('CODIGO'),iSco=ix('SCORE'),iNiv=ix('NIVEL SCORE'),iDec=ix('DECISION'),iMora=ix('MORA MAX');
  const codeToId=new Map(Object.entries(profiles).filter(([,v])=>v.code).map(([k,v])=>[norm(v.code),k]));
  if(iCod>=0)for(const r of m['HISTORICO SCORE CLIENTES'].slice(1)){const code=norm(r[iCod]),k=codeToId.get(code)||'';if(!k)continue;master.creditScores.push({id:k,code,cutDate:date(r[iCut]),score:number(r[iSco]),level:norm(r[iNiv]),decision:norm(r[iDec]),maxMoraDays:number(r[iMora])||0});}
 }
 return {kind:'norblue-masters',version:1,master,profiles,products};
}
function validate(p){
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),scalar=x=>x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x),record=x=>object(x)&&Object.entries(x).every(([k,v])=>safeKey(k)&&scalar(v));
 if(p?.kind!=='norblue-masters'||p.version!==1||!object(p.master)||!object(p.profiles)||!object(p.products))throw Error('Paquete maestro incompatible.');
 for(const [k,v] of Object.entries(p.profiles))if(!/^\d{8}$|^\d{11}$/.test(k)||!record(v))throw Error('Cliente maestro inválido.');
 for(const [k,v] of Object.entries(p.products))if(!safeKey(k)||!record(v)||v.conversionFactor!=null&&!(Number.isFinite(v.conversionFactor)&&v.conversionFactor>0))throw Error('Producto maestro inválido.');
 for(const k of ['advisors','vendors'])if(!Array.isArray(p.master[k])||!p.master[k].every(x=>typeof x==='string'))throw Error('Lista inválida: '+k);
 for(const k of ['costs','rates','companyTargets','assignments','currentCosts'])if(!Array.isArray(p.master[k])||!p.master[k].every(record))throw Error('Tabla inválida: '+k);
 for(const k of ['mora','negativeBase','creditScores'])if(p.master[k]!==undefined&&(!Array.isArray(p.master[k])||!p.master[k].every(record)))throw Error('Tabla inválida: '+k);
 if(!object(p.master.catalogs)||!Object.entries(p.master.catalogs).every(([k,v])=>safeKey(k)&&Array.isArray(v)&&v.every(x=>typeof x==='string')))throw Error('Catálogos inválidos.');
 if(!Array.isArray(p.master.conflicts)||!p.master.conflicts.every(x=>object(x)&&Object.entries(x).every(([k,v])=>safeKey(k)&&(k==='values'||k==='rows'?Array.isArray(v)&&v.every(scalar):scalar(v)))))throw Error('Conflictos inválidos.');
 if(typeof p.master.source!=='string')throw Error('Origen maestro inválido.');return p;
}
function mergeRecords(old, incoming){let out={...old};for(const [k,v] of Object.entries(incoming)){const current=out[k]||{};out[k]=current.provisional?{...current,...v,provisional:false}:{...v,...current};}return out}
function mergeList(old,incoming,key){const m=new Map((old||[]).map(x=>[key(x),x]));for(const x of (incoming||[]))if(!m.has(key(x)))m.set(key(x),x);return [...m.values()]}
function apply(state,p){validate(p);if(state.source==='DEMO')throw Error('Elimina o reemplaza primero las ventas de demostración.');const old={...empty(),...(state.master||{})},m={...empty(),...(p.master||{})};let master={...old,source:m.source,importedAt:new Date().toISOString(),advisors:[...new Set([...old.advisors,...m.advisors])],vendors:[...new Set([...old.vendors,...m.vendors])],catalogs:{...m.catalogs,...old.catalogs}};for(const [k,key] of Object.entries({costs:x=>[x.product,x.period,x.effective,x.currency,x.cost].join('|'),rates:x=>x.period,companyTargets:x=>x.period+'|'+x.metric,assignments:x=>x.key,currentCosts:x=>x.product+'|'+x.effective,conflicts:x=>JSON.stringify([x.table,x.key,x.field,x.values,x.reason]),mora:x=>[x.id,x.invoice,x.status].join('|'),negativeBase:x=>[x.id,x.status,x.reason].join('|'),creditScores:x=>[x.id,x.cutDate].join('|')}))master[k]=mergeList(old[k],m[k],key);return {...state,master,profiles:mergeRecords(state.profiles,p.profiles),products:mergeRecords(state.products,p.products)};}
N.masterData={empty,normalizeId:id,fromMatrices,validate,apply};
})(NB);
