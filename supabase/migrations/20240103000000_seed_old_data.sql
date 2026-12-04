-- Migration neutralisée pour l'installation propre (base Supabase d'Alexis, déc. 2026).
-- Elle importait les données de l'ancienne app web (profils, Yermats, bars,
-- commentaires…). La nouvelle base de l'app iPhone démarre vide : aucune donnée
-- personnelle de l'ancienne app n'y est reprise. L'export d'origine reste dans
-- l'historique git (commit 8a51358) et dans old_database/.
SELECT 1;
