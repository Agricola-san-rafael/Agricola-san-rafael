import { describe, expect, it } from "vitest";
import { montoFlete, saldoFlete, totalAbonado } from "./abonos";

describe("abonos de fletes", () => {
  it("el monto es lo facturado o, sin factura, la tarifa", () => {
    expect(montoFlete({ totalFacturado: null, tarifaCobrada: "100000" })).toBe(100000);
    expect(montoFlete({ totalFacturado: "297500", tarifaCobrada: "250000" })).toBe(297500);
    expect(montoFlete({ totalFacturado: null, tarifaCobrada: null })).toBe(0);
  });

  it("el saldo descuenta los abonos y nunca queda negativo", () => {
    const flete = { totalFacturado: null, tarifaCobrada: 100000 };
    expect(saldoFlete({ ...flete, abonos: [] })).toBe(100000);
    expect(saldoFlete({ ...flete, abonos: [{ monto: "80000" }] })).toBe(20000);
    expect(saldoFlete({ ...flete, abonos: [{ monto: 80000 }, { monto: 30000 }] })).toBe(0);
    expect(totalAbonado([{ monto: "80000" }, { monto: 20000 }])).toBe(100000);
  });
});
