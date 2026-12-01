import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { NotFoundError } from "@/modules/shared/errors";
import { registrarAuditLog } from "@/modules/shared/audit";
import { formatDateCL } from "@/modules/shared/dates";
import { formatCLP } from "@/modules/shared/money";
import { recalcularEstadoPagoVentas } from "@/modules/cobros/estado-pago";
import type { CargoClienteInput } from "./schema";

const VARIEDAD_AJUSTE = "Ajuste";
const CALIBRE_AJUSTE = "Ajuste Manual";

/** Texto que queda en la venta de ajuste para que se entienda al revisarla. */
export function textoCargo(concepto: string, cliente: string, fecha: string, monto: number): string {
  return `${concepto} cobrado a ${cliente} el ${formatDateCL(fecha)} (${formatCLP(monto)}). No es venta de fruta: no cuenta en ventas ni en utilidad.`;
}

/**
 * Anota un cargo que no es fruta (despacho, flete) como "ajuste de saldo": suma a
 * lo que debe el cliente, pero no cuenta en ventas ni en utilidad. Es lo mismo que
 * hacen las ventas de ajuste de la migración (0 kg, variedad "Ajuste").
 */
export async function crearCargoCliente(clienteId: string, input: CargoClienteInput, usuarioId: string) {
  const cliente = await prisma.cliente.findUnique({ where: { id: clienteId } });
  if (!cliente) throw new NotFoundError("Cliente no encontrado");

  return prisma.$transaction(async (tx) => {
    const variedad = await tx.variedad.upsert({
      where: { nombre: VARIEDAD_AJUSTE },
      update: {},
      create: { nombre: VARIEDAD_AJUSTE },
    });
    const calibre =
      (await tx.calibre.findFirst({ where: { codigo: CALIBRE_AJUSTE, variedadId: variedad.id } })) ??
      (await tx.calibre.create({ data: { codigo: CALIBRE_AJUSTE, variedadId: variedad.id, orden: 99 } }));

    const monto = new Prisma.Decimal(input.monto);
    const venta = await tx.venta.create({
      data: {
        fecha: new Date(input.fecha),
        clienteId,
        variedadId: variedad.id,
        calibreId: calibre.id,
        kilos: 0,
        precioKg: 0,
        total: monto,
        costoTotal: 0,
        margen: 0,
        margenPct: 0,
        formaPago: "credito",
        estadoPago: "pendiente",
        tipoDocumento: "sin_documento",
        observaciones: textoCargo(input.concepto, cliente.nombre, input.fecha, input.monto),
        esAjuste: true,
        createdById: usuarioId,
      },
    });

    await registrarAuditLog(tx, {
      tabla: "ventas",
      registroId: venta.id,
      accion: "create",
      campoDespues: { cliente: cliente.nombre, concepto: input.concepto, total: input.monto, esAjuste: true },
      usuarioId,
    });

    await recalcularEstadoPagoVentas(tx, clienteId);
    return venta;
  });
}
