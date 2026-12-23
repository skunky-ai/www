import {writeFile, rename} from "node:fs/promises";
import {collect} from "../directory/gleif.mjs";

const output = process.argv[2];
if (!output) throw new Error("Provide an output JSON path.");
const records = await collect();
if (!records.length) throw new Error("Refusing to publish an empty directory.");
await writeFile(output + ".tmp", JSON.stringify({version: 1, collectedAt: new Date().toISOString(), records}));
await rename(output + ".tmp", output);
console.log("Collected " + records.length + " distinct South African business records.");
