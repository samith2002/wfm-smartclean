import type { ManualStatus } from '@wfm/shared';

import { useSession } from '@/session/session-context';

import type { IconName } from './icon';
import { Pill, type PillTone } from './pill';

const LOOK: Record<ManualStatus, { tone: PillTone; icon: IconName }> = {
  none: { tone: 'neutral', icon: 'document-text-outline' },
  draft: { tone: 'warning', icon: 'time-outline' },
  published: { tone: 'success', icon: 'checkmark-circle' },
};

/** Shows whether an area has approved instructions. */
export function StatusBadge({ status }: { status: ManualStatus }) {
  const { strings } = useSession();
  return <Pill label={strings.status[status]} {...LOOK[status]} />;
}
