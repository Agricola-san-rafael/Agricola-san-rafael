import { separarIva } from "@/modules/contabilidad/iva";

/**
 * IVA (crédito fiscal) que se guarda para un gasto: solo la factura lo da. Si no se informa, se toma el 19%
 * incluido en el monto.
 */
export function calcularIvaGasto(
  tipoDocumento: "factura" | "boleta" | "sin_documento",
  monto: number,
  ivaInformado?: number,
): number | null {
  if (tipoDocumento !== "factura") return null;
  if (ivaInformado !== undefined) return Math.min(Math.round(ivaInformado), Math.round(monto));
  return separarIva(monto).iva;
}
