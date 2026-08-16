import assert from "node:assert/strict";
import test from "node:test";
import { checkout, fulfill } from "../src/order_workflow.js";

test("fulfillment preserves the receipt and appends the shipping update", () => {
  const checkedOut = checkout({ order_id: "order_1042", customer_email: "maker@example.com", total_cents: 12_900 });
  const shipped = fulfill(checkedOut, { tracking_number: "TRACK-8841" });

  assert.equal(shipped.status, "fulfilled");
  assert.deepEqual(shipped.receipt, { orderId: "order_1042", totalCents: 12_900 });
  assert.deepEqual(shipped.customerUpdates.map((update) => update.kind), ["checkout", "fulfillment"]);
  assert.match(shipped.customerUpdates[1].message, /TRACK-8841/);
});
