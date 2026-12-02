import { describe, expect, it } from "vitest";
import { calcularIvaGasto } from "./documento";

describe("calcularIvaGasto", () => {
  it("la factura toma el 19% incluido en el monto", () => {
    expect(calcularIvaGasto("factura", 119000)).toBe(19000);
  });

  it("respeta el IVA que informa quien carga la factura", () => {
    expect(calcularIvaGasto("factura", 100000, 12000)).toBe(12000);
  });

  it("la boleta y lo que no tiene documento no dan crédito fiscal", () => {
    expect(calcularIvaGasto("boleta", 119000)).toBeNull();
    expect(calcularIvaGasto("sin_documento", 119000)).toBeNull();
  });
});
