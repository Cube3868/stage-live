import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

import { build } from "esbuild";
import { catalog, collect, examples } from "./catalog.mjs";

const text = (p) => readFileSync(p, "utf8").replace(/^\uFEFF/, "");
const base64 = (data) => data.toString("base64");
const zip = (src) => base64(gzipSync(src, { level: 9 }));
const opts = {
  bundle: true,
  write: false,
  minify: true,
  legalComments: "inline",
  format: "iife",
  target: "es2022",
  platform: "browser",
};
// The renderer, transport and controls share a lexical scope. Keep the order explicit.
const imports = `import * as T from 'three';
import {fretThumbBones,playableGrip,fretBones,pickBones,pickThumbBones,wristShift,solveDigit} from './src/kinematics.mjs';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const bank=${text("assets/bank.json")};`;
const source = JSON.parse(text("src/order.json"))
  .map((n) => text("src/" + n + ".js"))
  .join("\n;\n");
const js = (
  await build({
    ...opts,
    stdin: { contents: imports + "\n" + source, resolveDir: process.cwd() },
  })
).outputFiles[0].text;
const worker = (await build({ ...opts, entryPoints: ["src/worker.mjs"] }))
  .outputFiles[0].text;
const args = process.argv.slice(2);
const custom = args[0] === "--library";
if (args.length && !custom)
  throw Error("Use npm run library -- <file or folder> to add local scores.");
const demo = catalog([...examples, ...(custom ? collect(args.slice(1)) : [])]);
const output = custom ? "dist/My-Stage.html" : "dist/Stage-Live.html";
console.log("Library:", demo.map((s) => s.name).join(", "));
const boot = `(async()=>{
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const unpack=s=>new Response(new Blob([bytes(s)]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
 try{
 window.decodeImporter=()=>unpack('${zip(worker)}')
 const ctx=new OfflineAudioContext(1,32000,32000)
 const sound=ctx.decodeAudioData(bytes('${base64(readFileSync("assets/instruments.ogg"))}').buffer).catch(()=>ctx.decodeAudioData(bytes('${base64(readFileSync("assets/instruments.m4a"))}').buffer))
 const [audio,code,score]=await Promise.all([sound,unpack('${zip(js)}'),unpack('${zip(JSON.stringify(demo))}')])
 window.instrumentData=audio.getChannelData(0);window.songsData=JSON.parse(score)
 const tag=document.createElement('script');tag.textContent=code;document.body.appendChild(tag)
 if(document.querySelector('main').inert)throw Error('Player failed to initialize.')
 }catch(error){document.querySelector('#name').textContent='Open in a current browser with WebGL 2 and audio enabled.';console.error(error)}
})()`;
const notices = [
  "LICENSE",
  "THIRD_PARTY.md",
  "node_modules/three/LICENSE",
  "node_modules/@coderline/alphatab/LICENSE",
  "node_modules/@coderline/alphatab/LICENSE.header",
]
  .map(text)
  .join("\n\n");
const html = text("src/index.html")
  .replace("/*BUNDLE*/", () => boot)
  .replace(
    "</body>",
    () =>
      '<template id="licenses">' +
      notices.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</template></body>",
  );
mkdirSync("dist", { recursive: true });
writeFileSync(output, html);
console.log(
  "Built " +
    output +
    ", " +
    (Buffer.byteLength(html) / 1048576).toFixed(2) +
    " MiB",
);
