import { writeFileSync } from "node:fs";

const value = process.env.SKUNKY_CONSOLE_ORIGIN?.trim();
let origin = null;
if (value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.origin !== value.replace(/\/$/, "")) {
    throw new Error("SKUNKY_CONSOLE_ORIGIN must be a bare HTTPS origin.");
  }
  origin = url.origin;
}
writeFileSync(process.argv[2], JSON.stringify({ origin }) + "\n");
