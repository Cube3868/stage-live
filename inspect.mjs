import { catalog, collect, summary, examples } from "./catalog.mjs";
const paths = process.argv.slice(2);
const songs = catalog(paths.length ? collect(paths) : examples);
console.log(JSON.stringify(songs.map(summary), null, 2));
