import { describe, expect, it } from "vitest";
import { cajaDeGasto, cajaDeMedioPago, movimientosDeFletes, redondear2, sumarSaldos, type FleteCobrado } from "./caja";

describe("cajaDeMedioPago", () => {
  it("transferencias, depósitos y Mercado Pago van al banco", () => {
    expect(cajaDeMedioPago("transferencia")).toBe("banco");
    expect(cajaDeMedioPago("deposito_cajavecina")).toBe("banco");
    expect(cajaDeMedioPago("mercadopago")).toBe("banco");
  });

  it("efectivo y 'otro' van a la caja de efectivo", () => {
    expect(cajaDeMedioPago("efectivo")).toBe("efectivo");
    expect(cajaDeMedioPago("otro")).toBe("efectivo");
  });
});

describe("cajaDeGasto", () => {
  it("solo la transferencia sale del banco", () => {
    expect(cajaDeGasto("transferencia")).toBe("banco");
    expect(cajaDeGasto("efectivo")).toBe("efectivo");
    expect(cajaDeGasto("otro")).toBe("efectivo");
  });
});

describe("sumarSaldos", () => {
  it("suma cada caja por separado y el total", () => {
    const saldos = sumarSaldos([
      { caja: "efectivo", monto: 100 },
      { caja: "banco", monto: 500 },
      { caja: "efectivo", monto: -30 },
      { caja: "banco", monto: -200 },
    ]);
    expect(saldos).toEqual({ efectivo: 70, banco: 300, total: 370 });
  });

  it("sin movimientos todo es cero", () => {
    expect(sumarSaldos([])).toEqual({ efectivo: 0, banco: 0, total: 0 });
  });
});

describe("redondear2", () => {
  it("deja dos decimales", () => {
    expect(redondear2(16841809.789999)).toBe(16841809.79);
  });
});

describe("movimientosDeFletes", () => {
  const flete = (p: Partial<FleteCobrado>): FleteCobrado => ({
    id: "f", fechaCobro: new Date("2026-12-02"), cliente: "Winyor", ruta: "Quillota → Valparaíso",
    totalFacturado: null, tarifaCobrada: 200000, ...p,
  });

  it("entra al banco lo facturado o, sin factura, la tarifa", () => {
    const [sinFactura, conFactura] = movimientosDeFletes([flete({}), flete({ id: "g", totalFacturado: 345100, tarifaCobrada: 290000 })]);
    expect(sinFactura).toMatchObject({ monto: 200000, caja: "banco", tipo: "cobro", descripcion: "Flete cobrado a Winyor (Quillota → Valparaíso)" });
    expect(conFactura.monto).toBe(345100);
  });

  it("cada abono entra a su caja y, al quedar cobrado, solo se suma el saldo", () => {
    const abonos = [{ id: "a", fecha: new Date("2026-12-11"), monto: 80000, medioPago: "efectivo" }];
    expect(movimientosDeFletes([flete({ tarifaCobrada: 100000, fechaCobro: null, abonos })])).toEqual([
      expect.objectContaining({ id: "a", monto: 80000, caja: "efectivo", descripcion: "Abono de flete de Winyor (Quillota → Valparaíso)" }),
    ]);
    const cobrado = movimientosDeFletes([flete({ tarifaCobrada: 100000, fechaCobro: new Date("2026-12-20"), abonos })]);
    expect(cobrado.map((m) => [m.monto, m.caja])).toEqual([[80000, "efectivo"], [20000, "banco"]]);
    expect(cobrado[1].descripcion).toBe("Saldo de flete de Winyor (Quillota → Valparaíso)");
  });

  it("no cuenta lo cobrado antes del arqueo del 01-12-2026 ni lo que no tiene monto o fecha", () => {
    expect(
      movimientosDeFletes([
        flete({ fechaCobro: new Date("2026-12-01") }),
        flete({ fechaCobro: null }),
        flete({ tarifaCobrada: null }),
      ]),
    ).toEqual([]);
  });
});
