import { describe, expect, it } from "vitest";
import { textoCargo } from "./cargos";

describe("textoCargo", () => {
  it("dice qué se cobró, a quién, cuándo y cuánto, y que no es venta de fruta", () => {
    const texto = textoCargo("Despacho", "Macarena Gepp", "2026-11-23", 20000);
    expect(texto).toContain("Despacho cobrado a Macarena Gepp el 23-11-2026");
    expect(texto).toContain("20.000");
    expect(texto).toContain("No es venta de fruta");
  });
});
