import type { WalkthroughStatus } from '@wfm/shared';
import { router } from 'expo-router';

import { useWalkthroughs } from '@/api/queries';
import { EmptyState } from '@/components/empty-state';
import type { IconName } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { Pill, type PillTone } from '@/components/pill';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { useSession } from '@/session/session-context';

const LOOK: Record<WalkthroughStatus, { tone: PillTone; icon: IconName }> = {
  awaiting_upload: { tone: 'neutral', icon: 'cloud-upload-outline' },
  transcribing: { tone: 'warning', icon: 'time-outline' },
  drafting: { tone: 'warning', icon: 'time-outline' },
  draft_ready: { tone: 'success', icon: 'checkmark-circle' },
  failed: { tone: 'danger', icon: 'alert-circle' },
};

/** Supervisor's list of recent walkthroughs and how far each has got. */
export default function WalkthroughListScreen() {
  const { strings, language } = useSession();
  const query = useWalkthroughs();
  const dateFormat = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <Screen title={strings.walkthroughs.title} subtitle={strings.walkthroughs.hint}>
      <QueryState query={query}>
        {({ walkthroughs }) =>
          walkthroughs.length === 0 ? (
            <EmptyState message={strings.walkthroughs.empty} icon="videocam-outline" />
          ) : (
            walkthroughs.map((walkthrough, index) => (
              <ListRow
                key={walkthrough.id}
                icon="videocam-outline"
                title={walkthrough.areaName}
                subtitle={`${walkthrough.propertyName} › ${walkthrough.departmentName}\n${dateFormat.format(new Date(walkthrough.createdAt))}`}
                trailing={
                  <Pill
                    label={strings.walkthroughs.status[walkthrough.status]}
                    {...LOOK[walkthrough.status]}
                  />
                }
                testID={`walkthrough-${index}`}
                onPress={() =>
                  router.push({
                    pathname: '/walkthroughs/[walkthroughId]',
                    params: { walkthroughId: walkthrough.id },
                  })
                }
              />
            ))
          )
        }
      </QueryState>
    </Screen>
  );
}
