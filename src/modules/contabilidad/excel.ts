import ExcelJS from "exceljs";
import { obtenerContabilidad, NOMBRE_EMPRESA, RUT_EMPRESA, type EmpresaContable } from "./service";

const CLP = '"$"#,##0';

function estiloEncabezado(hoja: ExcelJS.Worksheet) {
  const fila = hoja.getRow(1);
  fila.font = { bold: true };
  fila.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9EAD3" } };
  hoja.views = [{ state: "frozen", ySplit: 1 }];
}

type Columna = { header: string; key: string; width: number; clp?: boolean };

function agregarHoja(libro: ExcelJS.Workbook, nombre: string, columnas: Columna[], filas: object[], totales?: object) {
  const hoja = libro.addWorksheet(nombre);
  hoja.columns = columnas.map((c) => ({ header: c.header, key: c.key, width: c.width, style: c.clp ? { numFmt: CLP } : {} }));
  filas.forEach((f) => hoja.addRow(f));
  if (totales) hoja.addRow(totales).font = { bold: true };
  estiloEncabezado(hoja);
  return hoja;
}

/** Excel para el contador (o para uno mismo): resumen del IVA del mes, libro de ventas y de compras. */
export async function generarExcelLibros(empresa: EmpresaContable, mes: string): Promise<Buffer> {
  const c = await obtenerContabilidad(empresa, mes);
  const libro = new ExcelJS.Workbook();

  const resumen = libro.addWorksheet("Resumen IVA");
  resumen.columns = [{ width: 58 }, { width: 22 }];
  const filas: [string, string | number | null][] = [
    [`${NOMBRE_EMPRESA[empresa]} (RUT ${RUT_EMPRESA[empresa]})`, null],
    [`IVA estimado de ${mes}`, null],
    ["", null],
    ["IVA débito (ventas con factura o boleta)", c.iva.debito],
    ["IVA crédito (compras y gastos con factura)", c.iva.credito],
    [c.iva.remanenteManual ? "Remanente del mes anterior (anotado del F29)" : "Remanente del mes anterior (calculado por la app)", c.iva.remanenteAnterior],
    ["IVA a pagar", c.iva.ivaAPagar],
    ["IVA a favor que pasa al mes siguiente", c.iva.remanenteSiguiente],
    ["", null],
    ["VENTAS", null],
    ["Neto de las ventas con documento", c.ventas.neto],
    ["Total de las ventas con documento", c.ventas.total],
    ["Ventas sin documento (no llevan IVA ni van al libro)", c.ventas.sinDocumento.total],
    ["", null],
    ["COMPRAS", null],
    ["Neto de las compras con factura", c.compras.neto],
    ["Total de las compras con factura", c.compras.total],
    ["Compras y gastos sin factura (no dan crédito de IVA)", c.compras.sinFactura.total],
    ["", null],
    ["IVA mes a mes", null],
    ...c.historial.map((h) => [`  ${h.mes}: a pagar $${h.ivaAPagar.toLocaleString("es-CL")} · queda a favor $${h.remanenteSiguiente.toLocaleString("es-CL")}`, null] as [string, null]),
    ["", null],
    ["Este es un cálculo de apoyo, no el F29. No incluye el PPM, retenciones ni reajustes del remanente.", null],
  ];
  filas.forEach(([a, b]) => {
    const fila = resumen.addRow([a, b]);
    if (b === null && a !== "") fila.font = { bold: true };
    if (typeof b === "number") fila.getCell(2).numFmt = CLP;
  });
  resumen.getRow(1).font = { bold: true, size: 14 };

  agregarHoja(
    libro,
    "Libro de ventas",
    [
      { header: "Fecha", key: "fecha", width: 12 }, { header: "Documento", key: "tipo", width: 16 },
      { header: "Folio", key: "folio", width: 12 }, { header: "Cliente", key: "contraparte", width: 36 },
      { header: "RUT", key: "rut", width: 14 }, { header: "Neto", key: "neto", width: 14, clp: true },
      { header: "IVA", key: "iva", width: 14, clp: true }, { header: "Total", key: "total", width: 14, clp: true },
      { header: "Registros", key: "lineas", width: 10 }, { header: "Aviso", key: "aviso", width: 30 },
    ],
    c.ventas.filas.map((f) => ({ ...f, folio: f.folio ?? "", rut: f.rut ?? "", aviso: f.aviso ?? "" })),
    { contraparte: "TOTAL", neto: c.ventas.neto, iva: c.ventas.iva, total: c.ventas.total },
  );

  agregarHoja(
    libro,
    "Libro de compras",
    [
      { header: "Fecha", key: "fecha", width: 12 }, { header: "Origen", key: "origen", width: 16 },
      { header: "Folio", key: "folio", width: 12 }, { header: "Proveedor", key: "proveedor", width: 36 },
      { header: "RUT", key: "rut", width: 14 }, { header: "Neto", key: "neto", width: 14, clp: true },
      { header: "IVA", key: "iva", width: 14, clp: true }, { header: "Total", key: "total", width: 14, clp: true },
      { header: "Registros", key: "lineas", width: 10 }, { header: "Aviso", key: "aviso", width: 30 },
    ],
    c.compras.filas.map((f) => ({ ...f, folio: f.folio ?? "", rut: f.rut ?? "", aviso: f.aviso ?? "" })),
    { proveedor: "TOTAL", neto: c.compras.neto, iva: c.compras.iva, total: c.compras.total },
  );

  agregarHoja(
    libro,
    "Ventas sin documento",
    [
      { header: "Fecha", key: "fecha", width: 12 }, { header: "Cliente", key: "contraparte", width: 36 },
      { header: "Origen", key: "origen", width: 16 }, { header: "Total", key: "total", width: 14, clp: true },
    ],
    c.ventas.sinDocumento.filas,
    { contraparte: "TOTAL", total: c.ventas.sinDocumento.total },
  );

  agregarHoja(
    libro,
    "Compras sin factura",
    [
      { header: "Fecha", key: "fecha", width: 12 }, { header: "Proveedor", key: "proveedor", width: 36 },
      { header: "Origen", key: "origen", width: 16 }, { header: "Documento", key: "documento", width: 16 },
      { header: "Total", key: "total", width: 14, clp: true },
    ],
    c.compras.sinFactura.filas,
    { proveedor: "TOTAL", total: c.compras.sinFactura.total },
  );

  return Buffer.from(await libro.xlsx.writeBuffer());
}
