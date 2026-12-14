export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { handleApiError } from "@/modules/shared/http";
import { cobroSchema } from "@/modules/cobros/schema";
import { abonarFlete } from "@/modules/fletes/service";

const bodySchema = cobroSchema.pick({ fecha: true, monto: true, medioPago: true });

export async function POST(request: Request, ctx: RouteContext<"/api/v1/fletes/[id]/abonos">) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    const body = bodySchema.parse(await request.json());
    return NextResponse.json(await abonarFlete(id, body, session.userId), { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
