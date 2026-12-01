import { closeDb, ensureIndexes } from "../src/config/db"; // adjust the path

async function main() {
  await ensureIndexes();
  console.log("Done.");
}

main()
  .catch((err) => {
    console.error("Index creation failed:", err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
