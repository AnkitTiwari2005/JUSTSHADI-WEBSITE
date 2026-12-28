/**
 * Default validation messages.
 *
 * API routes send the first issue's message to the form that posted it, so these keep the wording members already
 * see. Zod 4's own defaults read like compiler output ("Too small: expected string to have >=2 characters").
 * Messages written on a schema always win over these.
 */
import { z } from "zod";

const typeName = (v: unknown): string => {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "number") return Number.isNaN(v) ? "nan" : "number";
  return typeof v;
};

const quoted = (values: readonly unknown[]) => values.map((v) => (typeof v === "string" ? `'${v}'` : String(v))).join(" | ");

z.config({
  // Zod 4 compiles parsers with `new Function` where it can. Our Content-Security-Policy forbids that, and the
  // browser logs a violation even for zod's caught probe, so parsing stays interpreted.
  jitless: true,
  customError: (issue) => {
    switch (issue.code) {
      case "invalid_type": {
        if (issue.input === undefined) return "Required";
        if (issue.expected === "number" && (issue.input === Infinity || issue.input === -Infinity)) return "Number must be finite";
        if (issue.expected === "int") {
          return `Expected integer, received ${typeof issue.input === "number" && !Number.isNaN(issue.input) ? "float" : typeName(issue.input)}`;
        }
        return `Expected ${issue.expected}, received ${typeName(issue.input)}`;
      }
      case "invalid_value": {
        if (issue.input === undefined) return "Required";
        if (typeof issue.input !== "string") return `Expected ${quoted(issue.values)}, received ${typeName(issue.input)}`;
        return `Invalid enum value. Expected ${quoted(issue.values)}, received '${issue.input}'`;
      }
      case "too_small":
      case "too_big": {
        const small = issue.code === "too_small";
        const limit = String(small ? issue.minimum : issue.maximum);
        if (issue.origin === "string") return `String must contain ${small ? "at least" : "at most"} ${limit} character(s)`;
        if (issue.origin === "array") return `Array must contain ${small ? "at least" : "at most"} ${limit} element(s)`;
        return `Number must be ${small ? "greater" : "less"} than or equal to ${limit}`;
      }
      case "invalid_format":
        return issue.format === "email" ? "Invalid email" : "Invalid";
      default:
        return undefined; // zod's own wording
    }
  },
});
