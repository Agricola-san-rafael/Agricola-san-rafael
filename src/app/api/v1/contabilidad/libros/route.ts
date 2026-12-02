export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { requireSession, requireRole } from "@/lib/auth";
import { handleApiError } from "@/modules/shared/http";
import { ValidationError } from "@/modules/shared/errors";
import { mesValido } from "@/modules/reportes/cierre-mensual";
import { generarExcelLibros } from "@/modules/contabilidad/excel";

/** Excel con el IVA del mes y los libros de ventas y compras de una empresa. Solo admin. */
export async function GET(request: Request) {
  try {
    const session = await requireSession();
    requireRole(session, ["admin"]);
    const params = new URL(request.url).searchParams;
    const mes = params.get("mes") ?? undefined;
    const empresa = params.get("empresa");
    if (!mesValido(mes)) throw new ValidationError("El mes debe tener el formato AAAA-MM");
    if (empresa !== "agricola" && empresa !== "transporte") throw new ValidationError("Elige la empresa");

    const excel = await generarExcelLibros(empresa, mes);
    return new NextResponse(new Uint8Array(excel), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="libros-${empresa}-${mes}.xlsx"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
