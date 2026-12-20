// =========================================================================
// CONFIGURA AQUÍ TUS ENLACES DE GUMROAD ANTES DE PUBLICAR LA WEB
// =========================================================================
const GUMROAD_PRO_URL = 'https://ordentools.gumroad.com/l/pack-pyme-sl-espana-2027-pro?wanted=true&utm_source=web&utm_medium=cta&utm_campaign=pymes';
const GUMROAD_LITE_URL = 'https://ordentools.gumroad.com/l/calculadora-tesoreria-sl-2027-lite?utm_source=web&utm_medium=cta&utm_campaign=pymes&utm_content=lite';

// Constantes fiscales España 2027
const SS_EMPRESA_PCT = 0.31; // Coste medio Seguridad Social a cargo de la empresa (~31%)
const RETENCION_ALQUILER_PCT = 0.19; // Modelo 115
const RETENCION_PROF_PCT = 0.15; // Modelo 111 (servicios profesionales)
const IVA_SERVICIOS_ESTANDAR = 0.21;
const MOD202_PCT = 0.18; // Pago fraccionado art. 40.2 LIS (18% cuota íntegra anterior)

// Tramos oficiales RETA 2027 (Tipo 31,6% incluyendo MEI 1,0%)
const RETA_TIPO_2027 = 0.316;
const RETA_SOCIETARIO_BASE_MIN = 1000.0; // Base mínima legal autónomo societario
const RETA_TRAMOS = [
  { name: 'Tramo 1 (Reducida)', max: 670.00, baseMin: 653.59 },
  { name: 'Tramo 2 (Reducida)', max: 900.00, baseMin: 718.95 },
  { name: 'Tramo 3 (Reducida)', max: 1166.70, baseMin: 849.67 },
  { name: 'Tramo 1 (General)', max: 1300.00, baseMin: 950.98 },
  { name: 'Tramo 2 (General)', max: 1500.00, baseMin: 960.78 },
  { name: 'Tramo 3 (General)', max: 1700.00, baseMin: 960.78 },
  { name: 'Tramo 4 (General)', max: 1850.00, baseMin: 1143.79 },
  { name: 'Tramo 5 (General)', max: 2030.00, baseMin: 1209.15 },
  { name: 'Tramo 6 (General)', max: 2330.00, baseMin: 1274.51 },
  { name: 'Tramo 7 (General)', max: 2760.00, baseMin: 1356.21 },
  { name: 'Tramo 8 (General)', max: 3190.00, baseMin: 1437.91 },
  { name: 'Tramo 9 (General)', max: 3620.00, baseMin: 1519.61 },
  { name: 'Tramo 10 (General)', max: 4050.00, baseMin: 1601.31 },
  { name: 'Tramo 11 (General)', max: 6000.00, baseMin: 1730.20 },
  { name: 'Tramo 12 (General)', max: Infinity, baseMin: 1945.00 },
];

// Escala general IRPF España (Estatal + Autonómica media orientativa 2027)
const IRPF_TRAMOS = [
  { upTo: 12450, rate: 0.19 },
  { upTo: 20200, rate: 0.24 },
  { upTo: 35200, rate: 0.30 },
  { upTo: 60000, rate: 0.37 },
  { upTo: 300000, rate: 0.45 },
  { upTo: Infinity, rate: 0.47 },
];
const IRPF_MINIMO_PERSONAL = 5550;

// Escala base del ahorro (Dividendos España 2027)
const AHORRO_TRAMOS = [
  { upTo: 6000, rate: 0.19 },
  { upTo: 50000, rate: 0.21 },
  { upTo: 200000, rate: 0.23 },
  { upTo: 300000, rate: 0.27 },
  { upTo: Infinity, rate: 0.30 },
];

const fmtEUR = (n) =>
  new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    useGrouping: true,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);

const fmtEUR0 = (n) =>
  new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    useGrouping: true,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);

const $ = (id) => document.getElementById(id);

