window.NB = window.NB || {};
NB.version = '4.0';
NB.defaults = { alert: 1.25, risk: 1.75, critical: 2.5, newDays: 30, granelConfirmed: false };

NB.pages = [
  { id: 'executive', title: 'Dashboard Ejecutivo' },
  { id: 'reports', title: 'Informes Comerciales' },
  { id: 'sectors', title: 'Colocación por Sector' },
  { id: 'sales', title: 'Histórico de Ventas' },
  { id: 'products', title: 'Productos y Mix' },
  { id: 'advisors', title: 'Asesores y Cuotas' },
  { id: 'clientTypes', title: 'Tipo de Cliente' },
  { id: 'repurchase', title: 'Análisis de Recompra' },
  { id: 'trafficLight', title: 'Semaforización y Cartera' },
  { id: 'insights', title: 'Inteligencia Comercial' },
  { id: 'cleaner', title: 'Limpiador de Datos' },
  { id: 'masters', title: 'Datos Maestros' },
  { id: 'admin', title: 'Calidad y Sistema' }
];

NB.defaultLayouts = {
  executive: [
    { id: 'revenue', w: 3 },
    { id: 'liters', w: 3 },
    { id: 'repurchaseKpi', w: 3 },
    { id: 'tickets', w: 3 },
    { id: 'trafficLightStrip', w: 6 },
    { id: 'sectorTopBars', w: 6 },
    { id: 'trend', w: 8, type: 'bar' },
    { id: 'advisorRank', w: 4 },
    { id: 'customerRank', w: 6 },
    { id: 'currencySplit', w: 6 }
  ],
  reports: [
    { id: 'commercialReportCenter', w: 12 },
    { id: 'sectorSummaryTable', w: 12 },
    { id: 'clientTypeClassification', w: 12 }
  ],
  sectors: [
    { id: 'sectorSummaryTable', w: 12 },
    { id: 'sectorRevenueBars', w: 6 },
    { id: 'sectorVolumeBars', w: 6 },
    { id: 'sectorFamilyMatrix', w: 12 },
    { id: 'sectorAdvisorMatrix', w: 12 }
  ],
  sales: [
    { id: 'revenue', w: 3 },
    { id: 'buyers', w: 3 },
    { id: 'tickets', w: 3 },
    { id: 'liters', w: 3 },
    { id: 'trend', w: 8, type: 'bar' },
    { id: 'payment', w: 4 },
    { id: 'currencySplit', w: 6 },
    { id: 'ticketHistogram', w: 6, type: 'histogram' },
    { id: 'invoices', w: 12 }
  ],
  products: [
    { id: 'liters', w: 4 },
    { id: 'defTrend', w: 8, type: 'bar' },
    { id: 'productRank', w: 6 },
    { id: 'basket', w: 6 },
    { id: 'productDetail', w: 12 },
    { id: 'productMaster', w: 12 }
  ],
  advisors: [
    { id: 'advisorRank', w: 12 },
    { id: 'advisorDetail', w: 12 },
    { id: 'targetSummary', w: 12 },
    { id: 'targetProgress', w: 12 },
    { id: 'targetEditor', w: 12 }
  ],
  clientTypes: [
    { id: 'clientTypeClassification', w: 12 },
    { id: 'clientTypeBars', w: 6 },
    { id: 'clientLifecycleBars', w: 6 },
    { id: 'clientLifecycleTable', w: 12 }
  ],
  repurchase: [
    { id: 'repurchaseRateKpi', w: 3 },
    { id: 'repurchaseRevKpi', w: 3 },
    { id: 'repurchaseToSecondKpi', w: 3 },
    { id: 'repurchaseCycleKpi', w: 3 },
    { id: 'repurchaseMonthlyChart', w: 8, type: 'bar' },
    { id: 'repurchaseBySector', w: 4 },
    { id: 'repurchaseUpcoming', w: 12 },
    { id: 'cohorts', w: 12 },
    { id: 'cycleHistogram', w: 12, type: 'histogram' }
  ],
  trafficLight: [
    { id: 'trafficLightOverview', w: 12 },
    { id: 'trafficLightTable', w: 12 },
    { id: 'riskScatter', w: 8, type: 'scatter' },
    { id: 'riskSummary', w: 4 },
    { id: 'recovery', w: 12 },
    { id: 'agenda', w: 12 },
    { id: 'customerTable', w: 12 },
    { id: 'trafficLightRules', w: 12 },
    { id: 'recoveryMethod', w: 12 }
  ],
  insights: [
    { id: 'pareto', w: 12 },
    { id: 'rfm', w: 12 },
    { id: 'movement', w: 6 },
    { id: 'anomaly', w: 6 },
    { id: 'rolling', w: 12, type: 'line' },
    { id: 'recencyHistogram', w: 6, type: 'histogram' },
    { id: 'customerScatter', w: 6, type: 'scatter' }
  ],
  cleaner: [
    { id: 'cleanerDashboard', w: 12 },
    { id: 'cleanerUnclassified', w: 12 },
    { id: 'cleanerHistory', w: 12 }
  ],
  masters: [
    { id: 'masterInit', w: 12 },
    { id: 'masterClients', w: 12 },
    { id: 'masterProducts', w: 12 },
    { id: 'masterRates', w: 12 },
    { id: 'masterTargets', w: 12 },
    { id: 'masterCosts', w: 12 },
    { id: 'masterCurrentCosts', w: 12 },
    { id: 'masterAssignments', w: 12 },
    { id: 'masterCatalogs', w: 12 },
    { id: 'masterConflicts', w: 12 },
    { id: 'importHistory', w: 12 }
  ],
  admin: [
    { id: 'qualityStats', w: 12 },
    { id: 'issues', w: 12 },
    { id: 'dataAdmin', w: 12 },
    { id: 'parameters', w: 12 },
    { id: 'dictionary', w: 12 }
  ]
};

NB.widgets = {};
