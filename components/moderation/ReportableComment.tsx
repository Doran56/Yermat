import { useState, type ReactNode } from 'react';
import { View, TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { Colors } from '@/constants/colors';
import { ReportActionSheet } from './ReportActionSheet';

interface ReportableCommentProps {
  comment: { id: string; user_id?: string | null; profiles?: { username?: string | null } | null };
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * Ligne de commentaire avec bouton « … » (signaler / bloquer l'auteur).
 * Apple Guideline 1.2 : tout contenu publié par un utilisateur, commentaires
 * compris, doit pouvoir être signalé et son auteur bloqué.
 */
export function ReportableComment({ comment, style, children }: ReportableCommentProps) {
  const { user } = useAuth();
  const [visible, setVisible] = useState(false);
  const isOwn = !!user && comment.user_id === user.id;

  return (
    <View style={style}>
      {children}
      {!isOwn && (
        <TouchableOpacity
          onPress={() => setVisible(true)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Signaler ce commentaire"
          style={{ paddingHorizontal: 4, paddingTop: 6 }}
        >
          <Ionicons name="ellipsis-horizontal" size={16} color={Colors.textTertiary} />
        </TouchableOpacity>
      )}
      <ReportActionSheet
        visible={visible}
        onClose={() => setVisible(false)}
        contentType="comment"
        contentId={comment.id}
        reportedUserId={comment.user_id ?? null}
        reportedUsername={comment.profiles?.username ?? null}
      />
    </View>
  );
}
