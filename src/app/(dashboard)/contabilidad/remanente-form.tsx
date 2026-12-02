"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NumericInput } from "@/components/forms/numeric-input";

interface Props {
  empresa: "agricola" | "transporte";
  mes: string;
  /** Remanente con el que se calculó el mes. */
  remanenteAnterior: number;
  /** true si ese valor lo anotó una persona. */
  manual: boolean;
}

/** Deja anotar el IVA a favor que el F29 del mes anterior trae, para que el cálculo parta del número correcto. */
export function RemanenteForm({ empresa, mes, remanenteAnterior, manual }: Props) {
  const router = useRouter();
  const [monto, setMonto] = useState(manual ? String(remanenteAnterior) : "");
  const [guardando, setGuardando] = useState(false);

  async function enviar(valor: string) {
    setGuardando(true);
    try {
      const res = await fetch("/api/v1/contabilidad/remanente-iva", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empresa, mes, monto: valor }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "No se pudo guardar el remanente");
        return;
      }
      toast.success(valor === "" ? "Volvió al cálculo de la app" : "Remanente guardado");
      if (valor === "") setMonto("");
      router.refresh();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="remanente">IVA a favor que trae el F29 del mes anterior</Label>
      <p className="text-sm text-muted-foreground">
        Si el contador te dijo que arrastras un remanente de crédito fiscal, anótalo aquí. Si lo dejas vacío, la app usa el que
        ella misma calcula ({manual ? "ahora hay uno anotado" : "ahora usa el calculado"}).
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <NumericInput id="remanente" className="w-40" value={monto} onChange={(e) => setMonto(e.target.value)} />
        <Button type="button" size="sm" disabled={guardando || monto === ""} onClick={() => enviar(monto)}>
          Guardar
        </Button>
        {manual && (
          <Button type="button" variant="ghost" size="sm" disabled={guardando} onClick={() => enviar("")}>
            Quitar lo anotado
          </Button>
        )}
      </div>
    </div>
  );
}