function getRetaBracket(netoMensualComputable) {
  for (const t of RETA_TRAMOS) {
    if (netoMensualComputable <= t.max) {
      return {
        name: t.name,
        baseMin: t.baseMin,
        cuota: Math.round(t.baseMin * RETA_TIPO_2027 * 100) / 100,
      };
    }
  }
  const last = RETA_TRAMOS[RETA_TRAMOS.length - 1];
  return {
    name: last.name,
    baseMin: last.baseMin,
    cuota: Math.round(last.baseMin * RETA_TIPO_2027 * 100) / 100,
  };
}

function computeProgressiveTax(base, brackets) {
  const safeBase = Math.max(0, Number(base) || 0);
  let tax = 0;
  let prev = 0;
  for (const b of brackets) {
    if (safeBase <= prev) break;
    const taxableInBracket = Math.min(safeBase, b.upTo) - prev;
    tax += taxableInBracket * b.rate;
    prev = b.upTo;
  }
  return tax;
}

function computeIRPF(baseLiquidable) {
  const safeBase = Math.max(0, Number(baseLiquidable) || 0);
  if (safeBase <= IRPF_MINIMO_PERSONAL) return 0;
  const cuotaBruta = computeProgressiveTax(safeBase, IRPF_TRAMOS);
  const cuotaMinimo = computeProgressiveTax(IRPF_MINIMO_PERSONAL, IRPF_TRAMOS);
  return Math.max(0, cuotaBruta - cuotaMinimo);
}

function computeSavingsTax(dividendos) {
  return computeProgressiveTax(Math.max(0, Number(dividendos) || 0), AHORRO_TRAMOS);
}

/**
 * Impuesto de Sociedades España 2027 (Ley 7/2024 DT 44ª LIS):
 * - nueva_creacion: 15% fijo (2 primeros ejercicios con base positiva)
 * - micropyme (< 1M € INCN en 2027): 17% primeros 50.000 € / 20% resto
 * - pyme_erd (1M – 10M € INCN en 2027): 22%
 * - general (> 10M € INCN): 25%
 */
function computeCorporateTax(baseImponibleAnual, regimenIS = 'micropyme') {
  const base = Math.max(0, Number(baseImponibleAnual) || 0);
  if (base === 0) return 0;
  if (regimenIS === 'nueva_creacion') {
    return base * 0.15;
  }
  if (regimenIS === 'pyme_erd') {
    return base * 0.22;
  }
  if (regimenIS === 'general') {
    return base * 0.25;
  }
  // Micropyme 2027: 17% hasta 50.000 €, 20% exceso
  const tramo1 = Math.min(base, 50000);
  const tramo2 = Math.max(0, base - 50000);
  return tramo1 * 0.17 + tramo2 * 0.20;
}

/**
 * MODO 1: Simulador Fiscal y Cash Flow SL 2027
 */
