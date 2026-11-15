import { useState, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Alert, Pressable, Image,
} from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import * as Brightness from 'expo-brightness';
import { useVideoPlayer, VideoView } from 'expo-video';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import * as FileSystem from 'expo-file-system/legacy';
import { getThumbnailAsync } from 'expo-video-thumbnails';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useReveal } from '@/context/RevealContext';
import { useBar } from '@/hooks/useBars';
import { useChallengeTypes } from '@/hooks/useChallengeTypes';
import { GUARDRAILS, useAttemptQuota, formatNextAllowed } from '@/lib/guardrails';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors } from '@/constants/colors';
import { supabase } from '@/integrations/supabase/client';

type Step = 'setup' | 'record' | 'confirm';
type RecordingPhase = 'idle' | 'recording' | 'stopping';

const RULES = [
  'Cadre la vidéo sur toi et ta bouteille d’eau (ou ta gourde)',
  'Lance la vidéo',
  'Bois ton eau',
  'Arrête la vidéo quand tu as fini',
];

// Cible de compression explicite plutôt que 'auto' : la taille de sortie devient
// prévisible. Alignée sur le `videoQuality="720p"` de la capture et sur le
// `scale=1280:-2` de scripts/backfill_compress_videos.mjs.
const COMPRESSION_OPTIONS = {
  compressionMethod: 'manual' as const,
  maxSize: 1280,
  bitrate: 1_200_000,
};

// Plafond au-delà duquel un clip est considéré anormalement lourd. Le quota
// d'egress Supabase est consommé à *chaque visionnage*, pas une seule fois à
// l'upload : un fichier 10x trop gros coûte 10x plus à chaque lecture. Même
// seuil que le script de backfill.
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

