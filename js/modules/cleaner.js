(function(N){'use strict';
const U=N.ui,R=N.register;

R('cleanerDashboard','Limpiador y normalizador de datos (ventas_historicas + sistema_ventas)',12,()=>{
  const st=N.store.get();
  const d=N.cleaner.diagnose(st);
  const card=(label,val,issue)=>`<div class="cleaner-stat ${issue?'has-issues':'clean-ok'}"><span>${U.esc(label)}</span><strong>${U.fmt(val)}</strong></div>`;
  return `<p>Audita y depura directamente en el aplicativo las ventas cargadas desde <strong>ventas_historicas.xlsx</strong> y los maestros de <strong>sistema_ventas.xlsx</strong>. No modifica tus archivos originales hasta que decidas exportar la versión limpia.</p>
  <div class="cleaner-grid">
    ${card('Líneas de ventas cargadas',d.totalRows,false)}
    ${card('RUCs con variantes de nombre',d.multiNameRucs.length,d.multiNameRucs.length>0)}
    ${card('Líneas duplicadas exactas',d.exactDuplicates,d.exactDuplicates>0)}
    ${card('Textos / monedas por normalizar',d.whitespaceText,d.whitespaceText>0)}
    ${card('Perfiles sector ↔ clasificación desincronizados',d.missingSectorSync,d.missingSectorSync>0)}
    ${card('Clientes sin clasificación / sector',d.unclassifiedClients,d.unclassifiedClients>0)}
  </div>
  <form data-form="cleanerRun">
    <div class="cleaner-rules">
      <label class="cleaner-rule"><input type="checkbox" name="normalizeText" checked><div><strong>Normalizar textos, RUC y monedas</strong><small>Elimina espacios dobles, corrige formato de RUC/DNI y estandariza S/ → PEN, US$ → USD.</small></div></label>
      <label class="cleaner-rule"><input type="checkbox" name="unifyClientNames" checked><div><strong>Unificar razón social por RUC/DNI</strong><small>Estandariza variantes de nombre usando el maestro CARTERA o la última factura (${d.multiNameRucs.length} detectados).</small></div></label>
      <label class="cleaner-rule"><input type="checkbox" name="deduplicateRows" checked><div><strong>Eliminar líneas duplicadas exactas</strong><small>Remueve duplicados idénticos dentro de una misma factura (${d.exactDuplicates} detectados).</small></div></label>
      <label class="cleaner-rule"><input type="checkbox" name="syncSectorFromSegment" checked><div><strong>Sincronizar Clasificación ↔ Sector</strong><small>Copia CLASIFICACION de sistema_ventas.xlsx al campo sector para reportes (${d.missingSectorSync} pendientes).</small></div></label>
      <label class="cleaner-rule"><input type="checkbox" name="normalizeMasterProfiles" checked><div><strong>Depurar espacios y mayúsculas en maestros</strong><small>Limpia nombres, asesores, zonas y segmentos en el maestro de clientes.</small></div></label>
    </div>
    <div class="actions">
      <button type="submit">Ejecutar limpieza ahora</button>
      <button type="button" class="secondary" data-cleaner-export="sales">Exportar ventas_historicas limpias (XLSX)</button>
      <button type="button" class="secondary" data-cleaner-export="unclassified">Exportar clientes sin clasificar (XLSX)</button>
    </div>
  </form>
  ${d.multiNameRucs.length?`<h3 style="margin:12px 0 6px">RUCs con variantes de nombre detectadas</h3>`+U.table(['RUC/DNI','Variantes encontradas en ventas','Nombre unificado propuesto'],d.multiNameRucs.slice(0,25).map(x=>[x.id,x.variants.join(' / '),U.html(`<strong>${U.esc(x.canonical)}</strong>`)])):''}
  `+U.note(`Facturas sin importe válido: ${d.unvaluedInvoices} · Clientes provisionales (pendientes de maestro): ${d.provisionalClients} · Productos provisionales: ${d.provisionalProducts}.`);
});

R('cleanerUnclassified','Asignación rápida de sector / clasificación a clientes pendientes',12,()=>{
  const st=N.store.get();
  const d=N.cleaner.diagnose(st);
  const segs=N.util.uniq([...(st.master?.catalogs?.segments||[]),'FLOTA','DISTRIBUIDOR','GRIFO','TALLER','INDUSTRIA']);
  if(!d.unclassifiedList.length)return U.empty('Todos los clientes del maestro cuentan con clasificación / sector asignado.');
  return `<p>Hay <strong>${d.unclassifiedList.length}</strong> clientes sin clasificación comercial. Asígnales su sector directamente aquí para enriquecer los reportes de Tipo de Cliente y Colocación por Sector.</p>`+
    U.table(
      ['RUC/DNI','Razón social','Asesor','Asignar clasificación / sector'],
      d.unclassifiedList.slice(0,40).map(x=>[
        x.id,
        U.link(x.id,x.name),
        x.advisor,
        U.html(`<select data-quick-sector="${U.esc(x.id)}">${U.opt(segs,'','Seleccionar sector...')}</select>`)
      ])
    )+(d.unclassifiedList.length>40?U.note(`Mostrando los primeros 40 de ${d.unclassifiedList.length} clientes sin clasificar. También puedes exportarlos a Excel y reimportarlos en Datos Maestros.`):'');
});

R('cleanerHistory','Historial de limpiezas ejecutadas',12,()=>{
  const log=(N.store.get().cleanLog||[]).slice().reverse();
  return U.table(
    ['Fecha y hora','Filas antes','Filas después','Filas normalizadas','Nombres unificados','Duplicados eliminados','Sectores sincronizados','Perfiles depurados'],
    log.map(x=>[x.at.slice(0,19).replace('T',' '),x.rowsBefore,x.rowsAfter,x.normalizedRows,x.unifiedNames,x.removedDuplicates,x.syncedSectors,x.normalizedProfiles])
  );
});

if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('submit',e=>{
    if(e.target.dataset?.form!=='cleanerRun')return;
    e.preventDefault();
    const fd=new FormData(e.target);
    const opts={
      normalizeText:fd.has('normalizeText'),
      unifyClientNames:fd.has('unifyClientNames'),
      deduplicateRows:fd.has('deduplicateRows'),
      syncSectorFromSegment:fd.has('syncSectorFromSegment'),
      normalizeMasterProfiles:fd.has('normalizeMasterProfiles')
    };
    const res=N.cleaner.clean(N.store.get(),opts);
    N.store.replace(res.next);
    const msg=res.totalChanges
      ?`Limpieza completada: ${res.summary.normalizedRows} filas normalizadas, ${res.summary.unifiedNames} nombres unificados, ${res.summary.removedDuplicates} duplicados eliminados, ${res.summary.syncedSectors} sectores sincronizados.`
      :'Tus datos ya estaban limpios y normalizados (0 cambios necesarios).';
    N.refresh(false,msg);
  });

  document.addEventListener('change',e=>{
    const ruc=e.target.dataset?.quickSector;
    if(!ruc||!e.target.value)return;
    const val=e.target.value.trim().toUpperCase();
    const next=JSON.parse(JSON.stringify(N.store.get()));
    next.profiles[ruc]={...(next.profiles[ruc]||{}),segment:val,sector:val,editedAt:new Date().toISOString()};
    N.store.replace(next);
    N.refresh(false,`Sector ${val} asignado al cliente ${ruc}.`);
  });

  document.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    const exp=b.dataset.cleanerExport;
    if(!exp)return;
    const st=N.store.get();
    if(exp==='sales'){
      if(!st.rows.length){alert('No hay ventas cargadas para exportar.');return}
      N.xlsx.download('ventas_historicas_limpias.xlsx',{'Ventas históricas':N.cleaner.exportCleanedSalesMatrix(st.rows)});
    }else if(exp==='unclassified'){
      const d=N.cleaner.diagnose(st);
      N.xlsx.download('clientes_sin_clasificar.xlsx',{'Sin clasificar':[['RUC/DNI','Razón Social','Asesor','Clasificación sugerida'],...d.unclassifiedList.map(x=>[x.id,x.name,x.advisor,''])]});
    }
  });
}
})(NB);
