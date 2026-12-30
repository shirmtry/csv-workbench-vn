const fs = require("node:fs/promises");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
(async () => {
  const dist = path.join(root, "dist");
  await fs.rm(dist, { recursive: true, force: true });
  await fs.mkdir(path.join(dist, "vendor"), { recursive: true });
  await fs.cp(path.join(root, "web"), dist, { recursive: true });
  await fs.copyFile(
    path.join(root, "../papaparse.js"),
    path.join(dist, "vendor/papaparse.js"),
  );
  await fs.copyFile(
    path.join(root, "../LICENSE"),
    path.join(dist, "LICENSE.txt"),
  );
  await fs.writeFile(path.join(dist, ".nojekyll"), "");
  console.log("CSV Workbench built with the cloned PapaParse source.");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
