BEGIN;

-- Preserve existing order labels and tracking tokens. Prisma maps customerName
-- to the existing column; historical numeric labels remain readable.
ALTER TABLE "Order" ADD COLUMN "customerNameKey" TEXT;
DROP INDEX "Order_active_number_key";
CREATE INDEX "Order_branchId_customerNameKey_status_idx"
  ON "Order"("branchId", "customerNameKey", "status");

COMMIT;
