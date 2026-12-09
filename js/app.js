(function(N){'use strict';
const U=N.ui,A=N.analytics,st=()=>N.store.get(),by=id=>document.getElementById(id);
let importMode='replace',filtersOpen=!(typeof matchMedia==='function'&&matchMedia('(max-width:760px)').matches);
let model=N.model.build(st().rows),page='executive',edit=false,drag=null,ctx;
let filter={year:model.max.slice(0,4),month:'',day:'',from:'',to:'',advisor:'',client:'',currency:'PEN',product:'',brand:'',payment:'',segment:'',assignedAdvisor:'',family:'',sector:'',zone:'',channel:'',compare:true};

const navGroups=[
  {label:'Dirección comercial',pages:['executive','reports']},
  {label:'Ventas y colocación',pages:['sectors','sales','products','advisors']},
  {label:'Clientes y recompra',pages:['clientTypes','repurchase','trafficLight','insights']},
  {label:'Datos y gobierno',pages:['cleaner','masters','admin']}
];

let masterSection='base';
const masterSections={
  base:['masterInit','masterClients','masterProducts','masterCatalogs'],
  finance:['masterRates','masterTargets','masterCosts','masterCurrentCosts'],
  audit:['masterAssignments','masterConflicts','importHistory']
};

const allPages=()=>[...N.pages,...(st().customPages||[]).map(p=>({id:p.id,title:p.title,custom:true}))];
const unique=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

function notice(msg,kind='info'){
  const host=by('alertHost');if(!host)return;
  if(!msg){host.innerHTML='';return}
  const cls=kind===true||kind==='error'?'alert':kind==='success'?'alert success':'alert info';
  host.innerHTML=`<div class="${cls}">${U.esc(msg)}</div>`;
}
function saved(msg){const ok=N.store.save();notice(ok?msg:N.store.error(),ok?'success':'error')}
function reload(reset=false){
  model=N.model.build(st().rows);
  if(reset){filter={year:model.max.slice(0,4),month:'',day:'',from:'',to:'',advisor:'',client:'',currency:'PEN',product:'',brand:'',payment:'',segment:'',assignedAdvisor:'',family:'',sector:'',zone:'',channel:'',compare:true}}
  render();
}
N.refresh=(reset=false,msg='')=>{reload(reset);if(msg)notice(msg,'success')};

function defaultLayoutFor(p){
  const list=N.defaultLayouts?.[p]||[];
  return list.map((item,i)=>{
    const id=typeof item==='string'?item:item.id;
    const def=N.widgets[id];
    if(!def)return null;
    return {key:id+'-'+i,id,title:def.title,width:item.w||def.width,type:item.type||(def.types[0]||''),hidden:false};
  }).filter(Boolean);
}
function layout(){return st().layouts[page]||defaultLayoutFor(page)}
function ensureLayout(){if(!st().layouts[page])st().layouts[page]=layout();return st().layouts[page]}

function renderNav(){
  const navEl=by('nav');if(!navEl)return;
  const pageMap=new Map(allPages().map(p=>[p.id,p]));
  const cleanerCount=N.cleaner&&model.rows.length?N.cleaner.diagnose(st()).totalFixable:0;
  let html='';
  for(const g of navGroups){
    html+=`<div class="nav-group">${U.esc(g.label)}</div>`;
    for(const pid of g.pages){
      const p=pageMap.get(pid);if(!p)continue;
      const badge=pid==='cleaner'&&cleanerCount>0?`<span class="nav-badge">${cleanerCount}</span>`:'';
      html+=`<button data-page="${U.esc(pid)}" class="${page===pid?'active':''}"><span>${U.esc(p.title)}</span>${badge}</button>`;
    }
  }
  if((st().customPages||[]).length){
    html+=`<div class="nav-group">Mis paneles</div>`;
    for(const p of st().customPages){
      html+=`<button data-page="${U.esc(p.id)}" class="${page===p.id?'active':''}"><span>${U.esc(p.title)}</span></button>`;
    }
  }
  navEl.innerHTML=html;
}

function select(key,title,a,all='Todos'){return `<label>${title}<select data-filter="${key}">${U.opt(a,filter[key],all)}</select></label>`}
function renderFilters(){
  const el=by('filterBar');if(!el)return;
  const hideBar=['masters','admin','cleaner'].includes(page);
  el.hidden=hideBar||!filtersOpen;
  if(hideBar)return;
  const m=model,months=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].map((x,i)=>[String(i+1).padStart(2,'0'),x]);
  const n=filter.year&&filter.month?+N.util.monthEnd(filter.year,filter.month).slice(8):31;
  el.innerHTML=
    select('year','Año',N.util.uniq(m.invoices.map(x=>x.date.slice(0,4))).reverse())+
    select('month','Mes',months)+
    select('day','Día',Array.from({length:n},(_,i)=>String(i+1).padStart(2,'0')))+
    `<label>Desde<input type="date" data-filter="from" value="${U.esc(filter.from)}"></label>`+
    `<label>Hasta<input type="date" data-filter="to" value="${U.esc(filter.to)}"></label>`+
    select('currency','Moneda',[['PEN','Soles (PEN)'],['USD','Dólares (USD)'],['','Todas (ref. PEN)']],undefined).replace('<option value="">Todos</option>','')+
    select('segment','Tipo / Clasificación',N.util.uniq(Object.values(st().profiles).map(x=>x.segment)))+
    select('sector','Sector',N.util.uniq(Object.values(st().profiles).map(x=>x.sector||x.segment)))+
    select('advisor','Asesor de venta',m.advisors)+
    select('assignedAdvisor','Asesor asignado',N.util.uniq(Object.values(st().profiles).map(x=>x.advisor)))+
    select('family','Familia producto',N.util.uniq(m.products.map(p=>N.model.product(p).category)))+
    select('client','Cliente',m.clients.map(x=>[x.id,st().profiles[x.id]?.name||x.name]))+
    select('payment','Condición pago',N.util.uniq(m.invoices.map(x=>x.payment)))+
    `<label class="check"><input type="checkbox" data-filter="compare" ${filter.compare?'checked':''}> Comparar YoY</label>`+
    `<button class="secondary" data-action="resetFilters">Restablecer</button>`;
  const mSel=el.querySelector('[data-filter=month]'),dSel=el.querySelector('[data-filter=day]');
  if(mSel)mSel.disabled=!filter.year;
  if(dSel)dSel.disabled=!filter.year||!filter.month;
}

function renderEditBar(){
  const el=by('editBar');if(!el)return;
  if(!edit){el.innerHTML='';return}
  el.innerHTML=`<div class="editbar">
    <div><strong>Modo edición activo</strong> · Reordena arrastrando o con las flechas, ajusta anchos y visualizaciones.</div>
    <form class="actions" style="margin:0" data-form="addWidget">
      <select name="widget">${U.opt(Object.values(N.widgets).map(w=>[w.id,w.title]),'')}</select>
      <button>Agregar componente</button>
      <button type="button" class="secondary" data-action="resetLayout">Restaurar diseño</button>
      ${page.startsWith('custom-')?'<button type="button" class="danger" data-action="deletePage">Eliminar panel</button>':''}
    </form>
  </div>`;
}

function tools(w,i){
  return `<div class="widget-tools"><button class="secondary" data-move="${i}" data-dir="-1" aria-label="Mover arriba">↑</button><button class="secondary" data-move="${i}" data-dir="1" aria-label="Mover abajo">↓</button><button class="secondary" data-widgetedit="${i}">Configurar</button><button class="secondary" data-hide="${i}">${w.hidden?'Mostrar':'Ocultar'}</button><button class="danger" data-remove="${i}">Quitar</button></div>`;
}

function render(){
  if(!allPages().some(p=>p.id===page))page='executive';
  renderNav();
  renderFilters();
  renderEditBar();

  const s=N.model.selection(model,filter),c=filter.currency||'PEN',cs=A.customers(model,filter,s);
  ctx={m:model,f:{...filter},s,cs,c};
  const pObj=allPages().find(x=>x.id===page)||N.pages[0];
  if(by('pageTitle'))by('pageTitle').textContent=pObj.title;
  if(by('statusLine')){
    const src=st().source?(st().source==='DEMO'?'Datos de demostración':`${model.rows.length.toLocaleString('es-PE')} líneas · ${model.invoices.length.toLocaleString('es-PE')} facturas`):'Sin ventas cargadas';
    const mst=st().master?.source?`Maestros: ${Object.keys(st().profiles).length} clientes`:'Sin maestros';
    by('statusLine').innerHTML=`<span class="pill brand-pill">${U.esc(src)}</span><span>${U.esc(mst)}</span><span>Corte: <strong>${U.esc(s.cut||'—')}</strong></span><span>Moneda: <strong>${U.esc(filter.currency||'Todas')}</strong></span>${!['masters','admin','cleaner'].includes(page)?`<button class="textlink" data-action="toggleFilters">${filtersOpen?'Ocultar filtros':'Mostrar filtros'}</button>`:''}`;
  }
  if(by('editBtn'))by('editBtn').textContent=edit?'Finalizar edición':'Personalizar panel';

  const welcomeEl=by('welcomeHost');
  if(welcomeEl){
    if(!model.rows.length&&!['masters','admin','cleaner'].includes(page)){
      welcomeEl.innerHTML=`<div class="welcome">
        <h2>Bienvenido a NorBlue BI v4.0 · Área Comercial</h2>
        <p style="margin:0 0 12px;color:var(--muted)">Carga tu archivo <strong>ventas_historicas.xlsx</strong> y los datos maestros de <strong>sistema_ventas.xlsx</strong> para activar el Dashboard Ejecutivo, Tipo de Cliente, Colocación por Sector, Análisis de Recompra, Semaforización y Limpiador de Datos.</p>
        <div class="actions" style="margin:0">
          <button data-action="import">1. Cargar ventas_historicas.xlsx</button>
          <button class="secondary" data-action="goMasters">2. Cargar sistema_ventas.xlsx</button>
          <button class="secondary" data-action="demo">Probar con datos de ejemplo</button>
        </div>
      </div>`;
    }else if(s.start>s.cut&&model.rows.length){
      welcomeEl.innerHTML=`<div class="alert">Sin intervalo válido dentro del histórico disponible. Ajusta los filtros de fecha.</div>`;
    }else{
      welcomeEl.innerHTML='';
    }
  }

  let out='';
  if(page==='masters'&&!edit){
    out+=`<div class="span-12 actions">${[['base','Clientes y catálogo'],['finance','Costos, metas y TC'],['audit','Auditoría maestra'],['all','Todos los componentes']].map(([k,l])=>`<button class="${masterSection===k?'':'secondary'}" data-msection="${k}">${l}</button>`).join('')}</div>`;
  }

  layout().forEach((w,i)=>{
    const def=N.widgets[w.id];
    if(!def||w.hidden&&!edit||page==='masters'&&!edit&&masterSection!=='all'&&!masterSections[masterSection]?.includes(w.id))return;
    let body='';
    try{body=w.hidden?U.empty('Componente oculto'):def.render(ctx,w)}
    catch(e){console.error(w.id,e);body=U.empty('No se pudo mostrar este componente.')}
    const span=[3,4,6,8,12].includes(+w.width)?+w.width:6;
    out+=`<section class="widget span-${span}" data-widget-index="${i}" ${edit?'draggable="true"':''}><div class="widget-head"><h2>${U.esc(w.title)}</h2>${edit?tools(w,i):''}</div>${body}</section>`;
  });
  if(by('grid'))by('grid').innerHTML=out||`<div class="span-12">${U.empty('Panel vacío. Activa Personalizar panel para agregar componentes.')}</div>`;
  if(N.store.error())notice(N.store.error(),'error');
}

N.context=()=>ctx;
N.modal=html=>{
  const m=by('modal');if(!m)return;
  m.innerHTML=`<div class="modal-head"><strong>NorBlue BI</strong><button type="button" class="secondary" id="closeModalBtn">Cerrar ✕</button></div><div>${html}</div>`;
  const cb=by('closeModalBtn');if(cb)cb.onclick=close;
  if(!m.open)m.showModal();
};
const close=()=>{const m=by('modal');if(m&&m.open)m.close()};
function updateLayout(fn){fn(ensureLayout());N.store.save();render()}

async function importFile(file){
  if(!file)return;
  const mode=importMode;importMode='replace';
  try{
    notice('Procesando archivo en este dispositivo…','info');
    const rows=await N.importer.read(file),p=N.importPlan.plan(st(),rows,mode);
    const list=a=>a.slice(0,10).join(', ')+(a.length>10?' …':'');
    N.modal(`<h2>Vista previa de importación</h2><p>${U.esc(file.name)} · ${mode==='merge'?'Incremental':'Histórico completo'}</p>${U.table(['Control','Resultado'],[['Facturas resultantes',p.model.invoices.length],['Nuevas',p.newKeys.length],['Modificadas',p.changed.length],['Sin cambios',p.unchanged.length],['Ausentes en nuevo archivo',p.missing.length],['Facturas con menos líneas',p.shortened.length],['Clientes nuevos provisionales',p.newClients.length],['Productos nuevos provisionales',p.newProducts.length],['Facturas sin importe válido',p.unvalued],['PEN',U.cash(p.pen,'PEN')],['USD',U.cash(p.usd,'USD')]])}${p.missing.length?`<p class="note">${mode==='replace'?'Se ELIMINARÁN estas facturas del histórico':'Se conservarán las facturas ausentes'}: ${U.esc(list(p.missing))}</p>`:''}${p.changed.length?`<p class="note">Facturas modificadas: ${U.esc(list(p.changed))}.</p>`:''}${p.shortened.length?`<div class="alert">Atención: ${p.shortened.length} facturas tienen menos líneas que antes: ${U.esc(list(p.shortened))}.</div>`:''}<div class="actions"><button id="confirmImport">Confirmar importación</button></div><p class="note">Los maestros, cuotas, contactos y diseños permanecen intactos.</p>`);
    by('confirmImport').onclick=()=>{
      try{
        if(p.base!==st()&&st().source!=='DEMO')throw Error('Los datos cambiaron. Vuelve a importar.');
        if((mode==='replace'&&p.missing.length||p.shortened.length||p.unvalued)&&!confirm('Hay advertencias de integridad. ¿Confirmas aplicar esta carga?'))return;
        N.store.replace(N.importPlan.commit(p,file.name));
        close();reload(true);
        notice(`Importación aplicada: ${p.model.invoices.length} facturas (${p.model.issues.length} observaciones).`,'success');
      }catch(err){notice(err.message,'error');alert(err.message)}
    };
  }catch(e){notice(e.message||'No se pudo importar el archivo.','error')}
}

function demoProfiles(){
  return {
    '90000000001':{name:'Transportes del Norte S.A.C.',advisor:'ASESOR DEMO 1',segment:'FLOTA',sector:'FLOTA',zone:'TRUJILLO'},
    '90000000002':{name:'Distribuidora Pacífico E.I.R.L.',advisor:'ASESOR DEMO 2',segment:'DISTRIBUIDOR',sector:'DISTRIBUIDOR',zone:'CHICLAYO'},
    '90000000003':{name:'Estación de Servicios Sol S.A.',advisor:'ASESOR DEMO 1',segment:'GRIFO',sector:'GRIFO',zone:'TRUJILLO'},
    '90000000004':{name:'Taller Mecánico Diesel Sur',advisor:'ASESOR DEMO 2',segment:'TALLER',sector:'TALLER',zone:'LIMA'},
    '90000000005':{name:'Agroindustria Libertad S.A.A.',advisor:'ASESOR DEMO 1',segment:'INDUSTRIA',sector:'INDUSTRIA',zone:'TRUJILLO'}
  };
}

function action(a){
  const {s,c,m}=ctx;
  switch(a){
    case'import':importMode='replace';by('salesFile').click();break;
    case'merge':importMode='merge';by('salesFile').click();break;
    case'goMasters':page='masters';render();by('sidebar')?.classList.remove('open');break;
    case'demo':
      if(st().source!=='DEMO'&&(st().master.source||Object.keys(st().profiles).length||Object.keys(st().products).length||st().contacts.length||st().quotas.length)){
        notice('La demostración no reemplaza maestros reales. Usa un navegador de pruebas o limpia datos locales primero.','error');break;
      }
      if(st().rows.length&&!confirm('¿Reemplazar los datos locales por una demostración ficticia?'))break;
      {
        const keep={layouts:st().layouts,customPages:st().customPages};
        const master={...N.masterData.empty(),source:'DEMO',mora:[{id:'90000000004',invoice:'DEMO-M1',status:'VENCIDO',balance:1850,daysLate:38,currency:'PEN',priority:'ALTA',action:'Cobranza'}]};
        N.store.replace({...keep,rows:N.demo(),profiles:demoProfiles(),master,source:'DEMO',settings:{...N.defaults,granelConfirmed:true},quotas:[{advisor:'ASESOR DEMO 1',month:'2026-12',metric:'PEN',target:25000},{advisor:'ASESOR DEMO 2',month:'2026-12',metric:'PEN',target:18000}]});
        reload(true);saved('Demostración comercial cargada.');
      }break;
    case'backup':N.download('norblue-respaldo-'+N.util.today()+'.json',JSON.stringify(st(),null,2));break;
    case'restore':by('restoreFile')?.click();break;
    case'clear':if(confirm('¿Eliminar ventas, metas, perfiles, contactos y diseños locales? Exporta un respaldo antes.')){N.store.clear();page='executive';reload(true);saved('Datos locales eliminados.')}break;
    case'resetFilters':filter={year:model.max.slice(0,4),month:'',day:'',from:'',to:'',advisor:'',client:'',currency:'PEN',product:'',brand:'',payment:'',segment:'',assignedAdvisor:'',family:'',sector:'',zone:'',channel:'',compare:true};render();break;
    case'toggleFilters':filtersOpen=!filtersOpen;render();break;
    case'print':window.print();break;
    case'resetLayout':if(confirm('¿Restaurar el diseño de esta pestaña?')){delete st().layouts[page];N.store.save();render()}break;
    case'newPage':N.modal('<h2>Crear panel personalizado</h2><form data-form="newPage" class="formgrid"><label>Nombre del panel<input name="title" required maxlength="70"></label><button>Crear panel</button></form>');break;
    case'deletePage':if(confirm('¿Eliminar este panel personalizado?')){st().customPages=st().customPages.filter(p=>p.id!==page);delete st().layouts[page];page='executive';N.store.save();render()}break;
    case'exportInvoices':N.csv('facturas.csv',[['Fecha','Factura','Cliente','RUC/DNI','Asesor','Moneda','Importe'],...s.curr.map(x=>[x.date,x.key,x.client,x.id,x.advisor,x.currency,x.amount])]);break;
    case'exportIssues':N.csv('calidad.csv',[['Línea','Factura','Cliente','Observación'],...m.issues.map(x=>[x.line,x.invoice,x.client,x.msg])]);break;
    case'exportQuotas':N.csv('cuotas.csv',[['Mes','Asesor','Unidad','Cuota'],...st().quotas.map(q=>[q.month,q.advisor,q.metric,q.target])]);break;
    case'exportCustomers':case'exportRecovery':N.csv(a==='exportRecovery'?'recuperacion.csv':'cartera.csv',[['Cliente','ID','Asesor','Estado','Última compra','Días','Ciclo','PEN','USD','Próximo contacto'],...N.recovery.portfolio(m,ctx.f,s).filter(x=>a!=='exportRecovery'||x.status!=='Activo'||x.actionState==='Vencida / hoy').map(x=>[x.name,x.id,x.advisor,x.status,x.last,x.recency,x.gap,x.pen,x.usd,x.nextContact||''])]);break;
  }
}

function editWidget(i){const w=layout()[i],d=N.widgets[w.id];N.modal(`<h2>Configurar componente</h2><form data-form="widget" class="formgrid"><input type="hidden" name="i" value="${i}"><label>Título<input name="title" value="${U.esc(w.title)}" required></label><label>Anchura<select name="width">${U.opt([[3,'25%'],[4,'33%'],[6,'50%'],[8,'67%'],[12,'100%']],w.width)}</select></label>${d.types.length?`<label>Visualización<select name="type">${U.opt(d.types.map(x=>[x,({bar:'Barras',line:'Línea',table:'Tabla',histogram:'Histograma',scatter:'Dispersión'})[x]]),w.type)}</select></label>`:''}<button>Guardar</button></form>`)}
function editProduct(p){const v=N.model.product(p);N.modal(`<h2>Maestro de producto</h2><p>${U.esc(p)}</p><form data-form="product" class="formgrid"><input type="hidden" name="product" value="${U.esc(p)}"><label>Marca<input name="brand" value="${U.esc(v.brand)}" required></label><label>Categoría<input name="category" value="${U.esc(v.category)}" required></label><label>Litros por unidad (vacío = pendiente)<input type="number" min="0.0001" step="any" name="factor" value="${v.factor??''}"></label><button>Guardar</button></form>`)}

by('salesFile')?.addEventListener('change',e=>{importFile(e.target.files[0]);e.target.value=''});
by('editBtn')?.addEventListener('click',()=>{edit=!edit;render()});
by('menuBtn')?.addEventListener('click',()=>by('sidebar')?.classList.toggle('open'));

document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(d.msection){masterSection=d.msection;render()}
  else if(d.page){page=d.page;by('sidebar')?.classList.remove('open');render()}
  else if(d.action){e.preventDefault();action(d.action)}
  else if(d.client!==undefined)N.customerModal(d.client);
  else if(d.product!==undefined)editProduct(d.product);
  else if(d.widgetedit!==undefined)editWidget(+d.widgetedit);
  else if(d.move!==undefined){updateLayout(a=>{let i=+d.move,j=i+Number(d.dir);if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]]})}
  else if(d.hide!==undefined)updateLayout(a=>a[+d.hide].hidden=!a[+d.hide].hidden);
  else if(d.remove!==undefined)updateLayout(a=>a.splice(+d.remove,1));
  else if(d.quota!==undefined){const q=st().quotas[+d.quota],form=document.querySelector('[data-form=quota]');for(const k of ['advisor','month','metric','target'])form.elements[k].value=q[k];form.scrollIntoView({block:'center'})}
  else if(d.deletequota!==undefined){if(confirm('¿Eliminar cuota?')){st().quotas.splice(+d.deletequota,1);N.store.save();render()}}
  else if(d.contact!==undefined){const z=st().contacts.find(x=>x.key===d.contact);if(z){z.done=!z.done;N.store.save();render();N.customerModal(d.clientid)}}
});

