export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { handleApiError } from "@/modules/shared/http";
import { documentoGastoSchema } from "@/modules/gastos/schema";
import { actualizarDocumentoGasto } from "@/modules/gastos/service";

/** Anota el documento (factura, boleta o ninguno) de un gasto ya registrado. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const body = documentoGastoSchema.parse(await request.json());
    const gasto = await actualizarDocumentoGasto(id, body, session.userId);
    return NextResponse.json(gasto);
  } catch (error) {
    return handleApiError(error);
  }
}