function computeSLCashFlow({
  facturacionMes = 18000,
  gastosMes = 4500,
  ivaVentas = 0.21,
  ivaGastos = 0.21,
  numEmpleados = 2,
  salarioBrutoMes = 2400,
  irpfNominasPct = 0.15,
  alquilerMes = 1200,
  serviciosProfMes = 600,
  regimenIS = 'micropyme',
}) {
  const fact = Math.max(0, Number(facturacionMes) || 0);
  const gasOp = Math.max(0, Number(gastosMes) || 0);
  const ivaV = Math.max(0, Number(ivaVentas) || 0);
  const ivaG = Math.max(0, Number(ivaGastos) || 0);
  const nEmp = Math.max(0, Math.floor(Number(numEmpleados) || 0));
  const salBruto = Math.max(0, Number(salarioBrutoMes) || 0);
  const irpfNom = Math.min(0.45, Math.max(0, Number(irpfNominasPct) || 0));
  const alq = Math.max(0, Number(alquilerMes) || 0);
  const prof = Math.max(0, Number(serviciosProfMes) || 0);

  // 1. Nóminas y Coste Empresa (~31% SS Empresa)
  const masaSalarialBrutaMes = nEmp * salBruto;
  const ssEmpresaMes = masaSalarialBrutaMes * SS_EMPRESA_PCT;
  const costeEmpresaNominasMes = masaSalarialBrutaMes + ssEmpresaMes;
  const retencionNominasMes = masaSalarialBrutaMes * irpfNom;

  // 2. IVA (Modelo 303)
  const ivaDevengadoMes = fact * ivaV;
  const ivaSoportadoMes =
    gasOp * ivaG + alq * IVA_SERVICIOS_ESTANDAR + prof * IVA_SERVICIOS_ESTANDAR;
  const ivaNetoMes = ivaDevengadoMes - ivaSoportadoMes;
  const mod303Trim = ivaNetoMes * 3;

  // 3. Retenciones (Modelo 111 y Modelo 115)
  const retencionProfMes = prof * RETENCION_PROF_PCT;
  const mod111Mes = retencionNominasMes + retencionProfMes;
  const mod111Trim = mod111Mes * 3;

  const mod115Mes = alq * RETENCION_ALQUILER_PCT;
  const mod115Trim = mod115Mes * 3;

  // 4. EBITDA / BAI y Provisión Impuesto de Sociedades (Mod. 202 / 200)
  const gastosTotalesMes = gasOp + costeEmpresaNominasMes + alq + prof;
  const ebitdaMes = fact - gastosTotalesMes;
  const ebitdaAnual = ebitdaMes * 12;

  const baseImponibleIS = Math.max(0, ebitdaAnual);
  const isAnual = computeCorporateTax(baseImponibleIS, regimenIS);
  const isTipoEfectivo = baseImponibleIS > 0 ? (isAnual / baseImponibleIS) * 100 : 0;
  const provisionISMes = isAnual / 12;
  const mod202Pago = isAnual * MOD202_PCT; // Cada uno de los 3 pagos fraccionados (abr/oct/dic)

  const beneficioNetoMes = ebitdaMes - provisionISMes;
  const beneficioNetoAnual = ebitdaAnual - isAnual;
  const margenNetoPct = fact > 0 ? (beneficioNetoMes / fact) * 100 : 0;

  // 5. Hucha Fiscal SL (Apartado mensual obligatorio)
  const huchaIvaMes = Math.max(0, ivaNetoMes);
  const huchaMod111Mes = mod111Mes;
  const huchaMod115Mes = mod115Mes;
  const huchaISMes = provisionISMes;
  const huchaFiscalMes = huchaIvaMes + huchaMod111Mes + huchaMod115Mes + huchaISMes;
  const huchaFiscalTrim = huchaFiscalMes * 3;

  return {
    facturacionMes: fact,
    gastosTotalesMes,
    masaSalarialBrutaMes,
    ssEmpresaMes,
    costeEmpresaNominasMes,
    ivaNetoMes,
    mod303Trim,
    mod111Mes,
    mod111Trim,
    mod115Mes,
    mod115Trim,
    ebitdaMes,
    ebitdaAnual,
    isAnual,
    isTipoEfectivo,
    provisionISMes,
    mod202Pago,
    beneficioNetoMes,
    beneficioNetoAnual,
    margenNetoPct,
    huchaIvaMes,
    huchaMod111Mes,
    huchaMod115Mes,
    huchaISMes,
    huchaFiscalMes,
    huchaFiscalTrim,
  };
}

/**
 * MODO 2: Comparador Autónomo vs. SL 2027
 */
