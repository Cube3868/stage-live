import { readScore } from "./score.mjs";
self.onmessage = ({ data: { bytes, name } }) => {
  try {
    self.postMessage({ score: readScore(bytes, name) });
  } catch (e) {
    self.postMessage({
      error:
        "Could not read this chart. " +
        String(e.message || "Check the file format.").slice(0, 150),
    });
  }
};