document.addEventListener('change',async e=>{
  const el=e.target,k=el.dataset.filter;
  if(k){
    filter[k]=el.type==='checkbox'?el.checked:el.value;
    if(k==='year'){filter.month='';filter.day='';filter.from='';filter.to=''}
    if(k==='month'){filter.day='';filter.from='';filter.to=''}
    if(k==='day'){filter.from='';filter.to=''}
    render();
  }
  if(el.dataset.statusfilter)searchTable(el.closest('.widget'));
  if(el.id==='restoreFile'&&el.files[0]){
    try{
      const v=JSON.parse(await el.files[0].text());
      if(![1,2].includes(v.version)||!Array.isArray(v.rows)||!Array.isArray(v.quotas)||!Array.isArray(v.contacts)||!v.rows.every(r=>r&&typeof r.invoice==='string'&&typeof r.date==='string'&&typeof r.product==='string'))throw Error('Respaldo incompatible.');
      if(confirm('¿Reemplazar todos los datos y configuraciones locales?')){N.store.replace(v);page='executive';reload(true);saved('Respaldo restaurado.')}
    }catch(err){notice(err.message,'error')}
    el.value='';
  }
});

function searchTable(box){
  if(!box)return;
  const q=(box.querySelector('[data-tablefilter]')?.value||'').toLowerCase(),status=box.querySelector('[data-statusfilter]')?.value;
  for(const r of box.querySelectorAll('tbody tr'))r.hidden=!r.textContent.toLowerCase().includes(q)||!!status&&r.cells[3]?.textContent!==status;
}
document.addEventListener('input',e=>{if(e.target.dataset.tablefilter)searchTable(e.target.closest('.widget'))});

