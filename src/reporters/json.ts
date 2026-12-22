import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { RunResult, RunResultSchema } from "../schema.js";

export async function writeJsonReport(
  outputPath: string,
  result: RunResult
): Promise<string> {
  const validated = RunResultSchema.parse(result);
  const resolved = path.resolve(outputPath);
  await mkdir(path.dirname(resolved), { recursive: true });
  await writeFile(resolved, `${JSON.stringify(validated, null, 2)}\n`, "utf8");
  return resolved;
}
