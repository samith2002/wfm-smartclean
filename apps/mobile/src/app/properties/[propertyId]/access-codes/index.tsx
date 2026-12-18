import { router, useLocalSearchParams } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { useAccessCodes, useDeleteAccessCode } from '@/api/queries';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { NoticeBox } from '@/components/notice-box';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { pick } from '@/features/manual/format';
import { useSession } from '@/session/session-context';
import { colors, spacing, typography } from '@/theme/tokens';

/** Door, gate and alarm codes of one property. */
export default function AccessCodesScreen() {
  const { propertyId } = useLocalSearchParams<{ propertyId: string }>();
  const { strings, language, role } = useSession();
  const query = useAccessCodes(propertyId);
  const remove = useDeleteAccessCode(propertyId);

  const confirmRemove = (accessCodeId: string) =>
    Alert.alert(strings.siteInfo.removeTitle, strings.siteInfo.removeMessage, [
      { text: strings.siteInfo.cancel, style: 'cancel' },
      {
        text: strings.siteInfo.remove,
        style: 'destructive',
        onPress: () => remove.mutate(accessCodeId),
      },
    ]);

  return (
    <Screen title={strings.siteInfo.accessTitle} subtitle={strings.siteInfo.accessHint}>
      {remove.isError ? (
        <NoticeBox title={strings.siteInfo.accessTitle} message={strings.siteInfo.removeFailed} />
      ) : null}
      <QueryState query={query}>
        {({ accessCodes }) =>
          accessCodes.length === 0 ? (
            <EmptyState message={strings.siteInfo.accessEmpty} icon="key-outline" />
          ) : (
            accessCodes.map((item, index) => (
              <Card key={item.id} testID={`access-code-${index}`}>
                <View style={styles.block}>
                  <Text style={styles.label}>{pick(item.label, language)}</Text>
                  <Text style={styles.code} selectable>
                    {item.code}
                  </Text>
                </View>
                {role === 'manager' ? (
                  <Button
                    label={strings.siteInfo.remove}
                    variant="danger"
                    icon="trash-outline"
                    testID={`remove-access-code-${index}`}
                    onPress={() => confirmRemove(item.id)}
                  />
                ) : null}
              </Card>
            ))
          )
        }
      </QueryState>
      {role === 'manager' ? (
        <Button
          label={strings.siteInfo.addAccessCode}
          variant="secondary"
          icon="add-outline"
          testID="add-access-code"
          onPress={() =>
            router.push({
              pathname: '/properties/[propertyId]/access-codes/new',
              params: { propertyId },
            })
          }
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.xs },
  label: { ...typography.label, color: colors.textSecondary },
  code: { ...typography.heading, color: colors.text, letterSpacing: 1 },
});
