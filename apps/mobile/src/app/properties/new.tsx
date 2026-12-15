import { router } from 'expo-router';

import { useCreateProperty } from '@/api/queries';
import { SiteNameForm } from '@/features/sites/site-name-form';
import { useSession } from '@/session/session-context';

/** Manager adds a property, then lands on it to add departments. */
export default function NewPropertyScreen() {
  const { strings } = useSession();
  const create = useCreateProperty();

  return (
    <SiteNameForm
      title={strings.sites.addProperty}
      label={strings.sites.propertyName}
      hint={strings.sites.propertyHint}
      icon="business-outline"
      busy={create.isPending}
      error={create.error}
      onSubmit={(name) =>
        create.mutate(name, {
          onSuccess: ({ property }) =>
            router.replace({
              pathname: '/properties/[propertyId]',
              params: { propertyId: property.id },
            }),
        })
      }
    />
  );
}
