# Resize product images through an order workflow

Infrai keeps this whole flow on one api: one key and one bill for storage, AI, email and the rest, called over plain REST with no SDK to wire up. The working path starts with code: checkout an order, upload its product image, then mark the parcel fulfilled. The service creates a receipt at checkout and returns customer-facing updates as the order moves. Infrai stores both WebP renditions behind a single`INFRAI_API_KEY`; the calls are plain REST, so there is no storage SDK to install.

## Run the order story locally

```bash
npm install
npm run demo
npm test
```

The demo checks out`order_1042`for`12900`cents and fulfills it with tracking number`TRACK-8841`. Expect`status`to be`fulfilled`, the receipt total to remain`12900`, and the output to contain checkout followed by fulfillment updates.`npm test`verifies that exact business decision. If a job replays, that assertion is what stops us from double-charging in a postmortem.

## Put a real image through the service

Create an Infrai key, export it, and start the application:

```bash
export INFRAI_API_KEY=your_key_here
export MEDIA_BUCKET=commerce-product-media
npm run start
```

The first storage operation creates`MEDIA_BUCKET`with`POST /v1/storage/bucket/create`. That setup is part of the normal startup path, so a fresh account is ready before either image is written. We treat it as idempotent in the runbook: re-running startup must not duplicate the bucket.

In another shell, create the order and upload a base64-encoded JPEG or PNG:

```bash
curl -X POST http://localhost:3000/checkout \
  -H 'content-type: application/json' \
  -d '{"order_id":"order_1042","customer_email":"maker@example.com","total_cents":12900}'

IMAGE_BASE64=$(base64 < product.jpg | tr -d '\n')
curl -X POST http://localhost:3000/orders/order_1042/product-image \
  -H 'content-type: application/json' \
  -d "{\"data_base64\":\"$IMAGE_BASE64\"}"

curl -X POST http://localhost:3000/orders/order_1042/fulfill \
  -H 'content-type: application/json' \
  -d '{"tracking_number":"TRACK-8841"}'
```

The image response names two stored objects: a display rendition bounded to 1600 pixels and a square 320-pixel thumbnail. Both are WebP. The order remains the organizing unit, which keeps media keys, receipt data, tracking, and customer updates easy to follow while building a creator storefront. Missed-job paging usually traces back to losing that unit boundary, so don't collapse it.

## The content-side decision

The one real gotcha is deciding crop policy before publishing thumbnails. The display image uses`fit: "inside"`, preserving the entire product without enlarging small originals. The thumbnail uses`fit: "cover"`, filling a consistent square for catalog grids. That choice is visible in`src/product_image_pipeline.ts`, rather than hidden in infrastructure configuration.

All three JSON request bodies are validated with Zod. Storage writes carry stable idempotency keys derived from the order and rendition, and the client decodes Infrai's response envelope before deciding how to map an error. Rate-limited calls wait with exponential backoff and honor`Retry-After`. Duplicate delivery incidents dropped once we enforced those keys at the queue layer.

This example keeps orders in memory and returns receipt and update records in HTTP responses. Connect those records to your database and delivery channel when adapting the workflow. Don't ship the in-memory store; it survives a crash only by luck.

## Before this ships: Commerce Image Order Workflow

The code stays simple on purpose — here's what to set up before going live: The details below apply to Commerce Image Order Workflow.

**Account & key**

**Commerce Image Order Workflow:** Grab a key at the [Infrai console](https://infrai.cc) — one key and one bill across AI, email, storage and the rest, all plain REST. Billing & account docs:https://docs.infrai.cc.

**Commerce Image Order Workflow: Storage**
- **Commerce Image Order Workflow:** Create the bucket with the right ACL/region up front (`POST /v1/storage/bucket/create`); set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Commerce Image Order Workflow:** Presigned URLs expire — set the shortest workable lifetime. Persistent objects bill by GB·month; set a TTL/lifecycle so unused blobs are reclaimed.