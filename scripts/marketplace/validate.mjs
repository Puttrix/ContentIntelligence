// Validates umbraco-marketplace.json against the Marketplace's published JSON schema (US-1203).
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";

const schemaUrl = "https://marketplace.umbraco.com/umbraco-marketplace-schema.json";
const file = process.argv[2] ?? "umbraco-marketplace.json";
const doc = JSON.parse(readFileSync(file, "utf8"));
const schema = await (await fetch(schemaUrl)).json();

// The schema's URL pattern escapes ':' ("\\:"), which JavaScript rejects in Unicode mode,
// so patterns are compiled without the "u" flag, as .NET-style validators read them.
const regExp = (pattern, flags) => new RegExp(pattern, flags.replace("u", ""));
regExp.code = "new RegExp";
const ajv = new Ajv2020({ allErrors: true, strict: false, code: { regExp } });
const validate = ajv.compile(schema);
if (!validate(doc)) {
  console.error(`${file} does not match ${schemaUrl}:`);
  for (const e of validate.errors) console.error(`  ${e.instancePath || "/"} ${e.message}`);
  process.exit(1);
}

// Checks the schema can't express: what this listing must contain (US-1203 acceptance criteria).
const problems = [];
if (doc.Category !== "Analytics & Insights") problems.push("Category must be 'Analytics & Insights'.");
if (doc.AlternateCategory !== "Editor Tools") problems.push("AlternateCategory must be 'Editor Tools'.");
for (const key of ["PackageType", "LicenseTypes", "Tags", "AuthorDetails", "DocumentationUrl", "IssueTrackerUrl"])
  if (doc[key] === undefined || (Array.isArray(doc[key]) && doc[key].length === 0)) problems.push(`${key} is missing.`);
if ((doc.Screenshots ?? []).length < 3) problems.push("At least three screenshots are needed (US-1204).");
for (const s of doc.Screenshots ?? []) if (!s.Caption) problems.push(`Screenshot ${s.ImageUrl ?? s.VideoUrl} has no caption.`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${file} is valid.`);
