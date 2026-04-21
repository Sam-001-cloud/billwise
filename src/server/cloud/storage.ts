/**
 * AWS S3 adapter (optional). When `BILLWISE_S3_BUCKET` is set, uploads can be mirrored to S3.
 * Wire this from `createBill` if you deploy with S3 + EC2/Lambda.
 */
import { promises as fs } from "node:fs";

export async function maybeMirrorUploadToS3(_params: {
  localPath: string;
  key: string;
  contentType: string;
}): Promise<{ bucket?: string; key?: string } | null> {
  const bucket = process.env.BILLWISE_S3_BUCKET?.trim();
  if (!bucket) return null;

  // Lazy integration: add `@aws-sdk/client-s3` and uncomment to enable real uploads.
  // const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
  // const client = new S3Client({ region: process.env.AWS_REGION || "us-east-1" });
  // const body = await fs.readFile(_params.localPath);
  // await client.send(
  //   new PutObjectCommand({
  //     Bucket: bucket,
  //     Key: _params.key,
  //     Body: body,
  //     ContentType: _params.contentType,
  //   }),
  // );
  void fs;
  return { bucket, key: _params.key };
}
