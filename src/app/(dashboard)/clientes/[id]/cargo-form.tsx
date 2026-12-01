"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumericInput } from "@/components/forms/numeric-input";
import { todayLocalISODate } from "@/modules/shared/dates";
import { cargoClienteSchema } from "@/modules/ventas/schema";

type FormInput = z.input<typeof cargoClienteSchema>;
type FormOutput = z.output<typeof cargoClienteSchema>;

/** Sección de la ficha del cliente para anotar un cargo que no es fruta (despacho, flete). */
export function CargoSeccion({ clienteId }: { clienteId: string }) {
  return (
    <div>
      <h2 className="mb-1 text-lg font-medium">Anotar cargo (despacho o flete)</h2>
      <p className="mb-2 text-sm text-muted-foreground">
        Suma a lo que debe el cliente, pero no cuenta como venta de fruta ni en la utilidad.
      </p>
      <CargoForm clienteId={clienteId} />
    </div>
  );
}

function CargoForm({ clienteId }: { clienteId: string }) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(cargoClienteSchema),
    defaultValues: { fecha: todayLocalISODate(), concepto: "Despacho" },
  });

  async function onSubmit(values: FormOutput) {
    const res = await fetch(`/api/v1/clientes/${clienteId}/cargos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error ?? "No se pudo anotar el cargo");
      return;
    }
    toast.success("Cargo anotado");
    reset({ fecha: todayLocalISODate(), concepto: "Despacho" });
    router.refresh();
  }

  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={handleSubmit(onSubmit)}>
      <div className="flex flex-col gap-1">
        <Label htmlFor="fecha-cargo">Fecha</Label>
        <Input id="fecha-cargo" type="date" className="w-40" {...register("fecha")} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="monto-cargo">Monto</Label>
        <NumericInput id="monto-cargo" className="w-32" {...register("monto")} />
        {errors.monto && <p className="text-sm text-destructive">{errors.monto.message}</p>}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="concepto-cargo">Concepto</Label>
        <Input id="concepto-cargo" className="w-48" {...register("concepto")} />
        {errors.concepto && <p className="text-sm text-destructive">{errors.concepto.message}</p>}
      </div>
      <Button type="submit" variant="outline" disabled={isSubmitting}>
        Anotar cargo
      </Button>
    </form>
  );
}
