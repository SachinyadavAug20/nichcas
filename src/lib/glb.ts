/**
 * Post-processes a GLB with glTF-Transform: dedupe accessors, prune unused
 * nodes, weld vertices and quantize attributes. Loaded on demand so the
 * studio's first paint stays light.
 */
export async function compressGlb(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  const [{ NodeIO }, { dedup, prune, quantize, weld }] = await Promise.all([
    import('@gltf-transform/core'),
    import('@gltf-transform/functions'),
  ]);
  const io = new NodeIO();
  const doc = await io.readBinary(new Uint8Array(buffer));
  await doc.transform(dedup(), prune(), weld(), quantize());
  const out = await io.writeBinary(doc);
  // Copy into a fresh ArrayBuffer so callers always get a plain ArrayBuffer.
  const copy = new Uint8Array(out.byteLength);
  copy.set(out);
  return copy.buffer;
}
