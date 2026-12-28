// Browser integration fixtures. All backend requests are intercepted before login.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const base = process.argv[2] || "http://localhost:4173/";
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const width of [390, 320, 1366, 3200]) {
      const page = await browser.newPage({ viewport: { width, height: 940 } });
      page.setDefaultTimeout(30000);
      const user = {
        id: "test-resident",
        email: "owner@example.invalid",
        user_metadata: { display_name: "Test Resident" },
      };
      const posts = [],
        errors = [];
      const role = width === 390 ? "admin" : "member";
      page.on("pageerror", (e) => {
        console.error(e.stack);
        errors.push(e.message);
      });
      await page.route("**/*", async (r) => {
        const req = r.request(),
          url = new URL(req.url());
        if (url.origin === new URL(base).origin) return r.continue();
        if (!url.hostname.endsWith(".supabase.co")) return r.abort();
        const path = url.pathname.split("/").pop();
        const data = {
          token: {
            access_token: "fictional",
            refresh_token: "fictional",
            expires_in: 3600,
            token_type: "bearer",
            user,
          },
          user,
          family_desk: { eligible: false, family: [], contacts: [] },
          guard_desk: null,
          platform_access: false,
          enter_workspace: {},
          society_identity: { name: "Test Resident", admins: [], members: {} },
          memberships: [
            {
              society_id: "test",
              role,
              societies: {
                name: "Sahyadri Gardens",
                address: "Test road, Pune",
                redevelopment: true,
              },
            },
          ],
          member_units: [],
          flat_nameplates: [
            { building: "b", flat: "201", name: "Test Resident" },
          ],
          residency: [],
          buildings: [{ id: "b", name: "B" }],
          flats: [{ building_id: "b", number: "201" }],
          board_entries: posts,
          participation: {
            offers: [],
            questions: [],
            meetings: [],
            register: [],
          },
          member_desk: { members: [], pending: [] },
        };
        if (path === "board_entries" && req.method() === "POST") {
          posts.unshift({
            ...req.postDataJSON(),
            posted_role: role,
            created_at: new Date().toISOString(),
            id: "sample",
          });
        }
        return r.fulfill({
          json: path in data ? data[path] : [],
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "*",
          },
        });
      });
      await page.goto(base);
      if (process.env.SS_SCREENSHOTS)
        await page.screenshot({
          path: "node_modules/.qa/after" + width + ".png",
        });
      await page.getByRole("link", { name: "Log in", exact: true }).click();
      await page.locator('[name="email"]').fill(user.email);
      await page.locator('[name="password"]').fill("fictional only");
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.locator(".overview").waitFor();
      await page.getByText("1 wing", {exact:true}).waitFor();
      async function go(p) {
        if (width < 940) await page.locator(".navToggle").click();
        await page.locator('nav a[href="?page=' + p + '"]').click();
        await page
          .locator('a[aria-current][href="?page=' + p + '"]')
          .waitFor({ state: "attached" });
      }
      async function fit() {
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          "overflow " + page.url(),
        );
      }
      await fit();
      if (process.env.SS_SCREENSHOTS)
        await page.screenshot({
          path: "node_modules/.qa/dashboard" + width + ".png",
        });
      assert.ok((await page.locator(".overview").boundingBox()).height < 340);
      assert.ok((await page.locator(".desk").boundingBox()).width <= 1260);
      await page.getByRole("button", { name: "Get the app" }).click();
      await page.getByRole("link", { name: "Download Android APK" }).waitFor();
      await page.keyboard.press("Escape");
      assert.equal(
        await page.locator('a[href="?page=members"]').count(),
        role === "admin" ? 1 : 0,
      );
      await go("announcements");
      await page.locator(".compose").click();
      await page.locator("input[name=category][value=Celebration]").check();
      await page.getByLabel("Subject", { exact: true }).fill("Birthday party");
      await page
        .getByLabel("Announcement", { exact: true })
        .fill("Saturday in the clubhouse");
      await page
        .getByText("Add translations (optional)", { exact: true })
        .click();
      await page.locator("[name=hiTitle]").fill("उत्सव");
      await page.locator("[name=hiBody]").fill("शनिवार को मिलते हैं");
      await page.getByText("Publish announcement").click();
      await page.getByText("Saturday in the clubhouse").first().waitFor();
      assert.equal(posts[0].kind, "Notice");
      assert.equal(posts[0].society_id, "test");
      await page.getByRole("button", { name: "हिन्दी", exact: true }).click();
      await page.getByText("शनिवार को मिलते हैं").first().waitFor();
      await fit();
      await page.getByRole("button", { name: "English", exact: true }).click();
      await go("home");
      await page.getByText("Saturday in the clubhouse").first().waitFor();
      await go("announcements");
      await fit();
      await go("profile");
      await page.locator(".identity").waitFor();
      await fit();
      await page.goBack();
      await page.locator(".compose").waitFor();
      await page.reload();
      await page.locator(".compose").waitFor();
      await go("society");
      await page.getByText("Test Resident").first().waitFor();
      await page.getByText(/Get directions/).waitFor();
      await fit();
      await go("documents");
      await page.getByText("Document vault", { exact: true }).first().waitFor();
      await fit();
      await go("redevelopment");
      await page.getByText("Timeline", { exact: true }).first().waitFor();
      await fit();
      await go("utilities");
      await page.getByText("Utility updates", { exact: true }).waitFor();
      await fit();
      if (role === "admin") {
        await go("members");
        await page.locator(".roster").waitFor();
        await fit();
      }
      assert.deepEqual(errors, []);
      console.log(
        width,
        role,
        "navigation, posting, profile, reload and layout passed",
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
