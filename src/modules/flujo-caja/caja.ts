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
}

/** Entradas de caja de los fletes cobrados: lo facturado (con IVA) o, sin factura, la tarifa. */
export function movimientosDeFletes(fletes: FleteCobrado[]) {
  const desde = new Date(FLETES_EN_CAJA_DESDE).getTime();
  return fletes.flatMap((f) => {
    const monto = f.totalFacturado ?? f.tarifaCobrada ?? 0;
    if (!f.fechaCobro || f.fechaCobro.getTime() < desde || monto <= 0) return [];
    return [
      {
        id: f.id,
        fecha: f.fechaCobro,
        tipo: "cobro" as const,
        descripcion: `Flete cobrado a ${f.cliente}${f.ruta ? ` (${f.ruta})` : ""}`,
        monto,
        caja: "banco" as Caja,
      },
    ];
  });
}
