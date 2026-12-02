import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { registrarAuditLog } from "@/modules/shared/audit";
import { rangoDelMes } from "@/modules/reportes/cierre-mensual";
import { calcularIvaPorMes, mesesEntre, type IvaMensual } from "./iva";
import {
  armarLibroCompras,
  armarLibroVentas,
  PREFIJO_GASTO_MERMA,
  type CompraParaLibro,
  type LibroCompras,
  type LibroVentas,
  type VentaParaLibro,
} from "./libros";

export type EmpresaContable = "agricola" | "transporte";

export const NOMBRE_EMPRESA: Record<EmpresaContable, string> = {
  agricola: "Agrícola San Rafael SpA",
  transporte: "Transportes San Rafael SpA",
};

export const RUT_EMPRESA: Record<EmpresaContable, string> = {
  agricola: "77.749.634-4",
  transporte: "78.459.681-8",
};

/** Mes desde el que se arrastra el IVA a favor cuando nadie anotó el remanente del F29. */
const PRIMER_MES = "2026-01";

const n = (x: unknown) => Number(x ?? 0);
const dia = (d: Date) => d.toISOString().slice(0, 10);

async function cargarVentas(empresa: EmpresaContable, hasta: Date): Promise<VentaParaLibro[]> {
  if (empresa === "agricola") {
    const ventas = await prisma.venta.findMany({
      where: { esAjuste: false, fecha: { lte: hasta } },
      select: {
        id: true, fecha: true, clienteId: true, tipoDocumento: true, nDocumento: true, total: true,
        cliente: { select: { nombre: true, rut: true } },
      },
    });
    return ventas.map((v) => ({
      id: v.id,
      fecha: dia(v.fecha),
      contraparteId: v.clienteId,
      contraparte: v.cliente.nombre,
      rut: v.cliente.rut,
      tipoDocumento: v.tipoDocumento,
      nDocumento: v.nDocumento,
      total: n(v.total),
    }));
  }

  // Las ventas del transporte son los fletes que se cobran a un tercero (o los que ya tienen factura).
  const fletes = await prisma.flete.findMany({
    where: { fecha: { lte: hasta } },
    select: {
      id: true, fecha: true, tipo: true, nFactura: true, totalFacturado: true, tarifaCobrada: true,
      terceroNombre: true, clienteId: true, cliente: { select: { nombre: true, rut: true } },
    },
  });
  const filas: VentaParaLibro[] = [];
  for (const f of fletes) {
    const contraparte = f.cliente?.nombre ?? f.terceroNombre ?? "Sin nombre";
    const base = { id: f.id, fecha: dia(f.fecha), contraparteId: f.clienteId, contraparte, rut: f.cliente?.rut ?? null };
    if (f.nFactura) {
      const total = n(f.totalFacturado) || Math.round(n(f.tarifaCobrada) * 1.19);
      if (total > 0) filas.push({ ...base, tipoDocumento: "factura", nDocumento: f.nFactura, total });
    } else if (f.tipo === "tercero" && f.tarifaCobrada) {
      filas.push({ ...base, tipoDocumento: "sin_documento", nDocumento: null, total: n(f.tarifaCobrada) });
    }
  }
  return filas;
}

async function cargarCompras(empresa: EmpresaContable, hasta: Date): Promise<CompraParaLibro[]> {
  const filas: CompraParaLibro[] = [];

  if (empresa === "agricola") {
    const compras = await prisma.compra.findMany({
      where: { fecha: { lte: hasta } },
      select: {
        id: true, fecha: true, proveedorId: true, nFactura: true, neto: true, iva: true, total: true,
        proveedor: { select: { nombre: true, rut: true, facturaConIva: true } },
      },
    });
    for (const c of compras) {
      const tieneFactura = !!c.nFactura;
      filas.push({
        id: c.id,
        fecha: dia(c.fecha),
        origen: "Compra de fruta",
        proveedorId: c.proveedorId,
        proveedor: c.proveedor.nombre,
        rut: c.proveedor.rut,
        tipoDocumento: tieneFactura ? "factura" : "sin_documento",
        nDocumento: c.nFactura,
        total: n(c.total),
        neto: c.neto === null ? null : n(c.neto),
        iva: c.iva === null ? null : n(c.iva),
        conIva: c.proveedor.facturaConIva,
      });
    }
  }

  const gastos = await prisma.gastoOperacional.findMany({
    where: { empresa, fecha: { lte: hasta } },
    select: {
      id: true, fecha: true, categoria: true, descripcion: true, pagadoA: true, monto: true,
      tipoDocumento: true, nDocumento: true, rutEmisor: true, iva: true,
    },
  });
  for (const g of gastos) {
    // La baja de stock por merma se anota como gasto, pero no es una compra.
    if (g.descripcion?.startsWith(PREFIJO_GASTO_MERMA)) continue;
    const monto = n(g.monto);
    filas.push({
      id: g.id,
      fecha: dia(g.fecha),
      origen: "Gasto",
      proveedorId: null,
      proveedor: g.pagadoA ?? g.descripcion ?? g.categoria.replace("_", " "),
      rut: g.rutEmisor,
      tipoDocumento: g.tipoDocumento,
      nDocumento: g.nDocumento,
      total: monto,
      neto: g.iva === null ? null : monto - n(g.iva),
      iva: g.iva === null ? null : n(g.iva),
      conIva: g.tipoDocumento === "factura",
    });
  }
  return filas;
}

