import { prisma } from "@/lib/prisma";
import type { EmpresaGasto } from "@/generated/prisma/client";
import { NotFoundError } from "@/modules/shared/errors";
import { ordenarPorNombre } from "@/modules/shared/orden";
import { paginatedResponse, type PageParams } from "@/modules/shared/pagination";
import type { ClienteInput, ClienteUpdateInput } from "./schema";
import { saldoFlete } from "@/modules/fletes/abonos";

interface SaldoClienteRow {
  cliente_id: string;
  nombre: string;
  saldo_pendiente: string;
}

/** Todos los clientes de una empresa, en orden alfabético. */
export async function listarTodosLosClientes(empresa: EmpresaGasto, activo?: boolean) {
  const where = { empresa, ...(activo === undefined ? {} : { activo }) };
  return ordenarPorNombre(await prisma.cliente.findMany({ where }));
}

export async function listarClientes(params: PageParams, empresa: EmpresaGasto, activo?: boolean) {
  const todos = await listarTodosLosClientes(empresa, activo);
  return paginatedResponse(todos.slice(params.skip, params.skip + params.take), todos.length, params);
}

export async function obtenerSaldoCliente(id: string): Promise<number> {
  const rows = await prisma.$queryRaw<SaldoClienteRow[]>`
    SELECT cliente_id, nombre, saldo_pendiente
    FROM vista_saldo_clientes
    WHERE cliente_id = ${id}
  `;
  return rows[0] ? Number(rows[0].saldo_pendiente) : 0;
}

export async function obtenerCliente(id: string) {
  const cliente = await prisma.cliente.findUnique({ where: { id } });
  if (!cliente) throw new NotFoundError("Cliente no encontrado");
  const saldoPendiente = await obtenerSaldoCliente(id);
  return { ...cliente, saldoPendiente };
}

export async function crearCliente(input: Omit<ClienteInput, "empresa">, creadoPor: string, empresa: EmpresaGasto) {
  return prisma.cliente.create({ data: { ...input, empresa, createdBy: creadoPor } });
}

export async function actualizarCliente(id: string, input: ClienteUpdateInput) {
  const existente = await prisma.cliente.findUnique({ where: { id } });
  if (!existente) throw new NotFoundError("Cliente no encontrado");
  return prisma.cliente.update({ where: { id }, data: input });
}

export interface MovimientoCliente {
  tipo: "venta" | "cobro";
  id: string;
  fecha: Date;
  monto: number;
  detalle: string;
  /** Foto del comprobante (solo cobros); null si no se adjuntó. */
  comprobanteUrl?: string | null;
}

/** Historial cronológico de ventas + cobros de un cliente (reemplaza EstadoCuenta_*.xlsx). */
export async function obtenerMovimientosCliente(id: string): Promise<MovimientoCliente[]> {
  const cliente = await prisma.cliente.findUnique({ where: { id } });
  if (!cliente) throw new NotFoundError("Cliente no encontrado");

  const [ventas, cobros] = await Promise.all([
    prisma.venta.findMany({ where: { clienteId: id }, orderBy: { fecha: "asc" } }),
    prisma.movimientoCobro.findMany({ where: { clienteId: id }, orderBy: { fecha: "asc" } }),
  ]);

  const movimientos: MovimientoCliente[] = [
    ...ventas.map((v) => ({
      tipo: "venta" as const,
      id: v.id,
      fecha: v.fecha,
      monto: Number(v.total),
      detalle: `Venta ${v.kilos} kg${v.forzada ? " (forzada)" : ""}`,
    })),
    ...cobros.map((c) => ({
      tipo: "cobro" as const,
      id: c.id,
      fecha: c.fecha,
      monto: -Number(c.monto),
      detalle: `Cobro (${c.medioPago})`,
      comprobanteUrl: c.comprobanteUrl,
    })),
  ];

  return movimientos.sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
}

/** Fletes de un cliente del transporte: reemplaza el historial de ventas/cobros para esa empresa. */
export async function obtenerFletesCliente(id: string) {
  const fletes = await prisma.flete.findMany({
    where: { clienteId: id },
    orderBy: { fecha: "desc" },
    include: { abonos: true },
  });
  const totalFacturado = fletes.reduce((s, f) => s + Number(f.totalFacturado ?? f.tarifaCobrada ?? 0), 0);
  const pendiente = fletes
    .filter((f) => f.estadoCobro === "pendiente")
    .reduce((s, f) => s + saldoFlete(f), 0);
  return { fletes, totalFacturado, pendiente };
}