document.addEventListener('submit',e=>{
  const form=e.target,k=form.dataset.form;if(!k||k==='cleanerRun')return;
  e.preventDefault();
  const v=Object.fromEntries(new FormData(form)),id=v.id;
  try{
    switch(k){
      case'quota':{const q={advisor:v.advisor,month:v.month,metric:v.metric,target:Number(v.target)};if(!q.advisor||!q.month||!(q.target>0))throw Error('Meta inválida.');st().quotas=st().quotas.filter(x=>!(x.advisor===q.advisor&&x.month===q.month&&x.metric===q.metric));st().quotas.push(q);break}
      case'settings':{const a=+v.alert,b=+v.risk,c=+v.critical;if(!(a>0&&a<b&&b<c))throw Error('Los umbrales deben ser crecientes.');st().settings={alert:a,risk:b,critical:c,newDays:+v.newDays,granelConfirmed:!!v.granelConfirmed};break}
      case'product':st().products[v.product]={...st().products[v.product],provisional:false,brand:v.brand.trim().toUpperCase(),category:v.category.trim().toUpperCase()==='DEF'?'DEF':v.category.trim(),factor:v.factor===''?null:+v.factor,...(v.category.trim().toUpperCase()==='DEF'?{resultUnit:'LT',conversionFactor:v.factor===''?null:+v.factor}:{})};close();break;
      case'profile':delete v.id;st().profiles[id]={...st().profiles[id],...v,provisional:false};N.store.save();render();N.customerModal(id);return;
      case'contact':st().contacts.push({...v,key:unique(),done:false});N.store.save();render();N.customerModal(id);return;
      case'addWidget':{const def=N.widgets[v.widget];if(def)ensureLayout().push({id:def.id,key:unique(),title:def.title,width:def.width,type:def.types[0]||'',hidden:false});break}
      case'widget':Object.assign(ensureLayout()[+v.i],{title:v.title,width:+v.width,type:v.type||''});close();break;
      case'newPage':page='custom-'+unique();st().customPages.push({id:page,title:v.title.trim()});st().layouts[page]=[];edit=true;close();break;
    }
    N.store.save();render();saved('Cambios guardados localmente.');
  }catch(err){if(by('modal')?.open)alert(err.message);else notice(err.message,'error')}
});

document.addEventListener('dragstart',e=>{const w=e.target.closest('[data-widget-index]');if(edit&&w){drag=+w.dataset.widgetIndex;e.dataTransfer.setData('text/plain',String(drag));e.dataTransfer.effectAllowed='move'}});
document.addEventListener('dragover',e=>{if(edit&&e.target.closest('[data-widget-index]'))e.preventDefault()});
document.addEventListener('drop',e=>{const w=e.target.closest('[data-widget-index]');if(edit&&w&&drag!==null){e.preventDefault();const to=+w.dataset.widgetIndex,from=drag;drag=null;updateLayout(a=>a.splice(to,0,a.splice(from,1)[0]))}});
document.addEventListener('dragend',()=>drag=null);

render();
if('serviceWorker'in navigator&&location.protocol!=='file:'){navigator.serviceWorker.register('./sw.js').catch(()=>{})}
})(NB);
