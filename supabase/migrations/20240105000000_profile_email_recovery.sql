-- Migration: add email to profiles + email-based profile recovery trigger
-- Allows existing users from the old Google OAuth project to recover their
-- profiles when signing in via email OTP on the new project.

-- ============================================================
-- 1. Add email column to profiles
-- ============================================================
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_email_key
  ON public.profiles(email)
  WHERE email IS NOT NULL;

-- Populate email for any profiles already linked to a real auth.users
UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.user_id = u.id AND p.email IS NULL;

-- ============================================================
-- 2. (retiré pour l'installation propre : e-mails des 836 profils de l'ancienne base)
-- ============================================================

-- 3. (retiré pour l'installation propre : correctif ponctuel lié à l'ancienne base)


-- ============================================================
-- 4. Rewrite handle_new_user trigger: link orphaned profile by email
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  base_username TEXT;
  final_username TEXT;
  counter       INTEGER := 0;
  old_profile   RECORD;
BEGIN
  -- Look for an orphaned profile (no matching auth.users) with this email
  SELECT p.id, p.user_id INTO old_profile
  FROM public.profiles p
  WHERE p.email = NEW.email
    AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.user_id)
  LIMIT 1;

  IF old_profile.id IS NOT NULL THEN
    -- Re-link all tables to the new auth UUID
    UPDATE public.performances          SET user_id        = NEW.id WHERE user_id        = old_profile.user_id;
    UPDATE public.user_follows          SET follower_id    = NEW.id WHERE follower_id    = old_profile.user_id;
    UPDATE public.user_follows          SET following_id   = NEW.id WHERE following_id   = old_profile.user_id;
    UPDATE public.bar_follows           SET user_id        = NEW.id WHERE user_id        = old_profile.user_id;
    UPDATE public.performance_yermats   SET user_id        = NEW.id WHERE user_id        = old_profile.user_id;
    UPDATE public.performance_comments  SET user_id        = NEW.id WHERE user_id        = old_profile.user_id;
    UPDATE public.notifications         SET user_id        = NEW.id WHERE user_id        = old_profile.user_id;
    UPDATE public.notifications         SET source_user_id = NEW.id WHERE source_user_id = old_profile.user_id;
    UPDATE public.push_subscriptions    SET user_id        = NEW.id WHERE user_id        = old_profile.user_id;
    UPDATE public.user_roles            SET user_id        = NEW.id WHERE user_id        = old_profile.user_id;
    UPDATE public.monthly_medals        SET user_id        = NEW.id WHERE user_id        = old_profile.user_id;
    UPDATE public.profiles SET user_id = NEW.id, email = NEW.email WHERE id = old_profile.id;
    RETURN NEW;
  END IF;

  -- No orphaned profile → create a fresh one
  base_username := lower(regexp_replace(split_part(NEW.email, '@', 1), '[^a-z0-9_]', '', 'g'));
  IF length(base_username) < 3 THEN base_username := 'user' || base_username; END IF;
  final_username := base_username;
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = final_username) LOOP
    counter := counter + 1;
    final_username := base_username || counter::TEXT;
  END LOOP;

  INSERT INTO public.profiles (user_id, username, avatar_url, email)
  VALUES (NEW.id, final_username, NEW.raw_user_meta_data ->> 'avatar_url', NEW.email);
  RETURN NEW;
END;
$$;
