import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Garde-fous du chrono (App Review 1.4.3 / 4.3) : ils sont aussi appliqués côté
 * serveur par l'Edge Function `submit-performance` (champ `guardrails: true`).
 * Toute modification doit être faite aux deux endroits.
 */
export const GUARDRAILS = {
  /** Volume maximal d'un Yermat chronométré (le format 1 L n'est plus proposé). */
  maxVolumeMl: 500,
  /** Nombre maximal de Yermats chronométrés sur 24 heures glissantes. */
  maxAttemptsPer24h: 3,
  /** Délai minimal entre deux Yermats chronométrés, en minutes. */
  cooldownMinutes: 30,
} as const;

export interface AttemptQuota {
  used: number;
  remaining: number;
  /** Date à partir de laquelle un nouvel essai est possible, ou null si dès maintenant. */
  nextAllowedAt: Date | null;
}

/** Calcule le quota restant à partir des dates de création des derniers Yermats. */
export function computeQuota(createdAts: string[], now = new Date()): AttemptQuota {
  const dayAgo = now.getTime() - 24 * 60 * 60 * 1000;
  const recent = createdAts
    .map(d => new Date(d).getTime())
    .filter(t => t > dayAgo)
    .sort((a, b) => b - a);

  const used = recent.length;
  const remaining = Math.max(0, GUARDRAILS.maxAttemptsPer24h - used);

  let next = 0;
  if (recent.length > 0) {
    next = Math.max(next, recent[0] + GUARDRAILS.cooldownMinutes * 60 * 1000);
  }
  if (remaining === 0) {
    // Le plus ancien des essais comptés sort de la fenêtre de 24 h.
    next = Math.max(next, recent[GUARDRAILS.maxAttemptsPer24h - 1] + 24 * 60 * 60 * 1000);
  }

  return { used, remaining, nextAllowedAt: next > now.getTime() ? new Date(next) : null };
}

export function useAttemptQuota(userId: string | undefined) {
  return useQuery({
    queryKey: ['attempt-quota', userId],
    enabled: !!userId,
    staleTime: 30 * 1000,
    queryFn: async (): Promise<AttemptQuota> => {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('performances')
        .select('created_at')
        .eq('user_id', userId!)
        .gte('created_at', since)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return computeQuota((data ?? []).map(p => p.created_at));
    },
  });
}

export function formatNextAllowed(date: Date): string {
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
