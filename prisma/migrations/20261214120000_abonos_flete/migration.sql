-- CreateTable
CREATE TABLE "abonos_flete" (
    "id" TEXT NOT NULL,
    "flete_id" TEXT NOT NULL,
    "fecha" DATE NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "medio_pago" "MedioPago" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,

    CONSTRAINT "abonos_flete_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "abonos_flete_flete_id_idx" ON "abonos_flete"("flete_id");

-- AddForeignKey
ALTER TABLE "abonos_flete" ADD CONSTRAINT "abonos_flete_flete_id_fkey" FOREIGN KEY ("flete_id") REFERENCES "fletes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
