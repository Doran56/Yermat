import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  View, Text, KeyboardAvoidingView,
  Platform, TouchableOpacity, ActivityIndicator, ScrollView, Image, Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/integrations/supabase/client';
import { authErrorMessage } from '@/integrations/supabase/authError';
import { Input } from '@/components/ui/Input';
import { Colors } from '@/constants/colors';
import { EULA_URL, PRIVACY_URL } from '@/constants/legal';
import { DEMO_REVIEWER_EMAIL } from '@/constants/demoReviewer';

export default function EmailScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Apple Guideline 1.2 : acceptation explicite des CGU (EULA) avant toute connexion.
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const handleSend = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!acceptedTerms) {
      setError('Accepte les conditions d’utilisation pour continuer');
      return;
    }
    if (!trimmed.includes('@')) {
      setError('Adresse email invalide');
      return;
    }

    // App Store review demo account: skip the real OTP email — a fictional
    // address that receives no mail — the fixed code is checked server-side
    // by the `demo-review-login` Edge Function on the verify screen.
    if (trimmed === DEMO_REVIEWER_EMAIL) {
      router.push({ pathname: '/(auth)/verify', params: { email: trimmed } });
      return;
    }

    setLoading(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithOtp({
      email: trimmed,
      options: { shouldCreateUser: true, emailRedirectTo: 'yermat://' },
    });
    setLoading(false);
    if (err) {
      setError(authErrorMessage(err));
      return;
    }
    router.push({ pathname: '/(auth)/verify', params: { email: trimmed } });
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: Colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo */}
        <View style={{ alignItems: 'center', marginBottom: 48 }}>
          <Image
            source={require('../../assets/logo.png')}
            style={{ width: 120, height: 120, resizeMode: 'contain' }}
          />
          <Text style={{ color: Colors.textSecondary, fontSize: 14, marginTop: 16 }}>
            Le suivi d'hydratation entre amis 💧
          </Text>
        </View>

        {/* Form */}
        <View style={{ gap: 16 }}>
          <Text style={{ color: Colors.text, fontSize: 20, fontWeight: '700' }}>
            Connexion
          </Text>
          <Text style={{ color: Colors.textSecondary, fontSize: 14, lineHeight: 20 }}>
            Saisis ton adresse email. On t'envoie un code à 6 chiffres — aucun mot de passe.
          </Text>

          <Input
            value={email}
            onChangeText={(t) => { setEmail(t); setError(null); }}
            placeholder="ton@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={handleSend}
            error={error ?? undefined}
          />

          <TouchableOpacity
            onPress={() => { setAcceptedTerms(v => !v); setError(null); }}
            activeOpacity={0.8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acceptedTerms }}
            style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}
          >
            <Ionicons
              name={acceptedTerms ? 'checkbox' : 'square-outline'}
              size={22}
              color={acceptedTerms ? Colors.brand : Colors.textSecondary}
            />
            <Text style={{ flex: 1, color: Colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
              J'accepte les{' '}
              <Text style={{ color: Colors.brand, fontWeight: '600' }} onPress={() => Linking.openURL(EULA_URL)}>
                conditions d'utilisation (EULA)
              </Text>
              {' '}— tolérance zéro pour tout contenu offensant ou comportement abusif — et la{' '}
              <Text style={{ color: Colors.brand, fontWeight: '600' }} onPress={() => Linking.openURL(PRIVACY_URL)}>
                politique de confidentialité
              </Text>.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleSend}
            disabled={loading || !email.trim() || !acceptedTerms}
            activeOpacity={0.85}
            style={{
              backgroundColor: Colors.amber[500],
              borderRadius: 12,
              paddingVertical: 15,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: (!email.trim() || loading || !acceptedTerms) ? 0.5 : 1,
            }}
          >
            {loading
              ? <ActivityIndicator color={Colors.white} />
              : <Text style={{ color: Colors.white, fontSize: 16, fontWeight: '700' }}>Envoyer le code</Text>
            }
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
