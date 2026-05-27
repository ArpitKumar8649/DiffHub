import { createHash } from "crypto";

export function hashBlob(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

export function hashCommit(
  treeSha: string,
  parentSha: string | null,
  message: string,
  author: string,
  timestamp: string,
): string {
  const input = `${treeSha}${parentSha ?? "root"}${message}${author}${timestamp}`;
  return createHash("sha256").update(input).digest("hex").slice(0, 7);
}
