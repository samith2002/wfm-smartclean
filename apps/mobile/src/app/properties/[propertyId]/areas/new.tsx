import { MAX_AREA_TASKS, MAX_SITE_NAME_LENGTH } from '@wfm/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useAreas, useCreateArea } from '@/api/queries';
import { Button } from '@/components/button';
import { NoticeBox } from '@/components/notice-box';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { TextField } from '@/components/text-field';
import { useSaveErrorMessage } from '@/features/sites/site-name-form';
import { useSession } from '@/session/session-context';

/** Manager adds an area and its cleaning tasks, one per line. */
export default function NewAreaScreen() {
  const { propertyId, departmentId } = useLocalSearchParams<{
    propertyId: string;
    departmentId: string;
  }>();
  const { strings, language } = useSession();
  // The tasks are typed in one language; it is fixed when the screen opens so a switch cannot mix them.
  const [typedLanguage] = useState(language);
  const [name, setName] = useState('');
  const [taskText, setTaskText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const parents = useAreas(propertyId, departmentId).data;
  const create = useCreateArea(propertyId, departmentId);
  const errorMessage = useSaveErrorMessage();
  const title = strings.sites.addArea;

  const submit = () => {
    const tasks = taskText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '');
    const invalid =
      name.trim() === '' || tasks.length === 0
        ? strings.sites.incompleteArea
        : tasks.length > MAX_AREA_TASKS
          ? strings.sites.tooManyTasks(MAX_AREA_TASKS)
          : null;
    setProblem(invalid);
    if (invalid === null) {
      create.mutate(
        { name: name.trim(), language: typedLanguage, tasks },
        { onSuccess: () => router.back() },
      );
    }
  };

  return (
    <Screen
      title={title}
      breadcrumb={parents ? [parents.property.name, parents.department.name] : []}
      footer={
        <Button
          label={strings.sites.save}
          icon="save-outline"
          busy={create.isPending}
          testID="save-site"
          onPress={submit}
        />
      }
    >
      <NoticeBox
        tone="info"
        title={title}
        message={strings.sites.areaHint(strings.edit.languageName[typedLanguage])}
      />
      {problem !== null ? (
        <NoticeBox title={title} message={problem} />
      ) : create.isError ? (
        <NoticeBox title={title} message={errorMessage(create.error)} />
      ) : null}
      <Section title={strings.sites.areaName} icon="location-outline">
        <TextField
          label={strings.sites.areaName}
          value={name}
          maxLength={MAX_SITE_NAME_LENGTH}
          testID="site-name"
          onChangeText={setName}
        />
      </Section>
      <Section title={strings.sites.tasks} icon="list-outline">
        <TextField
          label={strings.sites.tasks}
          value={taskText}
          multiline
          placeholder={strings.sites.tasksPlaceholder}
          testID="area-tasks"
          onChangeText={setTaskText}
        />
      </Section>
    </Screen>
  );
}
