import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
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

const HAIR = "00000000-0000-4000-8000-000000000001";
const BUCKET = "site-assets";
const supabase = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const main = async () => {
  const { data: source, error: sourceError } = await supabase
    .from("site_about_images")
    .select("id, path, sort_order")
    .eq("workspace_id", HAIR)
    .order("sort_order");
  if (sourceError) throw new Error(sourceError.message);
  if (!source?.length) {
    console.error("No about images on hair canonical");
    process.exit(1);
  }

  for (const img of source) {
    const { data: blob, error } = await supabase.storage
      .from(BUCKET)
      .download(img.path);
    if (error || !blob) {
      console.error("missing storage file", img.path, error?.message);
      process.exit(1);
    }
    console.log("ok storage", img.path, blob.size);
  }

  const { data: workspaces, error: wsError } = await supabase
    .from("demo_workspaces")
    .select("id, kind");
  if (wsError) throw new Error(wsError.message);

  for (const ws of workspaces ?? []) {
    if (ws.id === HAIR) {
      console.log("skip canonical", ws.id);
      continue;
    }

    const { error: delError } = await supabase
      .from("site_about_images")
      .delete()
      .eq("workspace_id", ws.id);
    if (delError) throw new Error(delError.message);

    const rows = [];
    for (const img of source) {
      const id = randomUUID();
      const fileName = `about-${id}.jpg`;
      const destPath =
        ws.id === HAIR ? fileName : `${ws.id}/${fileName}`;
      const { error: copyError } = await supabase.storage
        .from(BUCKET)
        .copy(img.path, destPath);
      if (copyError) {
        // overwrite if exists
        const { data: blob, error: dlError } = await supabase.storage
          .from(BUCKET)
          .download(img.path);
        if (dlError || !blob) throw new Error(dlError?.message ?? "download");
        const bytes = Buffer.from(await blob.arrayBuffer());
        const { error: upError } = await supabase.storage
          .from(BUCKET)
          .upload(destPath, bytes, { upsert: true, contentType: "image/jpeg" });
        if (upError) throw new Error(upError.message);
      }
      rows.push({
        id,
        workspace_id: ws.id,
        path: destPath,
        sort_order: img.sort_order,
      });
    }

    const { error: insertError } = await supabase
      .from("site_about_images")
      .insert(rows);
    if (insertError) throw new Error(insertError.message);

    await supabase
      .from("site_settings")
      .update({ updated_at: new Date().toISOString() })
      .eq("workspace_id", ws.id);

    console.log("restored", rows.length, "images ->", ws.id, ws.kind);
  }

  await supabase
    .from("site_settings")
    .update({ updated_at: new Date().toISOString() })
    .eq("workspace_id", HAIR);

  console.log("done; hair already had", source.length, "images");
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
