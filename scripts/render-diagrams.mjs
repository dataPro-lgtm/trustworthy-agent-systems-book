import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

const cliVersion = "11.15.0";
const sourceDir = path.resolve("diagrams/chapter-02");
const outputDir = path.resolve("docs/public/diagrams/chapter-02");
const configPath = path.resolve("diagrams/mermaid-config.json");

await mkdir(outputDir, { recursive: true });

const sources = (await readdir(sourceDir))
  .filter((name) => name.endsWith(".mmd"))
  .sort();

for (const source of sources) {
  const inputPath = path.join(sourceDir, source);
  const outputPath = path.join(outputDir, source.replace(/\.mmd$/, ".svg"));
  const command = spawnSync(
    "npx",
    [
      "-y",
      `@mermaid-js/mermaid-cli@${cliVersion}`,
      "-i",
      inputPath,
      "-o",
      outputPath,
      "-c",
      configPath,
      "-b",
      "white",
    ],
    { stdio: "inherit" },
  );

  if (command.status !== 0) {
    process.exit(command.status ?? 1);
  }

  const svg = await readFile(outputPath, "utf8");
  const viewBox = svg.match(
    /viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/,
  );
  if (!viewBox) {
    throw new Error(`Missing viewBox in ${outputPath}`);
  }

  const normalized = svg.replace(
    'width="100%"',
    `width="${viewBox[3]}" height="${viewBox[4]}"`,
  );
  await writeFile(outputPath, normalized, "utf8");
  console.log(`rendered ${path.relative(process.cwd(), outputPath)}`);
}
