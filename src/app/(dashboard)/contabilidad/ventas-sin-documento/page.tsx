import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { mesValido } from "@/modules/reportes/cierre-mensual";
import { obtenerVentasSinDocumento } from "@/modules/contabilidad/sin-documento";
import { formatCLP } from "@/modules/shared/money";
import { DocumentarVenta } from "./documentar-venta";

const NOMBRES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const etiqueta = (mes: string) => `${NOMBRES[Number(mes.slice(5)) - 1]} ${mes.slice(0, 4)}`;
const fechaCL = (iso: string) => `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`;

function mesAnterior(): string {
  const hoy = new Date();
  const d = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - 1, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function VentasSinDocumentoPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const session = await getSession();
  if (session?.rol !== "admin") redirect("/dashboard");

  const { mes: mesParam } = await searchParams;
  const mes = mesValido(mesParam) ? mesParam : mesAnterior();
  const r = await obtenerVentasSinDocumento(mes);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link href={`/contabilidad?empresa=agricola&mes=${mes}`} className="text-sm text-primary hover:underline">
          ← Volver a Contabilidad
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">Ventas sin documento</h1>
        <p className="text-muted-foreground">
          Estas ventas no llevan IVA ni están en el libro. Si en realidad tuvieron boleta o factura, anótalo y pasan al libro de ventas.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {r.resumenPorMes.map((m) => (
          <Link
            key={m.mes}
            href={`/contabilidad/ventas-sin-documento?mes=${m.mes}`}
            className={buttonVariants({ size: "sm", variant: m.mes === mes ? "default" : "outline" })}
          >
            {etiqueta(m.mes)} · {m.cantidad}
          </Link>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        {etiqueta(mes)}: <strong>{r.ventas.length}</strong> ventas por <strong>{formatCLP(r.total)}</strong> sin documento.
        {r.resumenPorMes.length > 0 && ` En total hay ${formatCLP(r.resumenPorMes.reduce((a, m) => a + m.total, 0))} sin documento en todos los meses.`}
      </p>

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Producto</TableHead>
              <TableHead className="text-right">Kilos</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Pago</TableHead>
              <TableHead>Documento</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {r.ventas.map((v) => (
              <TableRow key={v.id}>
                <TableCell>{fechaCL(v.fecha)}</TableCell>
                <TableCell>{v.cliente}</TableCell>
                <TableCell>{v.producto}</TableCell>
                <TableCell className="text-right">{Math.round(v.kilos * 10) / 10}</TableCell>
                <TableCell className="text-right">{formatCLP(v.total)}</TableCell>
                <TableCell>
                  <Badge variant={v.estadoPago === "pagado" ? "default" : "outline"}>{v.estadoPago}</Badge>
                </TableCell>
                <TableCell>
                  <DocumentarVenta ventaId={v.id} />
                </TableCell>
              </TableRow>
            ))}
            {r.ventas.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  No quedan ventas sin documento en este mes.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
