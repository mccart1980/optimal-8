/* The athlete model for tests: the real model file with its pictures taken off (there is
   nothing to draw on in a test), its skin, skeleton and shape untouched. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

function withoutPictures(buf) {
  const jl = buf.readUInt32LE(12), js = JSON.parse(buf.subarray(20, 20 + jl).toString("utf8")), bin = buf.subarray(20 + jl);
  delete js.images; delete js.textures; delete js.samplers;
  (js.materials || []).forEach((m) => { delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; } });
  let j = Buffer.from(JSON.stringify(js)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12), jh = Buffer.alloc(8);
  head.write("glTF", 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + bin.length, 8);
  jh.writeUInt32LE(j.length, 0); jh.write("JSON", 4);
  /* copied into this realm's ArrayBuffer: the loader will not take Node's */
  const out = Buffer.concat([head, jh, j, bin]), ab = new ArrayBuffer(out.length);
  new Uint8Array(ab).set(out);
  return ab;
}

/* → a fresh copy of the model's scene each call */
export async function loadAthlete() {
  const gltf = await new GLTFLoader().parseAsync(withoutPictures(readFileSync(path.resolve(__dirname, "../../public/athlete/athlete.glb"))), "");
  return gltf.scene;
}
