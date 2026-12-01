import { z } from "zod";

const numeroPositivo = z.preprocess(
  (val) => (val === "" || val === undefined || val === null ? undefined : Number(val)),
  z.number().positive()
);

export const ventaSchema = z.object({
  fecha: z.string().min(1, "La fecha es obligatoria"),
  clienteId: z.string().uuid("Selecciona un cliente"),
  loteId: z.string().uuid("Selecciona un lote"),
  kilos: numeroPositivo,
  precioKg: numeroPositivo,
  formaPago: z.enum(["contado", "credito"]),
  estadoPago: z.enum(["pagado", "pendiente", "parcial"]),
  /** Con qué se pagó, cuando la venta se registra como pagada: define si la plata entra a la caja de efectivo o a la del banco. */
  medioPago: z.enum(["efectivo", "transferencia", "deposito_cajavecina", "mercadopago", "otro"]).optional(),
  tipoDocumento: z.enum(["boleta", "factura", "sin_documento"]),
  nDocumento: z.string().optional(),
  observaciones: z.string().optional(),
  forzarVenta: z.boolean().optional(),
});

export type VentaInput = z.infer<typeof ventaSchema>;

const numeroPositivoOpcional = z.preprocess(
  (val) => (val === "" || val === undefined || val === null ? undefined : Number(val)),
  z.number().positive().optional()
);

export const ventaCorreccionSchema = z.object({
  fecha: z.string().min(1).optional(),
  kilos: numeroPositivoOpcional,
  precioKg: numeroPositivoOpcional,
  tipoDocumento: z.enum(["boleta", "factura", "sin_documento"]).optional(),
  nDocumento: z.string().optional(),
  observaciones: z.string().optional(),
});

export type VentaCorreccionInput = z.infer<typeof ventaCorreccionSchema>;

/** Cargo a un cliente que no es venta de fruta (despacho, flete, otro): suma a lo que debe. */
export const cargoClienteSchema = z.object({
  fecha: z.string().min(1, "La fecha es obligatoria"),
  monto: numeroPositivo,
  concepto: z.string().trim().min(1, "Escribe el concepto").max(80),
});

export type CargoClienteInput = z.infer<typeof cargoClienteSchema>;
