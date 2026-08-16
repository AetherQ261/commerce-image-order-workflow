import { z } from "zod";

export const checkoutBody = z.object({
  order_id: z.string().min(1),
  customer_email: z.string().email(),
  total_cents: z.number().int().nonnegative(),
});

export const fulfillmentBody = z.object({
  tracking_number: z.string().min(1),
});

export type Order = {
  id: string;
  customerEmail: string;
  totalCents: number;
  status: "checked_out" | "fulfilled";
  trackingNumber?: string;
  receipt: { orderId: string; totalCents: number };
  customerUpdates: Array<{ kind: "checkout" | "fulfillment"; message: string }>;
};

export function checkout(input: z.infer<typeof checkoutBody>): Order {
  return {
    id: input.order_id,
    customerEmail: input.customer_email,
    totalCents: input.total_cents,
    status: "checked_out",
    receipt: { orderId: input.order_id, totalCents: input.total_cents },
    customerUpdates: [{ kind: "checkout", message: `Order ${input.order_id} is confirmed.` }],
  };
}

export function fulfill(order: Order, input: z.infer<typeof fulfillmentBody>): Order {
  if (order.status !== "checked_out") {
    throw new Error(`Order ${order.id} cannot be fulfilled from ${order.status}.`);
  }
  return {
    ...order,
    status: "fulfilled",
    trackingNumber: input.tracking_number,
    customerUpdates: [
      ...order.customerUpdates,
      { kind: "fulfillment", message: `Order ${order.id} shipped with ${input.tracking_number}.` },
    ],
  };
}
