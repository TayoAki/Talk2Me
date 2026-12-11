// Files to and from base64, for the folders a sync goes through.

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export const base64ToBlob = (data: string, type = "") =>
  new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type });
