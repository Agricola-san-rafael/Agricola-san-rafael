import { prisma } from "@/lib/prisma";
import { rangoDelMes } from "@/modules/reportes/cierre-mensual";
import { resumirPorMes } from "./libros";

export interface VentaSinDocumento {
  id: string;
  fecha: string;
  cliente: string;
  producto: string;
  kilos: number;
  total: number;
  estadoPago: string;
}

export interface RevisionSinDocumento {
  ventas: VentaSinDocumento[];
  total: number;
  /** Todos los meses con ventas sin documento, para ver el tamaño del problema. */
  resumenPorMes: { mes: string; cantidad: number; total: number }[];
}

/** Ventas de la agrícola que no tienen boleta ni factura anotada, del mes pedido, y cuántas hay en cada mes. */
export async function obtenerVentasSinDocumento(mes: string): Promise<RevisionSinDocumento> {
  const { desde, hasta } = rangoDelMes(mes);
  const [delMes, todas] = await Promise.all([
    prisma.venta.findMany({
      where: { esAjuste: false, tipoDocumento: "sin_documento", fecha: { gte: desde, lte: hasta } },
      orderBy: [{ fecha: "asc" }, { createdAt: "asc" }],
      select: {
        id: true, fecha: true, kilos: true, total: true, estadoPago: true,
        cliente: { select: { nombre: true } },
        variedad: { select: { nombre: true } },
        calibre: { select: { codigo: true } },
      },
    }),
    prisma.venta.findMany({
      where: { esAjuste: false, tipoDocumento: "sin_documento" },
      select: { fecha: true, total: true },
    }),
  ]);

  const ventas = delMes.map((v) => ({
    id: v.id,
    fecha: v.fecha.toISOString().slice(0, 10),
    cliente: v.cliente.nombre,
    producto: `${v.variedad.nombre} ${v.calibre.codigo}`,
    kilos: Number(v.kilos),
    total: Number(v.total),
    estadoPago: v.estadoPago,
  }));

  return {
    ventas,
    total: ventas.reduce((a, v) => a + v.total, 0),
    resumenPorMes: resumirPorMes(todas.map((v) => ({ fecha: v.fecha.toISOString().slice(0, 10), total: Number(v.total) }))),
  };
}