export default function PerformScreen() {
  const { barId } = useLocalSearchParams<{ barId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { data: bar } = useBar(barId);
  const { data: challengeTypes } = useChallengeTypes();

  const [step, setStep] = useState<Step>('setup');
  const [selectedChallenge, setSelectedChallenge] = useState<any>(null);
  // Écran de sécurité : à valider avant chaque chrono.
  const [safetyAck, setSafetyAck] = useState(false);
  const queryClient = useQueryClient();
  const { data: quota } = useAttemptQuota(user?.id);
  const quotaBlocked = !!quota && (quota.remaining === 0 || !!quota.nextAllowedAt);
  const [phase, setPhase] = useState<RecordingPhase>('idle');
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const { showReveal } = useReveal();

  const cameraRef = useRef<CameraView>(null);
  const startTimeRef = useRef(0);
  const recordingMsRef = useRef(0);
  const videoUriRef = useRef<string | null>(null);
  const savedBrightnessRef = useRef<number>(1);
  const flashOpacity = useSharedValue(0);
  const flashStyle = useAnimatedStyle(() => ({ opacity: flashOpacity.value }));

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();

  const previewPlayer = useVideoPlayer(
    videoUri ? { uri: videoUri } : null,
    (p) => { p.loop = true; p.muted = true; }
  );

  useEffect(() => {
    if (step === 'confirm' && videoUri) {
      previewPlayer?.play();
    }
  }, [step, videoUri, previewPlayer]);

  useEffect(() => {
    return () => { Brightness.setBrightnessAsync(savedBrightnessRef.current); };
  }, []);

  const startRecording = async () => {
    if (!cameraPermission?.granted) { await requestCameraPermission(); return; }
    if (!micPermission?.granted) { await requestMicPermission(); return; }
    if (!cameraRef.current) return;

    savedBrightnessRef.current = await Brightness.getBrightnessAsync();
    await Brightness.setBrightnessAsync(1);
    setPhase('recording');
    flashOpacity.value = withTiming(1, { duration: 150 });
    startTimeRef.current = Date.now();

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    try {
      const result = await cameraRef.current.recordAsync({ maxDuration: 60 });
      if (result?.uri) {
        videoUriRef.current = result.uri;
        setVideoUri(result.uri);
      }
    } catch {
      setPhase('idle');
    }
  };

  const stopRecording = () => {
    if (phase !== 'recording' || !cameraRef.current) return;
    const finalMs = Date.now() - startTimeRef.current;
    recordingMsRef.current = finalMs;
    setPhase('stopping');
    flashOpacity.value = 0;
    Brightness.setBrightnessAsync(savedBrightnessRef.current);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    cameraRef.current.stopRecording();
    setTimeout(() => {
      setPhase('idle');
      setStep('confirm');
    }, 300);
  };

  const handlePublish = async (visibility: 'public' | 'followers' | 'private') => {
    if (!user || !selectedChallenge) return;

    const finalMs = recordingMsRef.current;
    const finalUri = videoUriRef.current;

    if (finalMs < 500) {
      Alert.alert('Trop rapide', "L'enregistrement doit durer au moins 0,5 seconde.");
      return;
    }

    setIsPublishing(true);

    try {
      const { data, error } = await supabase.functions.invoke('submit-performance', {
        body: {
          barId: barId !== 'no-bar' ? barId : null,
          challengeTypeId: selectedChallenge.id,
          visibility,
          isManual: !finalUri,
          // Active les garde-fous serveur (volume max, 3 essais / 24 h, 30 min entre deux).
          guardrails: true,
          chugStartMs: 0,
          chugEndMs: finalMs,
          videoStartMs: 0,
          videoEndMs: finalMs,
        },
      });

      if (error) {
        let serverMsg: string | undefined;
        try { serverMsg = (await (error as any).context?.json?.())?.error; } catch {}
        console.error('[handlePublish] Edge Function error:', error, serverMsg);
        throw new Error(serverMsg ?? error.message ?? 'Erreur serveur');
      }

      // Store the volume consumed for this Yermat (hydration tracking)
      if (data?.performance?.id) {
        await supabase
          .from('performances')
          .update({ volume_ml: selectedChallenge.volume_ml })
          .eq('id', data.performance.id);
      }

      // Upload video if present
      if (finalUri && data?.performance?.id) {
        // Recompresse le clip localement avant l'upload (le fichier caméra brut
        // est bien plus lourd que nécessaire pour un feed mobile).
        let compressedUri = finalUri;
        let compressionApplied = false;
        try {
          // Import paresseux : react-native-compressor throw au chargement du module
          // quand le natif NitroModules est absent (Expo Go, ou binaire buildé avant
          // l'ajout de la dépendance). Un import statique rendrait l'écran impossible
          // à ouvrir au lieu de simplement désactiver la compression.
          const { Video: VideoCompressor } = require('react-native-compressor');
          compressedUri = await VideoCompressor.compress(finalUri, COMPRESSION_OPTIONS);
          compressionApplied = true;
        } catch (compressionErr) {
          console.error(
            '[handlePublish] Compression INDISPONIBLE (natif react-native-compressor absent ' +
              'de ce build) — upload du fichier caméra brut, coûteux en egress :',
            compressionErr,
          );
        }

        // Ne jamais laisser passer un fichier hors-norme sans trace : c'est ce
        // qui avait fait exploser le quota d'egress. On publie quand même (on ne
        // jette pas la vidéo de l'utilisateur), mais l'anomalie devient visible.
        const uploadInfo = await FileSystem.getInfoAsync(compressedUri);
        const uploadBytes = uploadInfo.exists ? uploadInfo.size ?? 0 : 0;
        if (uploadBytes > MAX_UPLOAD_BYTES) {
          console.error(
            `[handlePublish] Clip anormalement lourd : ${(uploadBytes / 1024 / 1024).toFixed(1)} Mo ` +
              `(plafond ${MAX_UPLOAD_BYTES / 1024 / 1024} Mo, compression ` +
              `${compressionApplied ? 'appliquée' : 'INDISPONIBLE'}). ` +
              'Ce coût est payé à chaque visionnage.',
          );
          if (!compressionApplied) {
            Alert.alert(
              'Vidéo non optimisée',
              "Ta vidéo a été publiée, mais elle n'a pas pu être compressée sur cet appareil. " +
                'Mets à jour l’app pour éviter que ça se reproduise.',
            );
          }
        }

        const ext = compressedUri.split('.').pop() ?? 'mp4';
        const path = `videos/${user.id}/${data.performance.id}.${ext}`;
        const base64 = await FileSystem.readAsStringAsync(compressedUri, {
          encoding: 'base64' as const,
        });
        const { error: uploadError } = await supabase.storage
          .from('videos')
          .upload(path, decode(base64), {
            contentType: `video/${ext}`,
            upsert: true,
            cacheControl: '31536000',
          });

        if (uploadError) {
          console.error('[handlePublish] Video upload error:', uploadError);
        } else {
          const { data: urlData } = supabase.storage.from('videos').getPublicUrl(path);
          const updates: { video_url: string; video_status: 'uploaded'; thumbnail_url?: string } = {
            video_url: urlData.publicUrl,
            video_status: 'uploaded',
          };

          // Extrait la miniature depuis le fichier local (pas la vidéo distante) pour
          // éviter de retélécharger toute la vidéo côté profil/grille.
          try {
            const { uri: localThumbUri } = await getThumbnailAsync(compressedUri, { time: 0 });
            const thumbPath = `videos/${user.id}/${data.performance.id}_thumb.jpg`;
            const thumbBase64 = await FileSystem.readAsStringAsync(localThumbUri, {
              encoding: 'base64' as const,
            });
            const { error: thumbUploadError } = await supabase.storage
              .from('videos')
              .upload(thumbPath, decode(thumbBase64), {
                contentType: 'image/jpeg',
                upsert: true,
                cacheControl: '31536000',
              });

            if (!thumbUploadError) {
              const { data: thumbUrlData } = supabase.storage.from('videos').getPublicUrl(thumbPath);
              updates.thumbnail_url = thumbUrlData.publicUrl;
            } else {
              console.error('[handlePublish] Thumbnail upload error:', thumbUploadError);
            }
          } catch (thumbErr) {
            console.error('[handlePublish] Thumbnail generation error:', thumbErr);
          }

          await supabase
            .from('performances')
            .update(updates)
            .eq('id', data.performance.id);
        }
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      queryClient.invalidateQueries({ queryKey: ['attempt-quota'] });
      showReveal({
        barName: bar?.name ?? null,
      });
      router.dismissAll();
    } catch (err) {
      console.error('[handlePublish] Publish failed:', err);
      const msg = err instanceof Error ? err.message : 'Impossible de publier. Réessaie.';
      Alert.alert('Erreur', msg);
    } finally {
      setIsPublishing(false);
    }
  };

  // ─── Step: setup (volume + règles) ────────────────────────────────────────

  if (step === 'setup') {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ScreenHeader
          title={bar?.name ?? 'Nouveau Yermat'}
          onBack={() => router.back()}
          backIcon="close"
        />

        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          {/* Ligne de volumes (= défis) */}
          <Text style={styles.volumeTitle}>Quel volume ?</Text>
          <View style={styles.volumeRow}>
            {challengeTypes?.map((c: any) => (
              <TouchableOpacity
                key={c.id}
                onPress={() => setSelectedChallenge(c)}
                style={[styles.volumeChip, selectedChallenge?.id === c.id && styles.volumeChipActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.volumeChipText, selectedChallenge?.id === c.id && styles.volumeChipTextActive]}>
                  {c.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Illustration des règles */}
          {selectedChallenge?.tutorial_illustration_url ? (
            <Image
              source={{ uri: selectedChallenge.tutorial_illustration_url }}
              style={styles.rulesIllustration}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.rulesIllustrationPlaceholder}>
              <Text style={{ fontSize: 40 }}>💧</Text>
              <Text style={styles.rulesIllustrationPlaceholderText}>Illustration à venir</Text>
            </View>
          )}

          {/* Règles */}
          <Text style={styles.stepTitle}>Les règles</Text>
          {RULES.map((rule, i) => (
            <View key={i} style={styles.tutorialCard}>
              <Text style={styles.tutorialStep}>{i + 1}. {rule}</Text>
            </View>
          ))}

          {/* Écran de sécurité — garde-fous du chrono (App Review 1.4.3) */}
          <View style={{ backgroundColor: Colors.bgElevated, borderRadius: 12, padding: 14, gap: 10 }}>
            <Text style={{ color: Colors.text, fontSize: 14, fontWeight: '700' }}>🛟 Avant de lancer le chrono</Text>
            <Text style={{ color: Colors.textSecondary, fontSize: 12, lineHeight: 17 }}>
              • Uniquement de l'eau, {GUARDRAILS.maxVolumeMl / 10} cl maximum.{'\n'}
              • Arrête-toi immédiatement en cas d'inconfort (toux, nausée, gêne pour respirer).{'\n'}
              • {GUARDRAILS.maxAttemptsPer24h} essais maximum par 24 h, et au moins {GUARDRAILS.cooldownMinutes} minutes entre deux essais.
            </Text>
            {quota && (
              <Text style={{ color: quotaBlocked ? Colors.error : Colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                {quotaBlocked
                  ? `Prochain essai possible à ${quota.nextAllowedAt ? formatNextAllowed(quota.nextAllowedAt) : '—'}`
                  : `Essais restants sur 24 h : ${quota.remaining}/${GUARDRAILS.maxAttemptsPer24h}`}
              </Text>
            )}
            <TouchableOpacity
              onPress={() => setSafetyAck(v => !v)}
              activeOpacity={0.8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: safetyAck }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <Ionicons name={safetyAck ? 'checkbox' : 'square-outline'} size={20} color={safetyAck ? Colors.brand : Colors.textSecondary} />
              <Text style={{ flex: 1, color: Colors.text, fontSize: 13 }}>J'ai lu ces consignes de sécurité</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            onPress={() => selectedChallenge && safetyAck && !quotaBlocked && setStep('record')}
            disabled={!selectedChallenge || !safetyAck || quotaBlocked}
            style={[styles.primaryBtn, (!selectedChallenge || !safetyAck || quotaBlocked) && { opacity: 0.4 }]}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryBtnText}>Je suis prêt 💧</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── Step: record ─────────────────────────────────────────────────────────

  if (step === 'record') {
    if (!cameraPermission?.granted) {
      return (
        <View style={[styles.container, styles.center]}>
          <Text style={styles.permText}>Accès à la caméra requis</Text>
          <TouchableOpacity onPress={requestCameraPermission} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Autoriser</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={StyleSheet.absoluteFillObject}>
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="front"
          mode="video"
          videoQuality="720p"
        />

        {/* Retour — visible uniquement en phase idle */}
        {phase === 'idle' && (
          <TouchableOpacity
            onPress={() => setStep('setup')}
            style={[styles.backBtn, { position: 'absolute', top: insets.top + 12, left: 16 }]}
          >
            <Text style={styles.backText}>✕</Text>
          </TouchableOpacity>
        )}

        {/* Phase idle : gros bouton central */}
        {phase === 'idle' && (
          <View style={[styles.bigBtnWrapper, { paddingBottom: insets.bottom + 60 }]}>
            <TouchableOpacity onPress={startRecording} style={styles.bigRecordBtn} activeOpacity={0.85}>
              <View style={styles.bigRecordBtnInner} />
            </TouchableOpacity>
            <Text style={styles.bigBtnLabel}>Appuie pour commencer</Text>
          </View>
        )}

        {/* Phase recording : flash blanc plein écran, luminosité max, tap partout pour stopper */}
        {phase === 'recording' && (
          <Animated.View style={[styles.flashOverlay, flashStyle]}>
            <Pressable style={[StyleSheet.absoluteFill, styles.flashOverlayInner]} onPress={stopRecording}>
              <View style={styles.fakeStopBtn} pointerEvents="none">
                <View style={styles.fakeStopBtnSquare} />
              </View>
            </Pressable>
          </Animated.View>
        )}
      </View>
    );
  }

  // ─── Step: confirm ────────────────────────────────────────────────────────

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScreenHeader title="Publier" onBack={() => setStep('setup')} />

      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        {videoUri && (
          <View style={{ width: '100%', aspectRatio: 9 / 16, backgroundColor: Colors.bgElevated, borderRadius: 12, overflow: 'hidden' }}>
            <VideoView
              player={previewPlayer}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              nativeControls={false}
            />
          </View>
        )}
        <Text style={styles.stepTitle}>Résumé</Text>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryRow}>🥤 Volume : <Text style={styles.summaryValue}>{selectedChallenge?.name ?? '—'}</Text></Text>
          <Text style={styles.summaryRow}>📍 Point d'eau : <Text style={styles.summaryValue}>{bar?.name ?? '—'}</Text></Text>
          <Text style={styles.summaryRow}>🎥 Vidéo : <Text style={styles.summaryValue}>{videoUri ? 'Enregistrée ✓' : 'Sans vidéo'}</Text></Text>
        </View>

        <Text style={styles.visibilityTitle}>Visibilité</Text>
        {[
          { key: 'public', label: '🌍 Public', desc: 'Visible dans le feed global' },
          { key: 'followers', label: '👥 Abonnés', desc: 'Visible par tes abonnés seulement' },
          { key: 'private', label: '🔒 Privé', desc: 'Visible par toi seulement' },
        ].map(v => (
          <TouchableOpacity
            key={v.key}
            onPress={() => handlePublish(v.key as any)}
            disabled={isPublishing}
            style={styles.visibilityBtn}
            activeOpacity={0.85}
          >
            <Text style={styles.visibilityBtnLabel}>{v.label}</Text>
            <Text style={styles.visibilityBtnDesc}>{v.desc}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {isPublishing && (
        <View style={styles.publishingOverlay}>
          <ActivityIndicator size="large" color={Colors.amber[500]} />
          <Text style={{ color: Colors.white, marginTop: 12 }}>Publication en cours…</Text>
        </View>
      )}

    </View>
  );
}

function decode(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) lookup[chars.charCodeAt(i)] = i;
  const len = base64.length;
  const output = new Uint8Array(Math.floor((len * 3) / 4));
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const a = lookup[base64.charCodeAt(i)];
    const b = lookup[base64.charCodeAt(i + 1)];
    const c = lookup[base64.charCodeAt(i + 2)];
    const d = lookup[base64.charCodeAt(i + 3)];
    output[p++] = (a << 2) | (b >> 4);
    output[p++] = ((b & 15) << 4) | (c >> 2);
    output[p++] = ((c & 3) << 6) | (d & 63);
  }
  return output;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', gap: 16 },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: Colors.bgElevated2, alignItems: 'center', justifyContent: 'center',
  },
  backText: { color: Colors.text, fontSize: 16, fontWeight: '600' },
  stepTitle: { color: Colors.text, fontSize: 20, fontWeight: '800', marginBottom: 4 },
  footer: { padding: 20, paddingBottom: 32 },
  primaryBtn: {
    backgroundColor: Colors.amber[500], borderRadius: 12,
    paddingVertical: 15, alignItems: 'center',
  },
  primaryBtnText: { color: Colors.white, fontSize: 16, fontWeight: '700' },
  priceBanner: {
    backgroundColor: Colors.bgElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.brand + '44',
    padding: 12,
    gap: 8,
  },
  priceBannerLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  priceBannerRow: { flexDirection: 'row', gap: 8 },
  priceBannerItem: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: Colors.bgElevated2,
    borderRadius: 8,
    paddingVertical: 8,
    gap: 2,
  },
  priceBannerItemLabel: { color: Colors.textSecondary, fontSize: 10, fontWeight: '600' },
  priceBannerItemValue: { color: Colors.amber[500], fontSize: 15, fontWeight: '800' },
  challengeCard: {
    backgroundColor: Colors.bgElevated, borderRadius: 12, padding: 16,
    borderWidth: 2, borderColor: Colors.border,
  },
  challengeCardActive: { borderColor: Colors.brand },
  volumeTitle: { color: Colors.text, fontSize: 16, fontWeight: '800', marginTop: 12 },
  volumeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  volumeChip: {
    paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12,
    borderWidth: 2, borderColor: Colors.border, backgroundColor: Colors.bgElevated,
  },
  volumeChipActive: { borderColor: Colors.brand, backgroundColor: Colors.brand + '18' },
  volumeChipText: { color: Colors.textSecondary, fontSize: 15, fontWeight: '700' },
  volumeChipTextActive: { color: Colors.brand },
  challengeName: { color: Colors.text, fontSize: 15, fontWeight: '700' },
  challengeDesc: { color: Colors.textSecondary, fontSize: 12, marginTop: 4 },
  tutorialCard: {
    backgroundColor: Colors.bgElevated, borderRadius: 12, padding: 14,
  },
  tutorialStep: { color: Colors.text, fontSize: 14, lineHeight: 20 },
  rulesIllustration: {
    width: '100%', aspectRatio: 16 / 9, borderRadius: 12,
    backgroundColor: Colors.bgElevated,
  },
  rulesIllustrationPlaceholder: {
    width: '100%', aspectRatio: 16 / 9, borderRadius: 12,
    backgroundColor: Colors.bgElevated, alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderColor: Colors.border, borderStyle: 'dashed',
  },
  rulesIllustrationPlaceholderText: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600' },
  // Record step — idle phase
  bigBtnWrapper: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    alignItems: 'center',
  },
  bigRecordBtn: {
    width: 120, height: 120, borderRadius: 60,
    borderWidth: 5, borderColor: Colors.white,
    alignItems: 'center', justifyContent: 'center',
  },
  bigRecordBtnInner: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: Colors.amber[500],
  },
  bigBtnLabel: {
    color: Colors.white, fontSize: 13, fontWeight: '600',
    marginTop: 14, opacity: 0.8,
  },
  // Record step — recording phase
  flashOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#ffffff',
    alignItems: 'center', justifyContent: 'center',
  },
  flashOverlayInner: {
    alignItems: 'center', justifyContent: 'center',
  },
  fakeStopBtn: {
    width: 100, height: 100, borderRadius: 50,
    borderWidth: 4, borderColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center', justifyContent: 'center',
  },
  fakeStopBtnSquare: {
    width: 36, height: 36, borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  // Confirm step
  summaryCard: {
    backgroundColor: Colors.bgElevated, borderRadius: 12, padding: 16, gap: 10,
  },
  summaryRow: { color: Colors.textSecondary, fontSize: 14 },
  summaryValue: { color: Colors.text, fontWeight: '600' },
  visibilityTitle: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  visibilityBtn: {
    backgroundColor: Colors.bgElevated, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: Colors.border,
  },
  visibilityBtnLabel: { color: Colors.text, fontSize: 15, fontWeight: '700' },
  visibilityBtnDesc: { color: Colors.textSecondary, fontSize: 12, marginTop: 2 },
  permText: { color: Colors.text, fontSize: 15 },
  publishingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center', justifyContent: 'center',
  },
});
