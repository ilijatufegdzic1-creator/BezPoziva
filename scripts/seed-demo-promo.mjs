// Uploads the hair demo's promo picture: scissors and a clipper, no words on
// it, so the text beside it can change with the season. The migration
// 20261222100000_demo_content_refresh.sql points promo_path at this file.
//
//   node scripts/seed-demo-promo.mjs
import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const envPath = resolve(root, ".env.local");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY");
  process.exit(1);
}

const BUCKET = "site-assets";
// The hair demo keeps its files at the bucket's root.
const TARGET = "promo-zima.jpg";
const source = resolve(
  process.env.USERPROFILE ?? "",
  ".cursor/projects/c-Users-ilija-OneDrive-Desktop-FSDemo/assets/promo-base.jpg",
);
if (!existsSync(source)) {
  console.error(`Missing picture: ${source}`);
  process.exit(1);
}

const supabase = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { error } = await supabase.storage
  .from(BUCKET)
  .upload(TARGET, readFileSync(source), {
    upsert: true,
    contentType: "image/jpeg",
  });
if (error) {
  console.error(error.message);
  process.exit(1);
}
console.log(`Uploaded ${TARGET}`);
