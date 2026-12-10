/**
 * Unified file storage abstraction.
 * Switch between local filesystem and S3/R2 via STORAGE_DRIVER env variable.
 *
 * Supported drivers:
 *  - 'local'  → saves to ./uploads/ directory (default for dev)
 *  - 's3'     → AWS S3 or Cloudflare R2 via @aws-sdk/client-s3
 */

import { writeFile, unlink, mkdir } from "fs/promises";
import path from "path";

export type StorageDriver = "local" | "s3" | "r2";

const DRIVER = (process.env.STORAGE_DRIVER as StorageDriver) ?? "local";
const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

// ─── Interface ────────────────────────────────────────────────────────────────

export interface UploadResult {
  storageKey: string;
  url: string;
}

// ─── Local driver helpers ─────────────────────────────────────────────────────

async function ensureUploadDir() {
  await mkdir(UPLOAD_DIR, { recursive: true });
}

async function localUpload(
  buffer: Buffer,
  key: string
): Promise<UploadResult> {
  await ensureUploadDir();
  const filePath = path.join(UPLOAD_DIR, key.replace(/\//g, "_"));
  await writeFile(filePath, buffer);
  return { storageKey: key, url: `${BASE_URL}/api/files/${encodeURIComponent(key)}` };
}

async function localDelete(key: string): Promise<void> {
  const filePath = path.join(UPLOAD_DIR, key.replace(/\//g, "_"));
  try {
    await unlink(filePath);
  } catch {
    // Ignore missing files
  }
}

// ─── S3/R2 driver helpers ─────────────────────────────────────────────────────

async function s3Upload(
  buffer: Buffer,
  key: string,
  mimeType: string
): Promise<UploadResult> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let s3Module: any;
  try {
    const moduleName = "@aws-sdk/client-s3";
    s3Module = await import(/* webpackIgnore: true */ moduleName);
  } catch {
    throw new Error("S3 driver requires @aws-sdk/client-s3 package to be installed.");
  }
  const { S3Client, PutObjectCommand } = s3Module;
  const client = new S3Client({
    region: process.env.S3_REGION ?? "auto",
    endpoint: process.env.S3_ENDPOINT, // Cloudflare R2 endpoint
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  });

  await client.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
    })
  );

  const url = process.env.S3_PUBLIC_URL
    ? `${process.env.S3_PUBLIC_URL}/${key}`
    : `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${key}`;

  return { storageKey: key, url };
}

async function s3Delete(key: string): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let s3Module: any;
  try {
    const moduleName = "@aws-sdk/client-s3";
    s3Module = await import(/* webpackIgnore: true */ moduleName);
  } catch {
    return;
  }
  const { S3Client, DeleteObjectCommand } = s3Module;
  const client = new S3Client({
    region: process.env.S3_REGION ?? "auto",
    endpoint: process.env.S3_ENDPOINT,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  });

  try {
    await client.send(
      new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key })
    );
  } catch {
    // Ignore 404s
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Upload a file buffer.
 * @param buffer - File content as Buffer
 * @param key    - Storage key (e.g. "workspaces/{id}/attachments/{uuid}.png")
 *                 NEVER store absolute URLs in DB — only the key.
 * @param mimeType - MIME type of the file
 */
export async function uploadFile(
  buffer: Buffer,
  key: string,
  mimeType: string
): Promise<UploadResult> {
  if (DRIVER === "local") return localUpload(buffer, key);
  return s3Upload(buffer, key, mimeType);
}

/**
 * Delete a stored file by storage key.
 */
export async function deleteFile(key: string): Promise<void> {
  if (DRIVER === "local") return localDelete(key);
  return s3Delete(key);
}

/**
 * Delete multiple files in batch (chunked by 50).
 */
export async function deleteFilesBatch(keys: string[]): Promise<void> {
  const CHUNK_SIZE = 50;
  for (let i = 0; i < keys.length; i += CHUNK_SIZE) {
    const chunk = keys.slice(i, i + CHUNK_SIZE);
    await Promise.allSettled(chunk.map((k) => deleteFile(k)));
  }
}

/**
 * Get a download URL for a stored file key.
 */
export function getDownloadUrl(key: string): string {
  if (DRIVER === "local") {
    return `${BASE_URL}/api/files/${encodeURIComponent(key)}`;
  }
  return process.env.S3_PUBLIC_URL
    ? `${process.env.S3_PUBLIC_URL}/${key}`
    : `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${key}`;
}

export async function saveFile(
  buffer: Buffer,
  fileName: string,
  mimeType: string = "application/octet-stream"
): Promise<string> {
  const ext = path.extname(fileName) || "";
  const key = `tasks/${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
  const res = await uploadFile(buffer, key, mimeType);
  return res.storageKey;
}
