import { describe, expect, it } from "vitest";
import { calcularIvaPorMes, mesesEntre, separarIva } from "./iva";
import { armarLibroCompras, armarLibroVentas, resumirPorMes, type CompraParaLibro, type VentaParaLibro } from "./libros";

const venta = (p: Partial<VentaParaLibro>): VentaParaLibro => ({
  id: "v", fecha: "2026-12-01", contraparteId: "c1", contraparte: "Cliente", rut: "11.111.111-1",
  tipoDocumento: "factura", nDocumento: "100", total: 11900, ...p,
});

const compra = (p: Partial<CompraParaLibro>): CompraParaLibro => ({
  id: "c", fecha: "2026-12-01", origen: "Compra de fruta", proveedorId: "p1", proveedor: "Proveedor", rut: "22.222.222-2",
  tipoDocumento: "factura", nDocumento: "500", total: 11900, neto: 10000, iva: 1900, conIva: true, ...p,
});

describe("separarIva", () => {
  it("separa el IVA de las facturas reales de diciembre", () => {
    expect(separarIva(115500)).toEqual({ neto: 97059, iva: 18441 });
    expect(separarIva(84000)).toEqual({ neto: 70588, iva: 13412 });
    expect(separarIva(297500)).toEqual({ neto: 250000, iva: 47500 });
  });
});

describe("mesesEntre", () => {
  it("cruza el cambio de año", () => {
    expect(mesesEntre("2026-11", "2027-02")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});

describe("armarLibroVentas", () => {
  it("junta las líneas de una misma factura en un solo documento", () => {
    const libro = armarLibroVentas([
      venta({ id: "a", nDocumento: "429", total: 712096 }),
      venta({ id: "b", nDocumento: "429", total: 371756 }),
    ]);
    expect(libro.filas).toHaveLength(1);
    expect(libro.filas[0]).toMatchObject({ folio: "429", neto: 910800, iva: 173052, total: 1083852, lineas: 2 });
  });

  it("resume las boletas por día y las facturas van aparte", () => {
    const libro = armarLibroVentas([
      venta({ id: "a", tipoDocumento: "boleta", nDocumento: null, total: 11900 }),
      venta({ id: "b", tipoDocumento: "boleta", nDocumento: null, total: 23800 }),
      venta({ id: "c", tipoDocumento: "boleta", nDocumento: null, fecha: "2026-12-02", total: 11900 }),
      venta({ id: "d", nDocumento: "431", total: 84000 }),
    ]);
    const boletas = libro.filas.filter((f) => f.tipo === "Boletas del día");
    expect(boletas).toHaveLength(2);
    expect(boletas[0]).toMatchObject({ fecha: "2026-12-01", total: 35700, neto: 30000, iva: 5700, lineas: 2 });
    expect(libro.iva).toBe(5700 + 1900 + 13412);
  });

  it("avisa cuando a la factura le falta el número", () => {
    const libro = armarLibroVentas([venta({ nDocumento: null })]);
    expect(libro.filas[0].aviso).toBe("Falta el número de factura");
  });

  it("lo que no tiene documento no lleva IVA ni entra al libro", () => {
    const libro = armarLibroVentas([venta({ tipoDocumento: "sin_documento", nDocumento: null, total: 50000 })]);
    expect(libro.filas).toHaveLength(0);
    expect(libro.iva).toBe(0);
    expect(libro.sinDocumento).toMatchObject({ cantidad: 1, total: 50000 });
  });
});

describe("armarLibroCompras", () => {
  it("suma el IVA desglosado de varias líneas de una misma factura", () => {
    const libro = armarLibroCompras([
      compra({ id: "a", total: 1190, neto: 1000, iva: 190 }),
      compra({ id: "b", total: 2380, neto: 2000, iva: 380 }),
    ]);
    expect(libro.filas).toHaveLength(1);
    expect(libro.filas[0]).toMatchObject({ neto: 3000, iva: 570, total: 3570, lineas: 2 });
  });

  it("calcula el IVA cuando el proveedor lo cobra y el documento no viene desglosado", () => {
    const libro = armarLibroCompras([compra({ neto: null, iva: null, total: 11900 })]);
    expect(libro.filas[0]).toMatchObject({ neto: 10000, iva: 1900 });
  });

  it("un proveedor que no cobra IVA no da crédito", () => {
    const libro = armarLibroCompras([compra({ neto: null, iva: null, conIva: false, total: 5000 })]);
    expect(libro.filas[0]).toMatchObject({ neto: 5000, iva: 0, aviso: "El proveedor no cobra IVA" });
  });

  it("boletas y gastos sin documento no dan crédito y quedan aparte", () => {
    const libro = armarLibroCompras([
      compra({ id: "a", origen: "Gasto", tipoDocumento: "boleta", nDocumento: "9", neto: null, iva: null, total: 20000 }),
      compra({ id: "b", origen: "Gasto", tipoDocumento: "sin_documento", nDocumento: null, neto: null, iva: null, total: 30000 }),
    ]);
    expect(libro.filas).toHaveLength(0);
    expect(libro.iva).toBe(0);
    expect(libro.sinFactura).toMatchObject({ cantidad: 2, total: 50000 });
  });

  it("dos facturas sin número del mismo proveedor no se mezclan", () => {
    const libro = armarLibroCompras([compra({ id: "a", nDocumento: null }), compra({ id: "b", nDocumento: null })]);
    expect(libro.filas).toHaveLength(2);
    expect(libro.filas[0].aviso).toBe("Falta el número de factura");
  });
});

describe("resumirPorMes", () => {
  it("cuenta y suma por mes, del más reciente al más antiguo", () => {
    const resumen = resumirPorMes([
      { fecha: "2026-10-05", total: 1000 },
      { fecha: "2026-11-02", total: 2000 },
      { fecha: "2026-11-30", total: 500 },
    ]);
    expect(resumen).toEqual([
      { mes: "2026-11", cantidad: 2, total: 2500 },
      { mes: "2026-10", cantidad: 1, total: 1000 },
    ]);
  });
});

describe("calcularIvaPorMes", () => {
  it("el IVA a favor de un mes se arrastra al siguiente", () => {
    const [oct, nov, dic] = calcularIvaPorMes(
      [
        { mes: "2026-10", debito: 1000, credito: 3000 },
        { mes: "2026-11", debito: 2500, credito: 500 },
        { mes: "2026-12", debito: 4000, credito: 1000 },
      ],
      {},
    );
    expect(oct).toMatchObject({ ivaAPagar: 0, remanenteSiguiente: 2000 });
    expect(nov).toMatchObject({ remanenteAnterior: 2000, ivaAPagar: 0, remanenteSiguiente: 0 });
    expect(dic).toMatchObject({ remanenteAnterior: 0, ivaAPagar: 3000 });
  });

  it("respeta el remanente que viene del F29 aunque la app calcule otro", () => {
    const [oct, nov] = calcularIvaPorMes(
      [
        { mes: "2026-10", debito: 1000, credito: 3000 },
        { mes: "2026-11", debito: 2500, credito: 500 },
      ],
      { "2026-11": 1500 },
    );
    expect(oct.remanenteSiguiente).toBe(2000);
    expect(nov).toMatchObject({ remanenteAnterior: 1500, remanenteManual: true, ivaAPagar: 500 });
  });
});
