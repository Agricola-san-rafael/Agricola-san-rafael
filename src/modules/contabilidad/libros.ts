import { separarIva } from "./iva";

export type TipoDoc = "factura" | "boleta" | "sin_documento";

/** Una venta (o un flete facturado) tal como entra al libro de ventas. El total lleva el IVA incluido. */
export interface VentaParaLibro {
  id: string;
  /** AAAA-MM-DD */
  fecha: string;
  contraparteId: string | null;
  contraparte: string;
  rut: string | null;
  tipoDocumento: TipoDoc;
  nDocumento: string | null;
  total: number;
}

export interface FilaLibro {
  fecha: string;
  tipo: "Factura" | "Boletas del día";
  folio: string | null;
  contraparte: string;
  rut: string | null;
  neto: number;
  iva: number;
  total: number;
  /** Cuántos registros de la app componen esta fila. */
  lineas: number;
  aviso?: string;
}

export interface FilaSinDocumento {
  fecha: string;
  contraparte: string;
  origen: string;
  total: number;
}

export interface LibroVentas {
  filas: FilaLibro[];
  neto: number;
  iva: number;
  total: number;
  sinDocumento: { cantidad: number; total: number; filas: FilaSinDocumento[] };
}

function ordenar(a: FilaLibro, b: FilaLibro): number {
  return a.fecha.localeCompare(b.fecha) || (a.folio ?? "").localeCompare(b.folio ?? "", "es", { numeric: true });
}

/**
 * Arma el libro de ventas. Cada factura es una fila (varias líneas con el mismo número son un solo documento);
 * las boletas se resumen por día, como en el registro del SII. Lo que no tiene documento no entra al libro:
 * no lleva IVA y se muestra aparte.
 */
export function armarLibroVentas(ventas: VentaParaLibro[]): LibroVentas {
  const facturas = new Map<string, FilaLibro>();
  const boletas = new Map<string, FilaLibro>();
  const sinDocumento: FilaSinDocumento[] = [];

  for (const v of ventas) {
    if (v.tipoDocumento === "sin_documento") {
      sinDocumento.push({ fecha: v.fecha, contraparte: v.contraparte, origen: "Venta", total: v.total });
      continue;
    }
    if (v.tipoDocumento === "boleta") {
      const fila = boletas.get(v.fecha) ?? {
        fecha: v.fecha, tipo: "Boletas del día" as const, folio: null, contraparte: "Boletas del día",
        rut: null, neto: 0, iva: 0, total: 0, lineas: 0,
      };
      fila.total += v.total;
      fila.lineas += 1;
      boletas.set(v.fecha, fila);
      continue;
    }
    const clave = v.nDocumento ? `${v.contraparteId ?? v.contraparte}|${v.nDocumento}` : `sin-numero|${v.contraparteId ?? v.contraparte}|${v.fecha}`;
    const fila = facturas.get(clave) ?? {
      fecha: v.fecha, tipo: "Factura" as const, folio: v.nDocumento, contraparte: v.contraparte, rut: v.rut,
      neto: 0, iva: 0, total: 0, lineas: 0, aviso: v.nDocumento ? undefined : "Falta el número de factura",
    };
    if (v.fecha < fila.fecha) fila.fecha = v.fecha;
    fila.total += v.total;
    fila.lineas += 1;
    facturas.set(clave, fila);
  }

  const filas = [...facturas.values(), ...boletas.values()];
  for (const f of filas) {
    const { neto, iva } = separarIva(f.total);
    f.neto = neto;
    f.iva = iva;
    f.total = neto + iva;
  }
  filas.sort(ordenar);

  return {
    filas,
    neto: filas.reduce((a, f) => a + f.neto, 0),
    iva: filas.reduce((a, f) => a + f.iva, 0),
    total: filas.reduce((a, f) => a + f.total, 0),
    sinDocumento: {
      cantidad: sinDocumento.length,
      total: sinDocumento.reduce((a, f) => a + f.total, 0),
      filas: sinDocumento,
    },
  };
}

