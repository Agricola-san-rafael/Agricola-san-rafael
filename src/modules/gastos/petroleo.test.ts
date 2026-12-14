import { describe, expect, it } from "vitest";
import { costoYaEstaEnViajes, PREFIJO_PETROLEO_REPARTIDO } from "./petroleo";

describe("costoYaEstaEnViajes", () => {
  it("reconoce la factura de petróleo que ya se repartió entre los viajes", () => {
    expect(costoYaEstaEnViajes({ descripcion: `${PREFIJO_PETROLEO_REPARTIDO}: factura Copec 1` })).toBe(true);
  });

  it("los demás gastos se siguen restando", () => {
    expect(costoYaEstaEnViajes({ descripcion: "Combustible camioneta" })).toBe(false);
    expect(costoYaEstaEnViajes({ descripcion: null })).toBe(false);
  });
});
