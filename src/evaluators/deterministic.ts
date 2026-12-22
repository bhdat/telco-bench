import { ExpectedSpec } from "../schema.js";
import { EvaluationOutcome } from "./types.js";

function extractJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();

  // 1. Try fenced ```json ... ``` or ``` ... ``` block
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates: string[] = [];
  if (fencedMatch?.[1]) {
    candidates.push(fencedMatch[1].trim());
  }

  // 2. Try whole trimmed text
  candidates.push(trimmed);

  // 3. Try first { ... } substring
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // try next candidate
    }
  }

  return null;
}

export function evaluateDeterministic(
  responseText: string,
  expected: ExpectedSpec
): EvaluationOutcome {
  const caseSensitive = expected.case_sensitive === true;
  const trimmed = responseText.trim();
  const normalized = caseSensitive ? trimmed : trimmed.toLowerCase();

  const checks: Record<string, boolean> = {};
  const failures: string[] = [];

  if (expected.exact !== undefined) {
    const target = caseSensitive
      ? expected.exact.trim()
      : expected.exact.trim().toLowerCase();
    const ok = normalized === target;
    checks.exact = ok;
    if (!ok) {
      failures.push(`exact mismatch (expected "${expected.exact.trim()}")`);
    }
  }

  if (expected.regex !== undefined) {
    const re = new RegExp(expected.regex, caseSensitive ? "" : "i");
    const ok = re.test(trimmed);
    checks.regex = ok;
    if (!ok) {
      failures.push(`regex /${expected.regex}/ did not match`);
    }
  }

  if (expected.contains_all !== undefined) {
    const missing: string[] = [];
    for (const needle of expected.contains_all) {
      const target = caseSensitive ? needle : needle.toLowerCase();
      if (!normalized.includes(target)) {
        missing.push(needle);
      }
    }
    const ok = missing.length === 0;
    checks.contains_all = ok;
    if (!ok) {
      failures.push(`missing substrings: ${missing.join(", ")}`);
    }
  }

  if (expected.json_required_keys !== undefined) {
    const parsed = extractJsonObject(trimmed);
    if (!parsed) {
      checks.json_required_keys = false;
      failures.push("response does not contain a valid JSON object");
    } else {
      const keys = Object.keys(parsed);
      const missingKeys = expected.json_required_keys.filter((reqKey) => {
        if (caseSensitive) {
          return !Object.prototype.hasOwnProperty.call(parsed, reqKey);
        }
        const lowerReq = reqKey.toLowerCase();
        return !keys.some((k) => k.toLowerCase() === lowerReq);
      });
      const ok = missingKeys.length === 0;
      checks.json_required_keys = ok;
      if (!ok) {
        failures.push(`missing JSON keys: ${missingKeys.join(", ")}`);
      }
    }
  }

  const allPassed =
    Object.keys(checks).length > 0 &&
    Object.values(checks).every((v) => v === true);

  return {
    score: allPassed ? 1 : 0,
    passed: allPassed,
    safetyFail: false,
    details: {
      checks,
      failures,
    },
  };
}
