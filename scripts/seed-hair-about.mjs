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

const WORKSPACE = "00000000-0000-4000-8000-000000000001";
const BUCKET = "site-assets";
const assetsDir = resolve(
  process.env.USERPROFILE ?? "",
  ".cursor/projects/c-Users-ilija-OneDrive-Desktop-FSDemo/assets",
);

const ABOUT_TEXT = `Dobrodošli u naš frizerski salon. Ovde radimo šišanje, feniranje i negu kose u mirnoj, prijatnoj atmosferi — bez žurbe i sa pažnjom na svaki detalj.

Bilo da tražite klasičan muški fade, svežu žensku frizuru ili uređivanje brade, dogovorimo stil koji vam odgovara. Koristimo proverene tehnike i proizvode, a termin zakažete online u par klikova.

Radujemo se vašoj poseti.`;

const EMPLOYEES = [
  {
    id: "00000000-0000-4000-8000-000000000011",
    file: "employee-jelena.jpg",
    bio: "Specijalizovana za žensko šišanje i feniranje. Pažljivo sluša želje i predlaže stil koji pristaje obliku lica i svakodnevici.",
  },
  {
    id: "00000000-0000-4000-8000-000000000012",
    file: "employee-nikola.jpg",
    bio: "Muško šišanje i brada. Precizan rad, čisti linije i saveti za održavanje između termina.",
  },
  {
    id: "1e47007a-c12a-4ad7-b2c4-3d526a503482",
    file: "employee-marko.jpg",
    bio: "Iskusan frizer i deo tima od početka. Vodi računa o celokupnom utisku — od saveta do završnog izgleda.",
  },
];

const SALON_FILES = [
  "about-salon-1.jpg",
  "about-salon-2.jpg",
  "about-salon-3.jpg",
];

const supabase = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const upload = async (path, filePath) => {
  const bytes = readFileSync(filePath);
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
    upsert: true,
    contentType: "image/jpeg",
  });
  if (error) throw new Error(`${path}: ${error.message}`);
  console.log("uploaded", path);
};

const main = async () => {
  for (const name of [...SALON_FILES, ...EMPLOYEES.map((e) => e.file)]) {
    const full = resolve(assetsDir, name);
    if (!existsSync(full)) throw new Error(`Missing image: ${full}`);
  }

  const aboutRows = [];
  for (let i = 0; i < SALON_FILES.length; i += 1) {
    const id = randomUUID();
    const path = `about-${id}.jpg`;
    await upload(path, resolve(assetsDir, SALON_FILES[i]));
    aboutRows.push({ id, path, sort_order: i });
  }

  for (const employee of EMPLOYEES) {
    const path = `employee-${employee.id}.jpg`;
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
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", WORKSPACE);
  if (settingsError) throw new Error(settingsError.message);

  console.log("seed complete");
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
