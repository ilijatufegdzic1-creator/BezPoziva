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

const WORKSPACE = "00000000-0000-4000-8000-000000000002";
const BUCKET = "site-assets";
const assetsDir = resolve(
  process.env.USERPROFILE ?? "",
  ".cursor/projects/c-Users-ilija-OneDrive-Desktop-FSDemo/assets",
);

const ABOUT_TEXT = `Dobrodošli u Studio LUNA — kozmetički studio za negu lica, noktiju i lepote u mirnoj, pažljivo uređenoj atmosferi.

Radimo manikir, tretmane lica, trepavice, obrve i više, uz savete prilagođene vašoj koži i ritmu. Termin zakažete online u par klikova.

Radujemo se vašoj poseti.`;

const EMPLOYEES = [
  {
    id: "00000000-0000-4000-8000-000000000021",
    file: "employee-mila.jpg",
    bio: "Specijalizovana za tretmane lica i negu kože. Pažljivo bira protokol prema tipu kože i željenom rezultatu.",
  },
  {
    id: "00000000-0000-4000-8000-000000000022",
    file: "employee-sara.jpg",
    bio: "Nokti i manikir. Precizan rad, uredne linije i predlozi boja koji traju kroz svakodnevicu.",
  },
  {
    id: "00000000-0000-4000-8000-000000000023",
    file: "employee-nina.jpg",
    bio: "Trepavice i obrve. Blag pristup, prirodan izgled i saveti za održavanje između termina.",
  },
  {
    id: "00000000-0000-4000-8000-000000000024",
    file: "employee-ivana.jpg",
    bio: "Šminkanje i finalni look. Usklađuje stil sa prilikom — od dnevnog makeupa do večernjeg izlaska.",
  },
];

const SALON_FILES = [
  "beauty-salon-1.jpg",
  "beauty-salon-2.jpg",
  "beauty-salon-3.jpg",
];

const supabase = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const assetPath = (fileName) => `${WORKSPACE}/${fileName}`;

const detectContentType = (filePath) => {
  const bytes = readFileSync(filePath);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return "image/webp";
  }
  return "image/jpeg";
};

const upload = async (path, filePath) => {
  const bytes = readFileSync(filePath);
  const contentType = detectContentType(filePath);
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
    upsert: true,
    contentType,
  });
  if (error) {
    throw new Error(`${path}: ${error.message || JSON.stringify(error)}`);
  }
  console.log("uploaded", path, contentType);
};

const main = async () => {
  for (const name of [...SALON_FILES, ...EMPLOYEES.map((e) => e.file)]) {
    const full = resolve(assetsDir, name);
    if (!existsSync(full)) throw new Error(`Missing image: ${full}`);
  }

  const aboutRows = [];
  for (let i = 0; i < SALON_FILES.length; i += 1) {
    const id = randomUUID();
    const path = assetPath(`about-${id}.jpg`);
    await upload(path, resolve(assetsDir, SALON_FILES[i]));
    aboutRows.push({ id, path, sort_order: i });
  }

  for (const employee of EMPLOYEES) {
    const path = assetPath(`employee-${employee.id}.jpg`);
    await upload(path, resolve(assetsDir, employee.file));
    const { error } = await supabase
      .from("employees")
      .update({ photo_path: path, about_bio: employee.bio })
      .eq("id", employee.id)
      .eq("workspace_id", WORKSPACE);
    if (error) throw new Error(`employee ${employee.id}: ${error.message}`);
    console.log("employee updated", employee.id);
  }

  const { error: delError } = await supabase
    .from("site_about_images")
    .delete()
    .eq("workspace_id", WORKSPACE);
  if (delError) throw new Error(delError.message);

  const { error: insertError } = await supabase.from("site_about_images").insert(
    aboutRows.map((row) => ({
      id: row.id,
      workspace_id: WORKSPACE,
      path: row.path,
      sort_order: row.sort_order,
    })),
  );
  if (insertError) throw new Error(insertError.message);

  const { error: settingsError } = await supabase
    .from("site_settings")
    .update({
      about_text: ABOUT_TEXT,
      about_visible: true,
      about_team_visible: true,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", WORKSPACE);
  if (settingsError) throw new Error(settingsError.message);

  console.log("beauty about seed complete");
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
