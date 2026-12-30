const { test, expect } = require("@playwright/test");
const Papa = require("../../papaparse.js");
async function load(page, text, name = "sample.csv") {
  await page
    .locator("#file-input")
    .setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
}
async function exported(page, format = "json") {
  await page.locator("#open-export").click();
  await page.locator("#export-format").selectOption(format);
  const pending = page.waitForEvent("download");
  await page.locator("#download-data").click();
  const file = await pending;
  const stream = await file.createReadStream();
  let text = "";
  for await (const chunk of stream) text += chunk;
  return { file, text };
}
test("detects UTF-16 spreadsheet BOMs and preserves Vietnamese text", async ({
  page,
}) => {
  await page.goto("./");
  const le = Buffer.from("\uFEFFMã,Tên\n001,Cà phê", "utf16le");
  await load(page, le, "utf16.csv");
  await expect(page.locator("#encoding")).toHaveValue("utf-16le");
  await expect(page.locator("#table-body")).toContainText("Cà phê");
  const be = Buffer.from(le);
  be.swap16();
  await load(page, be, "big-endian.csv");
  await expect(page.locator("#encoding")).toHaveValue("utf-16be");
  const result = await exported(page);
  expect(JSON.parse(result.text)[0]).toEqual({ Mã: "001", Tên: "Cà phê" });
});
test("filters, sorts, paginates and exports every matching row rather than one page", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await expect(page.locator("#row-count")).toHaveText("50");
  await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
  const data = Array.from({ length: 60 }, (_, i) => [
    String(i + 1).padStart(4, "0"),
    String(60 - i),
    i % 3 ? "Hà Nội" : "Huế",
  ]);
  await load(
    page,
    Papa.unparse({ fields: ["Mã", "Số lượng", "Thành phố"], data }),
  );
  await expect(page.locator("#row-count")).toHaveText("60");
  await expect(page.locator("#table-body tr")).toHaveCount(25);
  await page.locator("#next-page").click();
  await expect(page.locator("#result-count")).toContainText("26–50");
  await page.getByRole("button", { name: /Số lượng/ }).click();
  await expect(
    page.locator("#table-body tr").first().locator("td").nth(2),
  ).toHaveText("1");
  await page.locator("#search").fill("ha noi");
  await expect(page.locator("#result-count")).toContainText(
    "/ 40 dòng sau lọc",
  );
  await expect(page.locator("#table-body tr")).toHaveCount(25);
  const result = await exported(page);
  const rows = JSON.parse(result.text);
  expect(rows).toHaveLength(40);
  expect(rows[0]["Mã"]).toMatch(/^0/);
  expect(rows.every((row) => row["Thành phố"] === "Hà Nội")).toBe(true);
  expect(errors).toEqual([]);
});
test("cleaning preserves originals, quoted newlines, Vietnamese and leading zeros", async ({
  page,
}) => {
  await page.goto("./");
  await load(
    page,
    'Mã;Ghi chú\n" 0012 ";"xin; chào\nViệt Nam"\n0012;"xin; chào\nViệt Nam"',
  );
  await expect(page.locator("#row-count")).toHaveText("2");
  await page.locator("#open-clean").click();
  await page.locator("#apply-clean").click();
  await expect(page.locator("#row-count")).toHaveText("1");
  const result = await exported(page);
  expect(JSON.parse(result.text)[0]).toEqual({
    Mã: "0012",
    "Ghi chú": "xin; chào\nViệt Nam",
  });
  await page.locator("#restore-original").click();
  await expect(page.locator("#row-count")).toHaveText("2");
});
test("CSV export protects formulas and unsafe cells are displayed as literal text", async ({
  page,
}) => {
  await page.goto("./");
  await load(
    page,
    Papa.unparse({
      fields: ["Mã", "Nội dung"],
      data: [
        ["001", "=1+1"],
        ["002", '<img src=x onerror="window.pwned=1">'],
      ],
    }),
  );
  await expect(page.locator("#table-body img")).toHaveCount(0);
  expect(await page.evaluate(() => window.pwned)).toBeUndefined();
  const result = await exported(page, "csv");
  expect(result.text.charCodeAt(0)).toBe(65279);
  const rows = Papa.parse(result.text.replace(/^\uFEFF/, "")).data;
  expect(rows[1]).toEqual(["001", "'=1+1"]);
});
test("invalid CSV preserves the open table and mobile data view fits", async ({
  page,
}) => {
  await page.goto("./");
  await load(page, 'A,B\n"unclosed,quote');
  await expect(page.locator("#error")).toContainText("CSV không hợp lệ");
  await expect(page.locator("#row-count")).toHaveText("50");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#search").fill("ca phe");
  await expect(page.locator("#result-count")).toContainText("/ 6 dòng sau lọc");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
  await page.locator("#open-profile").click();
  await expect(page.locator("#profile-panel")).toBeVisible();
  await page.getByRole("button", { name: "Đóng phân tích" }).click();
});