async function cargarRemanentes(empresa: EmpresaContable): Promise<Record<string, number>> {
  const filas = await prisma.remanenteIva.findMany({ where: { empresa } });
  return Object.fromEntries(filas.map((f) => [f.mes, n(f.monto)]));
}

export interface Contabilidad {
  empresa: EmpresaContable;
  mes: string;
  ventas: LibroVentas;
  compras: LibroCompras;
  /** IVA del mes pedido. */
  iva: IvaMensual;
  /** Últimos meses, del más viejo al pedido. */
  historial: IvaMensual[];
}

/** Libros de ventas y compras del mes y el IVA que resulta, arrastrando el remanente de los meses anteriores. */
export async function obtenerContabilidad(empresa: EmpresaContable, mes: string): Promise<Contabilidad> {
  const { hasta } = rangoDelMes(mes);
  const [ventas, compras, manuales] = await Promise.all([
    cargarVentas(empresa, hasta),
    cargarCompras(empresa, hasta),
    cargarRemanentes(empresa),
  ]);

  const primerMes = [...ventas, ...compras].reduce((min, x) => (x.fecha.slice(0, 7) < min ? x.fecha.slice(0, 7) : min), mes);
  const desde = primerMes < PRIMER_MES ? primerMes : PRIMER_MES;
  const porMes = mesesEntre(desde, mes).map((m) => ({
    mes: m,
    debito: armarLibroVentas(ventas.filter((v) => v.fecha.startsWith(m))).iva,
    credito: armarLibroCompras(compras.filter((c) => c.fecha.startsWith(m))).iva,
  }));
  const historial = calcularIvaPorMes(porMes, manuales);

  return {
    empresa,
    mes,
    ventas: armarLibroVentas(ventas.filter((v) => v.fecha.startsWith(mes))),
    compras: armarLibroCompras(compras.filter((c) => c.fecha.startsWith(mes))),
    iva: historial[historial.length - 1],
    historial: historial.slice(-6),
  };
}

/** Anota (o borra, con monto null) el IVA a favor que el F29 trae del mes anterior. */
export async function guardarRemanenteIva(
  input: { empresa: EmpresaContable; mes: string; monto: number | null; nota?: string },
  usuarioId: string,
) {
  return prisma.$transaction(async (tx) => {
    const anterior = await tx.remanenteIva.findUnique({ where: { empresa_mes: { empresa: input.empresa, mes: input.mes } } });
    if (input.monto === null) {
      if (anterior) {
        await tx.remanenteIva.delete({ where: { id: anterior.id } });
        await registrarAuditLog(tx, {
          tabla: "remanente_iva", registroId: anterior.id, accion: "delete",
          campoAntes: { empresa: anterior.empresa, mes: anterior.mes, monto: n(anterior.monto) }, usuarioId,
        });
      }
      return null;
    }
    const fila = await tx.remanenteIva.upsert({
      where: { empresa_mes: { empresa: input.empresa, mes: input.mes } },
      create: { empresa: input.empresa, mes: input.mes, monto: new Prisma.Decimal(input.monto), nota: input.nota, createdById: usuarioId },
      update: { monto: new Prisma.Decimal(input.monto), nota: input.nota },
    });
    await registrarAuditLog(tx, {
      tabla: "remanente_iva", registroId: fila.id, accion: anterior ? "update" : "create",
      campoAntes: anterior ? { monto: n(anterior.monto) } : undefined,
      campoDespues: { empresa: fila.empresa, mes: fila.mes, monto: n(fila.monto) }, usuarioId,
    });
    return fila;
  });
}
