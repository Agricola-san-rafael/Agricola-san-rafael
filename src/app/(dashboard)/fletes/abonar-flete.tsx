"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { todayLocalISODate } from "@/modules/shared/dates";
import { MEDIOS_PAGO, type MedioPagoValor } from "@/modules/shared/medios-pago";

/** Anota un pago parcial de un viaje; "saldo" es lo que todavía se debe. */
export function AbonarFlete({ id, saldo }: { id: string; saldo: number }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [monto, setMonto] = useState("");
  const [fecha, setFecha] = useState(todayLocalISODate());
  const [medioPago, setMedioPago] = useState<MedioPagoValor>("transferencia");
  const [enviando, setEnviando] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    try {
      const res = await fetch(`/api/v1/fletes/${id}/abonos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fecha, monto: Number(monto), medioPago }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        toast.error(data?.error ?? "No se pudo anotar el abono");
        return;
      }
      toast.success("Abono anotado");
      setAbierto(false);
      setMonto("");
      router.refresh();
    } finally {
      setEnviando(false);
    }
  }

  if (!abierto) {
    return (
      <Button size="sm" variant="ghost" onClick={() => setAbierto(true)}>
        Abonar
      </Button>
    );
  }

  return (
    <form onSubmit={guardar} className="flex flex-wrap items-center justify-end gap-2">
      <Input
        type="number"
        inputMode="numeric"
        min={1}
        max={saldo}
        step="any"
        required
        placeholder="Monto"
        aria-label="Monto del abono"
        className="w-28"
        value={monto}
        onChange={(e) => setMonto(e.target.value)}
      />
      <Input type="date" required aria-label="Fecha del abono" className="w-36" value={fecha} onChange={(e) => setFecha(e.target.value)} />
      <select
        aria-label="Medio de pago"
        className="h-8 rounded-md border bg-background px-2 text-sm"
        value={medioPago}
        onChange={(e) => setMedioPago(e.target.value as MedioPagoValor)}
      >
        {MEDIOS_PAGO.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </select>
      <Button size="sm" type="submit" disabled={enviando}>
        Anotar
      </Button>
      <Button size="sm" type="button" variant="ghost" onClick={() => setAbierto(false)}>
        Cancelar
      </Button>
    </form>
  );
}
