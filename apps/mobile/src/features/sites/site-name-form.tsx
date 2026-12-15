import { MAX_SITE_NAME_LENGTH } from '@wfm/shared';
import { useState } from 'react';

import { ApiRequestError } from '@/api/client';
import { Button } from '@/components/button';
import { NoticeBox } from '@/components/notice-box';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { TextField } from '@/components/text-field';
import type { IconName } from '@/components/icon';
import { useSession } from '@/session/session-context';

/** The message for a failed save: a name clash is the user's to fix, anything else is a retry. */
export function useSaveErrorMessage(): (error: unknown) => string {
  const { strings } = useSession();
  return (error) =>
    error instanceof ApiRequestError && error.kind === 'conflict'
      ? strings.sites.duplicate
      : strings.sites.failed;
}

/** One-field form used to add a property or a department. */
export function SiteNameForm(props: {
  title: string;
  breadcrumb?: readonly string[];
  label: string;
  hint: string;
  icon: IconName;
  busy: boolean;
  error: unknown;
  onSubmit: (name: string) => void;
}) {
  const { strings } = useSession();
  const [name, setName] = useState('');
  const [incomplete, setIncomplete] = useState(false);
  const errorMessage = useSaveErrorMessage();

  const submit = () => {
    const trimmed = name.trim();
    setIncomplete(trimmed === '');
    if (trimmed !== '') props.onSubmit(trimmed);
  };

  return (
    <Screen
      title={props.title}
      breadcrumb={props.breadcrumb ?? []}
      footer={
        <Button
          label={strings.sites.save}
          icon="save-outline"
          busy={props.busy}
          testID="save-site"
          onPress={submit}
        />
      }
    >
      <NoticeBox tone="info" title={props.title} message={props.hint} />
      {incomplete ? (
        <NoticeBox title={props.title} message={strings.sites.incompleteName} />
      ) : props.error ? (
        <NoticeBox title={props.title} message={errorMessage(props.error)} />
      ) : null}
      <Section title={props.label} icon={props.icon}>
        <TextField
          label={props.label}
          value={name}
          maxLength={MAX_SITE_NAME_LENGTH}
          testID="site-name"
          onChangeText={setName}
        />
      </Section>
    </Screen>
  );
}
