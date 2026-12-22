import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const chrome = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await chrome.newPage({ viewport: { width: 1320, height: 890 } });
  page.setDefaultTimeout(7000);
  const errors = [],
    requests = [];
  page.on("pageerror", (e) => {
    console.error(e.message.slice(0, 200));
    errors.push(e.message);
  });

  page.on("request", (r) => {
    if (r.url().startsWith("http")) requests.push(r.url());
  });
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(resolve("dist/Stage-Live.html")).href);
  await page.waitForSelector("main:not([inert])");
  assert.equal(await page.innerText("#name"), "Glass Circuit");
  const change = async (id, x) => page.selectOption("#" + id, String(x));
  const click = async (id) => page.click("#" + id);
  const jump = async (t) =>
    page.locator("#seek").evaluate((el, t) => {
      el.value = t;
      el.dispatchEvent(new Event("input"));
    }, t);
  const snap = async (s) => {
    if (process.env.CAPTURE) {
      await page.waitForTimeout(160);
      await page.screenshot({ path: process.env.CAPTURE + "/" + s + ".png" });
    }
  };
  assert.equal(await page.locator("#songs option").count(), 4);
  await click("agent");
  assert.match(
    await page.inputValue("#prompt"),
    /github.com\/Cube3868\/stage-live/,
  );
  await page.locator("#handoff form button").click();
  for (let i = 0; i < 4; i++) {
    await page.locator("#list button").nth(i).click();
    const count = await page.locator("#follow option").count();
    assert.equal(count, 5);
    for (let j = 0; j < count - 1; j++) {
      await change("follow", j);
      await jump(
        await page.evaluate(
          ([a, b]) => window.songsData[a].tracks[b][3][0][0],
          [i, j],
        ),
      );
      await page.evaluate(
        () =>
          new Promise((res) =>
            requestAnimationFrame(() => requestAnimationFrame(res)),
          ),
      );
      assert(await page.locator("#note").innerText());
    }
    await click("play");
    await page.waitForTimeout(140);
    await click("play");
  }
  await page.locator("#list button").first().click();
  await jump(684);
  await snap("start");
  await click("closeup");
  await snap("frets");
  await click("solo");
  await click("play");
  await page.waitForTimeout(460);
  await click("play");
  assert(+(await page.inputValue("#seek")) > 754);
  await click("solo");
  await change("follow", 3);
  await jump(4148);
  await click("closeup");
  await snap("kit");
  await click("band");
  await snap("band");
  await click("wide");
  await change("follow", 0);
  await jump(0);
  await click("noteEdit");
  const orig = await page.innerText("#noteValue");
  await click("pitchUp");
  assert.notEqual(await page.innerText("#noteValue"), orig);
  await click("noteUndo");
  assert.equal(await page.innerText("#noteValue"), orig);
  await click("noteDone");
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("phone");
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390);
  await page.setInputFiles("#scoreFile", {
    name: "invalid.gp5",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("bad file"),
  });
  await page.waitForFunction(() =>
    document.querySelector("#notice").textContent.includes("Import failed"),
  );
  assert.equal(await page.innerText("#name"), "Glass Circuit");
  const files = process.argv.slice(2);
  for (const file of [
    "examples/Glass Circuit.gp5",
    "tests/relay.gp4",
    ...files,
  ]) {
    await page.setInputFiles("#scoreFile", file);
    await page.waitForFunction(
      () => !document.querySelector("#openScore").disabled,
    );
    const msg = await page.innerText("#notice");
    console.log(msg.slice(0, 120));
    assert(!msg.includes("failed"));
    if (file === "tests/relay.gp4")
      assert.equal(await page.innerText("#name"), "Relay");
    await click("play");
    await page.waitForTimeout(180);
    await click("play");
  }
  if (process.env.TEST_LIBRARY) {
    await page.goto(pathToFileURL(resolve("dist/My-Stage.html")).href);
    await page.waitForSelector("main:not([inert])");
    assert.equal(await page.locator("#songs option").count(), 5);
    await change("songs", 4);
    assert.equal(await page.innerText("#name"), "Relay");
    await click("play");
    await page.waitForTimeout(280);
    await click("play");
    assert(+(await page.inputValue("#seek")) > 0);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  console.log("Browser checks passed offline.");
} finally {
  await chrome.close();
}
