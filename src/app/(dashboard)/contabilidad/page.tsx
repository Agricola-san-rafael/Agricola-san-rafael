import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { mesValido } from "@/modules/reportes/cierre-mensual";
import { obtenerContabilidad, NOMBRE_EMPRESA, type EmpresaContable } from "@/modules/contabilidad/service";
import { formatCLP } from "@/modules/shared/money";
import { cn } from "@/lib/utils";
import { RemanenteForm } from "./remanente-form";

const NOMBRES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function ultimosMeses(cantidad: number): string[] {
  const hoy = new Date();
  return Array.from({ length: cantidad }, (_, i) => {
    const d = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

const etiqueta = (mes: string) => `${NOMBRES[Number(mes.slice(5)) - 1]} ${mes.slice(0, 4)}`;
const fechaCL = (iso: string) => `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`;

export default async function ContabilidadPage({ searchParams }: { searchParams: Promise<{ empresa?: string; mes?: string }> }) {
  const session = await getSession();
  if (session?.rol !== "admin") redirect("/dashboard");

  const { empresa: empresaParam, mes: mesParam } = await searchParams;
  const empresa: EmpresaContable = empresaParam === "transporte" ? "transporte" : "agricola";
  const meses = ultimosMeses(6);
  const mes = mesValido(mesParam) ? mesParam : meses[1] ?? meses[0];
  const c = await obtenerContabilidad(empresa, mes);

  const ventasSinNumero = c.ventas.filas.filter((f) => f.aviso).length;
  const comprasSinNumero = c.compras.filas.filter((f) => f.aviso === "Falta el número de factura").length;
  const enlace = (e: EmpresaContable, m: string) => `/contabilidad?empresa=${e}&mes=${m}`;

  const tarjetas: [string, string, string?][] = [
    ["IVA de las ventas (débito)", formatCLP(c.iva.debito)],
    ["IVA de las compras (crédito)", formatCLP(c.iva.credito)],
    ["IVA a favor del mes anterior", formatCLP(c.iva.remanenteAnterior), c.iva.remanenteManual ? "anotado del F29" : undefined],
    c.iva.ivaAPagar > 0
      ? ["IVA a pagar", formatCLP(c.iva.ivaAPagar)]
      : ["IVA que queda a favor", formatCLP(c.iva.remanenteSiguiente), "pasa al mes siguiente"],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Contabilidad</h1>
        <p className="text-muted-foreground">
          Libros de ventas y compras de {NOMBRE_EMPRESA[empresa]} y el IVA del mes, listos para el F29.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 border-b pb-2">
        {(["agricola", "transporte"] as const).map((e) => (
          <Link
            key={e}
            href={enlace(e, mes)}
            className={cn("rounded-md px-3 py-1.5 text-sm", e === empresa ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/50")}
          >
            {NOMBRE_EMPRESA[e]}
          </Link>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {meses.map((m) => (
          <Link key={m} href={enlace(empresa, m)} className={buttonVariants({ size: "sm", variant: m === mes ? "default" : "outline" })}>
            {etiqueta(m)}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {tarjetas.map(([titulo, valor, nota]) => (
          <Card key={titulo}>
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground">{titulo}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold">{valor}</p>
              {nota && <p className="text-xs text-muted-foreground">{nota}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        Es un cálculo de apoyo, no el F29: no incluye el PPM, las retenciones ni el reajuste del remanente.
      </p>

      <RemanenteForm empresa={empresa} mes={mes} remanenteAnterior={c.iva.remanenteAnterior} manual={c.iva.remanenteManual} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Para completar</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 text-sm">
          <p>
            Ventas con factura sin número: <strong>{ventasSinNumero}</strong>
            {ventasSinNumero > 0 && " (aparecen en el libro con un aviso)"}
          </p>
          <p>
            Compras y gastos con factura sin número: <strong>{comprasSinNumero}</strong>
          </p>
          <p>
            Ventas sin documento: <strong>{c.ventas.sinDocumento.cantidad}</strong> por {formatCLP(c.ventas.sinDocumento.total)}. No llevan IVA ni
            van al libro.{" "}
            {empresa === "agricola" && c.ventas.sinDocumento.cantidad > 0 && (
              <Link href={`/contabilidad/ventas-sin-documento?mes=${mes}`} className="text-primary hover:underline">
                Revisarlas una por una
              </Link>
            )}
          </p>
          <p>
            Compras y gastos sin factura: <strong>{c.compras.sinFactura.cantidad}</strong> por {formatCLP(c.compras.sinFactura.total)}. No dan
            crédito de IVA (los sueldos, cuotas y comisiones del banco normalmente no llevan factura).
          </p>
        </CardContent>
      </Card>

      <a href={`/api/v1/contabilidad/libros?empresa=${empresa}&mes=${mes}`} className={buttonVariants({ className: "w-fit" })}>
        Descargar Excel de {etiqueta(mes)}
      </a>

      <div>
        <h2 className="mb-2 text-lg font-medium">Libro de ventas de {etiqueta(mes)}</h2>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Documento</TableHead>
                <TableHead>Folio</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead className="text-right">Neto</TableHead>
                <TableHead className="text-right">IVA</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {c.ventas.filas.map((f, i) => (
                <TableRow key={`${f.fecha}-${f.folio}-${i}`}>
                  <TableCell>{fechaCL(f.fecha)}</TableCell>
                  <TableCell>{f.tipo}</TableCell>
                  <TableCell>{f.folio ?? (f.aviso ? <Badge variant="destructive">sin número</Badge> : "—")}</TableCell>
                  <TableCell>{f.contraparte}</TableCell>
                  <TableCell className="text-right">{formatCLP(f.neto)}</TableCell>
                  <TableCell className="text-right">{formatCLP(f.iva)}</TableCell>
                  <TableCell className="text-right">{formatCLP(f.total)}</TableCell>
                </TableRow>
              ))}
              {c.ventas.filas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground">
                    Sin ventas con documento este mes.
                  </TableCell>
                </TableRow>
              )}
              {c.ventas.filas.length > 0 && (
                <TableRow className="font-semibold">
                  <TableCell colSpan={4}>Total</TableCell>
                  <TableCell className="text-right">{formatCLP(c.ventas.neto)}</TableCell>
                  <TableCell className="text-right">{formatCLP(c.ventas.iva)}</TableCell>
                  <TableCell className="text-right">{formatCLP(c.ventas.total)}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div>
        <h2 className="mb-2 text-lg font-medium">Libro de compras de {etiqueta(mes)}</h2>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Origen</TableHead>
                <TableHead>Folio</TableHead>
                <TableHead>Proveedor</TableHead>
                <TableHead className="text-right">Neto</TableHead>
                <TableHead className="text-right">IVA</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {c.compras.filas.map((f, i) => (
                <TableRow key={`${f.fecha}-${f.folio}-${i}`}>
                  <TableCell>{fechaCL(f.fecha)}</TableCell>
                  <TableCell>{f.origen}</TableCell>
                  <TableCell>{f.folio ?? <Badge variant="destructive">sin número</Badge>}</TableCell>
                  <TableCell>{f.proveedor}</TableCell>
                  <TableCell className="text-right">{formatCLP(f.neto)}</TableCell>
                  <TableCell className="text-right">{formatCLP(f.iva)}</TableCell>
                  <TableCell className="text-right">{formatCLP(f.total)}</TableCell>
                </TableRow>
              ))}
              {c.compras.filas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground">
                    Sin compras con factura este mes.
                  </TableCell>
                </TableRow>
              )}
              {c.compras.filas.length > 0 && (
                <TableRow className="font-semibold">
                  <TableCell colSpan={4}>Total</TableCell>
                  <TableCell className="text-right">{formatCLP(c.compras.neto)}</TableCell>
                  <TableCell className="text-right">{formatCLP(c.compras.iva)}</TableCell>
                  <TableCell className="text-right">{formatCLP(c.compras.total)}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div>
        <h2 className="mb-2 text-lg font-medium">IVA mes a mes</h2>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mes</TableHead>
                <TableHead className="text-right">Débito</TableHead>
                <TableHead className="text-right">Crédito</TableHead>
                <TableHead className="text-right">A favor anterior</TableHead>
                <TableHead className="text-right">A pagar</TableHead>
                <TableHead className="text-right">Queda a favor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {c.historial.map((h) => (
                <TableRow key={h.mes}>
                  <TableCell>{etiqueta(h.mes)}</TableCell>
                  <TableCell className="text-right">{formatCLP(h.debito)}</TableCell>
                  <TableCell className="text-right">{formatCLP(h.credito)}</TableCell>
                  <TableCell className="text-right">{formatCLP(h.remanenteAnterior)}</TableCell>
                  <TableCell className="text-right">{formatCLP(h.ivaAPagar)}</TableCell>
                  <TableCell className="text-right">{formatCLP(h.remanenteSiguiente)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
