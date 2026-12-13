# FSDemo — salon rezervacije

Next.js aplikacija za online zakazivanje termina, admin panel, promo i marketing sajt (BezPoziva). Podaci su u Supabase (Postgres + Storage); email ide preko Resend-a, dnevni pregled preko Telegrama.

## Pokretanje

1. Kopiraj `.env.example` u `.env.local` i popuni vrednosti.
2. `npm install`
3. `npm run dev` → [http://localhost:3000](http://localhost:3000)

## Skripte

| Komanda | Opis |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Produkcijski build |
| `npm start` | Pokretanje build-a |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript (`tsc --noEmit`) |
| `npm test` | Vitest (jednom) |
| `npm run test:watch` | Vitest u watch režimu |

## Struktura

- `src/app` — App Router (javni sajt, `/admin`, `/teren`, `/termin`, API cron)
- `src/app/admin/actions/` — server akcije po domenu (session, appointments, services, …)
- `src/components` — UI (booking koraci, admin, Dialog)
- `src/lib` — booking/scheduling logika, sesije, Supabase klijenti
- `supabase/migrations` — SQL migracije (primeniti redom na projekat)

## Supabase

Koristi **publishable** i **secret** ključeve (ne legacy `anon` / `service_role`). Migracije su u `supabase/migrations/`. Posle kloniranja projekta primeni ih (Supabase CLI ili SQL editor).

## Cron

`GET`/`POST` `/api/cron/daily-review` sa headerom `Authorization: Bearer <CRON_SECRET>` šalje dnevni Telegram pregled za kanonski salon.

## Domeni

- **Salon** — rezervacije i admin na demo/produkcijskom hostu.
- **Marketing** — `NEXT_PUBLIC_MARKETING_URL` (npr. bezpoziva.rs); lokalno `MARKETING_HOST=1` može da forsira marketing ponašanje van produkcije.
- Demo linkovi: `NEXT_PUBLIC_HAIR_DEMO_URL`, `NEXT_PUBLIC_BEAUTY_DEMO_URL`.
