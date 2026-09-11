-- Product selection was removed from the cashier UI; the optional snapshot
-- column is no longer read or written. Existing rows are unaffected.
ALTER TABLE "Order" DROP COLUMN IF EXISTS "items";
