export type Caja = "efectivo" | "banco";

/**
 * En qué caja entra o de cuál sale un movimiento según con qué se pagó.
 * "Otro" (lo que quedó guardado en las ventas y compras pagadas antes de existir el
 * campo "medio de pago") se cuenta como efectivo; el arqueo corrige cualquier diferencia.
 */
export function cajaDeMedioPago(medio: string): Caja {
  return medio === "transferencia" || medio === "deposito_cajavecina" || medio === "mercadopago"
    ? "banco"
    : "efectivo";
}

export function cajaDeGasto(formaPago: string): Caja {
  return formaPago === "transferencia" ? "banco" : "efectivo";
}

/** Los arqueos son ajustes de caja cuyo motivo empieza así; así se sabe cuándo fue el último. */
export const PREFIJO_ARQUEO = "Arqueo de caja";

export interface SaldosCaja {
  efectivo: number;
  banco: number;
  total: number;
}

export function sumarSaldos(movimientos: { caja: Caja; monto: number }[]): SaldosCaja {
  let efectivo = 0;
  let banco = 0;
  for (const m of movimientos) {
    if (m.caja === "efectivo") efectivo += m.monto;
    else banco += m.monto;
  }
  return { efectivo, banco, total: efectivo + banco };
}

export function redondear2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Desde esta fecha los fletes cobrados a terceros entran solos a la caja del banco. Los anteriores
 * ya quedaron dentro del arqueo del 01-12-2026: sumarlos ahora contaría esa plata dos veces.
 */
export const FLETES_EN_CAJA_DESDE = "2026-12-02";

export interface FleteCobrado {
  id: string;
  fechaCobro: Date | null;
  cliente: string;
  ruta: string;
  totalFacturado: number | null;
  tarifaCobrada: number | null;
  abonos?: { id: string; fecha: Date; monto: number; medioPago: string }[];
}

/**
 * Entradas de caja de los fletes: cada abono en la caja según cómo se pagó y, al quedar cobrado,
 * lo que faltaba (lo facturado con IVA o, sin factura, la tarifa, menos los abonos) al banco.
 */
export function movimientosDeFletes(fletes: FleteCobrado[]) {
  const desde = new Date(FLETES_EN_CAJA_DESDE).getTime();
  return fletes.flatMap((f) => {
    const abonos = f.abonos ?? [];
    const viaje = f.ruta ? ` (${f.ruta})` : "";
    const movimiento = (id: string, fecha: Date, descripcion: string, monto: number, caja: Caja) =>
      fecha.getTime() < desde || monto <= 0 ? [] : [{ id, fecha, tipo: "cobro" as const, descripcion, monto, caja }];

    const porAbonos = abonos.flatMap((a) =>
      movimiento(a.id, a.fecha, `Abono de flete de ${f.cliente}${viaje}`, a.monto, cajaDeMedioPago(a.medioPago)),
    );
    if (!f.fechaCobro) return porAbonos;

    const resto = (f.totalFacturado ?? f.tarifaCobrada ?? 0) - abonos.reduce((s, a) => s + a.monto, 0);
    const concepto = abonos.length > 0 ? "Saldo de flete de" : "Flete cobrado a";
    return [...porAbonos, ...movimiento(f.id, f.fechaCobro, `${concepto} ${f.cliente}${viaje}`, resto, "banco")];
  });
}
