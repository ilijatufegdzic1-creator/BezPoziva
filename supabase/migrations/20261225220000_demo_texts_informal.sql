-- The whole product now says „ti“, and so do the two demo salons: the about
-- text of both and three service descriptions of Studio LUNA. Matched by
-- workspace and by the old words, so a text changed since then stays as it is
-- and running this again changes nothing.

-- Barber Studio (the hair demo)
update public.site_settings
set about_text = $about$Barber Studio je berbernica u centru Beograda, u Knez Mihailovoj. Šišanje, fade, brada i brijanje, bez žurbe i bez čekanja u redu.

Radimo klasično i fade šišanje, sređivanje i brijanje brade, brijanje glave i farbanje kose. Pre svakog šišanja kratko popričamo o tome šta želiš, da iz stolice ustaneš sa frizurom koju je lako održavati.

Termin zakazuješ online za manje od minuta, u vreme koje ti odgovara. Dođeš u zakazano vreme i stolica te čeka.$about$,
    updated_at = now()
where workspace_id = '00000000-0000-4000-8000-000000000001'
  and about_text like '%stolica Vas čeka%';

-- Studio LUNA (the beauty demo)
update public.site_settings
set about_text = $about$Studio LUNA je kozmetički studio za negu lica, tela i noktiju u mirnoj, pažljivo uređenoj atmosferi.

Radimo manikir i pedikir, tretmane lica, trepavice i obrve, depilaciju, masažu i šminkanje. Svaki tretman prilagođavamo tvojoj koži i tvom ritmu. Termin zakazuješ online, za manje od minuta.

Radujemo se tvojoj poseti.$about$,
    updated_at = now()
where workspace_id = '00000000-0000-4000-8000-000000000002'
  and about_text like '%Radujemo se Vašoj poseti%';

update public.services
set details = replace(replace(replace(details,
      'Idealno ako vam se', 'Idealno ako ti se'),
      'prilagođeno vašem tipu kože', 'prilagođeno tvom tipu kože'),
      'prilagođavamo vašem licu', 'prilagođavamo tvom licu')
where workspace_id = '00000000-0000-4000-8000-000000000002'
  and details ~ '(ako vam se|vašem tipu kože|vašem licu)';