function computeAutonomoVsSL({
  beneficioAnual = 65000,
  sueldoAdmin = 30000,
  regimenISComp = 'micropyme',
  costeGestoriaExtra = 2400,
  destinoBeneficio = 'reinvierte',
}) {
  const ben = Math.max(0, Number(beneficioAnual) || 0);
  const gestExtra = Math.max(0, Number(costeGestoriaExtra) || 0);
  const sueldoObj = Math.max(0, Number(sueldoAdmin) || 0);

  // --- A) AUTÓNOMO (Persona Física) ---
  const netoComputableRetaAutoMes = (ben / 12) * (1 - 0.07);
  const tramoAuto = getRetaBracket(netoComputableRetaAutoMes);
  const cuotaRetaAutoAnual = tramoAuto.cuota * 12;

  const rendPrevioAuto = Math.max(0, ben - cuotaRetaAutoAnual);
  const dificilJustif = Math.min(rendPrevioAuto * 0.05, 2000);
  const baseIrpfAuto = Math.max(0, rendPrevioAuto - dificilJustif);
  const irpfAutoAnual = computeIRPF(baseIrpfAuto);

  const cargaTotalAuto = cuotaRetaAutoAnual + irpfAutoAnual;
  const netoAutoAnual = ben - cargaTotalAuto;
  const tipoEfectivoAuto = ben > 0 ? (cargaTotalAuto / ben) * 100 : 0;

  // --- B) SOCIEDAD LIMITADA (SL) ---
  // El sueldo del administrador no puede superar el beneficio disponible tras gestoría
  const sueldoEfectivo = Math.min(sueldoObj, Math.max(0, ben - gestExtra));

  // Autónomo societario RETA 2027 (deducción genérica 3%, base mínima legal 1.000 €/mes)
  const netoComputableSocMes = (sueldoEfectivo / 12) * (1 - 0.03);
  const tramoSoc = getRetaBracket(netoComputableSocMes);
  const cuotaMinSocMes = Math.round(RETA_SOCIETARIO_BASE_MIN * RETA_TIPO_2027 * 100) / 100;
  const cuotaSocMes = Math.max(cuotaMinSocMes, tramoSoc.cuota);
  const cuotaSocAnual = cuotaSocMes * 12;

  // IRPF nómina administrador (deducción SS societario + 2.000 € otros gastos art. 19 LIRPF)
  const baseIrpfAdmin = Math.max(0, sueldoEfectivo - cuotaSocAnual - 2000);
  const irpfAdminAnual = computeIRPF(baseIrpfAdmin);

  // Resultado en la SL
  const baiSL = Math.max(0, ben - sueldoEfectivo - gestExtra);
  const isSLAnual = computeCorporateTax(baiSL, regimenISComp);
  const netoEnSL = Math.max(0, baiSL - isSLAnual);

  // Dividendos (solo si el usuario elige repartir el 100% del beneficio neto de la SL)
  const irpfDividendosAnual =
    destinoBeneficio === 'dividendos' ? computeSavingsTax(netoEnSL) : 0;

  const cargaTotalSL =
    cuotaSocAnual + irpfAdminAnual + isSLAnual + irpfDividendosAnual + gestExtra;
  const netoTotalSL = ben - cargaTotalSL;
  const tipoEfectivoSL = ben > 0 ? (cargaTotalSL / ben) * 100 : 0;

  // Positivo = la SL ahorra dinero frente a Autónomo
  const ahorroSLAnual = cargaTotalAuto - cargaTotalSL;
  const ganador = ahorroSLAnual > 0 ? 'SL' : 'AUTONOMO';

  return {
    beneficioAnual: ben,
    sueldoEfectivo,
    costeGestoriaExtra: gestExtra,
    destinoBeneficio,
    autonomo: {
      tramo: tramoAuto.name,
      cuotaRetaAnual: cuotaRetaAutoAnual,
      irpfAnual: irpfAutoAnual,
      cargaTotal: cargaTotalAuto,
      netoAnual: netoAutoAnual,
      tipoEfectivo: tipoEfectivoAuto,
    },
    sl: {
      cuotaSocAnual,
      irpfAdminAnual,
      baiSL,
      isAnual: isSLAnual,
      netoEnSL,
      irpfDividendosAnual,
      gestoriaExtra: gestExtra,
      cargaTotal: cargaTotalSL,
      netoTotal: netoTotalSL,
      tipoEfectivo: tipoEfectivoSL,
    },
    ahorroSLAnual,
    ganador,
  };
}

