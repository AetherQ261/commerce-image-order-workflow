import { createServer, type ServerResponse } from "node:http";
import { z } from "zod";
import { InfraiError } from "./infrai_storage.js";
import { checkout, checkoutBody, fulfill, fulfillmentBody, type Order } from "./order_workflow.js";
import { ensureMediaBucket, resizeAndStoreProductImage } from "./product_image_pipeline.js";

const imageBody = z.object({ data_base64: z.string().min(1) });
const orders = new Map<string, Order>();

async function jsonBody(request: AsyncIterable<Buffer | string>): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (request.method === "POST" && url.pathname === "/checkout") {
      const input = checkoutBody.parse(await jsonBody(request));
      const order = checkout(input);
      orders.set(order.id, order);
      return send(response, 201, order);
    }

    const imageMatch = url.pathname.match(/^\/orders\/([^/]+)\/product-image$/);
    if (request.method === "POST" && imageMatch) {
      const orderId = decodeURIComponent(imageMatch[1]);
      if (!orders.has(orderId)) return send(response, 404, { error: "Order not found." });
      const input = imageBody.parse(await jsonBody(request));
      const media = await resizeAndStoreProductImage(orderId, Buffer.from(input.data_base64, "base64"));
      return send(response, 201, media);
    }

    const fulfillMatch = url.pathname.match(/^\/orders\/([^/]+)\/fulfill$/);
    if (request.method === "POST" && fulfillMatch) {
      const orderId = decodeURIComponent(fulfillMatch[1]);
      const current = orders.get(orderId);
      if (!current) return send(response, 404, { error: "Order not found." });
      const order = fulfill(current, fulfillmentBody.parse(await jsonBody(request)));
      orders.set(order.id, order);
      return send(response, 200, order);
    }
    return send(response, 404, { error: "Route not found." });
  } catch (error) {
    if (error instanceof z.ZodError) return send(response, 400, { error: "Invalid request body.", issues: error.issues });
    if (error instanceof InfraiError) return send(response, error.status >= 400 && error.status < 500 ? error.status : 502, { error: error.code, message: error.message });
    return send(response, 500, { error: error instanceof Error ? error.message : "Unexpected error." });
  }
});

const port = Number(process.env.PORT ?? 3000);
await ensureMediaBucket();
server.listen(port, () => console.log(`Media order service listening on http://localhost:${port}`));
