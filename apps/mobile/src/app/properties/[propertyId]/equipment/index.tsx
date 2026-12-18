import { router, useLocalSearchParams } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { useDeleteEquipment, useEquipment } from '@/api/queries';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { NoticeBox } from '@/components/notice-box';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { pick } from '@/features/manual/format';
import { useSession } from '@/session/session-context';
import { colors, spacing, typography } from '@/theme/tokens';

/** Equipment at one property: what it is, how to use it and how to look after it. */
export default function EquipmentScreen() {
  const { propertyId } = useLocalSearchParams<{ propertyId: string }>();
  const { strings, language, role } = useSession();
  const query = useEquipment(propertyId);
  const remove = useDeleteEquipment(propertyId);

  const confirmRemove = (equipmentId: string) =>
    Alert.alert(strings.siteInfo.removeTitle, strings.siteInfo.removeMessage, [
      { text: strings.siteInfo.cancel, style: 'cancel' },
      {
        text: strings.siteInfo.remove,
        style: 'destructive',
        onPress: () => remove.mutate(equipmentId),
      },
    ]);

  return (
    <Screen title={strings.siteInfo.equipmentTitle} subtitle={strings.siteInfo.equipmentHint}>
      {remove.isError ? (
        <NoticeBox
          title={strings.siteInfo.equipmentTitle}
          message={strings.siteInfo.removeFailed}
        />
      ) : null}
      <QueryState query={query}>
        {({ equipment }) =>
          equipment.length === 0 ? (
            <EmptyState message={strings.siteInfo.equipmentEmpty} icon="construct-outline" />
          ) : (
            equipment.map((item, index) => (
              <Card key={item.id} testID={`equipment-${index}`}>
                <Text style={styles.name}>{pick(item.name, language)}</Text>
                <View style={styles.block}>
                  <Text style={styles.label}>{strings.siteInfo.usageLabel.toUpperCase()}</Text>
                  <Text style={styles.body}>{pick(item.usage, language)}</Text>
                </View>
                {item.maintenance ? (
                  <View style={styles.block}>
                    <Text style={styles.label}>
                      {strings.siteInfo.maintenanceLabel.toUpperCase()}
                    </Text>
                    <Text style={styles.body}>{pick(item.maintenance, language)}</Text>
                  </View>
                ) : null}
                {role === 'manager' ? (
                  <Button
                    label={strings.siteInfo.remove}
                    variant="danger"
                    icon="trash-outline"
                    testID={`remove-equipment-${index}`}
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
          label={strings.siteInfo.addEquipment}
          variant="secondary"
          icon="add-outline"
          testID="add-equipment"
          onPress={() =>
            router.push({
              pathname: '/properties/[propertyId]/equipment/new',
              params: { propertyId },
            })
          }
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  name: { ...typography.heading, color: colors.text },
  block: { gap: spacing.xs },
  label: { ...typography.label, color: colors.textSecondary },
  body: { ...typography.body, color: colors.text },
});