/**
 * Calcula dinámicamente el punto de equilibrio orientativo donde la SL supera al Autónomo
 */
function findBreakEvenBeneficio({
  sueldoAdmin = 30000,
  regimenISComp = 'micropyme',
  costeGestoriaExtra = 2400,
  destinoBeneficio = 'reinvierte',
}) {
  for (let b = 20000; b <= 250000; b += 1000) {
    const res = computeAutonomoVsSL({
      beneficioAnual: b,
      sueldoAdmin,
      regimenISComp,
      costeGestoriaExtra,
      destinoBeneficio,
    });
    if (res.ahorroSLAnual > 0) {
      return b;
    }
  }
  return null;
}

// =========================================================================
// ACTUALIZACIÓN DEL DOM (MODO 1 Y MODO 2)
// =========================================================================
function updateMode1() {
  const r = computeSLCashFlow({
    facturacionMes: parseFloat($('facturacionMes').value) || 0,
    gastosMes: parseFloat($('gastosMes').value) || 0,
    ivaVentas: parseFloat($('ivaVentas').value) || 0,
    ivaGastos: parseFloat($('ivaGastos').value) || 0,
    numEmpleados: parseInt($('numEmpleados').value, 10) || 0,
    salarioBrutoMes: parseFloat($('salarioBrutoMes').value) || 0,
    irpfNominasPct: parseFloat($('irpfNominasPct').value) || 0,
    alquilerMes: parseFloat($('alquilerMes').value) || 0,
    serviciosProfMes: parseFloat($('serviciosProfMes').value) || 0,
    regimenIS: $('regimenIS').value,
  });

  // Hero Hucha Fiscal SL
  $('resHuchaMes').textContent = `${fmtEUR(r.huchaFiscalMes)}/mes`;
  $('resHuchaSub').textContent = `Equivale a ${fmtEUR(r.huchaFiscalTrim)} cada trimestre (IVA 303 + Mod. 111 + Mod. 115 + Provisión IS)`;

  // Visual stacked bar of Hucha Fiscal
  const totalH = r.huchaFiscalMes;
  $('hvTotalMes').textContent = fmtEUR(totalH);
  const pIva = totalH > 0 ? (r.huchaIvaMes / totalH) * 100 : 0;
  const p111 = totalH > 0 ? (r.huchaMod111Mes / totalH) * 100 : 0;
  const p115 = totalH > 0 ? (r.huchaMod115Mes / totalH) * 100 : 0;
  const pIS  = totalH > 0 ? Math.max(0, 100 - pIva - p111 - p115) : 0;

  $('segIva').style.width = `${pIva.toFixed(1)}%`;
  $('seg111').style.width = `${p111.toFixed(1)}%`;
  $('seg115').style.width = `${p115.toFixed(1)}%`;
  $('segIS').style.width  = `${pIS.toFixed(1)}%`;

  $('hvIva').textContent = fmtEUR(r.huchaIvaMes);
  $('hv111').textContent = fmtEUR(r.huchaMod111Mes);
  $('hv115').textContent = fmtEUR(r.huchaMod115Mes);
  $('hvIS').textContent  = fmtEUR(r.huchaISMes);

  // 6 Ledger Cards
  $('resMod303Trim').textContent = fmtEUR(r.mod303Trim);
  $('resMod303Note').textContent =
    r.mod303Trim >= 0
      ? `IVA a ingresar cada trimestre (${fmtEUR(r.ivaNetoMes)}/mes)`
      : `Saldo a compensar a tu favor (${fmtEUR(r.ivaNetoMes)}/mes)`;

  $('resMod111Trim').textContent = fmtEUR(r.mod111Trim);
  $('resMod111Note').textContent = `Nóminas + 15% profesionales (${fmtEUR(r.mod111Mes)}/mes)`;

  $('resMod115Trim').textContent = fmtEUR(r.mod115Trim);
  $('resMod115Note').textContent = `19% retención sobre alquiler (${fmtEUR(r.mod115Mes)}/mes)`;

  $('resCosteNominas').textContent = `${fmtEUR(r.costeEmpresaNominasMes)}/mes`;
  $('resCosteNominasNote').textContent = `Bruto ${fmtEUR0(r.masaSalarialBrutaMes)} + SS empresa ~31% (${fmtEUR0(r.ssEmpresaMes)})`;

  $('resProvisionIS').textContent = `${fmtEUR(r.isAnual)}/año`;
  $('resProvisionISNote').textContent = `Tipo efectivo ${r.isTipoEfectivo.toFixed(1)}% · Mod. 202 orientativo: ${fmtEUR0(r.mod202Pago)} (×3)`;

  $('resEbitdaMes').textContent = `${fmtEUR(r.beneficioNetoMes)}/mes`;
  $('resEbitdaNote').textContent = `EBITDA ${fmtEUR0(r.ebitdaMes)}/mes · Margen neto ${r.margenNetoPct.toFixed(1)}%`;

  // Smart Alert
  const alerta = $('alertaSL');
  if (r.ebitdaMes < 0) {
    alerta.className = 'alert-box';
    alerta.innerHTML = `<strong>Alerta de rentabilidad (EBITDA negativo):</strong> Tus costes operativos y nóminas (${fmtEUR(r.gastosTotalesMes)}/mes) superan tu facturación mensual. Aunque el Impuesto de Sociedades sea 0 €, sigues obligado a ingresar IVA (Mod. 303) y retenciones (Mod. 111/115) por <strong>${fmtEUR(r.huchaFiscalMes)}/mes</strong>.`;
  } else {
    alerta.className = 'alert-box ok';
    alerta.innerHTML = `<strong>Regla de oro de tesorería SL:</strong> Transfiere cada fin de mes <strong>${fmtEUR(r.huchaFiscalMes)}</strong> a una cuenta bancaria separada ("Hucha Fiscal"). Así cubrirás sin tensiones de caja los trimestres (303, 111, 115), los pagos a cuenta del Mod. 202 (abril, octubre, diciembre) y el Mod. 200 en julio.`;
  }
}

