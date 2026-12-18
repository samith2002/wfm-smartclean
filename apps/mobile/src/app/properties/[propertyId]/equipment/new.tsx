import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useAddEquipment } from '@/api/queries';
import { Button } from '@/components/button';
import { NoticeBox } from '@/components/notice-box';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { TextField } from '@/components/text-field';
import { useSession } from '@/session/session-context';

/** A manager adds a machine. It is typed in the app's current language and translated on save. */
export default function NewEquipmentScreen() {
  const { propertyId } = useLocalSearchParams<{ propertyId: string }>();
  const { strings, language } = useSession();
  const add = useAddEquipment(propertyId);
  const [name, setName] = useState('');
  const [usage, setUsage] = useState('');
  const [maintenance, setMaintenance] = useState('');
  const [incomplete, setIncomplete] = useState(false);

  const save = () => {
    const missing = name.trim() === '' || usage.trim() === '';
    setIncomplete(missing);
    if (missing) return;
    add.mutate(
      {
        language,
        name: name.trim(),
        usage: usage.trim(),
        maintenance: maintenance.trim() === '' ? null : maintenance.trim(),
      },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <Screen
      title={strings.siteInfo.addEquipment}
      footer={
        <Button
          label={strings.siteInfo.save}
          icon="save-outline"
          busy={add.isPending}
          testID="save-equipment"
          onPress={save}
        />
      }
    >
      {incomplete ? (
        <NoticeBox title={strings.siteInfo.addEquipment} message={strings.siteInfo.incomplete} />
      ) : null}
      {add.isError ? (
        <NoticeBox title={strings.siteInfo.addEquipment} message={strings.siteInfo.saveFailed} />
      ) : null}
      <Section title={strings.siteInfo.equipmentName} icon="construct-outline">
        <TextField
          label={strings.siteInfo.equipmentName}
          value={name}
          maxLength={120}
          placeholder={strings.siteInfo.equipmentNamePlaceholder}
          testID="equipment-name"
          onChangeText={setName}
        />
        <TextField
          label={strings.siteInfo.usage}
          value={usage}
          multiline
          maxLength={1000}
          testID="equipment-usage"
          onChangeText={setUsage}
        />
        <TextField
          label={strings.siteInfo.maintenance}
          value={maintenance}
          multiline
          maxLength={1000}
          testID="equipment-maintenance"
          onChangeText={setMaintenance}
        />
      </Section>
    </Screen>
  );
}
