export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, requireRole } from "@/lib/auth";
import { handleApiError } from "@/modules/shared/http";
import { guardarRemanenteIva } from "@/modules/contabilidad/service";

const schema = z.object({
  empresa: z.enum(["agricola", "transporte"]),
  mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "El mes debe tener el formato AAAA-MM"),
  /** Vacío borra lo anotado y vuelve al cálculo de la app. */
  monto: z.preprocess(
    (val) => (val === "" || val === undefined || val === null ? null : Number(val)),
    z.number().min(0).nullable(),
  ),
  nota: z.string().trim().optional(),
});

/** Anota el IVA a favor que el F29 trae del mes anterior. Solo admin. */
export async function PUT(request: Request) {
  try {
    const session = await requireSession();
    requireRole(session, ["admin"]);
    const body = schema.parse(await request.json());
    const fila = await guardarRemanenteIva(body, session.userId);
    return NextResponse.json(fila ?? { borrado: true });
  } catch (error) {
    return handleApiError(error);
  }
}