function updateMode2() {
  const params = {
    beneficioAnual: parseFloat($('beneficioAnual').value) || 0,
    sueldoAdmin: parseFloat($('sueldoAdmin').value) || 0,
    regimenISComp: $('regimenISComp').value,
    costeGestoriaExtra: parseFloat($('costeGestoriaExtra').value) || 0,
    destinoBeneficio: $('destinoBeneficio').value,
  };

  const r = computeAutonomoVsSL(params);
  const breakEven = findBreakEvenBeneficio(params);

  // Hero result
  const heroBox = $('compHeroBox');
  if (r.ganador === 'SL') {
    heroBox.className = 'hero-result';
    $('compHeroLabel').textContent = 'AHORRO FISCAL ESTIMADO AL PASAR A SOCIEDAD LIMITADA (SL)';
    $('compHeroVal').textContent = `+${fmtEUR0(r.ahorroSLAnual)}/año`;
    $('compHeroSub').textContent = breakEven
      ? `Con esta estructura, la SL empieza a compensar a partir de ~${fmtEUR0(breakEven)} de beneficio anual.`
      : 'La SL reduce la factura fiscal total en este escenario.';
  } else {
    heroBox.className = 'hero-result dark-hero';
    $('compHeroLabel').textContent = 'EN ESTE ESCENARIO COMPENSA SEGUIR COMO AUTÓNOMO';
    $('compHeroVal').textContent = `${fmtEUR0(Math.abs(r.ahorroSLAnual))}/año menos`;
    $('compHeroSub').textContent = breakEven
      ? `Con tu sueldo y costes de gestoría actuales, el salto a SL empezaría a compensar a partir de ~${fmtEUR0(breakEven)}/año.`
      : 'Si repartes el 100% como dividendos con esta estructura, la doble imposición encarece la SL.';
  }

  // Comparison bars
  const maxCarga = Math.max(r.autonomo.cargaTotal, r.sl.cargaTotal, 1);
  $('cbAutoVal').textContent = `${fmtEUR0(r.autonomo.cargaTotal)} (${r.autonomo.tipoEfectivo.toFixed(1)}%)`;
  $('cbSLVal').textContent = `${fmtEUR0(r.sl.cargaTotal)} (${r.sl.tipoEfectivo.toFixed(1)}%)`;
  $('cbAutoBar').style.width = `${Math.min(100, (r.autonomo.cargaTotal / maxCarga) * 100).toFixed(1)}%`;
  $('cbSLBar').style.width = `${Math.min(100, (r.sl.cargaTotal / maxCarga) * 100).toFixed(1)}%`;

  // Cards highlight
  $('cardAuto').className = r.ganador === 'AUTONOMO' ? 'compare-card winner' : 'compare-card';
  $('cardSL').className = r.ganador === 'SL' ? 'compare-card winner' : 'compare-card';
  $('badgeAuto').textContent = r.ganador === 'AUTONOMO' ? 'Más eficiente' : 'Opción A';
  $('badgeSL').textContent = r.ganador === 'SL' ? 'Más eficiente' : 'Opción B';

  // Autónomo breakdown
  $('cmpAutoReta').textContent = fmtEUR0(r.autonomo.cuotaRetaAnual);
  $('cmpAutoIrpf').textContent = fmtEUR0(r.autonomo.irpfAnual);
  $('cmpAutoCarga').textContent = fmtEUR0(r.autonomo.cargaTotal);
  $('cmpAutoNeto').textContent = fmtEUR0(r.autonomo.netoAnual);
  $('cmpAutoRate').textContent = `Carga efectiva total: ${r.autonomo.tipoEfectivo.toFixed(1)}%`;

  // SL breakdown
  $('cmpSLSueldo').textContent = fmtEUR0(r.sueldoEfectivo);
  $('cmpSLReta').textContent = fmtEUR0(r.sl.cuotaSocAnual);
  $('cmpSLIrpf').textContent = fmtEUR0(r.sl.irpfAdminAnual);
  $('cmpSLIs').textContent = fmtEUR0(r.sl.isAnual);
  $('cmpSLDiv').textContent = fmtEUR0(r.sl.irpfDividendosAnual);
  $('cmpSLGest').textContent = fmtEUR0(r.sl.gestoriaExtra);
  $('cmpSLCarga').textContent = fmtEUR0(r.sl.cargaTotal);
  $('cmpSLNeto').textContent = fmtEUR0(r.sl.netoTotal);
  $('cmpSLRate').textContent = `Carga efectiva total: ${r.sl.tipoEfectivo.toFixed(1)}%`;

  // Smart explanation
  const alerta = $('alertaComp');
  if (r.ganador === 'SL') {
    alerta.className = 'alert-box ok';
    const notaDestino =
      params.destinoBeneficio === 'reinvierte'
        ? `Dejas <strong>${fmtEUR0(r.sl.netoEnSL)}/año</strong> en reservas de la SL para reinvertir o hacer crecer el negocio sin pasar por el tipo marginal alto del IRPF.`
        : `Incluso repartiendo todo el beneficio neto como dividendos (pagando ${fmtEUR0(r.sl.irpfDividendosAnual)} en base del ahorro), la SL sigue siendo más eficiente.`;
    alerta.innerHTML = `<strong>Conclusión orientativa:</strong> Ahorras aprox. <strong>${fmtEUR0(r.ahorroSLAnual)}/año</strong> con SL además de limitar tu responsabilidad patrimonial. ${notaDestino}`;
  } else {
    alerta.className = 'alert-box';
    const notaBE = breakEven
      ? `El punto orientativo donde la SL empieza a ganar en este perfil está en torno a <strong>${fmtEUR0(breakEven)} de beneficio anual</strong>.`
      : `Prueba a seleccionar "Dejar reservas en la SL" o ajustar tu sueldo de administrador para ver cómo cambia el punto de equilibrio.`;
    alerta.innerHTML = `<strong>Conclusión orientativa:</strong> Con ${fmtEUR0(r.beneficioAnual)}/año de beneficio, los costes fijos de gestoría (${fmtEUR0(r.costeGestoriaExtra)}/año) y el RETA societario hacen que seguir como Autónomo sea más rentable por <strong>${fmtEUR0(Math.abs(r.ahorroSLAnual))}/año</strong>. ${notaBE}`;
  }
}

