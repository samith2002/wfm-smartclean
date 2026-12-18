import { router } from 'expo-router';

import { useProperties } from '@/api/queries';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { ListRow } from '@/components/list-row';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { useSession } from '@/session/session-context';

/** Screen 2: properties available to the current user. */
export default function PropertiesScreen() {
  const { strings, role } = useSession();
  const query = useProperties();

  return (
    <Screen title={strings.properties.title}>
      <QueryState query={query}>
        {({ properties }) =>
          properties.length === 0 ? (
            <EmptyState message={strings.properties.empty} icon="business-outline" />
          ) : (
            properties.map((property) => (
              <ListRow
                key={property.id}
                icon="business-outline"
                title={property.name}
                testID={`property-${property.id}`}
                onPress={() =>
                  router.push({
                    pathname: '/properties/[propertyId]',
                    params: { propertyId: property.id },
                  })
                }
              />
            ))
          )
        }
      </QueryState>
      {role === 'manager' ? (
        <Button
          label={strings.sites.addProperty}
          variant="secondary"
          icon="add-outline"
          testID="add-property"
          onPress={() => router.push('/properties/new')}
        />
      ) : null}
      {role === 'supervisor' ? (
        <Button
          label={strings.walkthroughs.title}
          variant="secondary"
          icon="list-outline"
          testID="my-walkthroughs"
          onPress={() => router.push('/walkthroughs')}
        />
      ) : null}
      {role !== 'employee' ? (
        <Button
          label={strings.issues.title}
          variant="secondary"
          icon="alert-circle-outline"
          testID="reported-problems"
          onPress={() => router.push('/issues')}
        />
      ) : null}
    </Screen>
  );
}
