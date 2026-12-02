import { z } from "zod";

const numeroPositivo = z.preprocess(
  (val) => (val === "" || val === undefined || val === null ? undefined : Number(val)),
  z.number().positive()
);

const numeroOpcional = z.preprocess(
  (val) => (val === "" || val === undefined || val === null ? undefined : Number(val)),
  z.number().min(0).optional()
);

const textoOpcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

/** Documento que respalda un gasto. Solo la factura da crédito fiscal (IVA). */
export const documentoGastoSchema = z.object({
  tipoDocumento: z.enum(["factura", "boleta", "sin_documento"]).default("sin_documento"),
  nDocumento: textoOpcional,
  rutEmisor: textoOpcional,
  /** IVA de la factura; si se deja vacío se calcula como el 19% incluido en el monto. */
  iva: numeroOpcional,
});

export type DocumentoGastoInput = z.infer<typeof documentoGastoSchema>;

export const gastoSchema = z
  .object({
    fecha: z.string().min(1, "La fecha es obligatoria"),
    categoria: z.enum(["combustible", "flete", "mano_obra", "embalaje", "servicios", "otro"]),
    descripcion: z.string().optional(),
    pagadoA: z.string().optional(),
    monto: numeroPositivo,
    formaPago: z.enum(["efectivo", "transferencia", "otro"]),
    estadoPago: z.enum(["pagado", "pendiente"]),
    empresa: z.enum(["agricola", "transporte"]).default("agricola"),
    comprobanteUrl: z.string().optional(),
  })
  .extend(documentoGastoSchema.shape)
  .superRefine((g, ctx) => {
    if (g.iva !== undefined && g.iva > g.monto) {
      ctx.addIssue({ code: "custom", path: ["iva"], message: "El IVA no puede ser mayor al monto" });
    }
  });

export type GastoInput = z.infer<typeof gastoSchema>;
