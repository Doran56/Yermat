-- Installation propre de la base de l'app iPhone (projet Supabase d'Alexis).
-- Formats de Yermat : uniquement 25 cl et 50 cl d'eau (garde-fou App Review 1.4.3).
-- Les identifiants sont ceux de l'ancienne base, pour rester cohérents avec le
-- code et l'historique (migration 20260629215040).

ALTER TABLE public.challenge_types ADD COLUMN IF NOT EXISTS volume_ml integer;

-- Les formats créés par le schéma initial (« Cul sec 25cl / 50cl ») sont
-- remplacés : la base est vide, aucun Yermat ne les référence.
DELETE FROM public.challenge_types ct
WHERE NOT EXISTS (SELECT 1 FROM public.performances p WHERE p.challenge_type_id = ct.id);

INSERT INTO public.challenge_types (id, name, description, volume_ml, is_active)
VALUES
  ('4a5e7a4e-441a-40ee-9540-89c4979bd658', '25 cl',
   'Une bouteille ou un verre d''eau de 25 cl. Lance la vidéo, bois ton eau, arrête la vidéo.', 250, true),
  ('371140a5-8ce5-4037-8adb-8f35362771d4', '50 cl',
   'Une bouteille d''eau de 50 cl. Lance la vidéo, bois ton eau, arrête la vidéo.', 500, true)
ON CONFLICT (id) DO UPDATE
  SET name = EXCLUDED.name,
      description = EXCLUDED.description,
      volume_ml = EXCLUDED.volume_ml,
      is_active = true;

-- Garde-fou côté base : plus aucun format au-delà de 50 cl ne peut être actif.
UPDATE public.challenge_types SET is_active = false WHERE volume_ml IS NULL OR volume_ml > 500;