/** Una compra de fruta o un gasto tal como entra al libro de compras. El total lleva el IVA incluido. */
export interface CompraParaLibro {
  id: string;
  fecha: string;
  origen: "Compra de fruta" | "Gasto";
  proveedorId: string | null;
  proveedor: string;
  rut: string | null;
  tipoDocumento: TipoDoc;
  nDocumento: string | null;
  total: number;
  /** Neto e IVA cuando vienen desglosados en el documento. */
  neto: number | null;
  iva: number | null;
  /** El proveedor cobra IVA: sirve para calcularlo cuando el documento no lo trae desglosado. */
  conIva: boolean;
}

export interface FilaCompra {
  fecha: string;
  origen: "Compra de fruta" | "Gasto";
  folio: string | null;
  proveedor: string;
  rut: string | null;
  neto: number;
  iva: number;
  total: number;
  lineas: number;
  aviso?: string;
}

export interface FilaSinFactura {
  fecha: string;
  proveedor: string;
  origen: string;
  documento: string;
  total: number;
}

export interface LibroCompras {
  filas: FilaCompra[];
  neto: number;
  iva: number;
  total: number;
  sinFactura: { cantidad: number; total: number; filas: FilaSinFactura[] };
}

/**
 * Arma el libro de compras: solo lo que tiene factura da crédito fiscal. Varias líneas con el mismo número de
 * factura del mismo proveedor son un solo documento. Lo que no tiene factura se muestra aparte.
 */
export function armarLibroCompras(compras: CompraParaLibro[]): LibroCompras {
  const grupos = new Map<string, CompraParaLibro[]>();
  const sinFactura: FilaSinFactura[] = [];

  for (const c of compras) {
    if (c.tipoDocumento !== "factura") {
      sinFactura.push({
        fecha: c.fecha, proveedor: c.proveedor, origen: c.origen,
        documento: c.tipoDocumento === "boleta" ? "Boleta" : "Sin documento", total: c.total,
      });
      continue;
    }
    const clave = c.nDocumento ? `${c.origen}|${c.proveedorId ?? c.proveedor}|${c.nDocumento}` : `sin-numero|${c.id}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), c]);
  }

  const filas: FilaCompra[] = [];
  for (const lineas of grupos.values()) {
    const primera = lineas[0];
    const total = Math.round(lineas.reduce((a, l) => a + l.total, 0));
    const desglosada = lineas.every((l) => l.iva !== null);
    let iva: number;
    let aviso: string | undefined;
    if (desglosada) {
      iva = Math.round(lineas.reduce((a, l) => a + (l.iva ?? 0), 0));
    } else if (lineas.some((l) => l.conIva)) {
      iva = separarIva(total).iva;
    } else {
      iva = 0;
      aviso = "El proveedor no cobra IVA";
    }
    if (!primera.nDocumento) aviso = "Falta el número de factura";
    filas.push({
      fecha: lineas.reduce((a, l) => (l.fecha < a ? l.fecha : a), primera.fecha),
      origen: primera.origen,
      folio: primera.nDocumento,
      proveedor: primera.proveedor,
      rut: primera.rut,
      neto: total - iva,
      iva,
      total,
      lineas: lineas.length,
      aviso,
    });
  }
  filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.folio ?? "").localeCompare(b.folio ?? "", "es", { numeric: true }));

  return {
    filas,
    neto: filas.reduce((a, f) => a + f.neto, 0),
    iva: filas.reduce((a, f) => a + f.iva, 0),
    total: filas.reduce((a, f) => a + f.total, 0),
    sinFactura: {
      cantidad: sinFactura.length,
      total: sinFactura.reduce((a, f) => a + f.total, 0),
      filas: sinFactura,
    },
  };
}

/** Cuántos registros y cuánto suman por mes (AAAA-MM), del mes más reciente al más antiguo. */
export function resumirPorMes(filas: { fecha: string; total: number }[]): { mes: string; cantidad: number; total: number }[] {
  const meses = new Map<string, { mes: string; cantidad: number; total: number }>();
  for (const f of filas) {
    const mes = f.fecha.slice(0, 7);
    const actual = meses.get(mes) ?? { mes, cantidad: 0, total: 0 };
    actual.cantidad += 1;
    actual.total += f.total;
    meses.set(mes, actual);
  }
  return [...meses.values()].sort((a, b) => b.mes.localeCompare(a.mes));
}

/** Descripción con la que la app anota la pérdida de stock: es una baja de inventario, no una compra. */
export const PREFIJO_GASTO_MERMA = "Pérdida de inventario por merma";
