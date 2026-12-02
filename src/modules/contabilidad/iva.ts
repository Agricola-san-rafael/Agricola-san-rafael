export const TASA_IVA = 0.19;

/** Separa un monto con IVA incluido en neto e IVA, en pesos enteros (neto + IVA = total). */
export function separarIva(totalConIva: number): { neto: number; iva: number } {
  const total = Math.round(totalConIva);
  const neto = Math.round(total / (1 + TASA_IVA));
  return { neto, iva: total - neto };
}

/** Lista los meses (AAAA-MM) desde `desde` hasta `hasta`, ambos incluidos. */
export function mesesEntre(desde: string, hasta: string): string[] {
  const meses: string[] = [];
  let [anio, mes] = desde.split("-").map(Number);
  const [anioFin, mesFin] = hasta.split("-").map(Number);
  while (anio < anioFin || (anio === anioFin && mes <= mesFin)) {
    meses.push(`${anio}-${String(mes).padStart(2, "0")}`);
    mes += 1;
    if (mes > 12) {
      mes = 1;
      anio += 1;
    }
  }
  return meses;
}

export interface IvaMensual {
  mes: string;
  /** IVA de las ventas con factura o boleta. */
  debito: number;
  /** IVA de las compras y gastos con factura. */
  credito: number;
  /** IVA a favor que viene del mes anterior. */
  remanenteAnterior: number;
  /** true si el remanente anterior lo anotó una persona (viene del F29) y no lo calculó la app. */
  remanenteManual: boolean;
  /** Lo que habría que pagar al SII por IVA este mes (0 si queda a favor). */
  ivaAPagar: number;
  /** IVA a favor que pasa al mes siguiente. */
  remanenteSiguiente: number;
}

/**
 * Calcula el IVA mes a mes. `meses` debe venir en orden y sin saltos. El remanente que viene del mes anterior
 * se arrastra solo, salvo en los meses donde `manuales` trae el valor del F29.
 */
export function calcularIvaPorMes(
  meses: { mes: string; debito: number; credito: number }[],
  manuales: Record<string, number>,
): IvaMensual[] {
  const resultado: IvaMensual[] = [];
  let arrastre = 0;
  for (const m of meses) {
    const manual = manuales[m.mes];
    const remanenteAnterior = manual ?? arrastre;
    const saldo = m.debito - (m.credito + remanenteAnterior);
    const ivaAPagar = saldo > 0 ? saldo : 0;
    const remanenteSiguiente = saldo < 0 ? -saldo : 0;
    resultado.push({
      mes: m.mes,
      debito: m.debito,
      credito: m.credito,
      remanenteAnterior,
      remanenteManual: manual !== undefined,
      ivaAPagar,
      remanenteSiguiente,
    });
    arrastre = remanenteSiguiente;
  }
  return resultado;
}
