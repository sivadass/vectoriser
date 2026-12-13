export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function baseName(fileName: string | null): string {
  const n = (fileName ?? "image").replace(/\.[^.]+$/, "");
  return n.replace(/[^\w.-]+/g, "_") || "image";
}
