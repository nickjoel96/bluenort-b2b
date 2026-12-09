(function(N){'use strict';
const {group,sum,day,uniq}=N.util;
const A=N.analytics;
const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);

function sectorOf(profile){
  return (profile&&((profile.sector&&String(profile.sector).trim())||(profile.segment&&String(profile.segment).trim())))||'Sin clasificar';
}

function lifecycleOf(visits,recency,newDays){
  if(!visits)return 'Sin compras';
  if(visits===1)return recency!=null&&recency<=newDays?'Nuevo':'Compra única';
  if(visits>=6)return 'Frecuente / VIP';
  return 'Recurrente';
}

function buildRiskMaps(state){
  const m=state.master||{};
  const moraMap=new Map();
  for(const x of (m.mora||[])){
    const cur=moraMap.get(x.id)||{count:0,maxDays:0,pen:0,usd:0,priority:''};
    cur.count++;
    cur.maxDays=Math.max(cur.maxDays,Number(x.daysLate)||0);
    if(x.currency==='USD')cur.usd+=Number(x.balance)||0;else cur.pen+=Number(x.balance)||0;
    if(x.priority)cur.priority=x.priority;
    moraMap.set(x.id,cur);
  }
  const negMap=new Map();
  for(const x of (m.negativeBase||[])){
    if(!x.status||x.status==='ACTIVO')negMap.set(x.id,x);
  }
  const scoreMap=new Map();
  for(const x of (m.creditScores||[])){
    const prev=scoreMap.get(x.id);
    if(!prev||(x.cutDate||'')>=(prev.cutDate||''))scoreMap.set(x.id,x);
  }
  return {moraMap,negMap,scoreMap};
}

function trafficLight(m,f,s,c='PEN',state=N.store.get()){
  const base=N.recovery?N.recovery.portfolio(m,f,s,state):[];
  const {moraMap,negMap,scoreMap}=buildRiskMaps(state);
  const newDays=(state.settings?.newDays)??N.defaults.newDays;
  const order={'Rojo':0,'Naranja':1,'Amarillo':2,'Verde':3,'Gris':4};
  return base.map(x=>{
    const sec=sectorOf(x.profile);
    const lc=lifecycleOf(x.visits,x.recency,newDays);
    const neg=negMap.get(x.id)||null;
    const mora=moraMap.get(x.id)||null;
    const score=scoreMap.get(x.id)||null;

    const flags=[];
    if(neg)flags.push(`Base negativa (${neg.reason||'Activo'})`);
    if(mora&&mora.maxDays>0)flags.push(`Mora ${mora.maxDays}d (${mora.count} doc.)`);
    if(score&&score.level&&score.level!=='SIN EVIDENCIA')flags.push(`Score ${score.level}${score.score!=null?' ('+score.score+')':''}`);

    let light='Verde',lightLabel='Óptimo';
    const isBlocked=!!neg||(score&&String(score.decision||'').includes('BLOQUEAR'))||(mora&&mora.maxDays>=30);
    const hasRiskCredit=(mora&&mora.maxDays>0)||(score&&score.level==='RIESGO');
    const hasWarnCredit=(score&&score.level==='CUIDADO');

    if(isBlocked||x.status==='Inactivo crítico'){
      light='Rojo';lightLabel=isBlocked?'Crítico / Bloqueado':'Crítico';
    }else if(x.status==='Riesgo'||hasRiskCredit){
      light='Naranja';lightLabel='Riesgo';
    }else if(x.status==='Alerta'||x.status==='Compra única'||x.status==='Nuevo'||hasWarnCredit){
      light='Amarillo';lightLabel='Preventivo';
    }else if(x.status==='Sin compras'){
      light='Gris';lightLabel='Sin compras';
    }else{
      light='Verde';lightLabel='Óptimo';
    }

    let commercialAction=x.action;
    if(neg)commercialAction='Restringir crédito · regularizar base negativa';
    else if(mora&&mora.maxDays>=30)commercialAction='Gestionar cobranza vencida antes de nuevo despacho';
    else if(mora&&mora.maxDays>0)commercialAction='Coordinar pago pendiente y reposición';

    return {
      ...x,
      sector:sec,
      lifecycle:lc,
      light,
      lightLabel,
      lightRank:order[light]??9,
      mora,
      negativeBase:neg,
      creditScore:score,
      creditFlag:flags.length?flags.join(' · '):'Sin alertas crediticias',
      commercialAction
    };
  }).sort((a,b)=>a.lightRank-b.lightRank||b.priority-a.priority||b.annualValue-a.annualValue);
}

function clientTypes(m,f,s,c='PEN',state=N.store.get()){
  const tl=trafficLight(m,f,s,c,state);
  const currByClient=group(s.curr,i=>i.id);
  const totalPeriodRev=A.money(s.curr,c);

  const summarize=(entries)=>{
    const rows=[];
    for(const [label,list] of group(entries,x=>x._key)){
      const ids=new Set(list.map(x=>x.id));
      const invs=s.curr.filter(i=>ids.has(i.id));
      const valued=invs.filter(i=>i.currency===c&&i.amount!==null);
      const rev=A.money(invs,c);
      const liters=N.model.liters(invs.flatMap(i=>i.items)).total;
      const periodBuyers=new Set(invs.map(i=>i.id)).size;
      const withPurchases=list.filter(x=>x.visits>0);
      const repeatBuyers=list.filter(x=>x.visits>=2).length;
      rows.push({
        label,
        totalClients:list.length,
        periodBuyers,
        repeatBuyers,
        repurchaseRate:withPurchases.length?repeatBuyers/withPurchases.length*100:null,
        invoices:invs.length,
        revenue:rev,
        share:totalPeriodRev>0?rev/totalPeriodRev*100:0,
        liters,
        avgTicket:valued.length?rev/valued.length:null,
        verde:list.filter(x=>x.light==='Verde').length,
        rojo:list.filter(x=>x.light==='Rojo').length
      });
    }
    return rows.sort((a,b)=>b.revenue-a.revenue||b.totalClients-a.totalClients);
  };

  return {
    byClassification:summarize(tl.map(x=>({...x,_key:x.sector}))),
    byLifecycle:summarize(tl.map(x=>({...x,_key:x.lifecycle}))),
    totalPeriodRev,
    currByClient
  };
}

function sectorPlacement(m,f,s,c='PEN',state=N.store.get()){
  const profiles=state.profiles||{};
  const secOfInv=i=>sectorOf(profiles[i.id]);
  const totalRev=A.money(s.curr,c);
  const totalLiters=N.model.liters(s.items).total;

  const sectors=uniq([...s.curr.map(secOfInv),...s.prev.map(secOfInv)]);
  const summary=sectors.map(sec=>{
    const curr=s.curr.filter(i=>secOfInv(i)===sec);
    const prev=s.prev.filter(i=>secOfInv(i)===sec);
    const rev=A.money(curr,c);
    const prevRev=A.money(prev,c);
    const valued=curr.filter(i=>i.currency===c&&i.amount!==null);
    const items=curr.flatMap(i=>i.items);
    const lit=N.model.liters(items).total;
    const prevLit=N.model.liters(prev.flatMap(i=>i.items)).total;
    return {
      sector:sec,
      revenue:rev,
      prevRevenue:prevRev,
      yoy:s.prevCovered?A.change(rev,prevRev):null,
      share:totalRev>0?rev/totalRev*100:0,
      liters:lit,
      litersShare:totalLiters>0?lit/totalLiters*100:0,
      litersYoy:s.prevCovered?A.change(lit,prevLit):null,
      buyers:new Set(curr.map(i=>i.id)).size,
      invoices:curr.length,
      avgTicket:valued.length?rev/valued.length:null
    };
  }).sort((a,b)=>b.revenue-a.revenue||b.liters-a.liters);

  // Sector x Product Family matrix (invoice lines / distinct invoices)
  const families=['DEF','Refrigerante','Grasas','Lubricantes','Equipos / envases','Otros'];
  const familyMatrix=summary.map(row=>{
    const curr=s.curr.filter(i=>secOfInv(i)===row.sector);
    const counts={};
    for(const fam of families){
      counts[fam]=curr.filter(i=>i.items.some(it=>N.model.product(it.product).category===fam)).length;
    }
    return {sector:row.sector,invoices:row.invoices,counts};
  });

  // Sector x Advisor matrix (revenue in currency c)
  const advisors=uniq(s.curr.map(i=>i.advisor));
  const advisorMatrix=summary.map(row=>{
    const curr=s.curr.filter(i=>secOfInv(i)===row.sector);
    const byAdv={};
    for(const adv of advisors)byAdv[adv]=A.money(curr.filter(i=>i.advisor===adv),c);
    return {sector:row.sector,total:row.revenue,byAdv};
  });

  return {summary,families,familyMatrix,advisors,advisorMatrix,totalRev,totalLiters};
}

function repurchase(m,f,s,c='PEN',state=N.store.get()){
  const cut=s.cut;
  if(!cut||s.start>cut){
    return {kpis:{buyers:0,repeatBuyers:0,oneTimeBuyers:0,repurchaseRate:null,repeatRevenue:0,oneTimeRevenue:0,repeatRevShare:null,medianToSecond:null,medianCycle:null},monthly:[],bySector:[],upcoming:[]};
  }
  const allToCut=m.invoices.filter(i=>i.date<=cut&&N.model.matches(i,f));
  const byClient=group(allToCut,i=>i.id);
  const firstDateMap=new Map();
  const toSecondDays=[],allGaps=[];
  let repeatBuyers=0,oneTimeBuyers=0;

  for(const [id,invs] of byClient){
    const dates=uniq(invs.map(i=>i.date));
    firstDateMap.set(id,dates[0]);
    if(dates.length>=2){
      repeatBuyers++;
      toSecondDays.push(day(dates[0],dates[1]));
      for(let k=1;k<dates.length;k++)allGaps.push(day(dates[k-1],dates[k]));
    }else if(dates.length===1){
      oneTimeBuyers++;
    }
  }
  const buyers=repeatBuyers+oneTimeBuyers;

  // Period revenue split: Repeat (invoice after client's 1st purchase date) vs 1st purchase
  let repeatRevenue=0,oneTimeRevenue=0;
  for(const i of s.curr){
    if(i.currency!==c||i.amount===null)continue;
    const first=firstDateMap.get(i.id);
    if(first&&i.date>first)repeatRevenue+=i.amount;else oneTimeRevenue+=i.amount;
  }
  const totalCurrRev=repeatRevenue+oneTimeRevenue;

  // Monthly repurchase series across selected period
  const months=uniq(s.curr.map(i=>i.date.slice(0,7)));
  const monthly=months.map(ym=>{
    const invs=s.curr.filter(i=>i.date.startsWith(ym));
    const newIds=new Set(),repIds=new Set();
    let newRev=0,repRev=0;
    for(const i of invs){
      const first=firstDateMap.get(i.id)||i.date;
      const isRep=first.slice(0,7)<ym||i.date>first;
      if(isRep){
        repIds.add(i.id);
        if(i.currency===c&&i.amount!==null)repRev+=i.amount;
      }else{
        newIds.add(i.id);
        if(i.currency===c&&i.amount!==null)newRev+=i.amount;
      }
    }
    const tot=new Set([...newIds,...repIds]).size;
    return {month:ym,newBuyers:newIds.size,repeatBuyers:repIds.size,totalBuyers:tot,rate:tot?repIds.size/tot*100:0,newRev,repRev};
  });

  // Repurchase by sector
  const profiles=state.profiles||{};
  const secMap=new Map();
  for(const [id,invs] of byClient){
    const sec=sectorOf(profiles[id]);
    if(!secMap.has(sec))secMap.set(sec,[]);
    secMap.get(sec).push({id,invs,dates:uniq(invs.map(i=>i.date))});
  }
  const bySector=[...secMap].map(([sector,arr])=>{
    const rep=arr.filter(x=>x.dates.length>=2);
    const gaps=rep.flatMap(x=>x.dates.slice(1).map((d,i)=>day(x.dates[i],d)));
    const invs=arr.flatMap(x=>x.invs);
    const rev=A.money(invs,c);
    return {
      sector,
      buyers:arr.length,
      repeatBuyers:rep.length,
      rate:arr.length?rep.length/arr.length*100:0,
      medianCycle:A.median(gaps),
      avgInvoices:arr.length?invs.length/arr.length:0,
      revenue:rev
    };
  }).sort((a,b)=>b.revenue-a.revenue);

  // Upcoming expected repurchases (window: cut - 7d to cut + 30d)
  const tl=trafficLight(m,f,s,c,state);
  const winStart=addDays(cut,-7),winEnd=addDays(cut,30);
  const upcoming=tl
    .filter(x=>x.next&&x.next>=winStart&&x.next<=winEnd&&x.visits>=2)
    .sort((a,b)=>a.next.localeCompare(b.next)||b.annualValue-a.annualValue);

  return {
    kpis:{
      buyers,
      repeatBuyers,
      oneTimeBuyers,
      repurchaseRate:buyers?repeatBuyers/buyers*100:null,
      repeatRevenue,
      oneTimeRevenue,
      repeatRevShare:totalCurrRev>0?repeatRevenue/totalCurrRev*100:null,
      medianToSecond:A.median(toSecondDays),
      medianCycle:A.median(allGaps)
    },
    monthly,
    bySector,
    upcoming
  };
}

N.commercial={sectorOf,lifecycleOf,trafficLight,clientTypes,sectorPlacement,repurchase};
})(NB);
