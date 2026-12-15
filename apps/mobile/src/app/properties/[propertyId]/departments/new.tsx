import { router, useLocalSearchParams } from 'expo-router';

import { useCreateDepartment, useDepartments } from '@/api/queries';
import { SiteNameForm } from '@/features/sites/site-name-form';
import { useSession } from '@/session/session-context';

/** Manager adds a department, then lands on it to add areas. */
export default function NewDepartmentScreen() {
  const { propertyId } = useLocalSearchParams<{ propertyId: string }>();
  const { strings } = useSession();
  const property = useDepartments(propertyId).data?.property;
  const create = useCreateDepartment(propertyId);

  return (
    <SiteNameForm
      title={strings.sites.addDepartment}
      breadcrumb={property ? [property.name] : []}
      label={strings.sites.departmentName}
      hint={strings.sites.departmentHint}
      icon="layers-outline"
      busy={create.isPending}
      error={create.error}
      onSubmit={(name) =>
        create.mutate(name, {
          onSuccess: ({ department }) =>
            router.replace({
              pathname: '/properties/[propertyId]/departments/[departmentId]',
              params: { propertyId, departmentId: department.id },
            }),
        })
      }
    />
  );
}
