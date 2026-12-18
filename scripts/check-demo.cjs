// Run with playwright-core on NODE_PATH and Google Chrome installed.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { resolve } = require("node:path");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const target =
      process.argv[2] || pathToFileURL(resolve("release/index.html")).href;
    for (const width of [1366, 390]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 940 },
      });
      page.setDefaultTimeout(90000); const errors = [];
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("request", (r) => {
        if (["xhr", "fetch"].includes(r.resourceType()))
          errors.push("Unexpected network request");
      });
      await page.goto(target, { timeout: 60000 });
      if (target.startsWith("https://")) {
 const href=await page.getByRole("link",{name:"Sign in",exact:true}).getAttribute("href");
 assert.equal(new URL(href,target).pathname,"/SocietyShield/app/");
 }
 const click = (name) =>
        page.getByRole("button", { name, exact: true }).click();
      await page.getByText("Not specified", { exact: true }).waitFor();
      if (!process.argv[2] && process.env.CAPTURE_DEMO)
        await page.screenshot({
          path: "docs/EVIDENCE/screenshots/tour-" + width + ".png",
          fullPage: false, timeout: 120000,
        });
      await click("Next");
      await page.getByText("Awaiting response", { exact: false }).waitFor();
      await click("Next");
      await page.getByText("Version history (2)", {exact:true}).click();
      const download = page.waitForEvent("download");
      await click("Tender review minutes · v1");
      assert.match((await download).suggestedFilename(), /v1.txt$/);
      await click("Next");
      await page.getByText("Recorded progress", { exact: true }).waitFor();
      await click("Next");
      await page.getByRole("slider").fill("50");
      await page.getByText("Shortfall", { exact: true }).waitFor();
      assert.equal(
        await page.getByText("Count reached", { exact: true }).count(),
        2,
      );
      await click("Reset example");
      assert.equal(
        await page.getByText("Count reached", { exact: true }).count(),
        3,
      );
      await click("See timeline");
      await page.getByText("Delayed", { exact: true }).waitFor();
      for (let i = 0; i < 9; i++) {
        await page.locator(".project nav button").nth(i).click();
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          "Page overflow on tab " + i,
        );
      }
      await click("मराठी");
      await click("कालरेषा");
      await page.getByText("विलंब", { exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log(
        width,
        "passed tour, download, simulation, reset, nine tabs, Marathi and network checks",
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
