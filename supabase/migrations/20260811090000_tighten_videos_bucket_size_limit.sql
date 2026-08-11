-- Resserre le plafond de taille du bucket `videos` : 100 MB -> 12 MB.
--
-- Contexte : le quota d'egress Supabase est consommé à *chaque visionnage*, pas
-- une seule fois à l'upload. Un plafond de 100 MB permettait qu'un seul upload
-- raté (compression cliente indisponible, fichier caméra brut) coûte l'équivalent
-- de centaines de lectures normales, et c'est ce qui a contribué au dépassement
-- de quota ayant déclenché une restriction Fair Use (HTTP 402 sur toute l'API).
--
-- Dimensionnement : clips de 60 s max en 720p. Taille réelle observée sur les
-- 563 vidéos en production au 11/08/2026 : médiane 248 kB, p95 2,0 MB, max 7,6 MB.
-- 12 MB laisse une marge confortable au-dessus du pire cas constaté tout en
-- coupant les uploads pathologiques.

UPDATE storage.buckets
SET file_size_limit = 12582912  -- 12 MB
WHERE id = 'videos';
