/**
 * Descripción con la que se anota una factura de petróleo que ya se repartió entre los viajes. Cuenta para el
 * IVA (libro de compras) y para la caja, pero no se resta otra vez en la utilidad: ya está en el costo de cada viaje.
 */
export const PREFIJO_PETROLEO_REPARTIDO = "Petróleo repartido en viajes";

export function costoYaEstaEnViajes(gasto: { descripcion: string | null }): boolean {
  return gasto.descripcion?.startsWith(PREFIJO_PETROLEO_REPARTIDO) ?? false;
}
