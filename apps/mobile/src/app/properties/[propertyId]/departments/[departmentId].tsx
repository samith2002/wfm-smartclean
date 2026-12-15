import { router, useLocalSearchParams } from 'expo-router';

import { useAreas } from '@/api/queries';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ListRow } from '@/components/list-row';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { StatusBadge } from '@/components/status-badge';
import { useSession } from '@/session/session-context';

/** Screen 4: areas of one department, with whether each has approved instructions. */
export default function AreasScreen() {
  const { propertyId, departmentId } = useLocalSearchParams<{
    propertyId: string;
    departmentId: string;
  }>();
  const { strings, role } = useSession();
  const query = useAreas(propertyId, departmentId);

  return (
    <Screen
      title={query.data?.department.name ?? strings.areas.title}
      breadcrumb={query.data ? [query.data.property.name] : []}
    >
      <QueryState query={query}>
        {({ areas }) =>
          areas.length === 0 ? (
            <EmptyState message={strings.areas.empty} icon="location-outline" />
          ) : (
            areas.map((area) => (
              <ListRow
                key={area.id}
                leading={area.code}
                title={area.name}
                subtitle={strings.counts.tasks(area.taskCount)}
                trailing={<StatusBadge status={area.manualStatus} />}
                testID={`area-${area.order}`}
                onPress={() =>
                  router.push({
                    pathname: '/properties/[propertyId]/areas/[areaId]',
                    params: { propertyId, areaId: area.id },
                  })
                }
              />
            ))
          )
        }
      </QueryState>
      {role === 'manager' && query.data ? (
        <Button
          label={strings.sites.addArea}
          variant="secondary"
          icon="add-outline"
          testID="add-area"
          onPress={() =>
            router.push({
              pathname: '/properties/[propertyId]/areas/new',
              params: { propertyId, departmentId },
            })
          }
        />
      ) : null}
    </Screen>
  );
}
