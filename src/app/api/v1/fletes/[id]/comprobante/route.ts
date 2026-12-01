export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth";
import { handleApiError } from "@/modules/shared/http";
import { adjuntarComprobanteFlete } from "@/modules/fletes/service";

const bodySchema = z.object({ comprobanteUrl: z.string().min(1, "Falta el comprobante") });

/** Adjunta la foto del comprobante de pago a un flete ya registrado. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const { comprobanteUrl } = bodySchema.parse(await request.json());
    return NextResponse.json(await adjuntarComprobanteFlete(id, comprobanteUrl, session.userId));
  } catch (error) {
    return handleApiError(error);
  }
}
