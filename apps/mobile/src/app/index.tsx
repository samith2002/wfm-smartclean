import { router } from 'expo-router';

import type { IconName } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { type Role, roleSchema, useSession } from '@/session/session-context';

const ROLE_ICONS: Record<Role, IconName> = {
  employee: 'checkbox-outline',
  supervisor: 'videocam-outline',
  manager: 'shield-checkmark-outline',
};

/** Screen 1: choose a role. Stands in for sign-in during the proof of concept. */
export default function RoleSelectScreen() {
  const { strings, setRole } = useSession();

  const choose = (role: Role) => {
    setRole(role);
    // Managers start at their review inbox; everyone else starts by finding an area.
    router.push(role === 'manager' ? '/drafts' : '/properties');
  };

  const hints: Record<Role, string> = {
    employee: strings.roleSelect.employeeHint,
    supervisor: strings.roleSelect.supervisorHint,
    manager: strings.roleSelect.managerHint,
  };

  return (
    <Screen
      title={strings.roleSelect.title}
      subtitle={strings.roleSelect.subtitle}
      showBack={false}
    >
      {roleSchema.options.map((role) => (
        <ListRow
          key={role}
          icon={ROLE_ICONS[role]}
          title={strings.roleSelect[role]}
          subtitle={hints[role]}
          onPress={() => choose(role)}
          testID={`role-${role}`}
        />
      ))}
    </Screen>
  );
}
