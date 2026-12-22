import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { Domain, Task, TaskSchema } from "./schema.js";

export interface LoadedTaskEntry {
  task: Task;
  filePath: string;
  relativePath: string;
  rawContent: string;
}

export interface LoadedDataset {
  datasetPath: string;
  datasetSha256: string;
  tasks: Task[];
  entries: LoadedTaskEntry[];
}

export interface DatasetLoadError {
  filePath: string;
  message: string;
}

export class DatasetValidationError extends Error {
  readonly errors: DatasetLoadError[];

  constructor(errors: DatasetLoadError[]) {
    const summary = errors
      .map((e) => `- ${e.filePath}: ${e.message}`)
      .join("\n");
    super(`Dataset validation failed (${errors.length} error(s)):\n${summary}`);
    this.name = "DatasetValidationError";
    this.errors = errors;
  }
}

async function collectYamlFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectYamlFiles(fullPath)));
    } else if (
      entry.isFile() &&
      (entry.name.endsWith(".yaml") || entry.name.endsWith(".yml"))
    ) {
      files.push(fullPath);
    }
  }

  return files.sort((a, b) => a.localeCompare(b));
}

export function computeDatasetSha256(
  entries: Array<{ id: string; relativePath: string; rawContent: string }>
): string {
  const sorted = [...entries].sort((a, b) => a.id.localeCompare(b.id));
  const hash = createHash("sha256");
  for (const item of sorted) {
    hash.update(item.relativePath);
    hash.update("\n");
    hash.update(item.rawContent);
    hash.update("\n");
  }
  return hash.digest("hex");
}

export async function loadDataset(
  datasetDir: string,
  options?: { domain?: Domain }
): Promise<LoadedDataset> {
  const resolvedDir = path.resolve(datasetDir);

  let dirStat;
  try {
    dirStat = await stat(resolvedDir);
  } catch {
    throw new DatasetValidationError([
      { filePath: resolvedDir, message: "Dataset directory does not exist" },
    ]);
  }

  if (!dirStat.isDirectory()) {
    throw new DatasetValidationError([
      { filePath: resolvedDir, message: "Dataset path is not a directory" },
    ]);
  }

  const yamlFiles = await collectYamlFiles(resolvedDir);
  if (yamlFiles.length === 0) {
    throw new DatasetValidationError([
      { filePath: resolvedDir, message: "No YAML task files found" },
    ]);
  }

  const errors: DatasetLoadError[] = [];
  const entries: LoadedTaskEntry[] = [];
  const seenIds = new Map<string, string>();

  for (const filePath of yamlFiles) {
    const relativePath = path
      .relative(resolvedDir, filePath)
      .split(path.sep)
      .join("/");

    let rawContent: string;
    try {
      rawContent = await readFile(filePath, "utf8");
    } catch (err) {
      errors.push({
        filePath: relativePath,
        message: `Failed to read file: ${err instanceof Error ? err.message : String(err)}`,
      });
      continue;
    }

    let parsedYaml: unknown;
    try {
      parsedYaml = parseYaml(rawContent);
    } catch (err) {
      errors.push({
        filePath: relativePath,
        message: `Invalid YAML: ${err instanceof Error ? err.message : String(err)}`,
      });
      continue;
    }

    const result = TaskSchema.safeParse(parsedYaml);
    if (!result.success) {
      const issues = result.error.issues
        .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("; ");
      errors.push({
        filePath: relativePath,
        message: issues,
      });
      continue;
    }

    const task = result.data;
    const existingFile = seenIds.get(task.id);
    if (existingFile) {
      errors.push({
        filePath: relativePath,
        message: `Duplicate task ID "${task.id}" (already defined in ${existingFile})`,
      });
      continue;
    }
    seenIds.set(task.id, relativePath);

    entries.push({
      task,
      filePath,
      relativePath,
      rawContent,
    });
  }

  if (errors.length > 0) {
    throw new DatasetValidationError(errors);
  }

  const filteredEntries = options?.domain
    ? entries.filter((e) => e.task.domain === options.domain)
    : entries;

  filteredEntries.sort((a, b) => a.task.id.localeCompare(b.task.id));

  const datasetSha256 = computeDatasetSha256(
    filteredEntries.map((e) => ({
      id: e.task.id,
      relativePath: e.relativePath,
      rawContent: e.rawContent,
    }))
  );

  return {
    datasetPath: datasetDir,
    datasetSha256,
    tasks: filteredEntries.map((e) => e.task),
    entries: filteredEntries,
  };
}
