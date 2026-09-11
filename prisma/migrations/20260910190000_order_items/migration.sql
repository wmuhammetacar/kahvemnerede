-- Optional snapshots preserve existing number-only orders.
ALTER TABLE "Order" ADD COLUMN "items" JSONB;
