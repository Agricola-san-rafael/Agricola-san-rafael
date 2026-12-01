export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { requireSession, requireRole } from "@/lib/auth";
import { handleApiError } from "@/modules/shared/http";
import { cargoClienteSchema } from "@/modules/ventas/schema";
import { crearCargoCliente } from "@/modules/ventas/cargos";

/** Anota un cargo que no es fruta (despacho, flete) a la cuenta de un cliente. Solo admin. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    requireRole(session, ["admin"]);
    const { id } = await params;
    const body = cargoClienteSchema.parse(await request.json());
    const venta = await crearCargoCliente(id, body, session.userId);
    return NextResponse.json(venta, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
