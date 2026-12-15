import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { colors } from '@/theme/tokens';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** The app's icon set. Decorative by default: screen readers skip it and read the label beside it. */
export function Icon(props: { name: IconName; size?: number; color?: string }) {
  return (
    <Ionicons
      name={props.name}
      size={props.size ?? 20}
      color={props.color ?? colors.text}
      accessible={false}
      importantForAccessibility="no"
    />
  );
}
