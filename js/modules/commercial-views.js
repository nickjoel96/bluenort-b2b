(function(N){'use strict';
const U=N.ui,A=N.analytics,R=N.register,C=N.commercial;
const cache=new WeakMap();
function getData(ctx){
  if(!cache.has(ctx)){
    const tl=C.trafficLight(ctx.m,ctx.f,ctx.s,ctx.c);
    const ct=C.clientTypes(ctx.m,ctx.f,ctx.s,ctx.c);
    const sp=C.sectorPlacement(ctx.m,ctx.f,ctx.s,ctx.c);
    const rp=C.repurchase(ctx.m,ctx.f,ctx.s,ctx.c);
    cache.set(ctx,{tl,ct,sp,rp});
  }
  return cache.get(ctx);
}

/* ===== DASHBOARD EJECUTIVO ADDITIONS ===== */
R('repurchaseKpi','Tasa de recompra',3,ctx=>{
  const {rp}=getData(ctx);
  const k=rp.kpis;
  return U.kpi(U.pct(k.repurchaseRate),`${U.fmt(k.repeatBuyers)} de ${U.fmt(k.buyers)} clientes recompraron · ${U.pct(k.repeatRevShare)} de ingresos del periodo son recompra`);
});

R('trafficLightStrip','Semáforo de cartera',6,ctx=>{
  const {tl}=getData(ctx),n=tl.length;
  const lights=[
    ['Verde','Óptimo','verde'],
    ['Amarillo','Preventivo','amarillo'],
    ['Naranja','Riesgo','naranja'],
    ['Rojo','Crítico / Bloqueado','rojo'],
    ['Gris','Sin compras','gris']
  ];
  return `<div class="tl-strip">${lights.map(([k,lbl,cls])=>{
    const items=tl.filter(x=>x.light===k);
    const val=items.reduce((acc,x)=>acc+(x.annualValue||0),0);
    return `<div class="tl-card ${cls}"><span>${U.tlBadge(k,lbl)}</span><strong>${items.length}</strong><small>${n?U.pct(items.length/n*100):'—'} · ${U.cash(val,ctx.c)}</small></div>`;
  }).join('')}</div>`+U.note(`Corte ${ctx.s.cut}. Combina ciclo de recompra, caída de volumen y alertas crediticias (Base Negativa, Morosidad y Score de sistema_ventas.xlsx).`);
});

R('sectorTopBars','Colocación por sector (Top)',6,ctx=>{
  const {sp}=getData(ctx);
  return U.bars(sp.summary.slice(0,8).map(x=>({label:`${x.sector} (${U.pct(x.share)})`,value:x.revenue})),v=>U.cash(v,ctx.c))+U.note('Participación sobre facturación del periodo según clasificación/sector del maestro de clientes.');
});

/* ===== TIPO DE CLIENTE ===== */
R('clientTypeClassification','Análisis por clasificación comercial',12,ctx=>{
  const {ct}=getData(ctx);
  return `<div class="actions"><button class="secondary" data-comm-export="clientTypes">Exportar XLSX</button></div>`+
    U.table(
      ['Tipo / Clasificación','Clientes cartera','Compradores periodo','Recurrentes','Tasa recompra','Facturas','Facturación '+ctx.c,'Part. %','Litros DEF','Ticket promedio','Verde / Rojo'],
      ct.byClassification.map(x=>[
        U.html(`<strong>${U.esc(x.label)}</strong>`),
        x.totalClients,
        x.periodBuyers,
        x.repeatBuyers,
        U.pct(x.repurchaseRate),
        x.invoices,
        U.cash(x.revenue,ctx.c),
        U.pct(x.share),
        U.fmt(x.liters,1),
        U.cash(x.avgTicket,ctx.c),
        U.html(`${U.pill(x.verde+' V','good')} ${U.pill(x.rojo+' R','bad')}`)
      ])
    )+U.note('Basado en la columna CLASIFICACION de sistema_ventas.xlsx (CARTERA / CLIENTES 2.0). Usa el Limpiador de Datos para asignar clientes sin clasificar.');
});

R('clientTypeBars','Facturación por tipo de cliente',6,ctx=>{
  const {ct}=getData(ctx);
  return U.bars(ct.byClassification.map(x=>({label:x.label,value:x.revenue})),v=>U.cash(v,ctx.c));
});

R('clientLifecycleBars','Clientes por ciclo de vida',6,ctx=>{
  const {ct}=getData(ctx);
  return U.bars(ct.byLifecycle.map(x=>({label:x.label,value:x.totalClients})),v=>U.fmt(v)+' clientes');
});

R('clientLifecycleTable','Desglose por ciclo de vida del comprador',12,ctx=>{
  const {ct}=getData(ctx);
  return U.table(
    ['Ciclo de vida','Clientes','Compradores periodo','Facturas','Facturación '+ctx.c,'Part. %','Litros DEF','Ticket promedio'],
    ct.byLifecycle.map(x=>[
      U.html(`<strong>${U.esc(x.label)}</strong>`),
      x.totalClients,
      x.periodBuyers,
      x.invoices,
      U.cash(x.revenue,ctx.c),
      U.pct(x.share),
      U.fmt(x.liters,1),
      U.cash(x.avgTicket,ctx.c)
    ])
  )+U.note('Frecuente / VIP: ≥6 fechas de compra distintas · Recurrente: 2–5 fechas · Nuevo: 1 compra dentro de ventana configurada · Compra única: 1 compra fuera de ventana.');
});

/* ===== COLOCACIÓN POR SECTOR ===== */
R('sectorSummaryTable','Colocación comercial por sector',12,ctx=>{
  const {sp}=getData(ctx);
  return `<div class="actions"><button class="secondary" data-comm-export="sectors">Exportar colocación XLSX</button></div>`+
    U.table(
      ['Sector','Facturación '+ctx.c,'Año anterior','Var. YoY','Part. %','Litros DEF','Part. L %','Compradores','Facturas','Ticket'],
      sp.summary.map(x=>[
        U.html(`<strong>${U.esc(x.sector)}</strong>`),
        U.cash(x.revenue,ctx.c),
        ctx.f.compare&&ctx.s.prevCovered?U.cash(x.prevRevenue,ctx.c):'—',
        ctx.f.compare&&ctx.s.prevCovered&&x.yoy!=null?U.html(U.pill((x.yoy>=0?'+':'')+U.pct(x.yoy),x.yoy>=0?'good':'bad')):'—',
        U.pct(x.share),
        U.fmt(x.liters,1)+' L',
        U.pct(x.litersShare),
        x.buyers,
        x.invoices,
        U.cash(x.avgTicket,ctx.c)
      ])
    )+U.note('Comparación interanual respeta la misma ventana comparable hasta la fecha de corte.');
});

R('sectorVolumeBars','Volumen DEF colocado por sector (Litros)',6,ctx=>{
  const {sp}=getData(ctx);
  return U.bars(sp.summary.filter(x=>x.liters>0).map(x=>({label:`${x.sector} (${U.pct(x.litersShare)})`,value:x.liters})),v=>U.fmt(v,1)+' L');
});

R('sectorRevenueBars','Facturación colocada por sector',6,ctx=>{
  const {sp}=getData(ctx);
  return U.bars(sp.summary.filter(x=>x.revenue>0).map(x=>({label:`${x.sector} (${U.pct(x.share)})`,value:x.revenue})),v=>U.cash(v,ctx.c));
});

R('sectorFamilyMatrix','Matriz de colocación: Sector × Familia de producto (facturas)',12,ctx=>{
  const {sp}=getData(ctx);
  return U.table(
    ['Sector','Total facturas',...sp.families],
    sp.familyMatrix.map(r=>[U.html(`<strong>${U.esc(r.sector)}</strong>`),r.invoices,...sp.families.map(fam=>r.counts[fam]||0)])
  )+U.note('Número de facturas que incluyen al menos una línea de cada familia de producto. Permite detectar oportunidades de venta cruzada (ej. Refrigerantes o Lubricantes en clientes de DEF).');
});

R('sectorAdvisorMatrix','Matriz de colocación: Sector × Asesor ('+ 'moneda seleccionada)',12,ctx=>{
  const {sp}=getData(ctx);
  if(!sp.advisors.length)return U.empty('Sin asesores en el periodo.');
  return U.table(
    ['Sector','Total '+ctx.c,...sp.advisors],
    sp.advisorMatrix.map(r=>[U.html(`<strong>${U.esc(r.sector)}</strong>`),U.cash(r.total,ctx.c),...sp.advisors.map(adv=>r.byAdv[adv]?U.cash(r.byAdv[adv],ctx.c):'—')])
  );
});

/* ===== ANÁLISIS DE RECOMPRA ===== */
R('repurchaseRateKpi','Tasa global de recompra',3,ctx=>{
  const k=getData(ctx).rp.kpis;
  return U.kpi(U.pct(k.repurchaseRate),`${U.fmt(k.repeatBuyers)} clientes recurrentes vs. ${U.fmt(k.oneTimeBuyers)} de compra única`);
});
R('repurchaseRevKpi','Ingresos por recompra',3,ctx=>{
  const k=getData(ctx).rp.kpis;
  return U.kpi(U.pct(k.repeatRevShare),`${U.cash(k.repeatRevenue,ctx.c)} en recompra vs. ${U.cash(k.oneTimeRevenue,ctx.c)} en primera compra`);
});
R('repurchaseToSecondKpi','Tiempo a 2da compra',3,ctx=>{
  const k=getData(ctx).rp.kpis;
  return U.kpi(k.medianToSecond!=null?U.fmt(k.medianToSecond,0)+' días':'—','Mediana de días entre la 1ra y 2da fecha de compra observada');
});
R('repurchaseCycleKpi','Ciclo mediano entre compras',3,ctx=>{
  const k=getData(ctx).rp.kpis;
  return U.kpi(k.medianCycle!=null?U.fmt(k.medianCycle,0)+' días':'—','Mediana global de días entre compras sucesivas de clientes recurrentes');
});

R('repurchaseMonthlyChart','Evolución mensual de recompra (clientes)',8,(ctx,w)=>{
  const {rp}=getData(ctx);
  const pts=rp.monthly.map(x=>({label:x.month.slice(2),a:x.repeatBuyers,b:x.newBuyers}));
  return U.chart(pts,{compare:true,type:w.type||'bar',labelA:'Clientes recompra',labelB:'Primera compra'})+
    U.note('Clientes que compraron en cada mes del periodo: recompra (ya tenían compras previas) frente a primera compra observada.');
},['bar','line','table']);

R('repurchaseBySector','Recompra por sector / tipo de cliente',4,ctx=>{
  const {rp}=getData(ctx);
  return U.table(
    ['Sector','Compradores','Recurrentes','Tasa %','Ciclo (d)'],
    rp.bySector.map(x=>[x.sector,x.buyers,x.repeatBuyers,U.pct(x.rate),x.medianCycle!=null?U.fmt(x.medianCycle,0):'—'])
  );
});

R('repurchaseUpcoming','Pronóstico de recompra esperada (próximos 30 días)',12,ctx=>{
  const {rp}=getData(ctx);
  return `<div class="actions"><button class="secondary" data-comm-export="repurchase">Exportar análisis de recompra XLSX</button></div>`+
    U.table(
      ['Fecha estimada','Cliente','Sector','Asesor','Semáforo','Última compra','Ciclo ajustado (d)','Valor 365d '+ctx.c,'Acción'],
      rp.upcoming.map(x=>[
        U.html(`<strong>${U.esc(x.next)}</strong>`),
        U.link(x.id,x.name),
        x.sector,
        x.advisor,
        U.html(U.tlBadge(x.light,x.lightLabel)),
        x.last,
        x.adjusted?U.fmt(x.adjusted,0):'—',
        U.cash(x.annualValue,ctx.c),
        x.commercialAction
      ])
    )+U.note(`Ventana desde 7 días antes del corte (${ctx.s.cut}) hasta 30 días después, para clientes recurrentes con ciclo estimable.`);
});

/* ===== SEMAFORIZACIÓN DE CLIENTES ===== */
const tlf={q:'',light:'',sector:'',advisor:'',page:1};
let tlCache=[],tlCurr='PEN';
const tlFiltered=()=>tlCache.filter(x=>
  (!tlf.q||[x.id,x.name,x.sector,x.advisor,x.creditFlag].join(' ').toLowerCase().includes(tlf.q.toLowerCase()))&&
  (!tlf.light||x.light===tlf.light)&&
  (!tlf.sector||x.sector===tlf.sector)&&
  (!tlf.advisor||x.advisor===tlf.advisor)
);
function renderTlResults(){
  const a=tlFiltered(),pages=Math.max(1,Math.ceil(a.length/25));
  tlf.page=Math.min(pages,Math.max(1,tlf.page));
  return `<div class="result-meta"><strong>${a.length} clientes en semáforo</strong><span>Página ${tlf.page} / ${pages}</span></div>`+
    U.table(
      ['Semáforo','Cliente','RUC/DNI','Sector','Asesor','Ciclo vida','Días sin compra','Ciclo (d)','Valor 365d '+tlCurr,'Alertas crediticias','Acción comercial'],
      a.slice((tlf.page-1)*25,tlf.page*25).map(x=>[
        U.html(U.tlBadge(x.light,x.lightLabel)),
        U.link(x.id,x.name),
        x.id,
        x.sector,
        x.advisor,
        x.lifecycle,
        x.recency??'—',
        x.adjusted?U.fmt(x.adjusted,0):'—',
        U.cash(x.annualValue,tlCurr),
        x.creditFlag,
        x.commercialAction
      ])
    )+`<div class="actions pager"><button class="secondary" data-tlpage="-1" ${tlf.page===1?'disabled':''}>Anterior</button><button class="secondary" data-tlpage="1" ${tlf.page===pages?'disabled':''}>Siguiente</button></div>`;
}

R('trafficLightOverview','Distribución del semáforo comercial',12,ctx=>{
  const {tl}=getData(ctx),n=tl.length;
  const defs=[
    ['Verde','Óptimo · Activo sin alertas','verde'],
    ['Amarillo','Preventivo · Alerta / Compra única / Nuevo','amarillo'],
    ['Naranja','Riesgo · Retraso o Mora leve','naranja'],
    ['Rojo','Crítico · Inactivo / Mora ≥30d / Base Negativa','rojo'],
    ['Gris','Sin compras registradas','gris']
  ];
  return `<div class="tl-strip">${defs.map(([k,desc,cls])=>{
    const sub=tl.filter(x=>x.light===k);
    const val=sub.reduce((acc,x)=>acc+(x.annualValue||0),0);
    return `<div class="tl-card ${cls}"><span>${U.tlBadge(k,k)}</span><strong>${sub.length} <small style="font-size:13px;font-weight:600">(${n?U.pct(sub.length/n*100):'0%'})</small></strong><small>${U.esc(desc)}</small><small><strong>${U.cash(val,ctx.c)}</strong> (365d)</small></div>`;
  }).join('')}</div>`;
});

R('trafficLightTable','Matriz de semaforización de clientes',12,ctx=>{
  tlCache=getData(ctx).tl;tlCurr=ctx.c;
  const sectors=N.util.uniq(tlCache.map(x=>x.sector));
  const advisors=N.util.uniq(tlCache.map(x=>x.advisor));
  return `<div class="actions"><button data-comm-export="trafficLight">Exportar semaforización XLSX</button></div>`+
    `<div class="master-filters">
      <label>Buscar<input data-tlfilter="q" value="${U.esc(tlf.q)}" placeholder="Nombre, RUC, alerta..."></label>
      <label>Semáforo<select data-tlfilter="light">${U.opt(['Verde','Amarillo','Naranja','Rojo','Gris'],tlf.light,'Todos')}</select></label>
      <label>Sector<select data-tlfilter="sector">${U.opt(sectors,tlf.sector,'Todos')}</select></label>
      <label>Asesor<select data-tlfilter="advisor">${U.opt(advisors,tlf.advisor,'Todos')}</select></label>
      <button class="secondary" data-tlreset>Limpiar</button>
    </div>`+
    `<div data-tlresults>${renderTlResults()}</div>`+
    U.note('Pulsa cualquier cliente para abrir su ficha 360°, editar perfil o registrar una acción de seguimiento.');
});

R('trafficLightRules','Criterios de semaforización',12,()=>U.table(
  ['Color','Significado','Criterios aplicados'],
  [
    [U.html(U.tlBadge('Verde','Óptimo')),'Cliente activo y saludable','Retraso ≤ umbral activo, sin caída severa de volumen y sin alertas en Morosidad ni Base Negativa.'],
    [U.html(U.tlBadge('Amarillo','Preventivo')),'Seguimiento comercial cercano','En ventana de Alerta, Compra única, Cliente nuevo o Score crediticio en nivel CUIDADO.'],
    [U.html(U.tlBadge('Naranja','Riesgo')),'Riesgo de fuga o atraso','Retraso en rango de Riesgo, Mora vigente (<30 días) o Score crediticio en nivel RIESGO.'],
    [U.html(U.tlBadge('Rojo','Crítico / Bloqueado')),'Intervención prioritaria','Inactivo crítico, en Base Negativa activa, Mora ≥30 días o decisión de Score BLOQUEAR CREDITO.'],
    [U.html(U.tlBadge('Gris','Sin compras')),'Prospecto o cartera inactiva','Registrado en el maestro CARTERA sin facturas observadas hasta la fecha de corte.']
  ]
));

/* ===== INFORMES COMERCIALES ===== */
R('commercialReportCenter','Centro de informes comerciales ejecutivos',12,ctx=>{
  const {tl,ct,sp,rp}=getData(ctx);
  const revPen=A.money(ctx.s.curr,'PEN'),revUsd=A.money(ctx.s.curr,'USD');
  const lit=N.model.liters(ctx.s.items).total;
  const buyers=new Set(ctx.s.curr.map(i=>i.id)).size;
  const topSector=sp.summary[0];
  return `<div class="report-banner">
      <div>
        <h3>Informe Comercial Consolidado · NorBlue BI</h3>
        <p>Periodo: ${U.esc(ctx.s.start)} al ${U.esc(ctx.s.cut)} · Moneda de análisis: ${U.esc(ctx.c)} · ${ctx.s.curr.length} facturas</p>
      </div>
      <div class="actions" style="margin:0">
        <button data-comm-export="fullReport">Descargar Informe Completo (XLSX)</button>
        <button class="secondary" onclick="window.print()">Imprimir / Guardar PDF</button>
      </div>
    </div>
    <div class="mini-list">
      <div><span>Facturación del periodo (PEN / USD)</span><strong>${U.cash(revPen,'PEN')} · ${U.cash(revUsd,'USD')}</strong></div>
      <div><span>Volumen DEF colocado</span><strong>${U.fmt(lit,1)} L</strong></div>
      <div><span>Compradores activos del periodo</span><strong>${U.fmt(buyers)} clientes</strong></div>
      <div><span>Tasa global de recompra</span><strong>${U.pct(rp.kpis.repurchaseRate)} (${U.fmt(rp.kpis.repeatBuyers)} recurrentes)</strong></div>
      <div><span>Sector líder del periodo</span><strong>${topSector?`${U.esc(topSector.sector)} (${U.cash(topSector.revenue,ctx.c)} · ${U.pct(topSector.share)})`:'—'}</strong></div>
      <div><span>Semáforo de cartera</span><strong>${U.html(`${U.tlBadge('Verde',tl.filter(x=>x.light==='Verde').length+' Verde')} ${U.tlBadge('Amarillo',tl.filter(x=>x.light==='Amarillo').length+' Amarillo')} ${U.tlBadge('Naranja',tl.filter(x=>x.light==='Naranja').length+' Naranja')} ${U.tlBadge('Rojo',tl.filter(x=>x.light==='Rojo').length+' Rojo')}`)}</strong></div>
    </div>`+
    U.note('El informe XLSX multi-hoja incluye: Resumen Gerencial, Tipo de Cliente, Colocación por Sector, Análisis de Recompra, Semaforización de Clientes y Desempeño por Asesor.');
});

/* ===== EVENT HANDLERS & EXPORTS ===== */
if(typeof document!=='undefined'&&document.addEventListener){
  const refreshTl=()=>{const el=document.querySelector('[data-tlresults]');if(el)el.innerHTML=renderTlResults()};
  document.addEventListener('input',e=>{const k=e.target.dataset?.tlfilter;if(k&&e.target.tagName==='INPUT'){tlf[k]=e.target.value;tlf.page=1;refreshTl()}});
  document.addEventListener('change',e=>{const k=e.target.dataset?.tlfilter;if(k&&e.target.tagName==='SELECT'){tlf[k]=e.target.value;tlf.page=1;refreshTl()}});
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-tlpage')){tlf.page+=+b.dataset.tlpage;refreshTl();return}
    if(b.hasAttribute('data-tlreset')){Object.assign(tlf,{q:'',light:'',sector:'',advisor:'',page:1});N.refresh(false);return}
    const exp=b.dataset.commExport;
    if(!exp)return;
    const ctx=N.context();
    const {tl,ct,sp,rp}=getData(ctx);
    const stamp=ctx.s.cut||N.util.today();
    if(exp==='clientTypes'){
      N.xlsx.download(`norblue-tipo-cliente-${stamp}.xlsx`,{
        'Por Clasificación':[['Clasificación','Clientes','Compradores periodo','Recurrentes','Tasa Recompra %','Facturas','Facturación '+ctx.c,'Participación %','Litros DEF','Ticket Promedio'],...ct.byClassification.map(x=>[x.label,x.totalClients,x.periodBuyers,x.repeatBuyers,x.repurchaseRate!=null?+x.repurchaseRate.toFixed(1):'',x.invoices,+x.revenue.toFixed(2),+x.share.toFixed(1),+x.liters.toFixed(1),x.avgTicket!=null?+x.avgTicket.toFixed(2):''])],
        'Por Ciclo de Vida':[['Ciclo de Vida','Clientes','Compradores periodo','Facturas','Facturación '+ctx.c,'Participación %','Litros DEF','Ticket Promedio'],...ct.byLifecycle.map(x=>[x.label,x.totalClients,x.periodBuyers,x.invoices,+x.revenue.toFixed(2),+x.share.toFixed(1),+x.liters.toFixed(1),x.avgTicket!=null?+x.avgTicket.toFixed(2):''])]
      });
    }else if(exp==='sectors'){
      N.xlsx.download(`norblue-colocacion-sector-${stamp}.xlsx`,{
        'Colocación por Sector':[['Sector','Facturación '+ctx.c,'Año Anterior','Var YoY %','Part %','Litros DEF','Part Litros %','Compradores','Facturas','Ticket'],...sp.summary.map(x=>[x.sector,+x.revenue.toFixed(2),+x.prevRevenue.toFixed(2),x.yoy!=null?+x.yoy.toFixed(1):'',+x.share.toFixed(1),+x.liters.toFixed(1),+x.litersShare.toFixed(1),x.buyers,x.invoices,x.avgTicket!=null?+x.avgTicket.toFixed(2):''])],
        'Sector x Familia':[['Sector','Facturas',...sp.families],...sp.familyMatrix.map(r=>[r.sector,r.invoices,...sp.families.map(f=>r.counts[f]||0)])],
        'Sector x Asesor':[['Sector','Total '+ctx.c,...sp.advisors],...sp.advisorMatrix.map(r=>[r.sector,+r.total.toFixed(2),...sp.advisors.map(a=>+(r.byAdv[a]||0).toFixed(2))])]
      });
    }else if(exp==='repurchase'){
      N.xlsx.download(`norblue-recompra-${stamp}.xlsx`,{
        'Evolución Mensual':[['Mes','Clientes Recompra','Primera Compra','Total Compradores','Tasa Recompra %','Ingresos Recompra '+ctx.c,'Ingresos 1ra Compra '+ctx.c],...rp.monthly.map(x=>[x.month,x.repeatBuyers,x.newBuyers,x.totalBuyers,+x.rate.toFixed(1),+x.repRev.toFixed(2),+x.newRev.toFixed(2)])],
        'Recompra por Sector':[['Sector','Compradores','Recurrentes','Tasa Recompra %','Ciclo Mediano (d)','Facturas/Cliente','Facturación '+ctx.c],...rp.bySector.map(x=>[x.sector,x.buyers,x.repeatBuyers,+x.rate.toFixed(1),x.medianCycle??'',+x.avgInvoices.toFixed(2),+x.revenue.toFixed(2)])],
        'Próximas Recompras':[['Fecha Estimada','RUC/DNI','Cliente','Sector','Asesor','Semáforo','Última Compra','Ciclo Ajustado (d)','Valor 365d '+ctx.c,'Acción'],...rp.upcoming.map(x=>[x.next,x.id,x.name,x.sector,x.advisor,x.light,x.last,x.adjusted??'',+x.annualValue.toFixed(2),x.commercialAction])]
      });
    }else if(exp==='trafficLight'){
      const rows=tlFiltered();
      N.xlsx.download(`norblue-semaforizacion-${stamp}.xlsx`,{
        'Semaforización':[['Semáforo','Nivel','RUC/DNI','Cliente','Sector','Asesor','Ciclo Vida','Estado Conductual','Última Compra','Días Sin Compra','Ciclo Ajustado','Valor 365d '+ctx.c,'Alertas Crediticias','Acción Comercial'],...rows.map(x=>[x.light,x.lightLabel,x.id,x.name,x.sector,x.advisor,x.lifecycle,x.status,x.last,x.recency??'',x.adjusted??'',+x.annualValue.toFixed(2),x.creditFlag,x.commercialAction])]
      });
    }else if(exp==='fullReport'){
      const advs=N.util.uniq(ctx.s.curr.map(x=>x.advisor)).map(a=>{
        const z=ctx.s.curr.filter(x=>x.advisor===a),v=A.money(z,ctx.c),n=A.count(z.filter(x=>x.currency===ctx.c));
        return [a,+v.toFixed(2),z.length,new Set(z.map(x=>x.id)).size,+N.model.liters(z.flatMap(x=>x.items)).total.toFixed(1),n?+(v/n).toFixed(2):''];
      });
      N.xlsx.download(`norblue-informe-comercial-${stamp}.xlsx`,{
        'Resumen Gerencial':[
          ['Indicador','Valor'],
          ['Periodo analizado',`${ctx.s.start} a ${ctx.s.cut}`],
          ['Moneda principal',ctx.c],
          ['Facturación PEN',+A.money(ctx.s.curr,'PEN').toFixed(2)],
          ['Facturación USD',+A.money(ctx.s.curr,'USD').toFixed(2)],
          ['Litros DEF colocados',+N.model.liters(ctx.s.items).total.toFixed(1)],
          ['Compradores activos periodo',new Set(ctx.s.curr.map(x=>x.id)).size],
          ['Tasa global de recompra %',rp.kpis.repurchaseRate!=null?+rp.kpis.repurchaseRate.toFixed(1):''],
          ['Clientes Semáforo Verde',tl.filter(x=>x.light==='Verde').length],
          ['Clientes Semáforo Amarillo',tl.filter(x=>x.light==='Amarillo').length],
          ['Clientes Semáforo Naranja',tl.filter(x=>x.light==='Naranja').length],
          ['Clientes Semáforo Rojo',tl.filter(x=>x.light==='Rojo').length]
        ],
        'Tipo de Cliente':[['Clasificación','Clientes','Compradores','Recurrentes','Recompra %','Facturación '+ctx.c,'Part %','Litros DEF'],...ct.byClassification.map(x=>[x.label,x.totalClients,x.periodBuyers,x.repeatBuyers,x.repurchaseRate!=null?+x.repurchaseRate.toFixed(1):'',+x.revenue.toFixed(2),+x.share.toFixed(1),+x.liters.toFixed(1)])],
        'Colocación por Sector':[['Sector','Facturación '+ctx.c,'Var YoY %','Part %','Litros DEF','Compradores','Facturas'],...sp.summary.map(x=>[x.sector,+x.revenue.toFixed(2),x.yoy!=null?+x.yoy.toFixed(1):'',+x.share.toFixed(1),+x.liters.toFixed(1),x.buyers,x.invoices])],
        'Recompra':[['Mes','Recompra','Primera Compra','Total','Tasa %','Ingresos Recompra '+ctx.c],...rp.monthly.map(x=>[x.month,x.repeatBuyers,x.newBuyers,x.totalBuyers,+x.rate.toFixed(1),+x.repRev.toFixed(2)])],
        'Semaforización':[['Semáforo','RUC/DNI','Cliente','Sector','Asesor','Días sin compra','Valor 365d '+ctx.c,'Alertas','Acción'],...tl.map(x=>[x.light,x.id,x.name,x.sector,x.advisor,x.recency??'',+x.annualValue.toFixed(2),x.creditFlag,x.commercialAction])],
        'Asesores':[['Asesor','Facturación '+ctx.c,'Facturas','Compradores','Litros DEF','Ticket'],...advs]
      });
    }
  });
}
})(NB);
