import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiRequestError } from '@/api/client';
import { getApiBaseUrl } from '@/config/env';
import type { Strings } from '@/i18n/strings';
import { useSession } from '@/session/session-context';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/tokens';

function messageFor(error: unknown, strings: Strings): string {
  if (error instanceof ApiRequestError) {
    if (error.kind === 'network') return strings.common.errorNetwork;
    if (error.kind === 'not_found') return strings.common.errorNotFound;
  }
  return strings.common.errorGeneric;
}

/**
 * Renders the loading and error states of a query, and calls `children` only with data.
 * Keeps every screen's handling of slow or failed requests identical.
 */
export function QueryState<Data>(props: {
  query: UseQueryResult<Data>;
  children: (data: Data) => ReactNode;
}) {
  const { strings } = useSession();
  const { query } = props;

  if (query.data !== undefined) return <>{props.children(query.data)}</>;

  if (query.isError) {
    return (
      <View style={styles.box} accessibilityRole="alert">
        <Text style={styles.errorText}>{messageFor(query.error, strings)}</Text>
        {__DEV__ ? (
          // Development builds only: shows which server the app is calling (never the key).
          <Text style={styles.devHint} selectable>
            {`Server: ${getApiBaseUrl()}`}
          </Text>
        ) : null}
        <Pressable
          onPress={() => void query.refetch()}
          accessibilityRole="button"
          testID="retry"
          style={styles.retry}
        >
          <Text style={styles.retryText}>{strings.common.retry}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <ActivityIndicator color={colors.brand} />
      <Text style={styles.loadingText}>{strings.common.loading}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
  loadingText: { color: colors.textSecondary, fontSize: 14 },
  devHint: { color: colors.textSecondary, fontSize: 12, textAlign: 'center' },
  errorText: { color: colors.text, fontSize: 15, textAlign: 'center' },
  retry: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.md,
    backgroundColor: colors.brand,
    justifyContent: 'center',
  },
  retryText: { color: colors.onBrand, fontWeight: '600', fontSize: 15 },
});
