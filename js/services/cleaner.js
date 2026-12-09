(function(N){'use strict';
const {group,uniq}=N.util;
const normText=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase().replace(/\s+/g,' ');
const cleanStr=v=>String(v??'').trim().replace(/\s+/g,' ');
const cleanCurrency=v=>({'S/':'PEN','SOLES':'PEN','SOL':'PEN','US$':'USD','USD$':'USD','DOLARES':'USD','DÓLARES':'USD'})[normText(v)]||normText(v);

function diagnose(state){
  const rows=state.rows||[];
  const profiles=state.profiles||{};
  const products=state.products||{};

  let whitespaceText=0,idFormat=0,exactDuplicates=0,missingSectorSync=0,unclassifiedClients=0,provisionalClients=0,provisionalProducts=0;
  const dupKeys=new Set();
  const byRuc=new Map();

  for(const r of rows){
    const cClient=cleanStr(r.client);
    const cAdv=normText(r.advisor);
    const cProd=normText(r.product);
    const cPay=normText(r.payment);
    const cCur=cleanCurrency(r.currency);
    const cId=N.masterData.normalizeId(r.id);
    if(cClient!==r.client||cAdv!==r.advisor||cProd!==r.product||cPay!==r.payment||cCur!==r.currency)whitespaceText++;
    if(cId!==r.id||!/^\d{8}$|^\d{11}$/.test(cId))idFormat++;
    const dk=JSON.stringify([r.invoice,cId,r.date,cProd,r.qty,r.pen,r.usd]);
    if(dupKeys.has(dk))exactDuplicates++;else dupKeys.add(dk);
    if(cId){
      if(!byRuc.has(cId))byRuc.set(cId,new Set());
      if(cClient)byRuc.get(cId).add(cClient);
    }
  }

  const multiNameRucs=[];
  for(const [ruc,names] of byRuc){
    const list=[...names];
    const masterName=profiles[ruc]?.name?cleanStr(profiles[ruc].name):'';
    if(list.length>1||(masterName&&list.length===1&&normText(list[0])!==normText(masterName))){
      multiNameRucs.push({
        id:ruc,
        variants:list,
        canonical:masterName||list[list.length-1]
      });
    }
  }

  const unclassifiedList=[];
  for(const [k,p] of Object.entries(profiles)){
    if(p.provisional)provisionalClients++;
    const seg=p.segment?normText(p.segment):'';
    const sec=p.sector?normText(p.sector):'';
    if((seg&&!sec)||(!seg&&sec))missingSectorSync++;
    if(!seg&&!sec)unclassifiedList.push({id:k,name:p.name||k,advisor:p.advisor||'Sin asignar'});
  }
  unclassifiedClients=unclassifiedList.length;

  for(const p of Object.values(products)){
    if(p.provisional)provisionalProducts++;
  }

  const model=N.model.build(rows);
  const unvaluedInvoices=model.invoices.filter(i=>i.amount===null).length;

  return {
    totalRows:rows.length,
    totalInvoices:model.invoices.length,
    totalProfiles:Object.keys(profiles).length,
    totalProducts:Object.keys(products).length,
    whitespaceText,
    idFormat,
    exactDuplicates,
    multiNameRucs,
    missingSectorSync,
    unclassifiedClients,
    unclassifiedList,
    provisionalClients,
    provisionalProducts,
    unvaluedInvoices,
    modelIssues:model.issues.length,
    totalFixable:whitespaceText+exactDuplicates+multiNameRucs.length+missingSectorSync
  };
}

function clean(state,opts={}){
  const o={
    normalizeText:true,
    unifyClientNames:true,
    deduplicateRows:true,
    syncSectorFromSegment:true,
    normalizeMasterProfiles:true,
    ...opts
  };
  const next=JSON.parse(JSON.stringify(state));
  const summary={normalizedRows:0,unifiedNames:0,removedDuplicates:0,syncedSectors:0,normalizedProfiles:0};
  const changes=[];

  // 1. Normalize & sync master profiles first so canonical names are ready
  if(o.normalizeMasterProfiles||o.syncSectorFromSegment){
    for(const [k,p] of Object.entries(next.profiles||{})){
      let touched=false;
      if(o.normalizeMasterProfiles){
        for(const f of ['name','contact','address','email','notes']){
          if(typeof p[f]==='string'){const v=cleanStr(p[f]);if(v!==p[f]){p[f]=v;touched=true}}
        }
        for(const f of ['advisor','vendor','segment','sector','zone']){
          if(typeof p[f]==='string'){const v=normText(p[f]);if(v!==p[f]){p[f]=v;touched=true}}
        }
        if(touched)summary.normalizedProfiles++;
      }
      if(o.syncSectorFromSegment){
        if(p.segment&&!p.sector){p.sector=p.segment;summary.syncedSectors++;changes.push(`Cliente ${k}: sector asignado desde clasificación (${p.segment})`)}
        else if(p.sector&&!p.segment){p.segment=p.sector;summary.syncedSectors++;changes.push(`Cliente ${k}: clasificación asignada desde sector (${p.sector})`)}
      }
    }
  }

  // Build canonical name map per RUC (Master CARTERA name > latest invoice name)
  const latestNameByRuc=new Map();
  for(const r of next.rows||[]){
    const cid=N.masterData.normalizeId(r.id);
    if(cid&&r.client)latestNameByRuc.set(cid,cleanStr(r.client));
  }
  const canonicalName=ruc=>{
    const mName=next.profiles?.[ruc]?.name;
    return mName?cleanStr(mName):(latestNameByRuc.get(ruc)||'');
  };

  // 2. Clean sales rows
  const seen=new Set();
  const cleanedRows=[];
  for(const row of next.rows||[]){
    const r={...row};
    let rowChanged=false;
    if(o.normalizeText){
      const nId=N.masterData.normalizeId(r.id);
      const nClient=cleanStr(r.client);
      const nInv=normText(r.invoice).replace(/\s/g,'');
      const nAdv=normText(r.advisor);
      const nProd=normText(r.product);
      const nPay=normText(r.payment);
      const nCur=cleanCurrency(r.currency);
      if(nId!==r.id||nClient!==r.client||nInv!==r.invoice||nAdv!==r.advisor||nProd!==r.product||nPay!==r.payment||nCur!==r.currency){
        r.id=nId;r.client=nClient;r.invoice=nInv;r.advisor=nAdv;r.product=nProd;r.payment=nPay;r.currency=nCur;
        rowChanged=true;
      }
    }
    if(o.unifyClientNames){
      const target=canonicalName(r.id);
      if(target&&r.client!==target){
        if(changes.length<40)changes.push(`RUC ${r.id}: "${r.client}" → "${target}"`);
        r.client=target;
        summary.unifiedNames++;
        rowChanged=true;
      }
    }
    if(rowChanged)summary.normalizedRows++;

    if(o.deduplicateRows){
      const dk=JSON.stringify([r.invoice,r.id,r.date,r.product,r.qty,r.pen,r.usd]);
      if(seen.has(dk)){
        summary.removedDuplicates++;
        if(changes.length<40)changes.push(`Factura ${r.invoice}: línea duplicada eliminada (${r.product})`);
        continue;
      }
      seen.add(dk);
    }
    cleanedRows.push(r);
  }
  next.rows=cleanedRows;

  // Record audit entry
  const totalChanges=summary.normalizedRows+summary.removedDuplicates+summary.syncedSectors+summary.normalizedProfiles;
  next.cleanLog=[...(next.cleanLog||[]),{
    at:new Date().toISOString(),
    rowsBefore:(state.rows||[]).length,
    rowsAfter:cleanedRows.length,
    ...summary,
    totalChanges
  }].slice(-50);

  return {next,summary,totalChanges,changes};
}

function exportCleanedSalesMatrix(rows){
  const head=['Cliente','RUC / DNI','Fecha de factura','Factura','Asesor de la venta','Producto o presentación','Cantidad','Condición de pago','Moneda','Total factura S/ (una vez)','Total factura US$ (una vez)'];
  return [head,...(rows||[]).map(r=>[
    r.client||'',
    r.id||'',
    r.date||'',
    r.invoice||'',
    r.advisor||'',
    r.product||'',
    r.qty??'',
    r.payment||'',
    r.currency||'',
    r.pen??'',
    r.usd??''
  ])];
}

N.cleaner={diagnose,clean,exportCleanedSalesMatrix};
})(NB);
