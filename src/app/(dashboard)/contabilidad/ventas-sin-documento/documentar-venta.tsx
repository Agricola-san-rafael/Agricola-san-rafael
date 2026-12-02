"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/forms/select-field";

type Tipo = "boleta" | "factura" | "sin_documento";

/** Anota el documento (boleta o factura) de una venta que quedó sin documento. */
export function DocumentarVenta({ ventaId }: { ventaId: string }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<Tipo>("sin_documento");
  const [numero, setNumero] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function guardar(tipoAGuardar: Tipo, numeroAGuardar: string) {
    if (tipoAGuardar === "sin_documento") {
      toast.error("Elige boleta o factura");
      return;
    }
    if (tipoAGuardar === "factura" && !numeroAGuardar.trim()) {
      toast.error("Escribe el número de la factura");
      return;
    }
    setGuardando(true);
    try {
      const res = await fetch(`/api/v1/ventas/${ventaId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipoDocumento: tipoAGuardar, nDocumento: numeroAGuardar.trim() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "No se pudo guardar el documento");
        return;
      }
      toast.success(tipoAGuardar === "boleta" ? "Anotada como boleta" : "Anotada como factura");
      router.refresh();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" disabled={guardando} onClick={() => guardar("boleta", "")}>
        Es boleta
      </Button>
      <span className="text-sm text-muted-foreground">o</span>
      <div className="w-32">
        <SelectField
          value={tipo}
          onValueChange={(v) => setTipo((v ?? "sin_documento") as Tipo)}
          options={[
            { value: "sin_documento", label: "Sin documento" },
            { value: "boleta", label: "Boleta" },
            { value: "factura", label: "Factura" },
          ]}
        />
      </div>
      {tipo !== "sin_documento" && (
        <Input
          className="w-28"
          placeholder={tipo === "factura" ? "N° factura" : "N° (opcional)"}
          value={numero}
          onChange={(e) => setNumero(e.target.value)}
        />
      )}
      {tipo !== "sin_documento" && (
        <Button type="button" variant="outline" size="sm" disabled={guardando} onClick={() => guardar(tipo, numero)}>
          Guardar
        </Button>
      )}
    </div>
  );
}
