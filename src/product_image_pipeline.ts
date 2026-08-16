import sharp from "sharp";
import { infrai } from "./infrai_storage.js";

const BUCKET = process.env.MEDIA_BUCKET ?? "commerce-product-media";
let bucketReady: Promise<unknown> | undefined;

export function ensureMediaBucket(): Promise<unknown> {
  bucketReady ??= infrai.storage.bucket.create(BUCKET);
  return bucketReady;
}

export async function resizeAndStoreProductImage(orderId: string, image: Buffer) {
  await ensureMediaBucket();
  const [display, thumbnail] = await Promise.all([
    sharp(image).rotate().resize({ width: 1_600, height: 1_600, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer(),
    sharp(image).rotate().resize({ width: 320, height: 320, fit: "cover" }).webp({ quality: 78 }).toBuffer(),
  ]);
  const displayKey = `orders/${orderId}/product-display.webp`;
  const thumbnailKey = `orders/${orderId}/product-thumbnail.webp`;

  await Promise.all([
    infrai.storage.object.put(BUCKET, displayKey, display.toString("base64"), "image/webp", `${orderId}-display-v1`),
    infrai.storage.object.put(BUCKET, thumbnailKey, thumbnail.toString("base64"), "image/webp", `${orderId}-thumbnail-v1`),
  ]);
  return {
    bucket: BUCKET,
    display: { key: displayKey, width: 1_600 },
    thumbnail: { key: thumbnailKey, width: 320, height: 320 },
  };
}
