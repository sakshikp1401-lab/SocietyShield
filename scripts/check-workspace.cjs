// Smoke test without sending email or changing any hosted data.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const target =
  process.argv[2] || "https://sakshikp1401-lab.github.io/SocietyShield/app/";
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const width of [1366, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 960 } });
      page.setDefaultTimeout(90000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const click = (name) =>
        page.getByRole("button", { name, exact: true }).click();
      if (target.includes("github.io")) {
        await page.goto(new URL("../", target).href);
        await page.getByRole("link", { name: "Join SocietyShield" }).click();
        await page.locator('input[name="email"]').waitFor();
        assert.equal(await page.locator('input[type="password"]').count(), 0);
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
      await page.goto(target);
      await page.getByRole("link", { name: "Sign up", exact: true }).waitFor();
      await page.getByText("Services for your society").waitFor();
      assert.equal(await page.locator('input[name="email"]').count(), 0);
      await page.getByRole("link", { name: "Log in", exact: true }).click();
      const button = (name) => page.getByRole("button", { name, exact: true });
      await button("Create account").click();
      assert.equal(await page.locator('input[type="password"]').count(), 0);
      await button("Sign in").click();
      await button("Forgot or need to set a password?").click();
      await button("Send password link").waitFor();
      await button("Sign in").click();
      await click("Try wing & flat setup");
      await page.getByLabel("Number of wings").fill("2");
      await page.getByLabel("Wing names").selectOption("custom");
      await page.getByLabel("Wing 1", { exact: true }).fill("Rose");
      await page.getByLabel("Wing 2", { exact: true }).fill("Lotus");
      await page.getByLabel("Same layout for every wing").uncheck();
      await page.getByLabel("Floors", { exact: true }).nth(1).fill("2");
      await page.getByLabel("First floor number").nth(1).fill("0");
      await page.getByLabel("Flats per floor").nth(1).fill("3");
      await click("Preview flats");
      await page.getByText("2 wings · 26 flats").waitFor();
      await page.getByText("G01 · G02 · G03").waitFor();
      assert.equal(
        await page.getByText("Create flats", { exact: true }).count(),
        0,
      );
      await click("हिन्दी");
      await page.getByText("2 विंग · 26 फ्लैट").waitFor();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      await page.reload();
      await click("उदाहरण सोसायटी देखें");
      await page.getByText("प्रारंभिक आम सभा").waitFor();
      await click("प्रस्तावों की तुलना");
      await page.getByText("उल्लेख नहीं है").waitFor();
      await click("English");
      await click("Exit preview");
      assert.deepEqual(errors, []);
      console.log(
        width,
        "passed public login form, custom wings, read-only preview, Hindi switch, saved language and comparison",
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
