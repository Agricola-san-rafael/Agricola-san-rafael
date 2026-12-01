"use client";

import { ComprobanteAdjunto } from "@/components/comprobante-adjunto";

/** Muestra el comprobante de un cobro o deja adjuntarlo si se registró sin foto. */
export function ComprobanteCobro({ cobroId, comprobanteUrl }: { cobroId: string; comprobanteUrl: string | null }) {
  return (
    <ComprobanteAdjunto
      endpoint={`/api/v1/cobros/${cobroId}/comprobante`}
      carpeta="cobros"
      comprobanteUrl={comprobanteUrl}
    />
  );
}
