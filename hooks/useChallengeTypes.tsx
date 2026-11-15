import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ChallengeType } from '@/types/database';
import { GUARDRAILS } from '@/lib/guardrails';

export function useChallengeTypes() {
  return useQuery({
    queryKey: ['challenge-types'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('challenge_types')
        .select('*')
        .eq('is_active', true)
        // Garde-fou : pas de format au-delà de 50 cl (le 1 L n'est plus proposé).
        .lte('volume_ml', GUARDRAILS.maxVolumeMl)
        .order('volume_ml', { ascending: true });

      if (error) throw error;
      return data as ChallengeType[];
    },
  });
}