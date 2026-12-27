import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { FadeIn } from '../../motion';
import { useColors } from '../../theme/scheme';
import { layout, radius, space } from '../../theme/tokens';
import { Button } from '../forms/Button';
import { HStack, VStack } from '../primitives/Stack';
import { Text } from '../primitives/Text';
import { type ConfirmRequest, setConfirmHost } from './confirm';

/**
 * Shows the questions asked with `confirm()` on the web as a dialog in Dawa's own style. Mount it
 * once, at the root. Cancel comes first, so it takes the keyboard focus: Enter never deletes.
 */
export function ConfirmHost() {
  const c = useColors();
  const [request, setRequest] = useState<ConfirmRequest | null>(null);

  useEffect(
    () =>
      setConfirmHost((next) =>
        setRequest((current) => {
          // A second question while one is open answers the first with "no".
          current?.resolve(false);
          return next;
        }),
      ),
    [],
  );

  const answer = (confirmed: boolean) => {
    request?.resolve(confirmed);
    setRequest(null);
  };

  return (
    <Modal visible={request !== null} transparent animationType="none" onRequestClose={() => answer(false)} statusBarTranslucent>
      <View style={styles.host}>
        <Pressable
          accessibilityLabel="Cancel"
          style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]}
          onPress={() => answer(false)}
        />
        {request ? (
          <FadeIn style={styles.slot}>
            <View
              role="alertdialog"
              aria-modal
              aria-label={request.title}
              style={[styles.dialog, { backgroundColor: c.surface, borderColor: c.cardBorder, boxShadow: c.shadowRaised }]}>
              <VStack gap="sm">
                <Text variant="heading" accessibilityRole="header">
                  {request.title}
                </Text>
                <Text variant="body" tone="secondary">
                  {request.message}
                </Text>
              </VStack>
              <HStack gap="sm" justify="end" wrap>
                <Button title="Cancel" kind="secondary" onPress={() => answer(false)} />
                <Button
                  title={request.confirmLabel}
                  kind={request.destructive ? 'destructive' : 'primary'}
                  onPress={() => answer(true)}
                />
              </HStack>
            </View>
          </FadeIn>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  host: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.lg },
  slot: { width: '100%', maxWidth: layout.dialogWidth },
  dialog: { borderRadius: radius.xl, borderWidth: 1, padding: space.xl, gap: space.xl },
});
