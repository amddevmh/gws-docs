import { spawnSync } from "node:child_process";

function stripNoise(stdout) {
  return stdout
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("Using keyring backend:"))
    .join("\n")
    .trim();
}

export function runGws(args, inputLabel) {
  const result = spawnSync("gws", args, {
    encoding: "utf8",
  });

  if (result.status !== 0) {
    const stderr = result.stderr?.trim();
    const stdout = result.stdout?.trim();
    throw new Error(
      [
        `gws command failed: gws ${args.join(" ")}`,
        inputLabel ? `context: ${inputLabel}` : "",
        stderr ? `stderr: ${stderr}` : "",
        stdout ? `stdout: ${stdout}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }

  return result.stdout ?? "";
}

export function runGwsJson(args, inputLabel) {
  const stdout = runGws(args, inputLabel);
  const cleaned = stripNoise(stdout);

  if (!cleaned) return null;

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    throw new Error(
      `Failed to parse gws JSON output${inputLabel ? ` for ${inputLabel}` : ""}: ${error.message}\n${cleaned}`,
    );
  }
}
