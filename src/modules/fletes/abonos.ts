/** Pagos parciales de un flete a un tercero. */

export interface MontosFlete {
  totalFacturado: unknown;
  tarifaCobrada: unknown;
}

/** Lo que paga el cliente por el viaje: lo facturado (con IVA) o, sin factura, la tarifa. */
export function montoFlete(f: MontosFlete): number {
  return Number(f.totalFacturado ?? f.tarifaCobrada ?? 0);
}

export function totalAbonado(abonos: { monto: unknown }[]): number {
  return abonos.reduce((s, a) => s + Number(a.monto), 0);
}

/** Lo que el cliente todavía debe de un viaje pendiente. */
export function saldoFlete(f: MontosFlete & { abonos: { monto: unknown }[] }): number {
  return Math.max(0, Math.round((montoFlete(f) - totalAbonado(f.abonos)) * 100) / 100);
}
