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

- `src/app` — App Router (javni sajt, `/admin`, `/teren`, `/termin`, API cron i Telegram webhook)
- `src/app/admin/actions/` — server akcije po domenu (session, appointments, services, …)
- `src/components` — UI (booking koraci, admin, Dialog)
- `src/lib` — booking/scheduling logika, sesije, Supabase klijenti; `tenant.ts` određuje salon po domenu
- `supabase/migrations` — SQL migracije (primeniti redom na projekat)

## Supabase

Koristi **publishable** i **secret** ključeve (ne legacy `anon` / `service_role`). Migracije su u `supabase/migrations/`. Posle kloniranja projekta primeni ih (Supabase CLI ili SQL editor).

## Cron

`GET`/`POST` `/api/cron/daily-review` sa headerom `Authorization: Bearer <CRON_SECRET>` šalje večernji Telegram pregled svakom aktivnom salonu, a nama spisak pretplata koje ističu u narednih 7 dana ili kasne.

## Jedan projekat, više salona

Svi saloni rade iz jednog Vercel projekta i jedne baze. Salon se određuje po domenu zahteva: tabela `workspace_hosts` vezuje host za salon, a `salon_accounts` čuva sve što je po salonu (lozinka, Telegram, pretplata, agent).

- **Demo** (`frizer-demo.bezpoziva.rs`, `kozmeticki-demo.bezpoziva.rs`): gost sa demo lozinkom dobija svoju privremenu kopiju.
- **Klijent**: salon vrste `client`, sa svojom lozinkom, bez gost uloge i bez prodajnih elemenata.
- Host koji nije u tabeli (preview adrese, `localhost`) prikazuje demo iz `CANONICAL_WORKSPACE_ID`.
- Lokalno `ime.localhost:3000` znači isto što i `ime.bezpoziva.rs`, pa se svaki salon otvara pod svojim hostom: `frizer-demo.localhost:3000`, `luna.localhost:3000`.
- **Marketing**: `NEXT_PUBLIC_MARKETING_URL` (bezpoziva.rs). `/site` i `/teren` postoje samo tamo; lokalno `MARKETING_HOST=1` forsira marketing ponašanje.

## Novi klijent

1. `/teren` → **Saloni** → **Novi salon**: ime, adresa, šablon (frizerski, kozmetički ili prazan), plan i cena, agent i provizija.
2. Posle čuvanja stranica prikazuje sajt (`ime.bezpoziva.rs`), admin, lozinku (samo tada) i Telegram link, uz gotovu poruku za klijenta.
3. U adminu salona (ulaz i sa `OWNER_PASSWORD`) uneti usluge, cene, zaposlene, radno vreme i slike.
4. Vlasnik otvori Telegram link i pritisne Start; od tada mu stižu nove rezervacije i večernji pregled.

**Sopstveni domen.** Na kartici salona upisati domen, zatim ga dodati u Vercel projekat (Settings → Domains, sa „www” i bez) i kod registra uneti DNS zapise koje Vercel prikaže. `ime.bezpoziva.rs` ostaje kao rezervna adresa.

**Uplate.** „Evidentiraj uplatu” na kartici salona pomera „plaćeno do”. Kad pretplata ističe ili kasni, salon se pojavljuje u pregledu i u večernjoj Telegram poruci; pauzira se ručno. Pauziran salon prikazuje sajt, ali ne prima rezervacije.

### Jednokratno podešavanje

- Vercel: domen `*.bezpoziva.rs` na projektu (bezpoziva.rs je na Vercel nameserverima).
- Telegram: `TELEGRAM_WEBHOOK_SECRET` u env. Webhook se sam registruje: cron `/api/cron/telegram-webhook` svakog sata proverava da Telegram zove `https://www.bezpoziva.rs/api/telegram/webhook` sa tim ključem i da šalje i poruke i pritiske dugmadi (`callback_query`), i popravi šta fali.
