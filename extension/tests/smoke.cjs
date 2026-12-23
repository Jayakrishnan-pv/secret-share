const { chromium } = require("playwright-core");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const ext = path.resolve(__dirname, "../.output/chrome-mv3");
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "share-smoke-"));
const png = fs.readFileSync(path.join(ext, "icon/128.png"));
const user = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "test@example.com",
  aud: "authenticated",
  role: "authenticated",
  created_at: new Date().toISOString(),
  app_metadata: {},
  user_metadata: {},
};
const b64 = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
const token =
  b64({ alg: "HS256", typ: "JWT" }) +
  "." +
  b64({
    sub: user.id,
    role: "authenticated",
    exp: Math.floor(Date.now() / 1000) + 3600,
  }) +
  ".signature";
const rows = [];
const storageReads = [];
const headers = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,DELETE,OPTIONS,HEAD",
  "content-type": "application/json",
};
(async () => {
  const ctx = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROMIUM_PATH,
    headless: true,
    args: ["--no-sandbox"],
  });
  try {
    await ctx.route("**/*", async (route) => {
      const req = route.request(),
        u = new URL(req.url()),
        method = req.method();
      if (u.hostname === "127.0.0.1") {
        const f = path.join(ext, u.pathname);
        return route.fulfill({
          path: f,
          contentType: f.endsWith(".js")
            ? "text/javascript"
            : f.endsWith(".css")
              ? "text/css"
              : "text/html",
        });
      }
      if (method === "OPTIONS") return route.fulfill({ status: 204, headers });
      if (u.hostname.endsWith(".supabase.co")) {
        if (u.pathname.includes("/auth/v1/token"))
          return route.fulfill({
            headers,
            json: {
              access_token: token,
              refresh_token: "test-refresh",
              token_type: "bearer",
              expires_in: 3600,
              expires_at: Math.floor(Date.now() / 1000) + 3600,
              user,
            },
          });
        if (u.pathname.includes("/auth/v1/user"))
          return route.fulfill({ headers, json: user });
        if (u.pathname.includes("/auth/v1/logout"))
          return route.fulfill({ status: 204, headers });
        if (u.pathname.includes("/rest/v1/shared_items")) {
          if (method === "GET") return route.fulfill({ headers, json: rows });
          if (method === "POST") {
            const v = req.postDataJSON();
            const row = {
              ...v,
              id: crypto.randomUUID(),
              created_at: new Date().toISOString(),
              expires_at:
                v.kind === "image"
                  ? new Date(Date.now() + 3600000).toISOString()
                  : null,
            };
            rows.unshift(row);
            return route.fulfill({
              status: 201,
              headers,
              json: req.headers()["accept"]?.includes("vnd.pgrst.object")
                ? row
                : [row],
            });
          }
          if (method === "DELETE") {
            const id = u.searchParams.get("id")?.replace("eq.", "");
            const i = rows.findIndex((r) => r.id === id);
            if (i >= 0) rows.splice(i, 1);
            return route.fulfill({ status: 204, headers });
          }
        }
        if (u.pathname.includes("/storage/v1/")) {
          if (method === "GET") {
            storageReads.push(u.pathname);
            return route.fulfill({
              status: 200,
              headers: {
                "content-type": "image/png",
                "access-control-allow-origin": "*",
              },
              body: png,
            });
          }
          return route.fulfill({ status: 200, headers, json: { Key: "test" } });
        }
      }
      if (u.hostname === "secret-share-nine.vercel.app")
        return route.fulfill({
          headers,
          json: {
            path:
              rows.find((r) => r.kind === "image")?.content + ".clipboard.png",
          },
        });
      return route.abort();
    });
    await ctx.addInitScript(() => {
      const makeArea = () => {
        const data = {};
        return {
          get: async (key) =>
            typeof key === "string" ? { [key]: data[key] } : { ...data },
          set: async (values) => Object.assign(data, values),
          remove: async (key) => {
            delete data[key];
          },
        };
      };
      window.chrome = {
        storage: {
          local: makeArea(),
          session: makeArea(),
          onChanged: { addListener() {}, removeListener() {} },
        },
        windows: { getCurrent: async () => ({ id: 1 }) },
        permissions: { request: async () => true },
      };
    });
    const page = await ctx.newPage();
    await page.goto("http://127.0.0.1:8765/sidepanel.html");
    page.on("pageerror", (e) => console.error("PAGE ERROR", e.message));
    await page.getByLabel("Email").fill("test@example.com");
    await page.getByLabel("Password").fill("test-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page
      .getByRole("heading", { name: "Inbox" })
      .waitFor({ timeout: 15000 });
    await page.getByLabel("Text or link").fill("https://example.com/test");
    await page.getByRole("button", { name: "Share", exact: true }).click();
    await page.getByText("https://example.com/test", { exact: true }).waitFor();
    await page.getByLabel("Text or link").evaluate((element, bytes) => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File([new Uint8Array(bytes)], "pasted.png", { type: "image/png" }),
      );
      element.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData: transfer,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, Array.from(png));
    await page.getByAltText("Selected image").waitFor();
    await page.getByRole("button", { name: "Remove image" }).click();
    await page.getByLabel("Text or link").evaluate((element) => {
      const transfer = new DataTransfer();
      transfer.setData("text/plain", "hello");
      if (
        !element.dispatchEvent(
          new ClipboardEvent("paste", {
            clipboardData: transfer,
            bubbles: true,
            cancelable: true,
          }),
        )
      )
        throw new Error("Text paste was intercepted");
    });
    await page.locator("input[type=file]").setInputFiles({
      name: "sample.png",
      mimeType: "image/png",
      buffer: png,
    });
    await page.getByRole("button", { name: "Share", exact: true }).click();
    await page.getByRole("button", { name: "Copy image" }).waitFor();
    await page.getByAltText("Shared image").waitFor();
    if (
      !storageReads.length ||
      storageReads.some((p) => p.includes(".clipboard.png"))
    )
      throw new Error(
        "Preview must load the original image independently of clipboard preparation.",
      );
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: "http://127.0.0.1:8765",
    });
    await page.getByRole("button", { name: "Copy image" }).click();
    await page.getByText("Copied to clipboard.").waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: "Delete item" }).first().click();
    await page.getByRole("button", { name: "Confirm delete" }).click();
    await page.getByText("Deleted.", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.getByRole("heading", { name: "Sign in" }).waitFor();
    console.log(
      "PASS: mocked panel load, login, link share, image paste, text paste, image upload, copy, delete, sign out (mock backend)",
    );
  } finally {
    await ctx.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
