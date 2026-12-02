-- AlterTable
ALTER TABLE "gastos_operacionales" ADD COLUMN     "tipo_documento" "TipoDocumento" NOT NULL DEFAULT 'sin_documento',
ADD COLUMN     "n_documento" TEXT,
ADD COLUMN     "rut_emisor" TEXT,
ADD COLUMN     "iva" DECIMAL(12,2);

-- CreateTable
CREATE TABLE "remanente_iva" (
    "id" TEXT NOT NULL,
    "empresa" "EmpresaGasto" NOT NULL,
    "mes" TEXT NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "nota" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,

    CONSTRAINT "remanente_iva_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "remanente_iva_empresa_mes_key" ON "remanente_iva"("empresa", "mes");
