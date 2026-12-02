"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumericInput } from "@/components/forms/numeric-input";
import { SelectField } from "@/components/forms/select-field";
import { formatCLP } from "@/modules/shared/money";

type Tipo = "factura" | "boleta" | "sin_documento";

interface Props {
  gastoId: string;
  tipoDocumento: Tipo;
  nDocumento: string | null;
  rutEmisor: string | null;
  iva: number | null;
}

const ETIQUETA: Record<Tipo, string> = { factura: "Factura", boleta: "Boleta", sin_documento: "Sin documento" };

/** Muestra el documento de un gasto y deja anotarlo o corregirlo (la factura es la que da crédito de IVA). */
export function DocumentoGasto({ gastoId, tipoDocumento, nDocumento, rutEmisor, iva }: Props) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [tipo, setTipo] = useState<Tipo>(tipoDocumento);
  const [numero, setNumero] = useState(nDocumento ?? "");
  const [rut, setRut] = useState(rutEmisor ?? "");
  const [ivaTexto, setIvaTexto] = useState(iva !== null ? String(iva) : "");

  async function guardar() {
    setGuardando(true);
    try {
      const res = await fetch(`/api/v1/gastos/${gastoId}/documento`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipoDocumento: tipo, nDocumento: numero, rutEmisor: rut, iva: ivaTexto }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "No se pudo guardar el documento");
        return;
      }
      toast.success("Documento guardado");
      setEditando(false);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  }

  if (!editando) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-sm">
          {ETIQUETA[tipoDocumento]}
          {nDocumento ? ` ${nDocumento}` : ""}
          {tipoDocumento === "factura" && iva !== null ? ` · IVA ${formatCLP(iva)}` : ""}
        </span>
        <Button type="button" variant="outline" size="sm" onClick={() => setEditando(true)}>
          {tipoDocumento === "sin_documento" ? "Anotar" : "Editar"}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-w-60 flex-col gap-2">
      <SelectField
        value={tipo}
        onValueChange={(v) => setTipo((v ?? "sin_documento") as Tipo)}
        options={[
          { value: "sin_documento", label: "Sin documento" },
          { value: "boleta", label: "Boleta" },
          { value: "factura", label: "Factura" },
        ]}
      />
      {tipo !== "sin_documento" && <Input placeholder="N° del documento" value={numero} onChange={(e) => setNumero(e.target.value)} />}
      {tipo === "factura" && (
        <>
          <Input placeholder="RUT de quien la emitió" value={rut} onChange={(e) => setRut(e.target.value)} />
          <NumericInput placeholder="IVA (vacío = 19% del monto)" value={ivaTexto} onChange={(e) => setIvaTexto(e.target.value)} />
        </>
      )}
      <div className="flex gap-2">
        <Button type="button" size="sm" disabled={guardando} onClick={guardar}>
          {guardando ? "Guardando..." : "Guardar"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setEditando(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