function setActiveMode(mode) {
  const isComp = mode === 'comparador';
  $('tabSL').classList.toggle('active', !isComp);
  $('tabComp').classList.toggle('active', isComp);
  $('tabSL').setAttribute('aria-selected', String(!isComp));
  $('tabComp').setAttribute('aria-selected', String(isComp));
  $('panelSL').classList.toggle('active', !isComp);
  $('panelComp').classList.toggle('active', isComp);
}

function bindPair(inputId, rangeId, callback) {
  const inp = $(inputId);
  const rng = $(rangeId);
  if (!inp || !rng) return;
  inp.addEventListener('input', () => {
    rng.value = inp.value;
    callback();
  });
  rng.addEventListener('input', () => {
    inp.value = rng.value;
    callback();
  });
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    // Preserve HTML hrefs (with ?wanted=true and per-placement UTMs); only fallback if empty
    ['btnProTop', 'btnProComp', 'btnProMain'].forEach((id) => {
      const el = $(id);
      if (el && !el.getAttribute('href')) el.href = GUMROAD_PRO_URL;
    });
    ['btnLiteTop', 'btnLiteComp', 'btnLiteMain'].forEach((id) => {
      const el = $(id);
      if (el && !el.getAttribute('href')) el.href = GUMROAD_LITE_URL;
    });

    // Mode tabs
    $('tabSL').addEventListener('click', () => setActiveMode('sl'));
    $('tabComp').addEventListener('click', () => setActiveMode('comparador'));
    if (window.location.hash === '#comparador') {
      setActiveMode('comparador');
    }

    // Mode 1 bindings
    bindPair('facturacionMes', 'facturacionRange', updateMode1);
    bindPair('gastosMes', 'gastosRange', updateMode1);
    [
      'ivaVentas',
      'ivaGastos',
      'numEmpleados',
      'salarioBrutoMes',
      'irpfNominasPct',
      'alquilerMes',
      'serviciosProfMes',
      'regimenIS',
    ].forEach((id) => {
      const el = $(id);
      if (el) {
        el.addEventListener('input', updateMode1);
        el.addEventListener('change', updateMode1);
      }
    });

    // Mode 2 bindings
    bindPair('beneficioAnual', 'beneficioRange', updateMode2);
    bindPair('sueldoAdmin', 'sueldoAdminRange', updateMode2);
    ['regimenISComp', 'costeGestoriaExtra', 'destinoBeneficio'].forEach((id) => {
      const el = $(id);
      if (el) {
        el.addEventListener('input', updateMode2);
        el.addEventListener('change', updateMode2);
      }
    });

    updateMode1();
    updateMode2();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SS_EMPRESA_PCT,
    RETA_TIPO_2027,
    computeCorporateTax,
    computeIRPF,
    computeSavingsTax,
    computeSLCashFlow,
    computeAutonomoVsSL,
    findBreakEvenBeneficio,
  };
}
