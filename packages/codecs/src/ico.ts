/** Packs PNG pictures in one icon file, as every browser since Internet Explorer 11 reads them. */
export async function writeIco(pictures: readonly { size: number; png: Blob }[]): Promise<Blob> {
  const header = new DataView(new ArrayBuffer(6 + 16 * pictures.length));
  header.setUint16(2, 1, true);
  header.setUint16(4, pictures.length, true);
  let start = header.byteLength;
  pictures.forEach(({ size, png }, at) => {
    const entry = 6 + 16 * at;
    // 0 stands for 256.
    header.setUint8(entry, size % 256);
    header.setUint8(entry + 1, size % 256);
    header.setUint16(entry + 4, 1, true);
    header.setUint16(entry + 6, 32, true);
    header.setUint32(entry + 8, png.size, true);
    header.setUint32(entry + 12, start, true);
    start += png.size;
  });
  return new Blob([header.buffer, ...pictures.map(({ png }) => png)], { type: "image/x-icon" });
}

/** Takes the pictures out again, to check the file. */
export async function readIco(icon: Blob): Promise<{ size: number; png: Blob }[]> {
  const view = new DataView(await icon.arrayBuffer());
  if (view.getUint32(0, true) !== 0x10000) throw new Error("Not an icon");
  return Array.from({ length: view.getUint16(4, true) }, (_, at) => {
    const entry = 6 + 16 * at;
    const start = view.getUint32(entry + 12, true);
    return { size: view.getUint8(entry) || 256, png: icon.slice(start, start + view.getUint32(entry + 8, true), "image/png") };
  });
}
