import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useAddAccessCode } from '@/api/queries';
import { Button } from '@/components/button';
import { NoticeBox } from '@/components/notice-box';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { TextField } from '@/components/text-field';
import { useSession } from '@/session/session-context';

/** A manager adds a door, gate or alarm code. The label is translated; the code is kept as typed. */
export default function NewAccessCodeScreen() {
  const { propertyId } = useLocalSearchParams<{ propertyId: string }>();
  const { strings, language } = useSession();
  const add = useAddAccessCode(propertyId);
  const [label, setLabel] = useState('');
  const [code, setCode] = useState('');
  const [incomplete, setIncomplete] = useState(false);

  const save = () => {
    const missing = label.trim() === '' || code.trim() === '';
    setIncomplete(missing);
    if (missing) return;
    add.mutate(
      { language, label: label.trim(), code: code.trim() },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <Screen
      title={strings.siteInfo.addAccessCode}
      footer={
        <Button
          label={strings.siteInfo.save}
          icon="save-outline"
          busy={add.isPending}
          testID="save-access-code"
          onPress={save}
        />
      }
    >
      {incomplete ? (
        <NoticeBox title={strings.siteInfo.addAccessCode} message={strings.siteInfo.incomplete} />
      ) : null}
      {add.isError ? (
        <NoticeBox title={strings.siteInfo.addAccessCode} message={strings.siteInfo.saveFailed} />
      ) : null}
      <Section title={strings.siteInfo.accessTitle} icon="key-outline">
        <TextField
          label={strings.siteInfo.codeLabel}
          value={label}
          maxLength={120}
          placeholder={strings.siteInfo.codeLabelPlaceholder}
          testID="access-code-label"
          onChangeText={setLabel}
        />
        <TextField
          label={strings.siteInfo.code}
          value={code}
          maxLength={60}
          testID="access-code-value"
          onChangeText={setCode}
        />
      </Section>
    </Screen>
  );
}
