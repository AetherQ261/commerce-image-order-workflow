import { checkout, fulfill } from "../src/order_workflow.js";

const checkedOut = checkout({
  order_id: "order_1042",
  customer_email: "maker@example.com",
  total_cents: 12_900,
});
const shipped = fulfill(checkedOut, { tracking_number: "TRACK-8841" });

console.log(JSON.stringify({ receipt: shipped.receipt, status: shipped.status, customerUpdates: shipped.customerUpdates }, null, 2));
