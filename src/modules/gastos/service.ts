import { prisma } from "@/lib/prisma";
import { Prisma, type EmpresaGasto } from "@/generated/prisma/client";
import { paginatedResponse, type PageParams } from "@/modules/shared/pagination";
import { registrarAuditLog } from "@/modules/shared/audit";
import { NotFoundError, ValidationError } from "@/modules/shared/errors";
import { calcularIvaGasto } from "./documento";
import type { DocumentoGastoInput, GastoInput } from "./schema";

export async function listarGastos(params: PageParams, empresa?: EmpresaGasto) {
  const where = empresa ? { empresa } : {};
  const [data, total] = await Promise.all([
    prisma.gastoOperacional.findMany({
      where,
      orderBy: { fecha: "desc" },
      skip: params.skip,
      take: params.take,
    }),
    prisma.gastoOperacional.count({ where }),
  ]);
  return paginatedResponse(data, total, params);
}

export async function crearGasto(input: GastoInput, creadoPor: string) {
  return prisma.$transaction(async (tx) => {
    const gasto = await tx.gastoOperacional.create({
      data: {
        fecha: new Date(input.fecha),
        categoria: input.categoria,
        descripcion: input.descripcion,
        pagadoA: input.pagadoA,
        monto: new Prisma.Decimal(input.monto),
        formaPago: input.formaPago,
        estadoPago: input.estadoPago,
        empresa: input.empresa,
        comprobanteUrl: input.comprobanteUrl,
        tipoDocumento: input.tipoDocumento,
        nDocumento: input.nDocumento,
        rutEmisor: input.rutEmisor,
        iva: ivaParaGuardar(input.tipoDocumento, input.monto, input.iva),
        createdById: creadoPor,
      },
    });

    await registrarAuditLog(tx, {
      tabla: "gastos_operacionales",
      registroId: gasto.id,
      accion: "create",
      campoDespues: { monto: Number(gasto.monto), categoria: gasto.categoria },
      usuarioId: creadoPor,
    });

    return gasto;
  });
}

function ivaParaGuardar(tipoDocumento: DocumentoGastoInput["tipoDocumento"], monto: number, iva?: number) {
  const calculado = calcularIvaGasto(tipoDocumento, monto, iva);
  return calculado === null ? null : new Prisma.Decimal(calculado);
}

/** Anota o corrige el documento (factura, boleta o ninguno) de un gasto ya registrado. Solo cambia los datos del documento. */
export async function actualizarDocumentoGasto(id: string, input: DocumentoGastoInput, usuarioId: string) {
  return prisma.$transaction(async (tx) => {
    const gasto = await tx.gastoOperacional.findUnique({ where: { id } });
    if (!gasto) throw new NotFoundError("Gasto no encontrado");
    const monto = Number(gasto.monto);
    if (input.iva !== undefined && input.iva > monto) throw new ValidationError("El IVA no puede ser mayor al monto");

    const actualizado = await tx.gastoOperacional.update({
      where: { id },
      data: {
        tipoDocumento: input.tipoDocumento,
        nDocumento: input.nDocumento ?? null,
        rutEmisor: input.rutEmisor ?? null,
        iva: ivaParaGuardar(input.tipoDocumento, monto, input.iva),
      },
    });

    await registrarAuditLog(tx, {
      tabla: "gastos_operacionales",
      registroId: id,
      accion: "update",
      campoAntes: { tipoDocumento: gasto.tipoDocumento, nDocumento: gasto.nDocumento, iva: gasto.iva ? Number(gasto.iva) : null },
      campoDespues: { tipoDocumento: actualizado.tipoDocumento, nDocumento: actualizado.nDocumento, iva: actualizado.iva ? Number(actualizado.iva) : null },
      usuarioId,
    });
    return actualizado;
  });
}
