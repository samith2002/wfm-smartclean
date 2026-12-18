import { router, useLocalSearchParams } from 'expo-router';

import { useDepartments } from '@/api/queries';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ListRow } from '@/components/list-row';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { useSession } from '@/session/session-context';

/** Screen 3: departments of one property. */
export default function DepartmentsScreen() {
  const { propertyId } = useLocalSearchParams<{ propertyId: string }>();
  const { strings, role } = useSession();
  const query = useDepartments(propertyId);

  return (
    <Screen
      title={query.data?.property.name ?? strings.departments.title}
      subtitle={strings.departments.title}
    >
      <QueryState query={query}>
        {({ departments }) =>
          departments.length === 0 ? (
            <EmptyState message={strings.departments.empty} icon="layers-outline" />
          ) : (
            departments.map((department) => (
              <ListRow
                key={department.id}
                icon="layers-outline"
                title={department.name}
                subtitle={strings.counts.areas(department.areaCount)}
                testID={`department-${department.order}`}
                onPress={() =>
                  router.push({
                    pathname: '/properties/[propertyId]/departments/[departmentId]',
                    params: { propertyId, departmentId: department.id },
                  })
                }
              />
            ))
          )
        }
      </QueryState>
      {query.data ? (
        <>
          <Button
            label={strings.siteInfo.equipmentTitle}
            variant="secondary"
            icon="construct-outline"
            testID="open-equipment"
            onPress={() =>
              router.push({
                pathname: '/properties/[propertyId]/equipment',
                params: { propertyId },
              })
            }
          />
          <Button
            label={strings.siteInfo.accessTitle}
            variant="secondary"
            icon="key-outline"
            testID="open-access-codes"
            onPress={() =>
              router.push({
                pathname: '/properties/[propertyId]/access-codes',
                params: { propertyId },
              })
            }
          />
        </>
      ) : null}
      {role === 'manager' && query.data ? (
        <Button
          label={strings.sites.addDepartment}
          variant="secondary"
          icon="add-outline"
          testID="add-department"
          onPress={() =>
            router.push({
              pathname: '/properties/[propertyId]/departments/new',
              params: { propertyId },
            })
          }
        />
      ) : null}
    </Screen>
  );
}
