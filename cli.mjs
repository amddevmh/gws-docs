#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { validateSpec } from "./lib/schema.mjs";
import { renderDoc } from "./lib/render-doc.mjs";

function usage() {
  console.log(`Usage:
  gws-docs render <spec.json> [--folder-id <id>] [--folder-name <name>] [--parent-id <id>]

Commands:
  render    Render a Google Doc from a structured JSON spec
`);
}

async function loadSpec(filePath) {
  const resolved = path.resolve(filePath);
  const raw = await fs.readFile(resolved, "utf8");
  const parsed = JSON.parse(raw);
  return validateSpec(parsed);
}

function parseOptions(args) {
  const options = {};

  for (let index = 0; index < args.length; index += 1) {
    const current = args[index];
    const next = args[index + 1];

    if (current === "--folder-id") {
      if (!next || next.startsWith("--")) throw new Error("--folder-id requires a value");
      options.folderId = next;
      index += 1;
      continue;
    }
    if (current === "--folder-name") {
      if (!next || next.startsWith("--")) throw new Error("--folder-name requires a value");
      options.folderName = next;
      index += 1;
      continue;
    }
    if (current === "--parent-id") {
      if (!next || next.startsWith("--")) throw new Error("--parent-id requires a value");
      options.parentId = next;
      index += 1;
      continue;
    }

    throw new Error(`Unknown argument: ${current}`);
  }

  return options;
}

function applyDestinationOverrides(spec, options) {
  if (options.folderId && options.folderName) {
    throw new Error("Pass either --folder-id or --folder-name, not both.");
  }

  const destination = { ...(spec.destination ?? {}) };

  if (options.folderId) {
    destination.folderId = options.folderId;
    delete destination.folderName;
  }

  if (options.folderName) {
    destination.folderName = options.folderName;
    delete destination.folderId;
  }

  if (options.parentId) destination.parentId = options.parentId;

  if (!destination.folderId && !destination.folderName) {
    throw new Error("A destination is required. Provide destination in the spec or pass --folder-id / --folder-name.");
  }

  return validateSpec({
    ...spec,
    destination,
  });
}

async function main() {
  const [, , command, arg, ...rest] = process.argv;

  if (!command || command === "--help" || command === "-h") {
    usage();
    process.exit(0);
  }

  if (command !== "render" || !arg) {
    usage();
    process.exit(1);
  }

  const spec = await loadSpec(arg);
  const options = parseOptions(rest);
  const resolvedSpec = applyDestinationOverrides(spec, options);
  const result = renderDoc(resolvedSpec);
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
