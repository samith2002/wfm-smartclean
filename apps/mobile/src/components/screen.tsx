import { router, useCanGoBack } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/session/session-context';
import { colors, elevation, MIN_TOUCH_TARGET, spacing, typography } from '@/theme/tokens';

import { AppHeader } from './app-header';
import { Icon } from './icon';

type ScreenProps = {
  /** Trail shown above the title, e.g. ["Galpin Motors", "Ford Showroom"]. */
  breadcrumb?: readonly string[];
  title?: string | undefined;
  subtitle?: string;
  showBack?: boolean;
  /** Actions pinned to the bottom of the screen, above the home indicator. */
  footer?: ReactNode;
  children: ReactNode;
};

/** Standard page frame: brand header, back link, breadcrumb and title, scrolling body, optional footer. */
export function Screen(props: ScreenProps) {
  const { breadcrumb, title, subtitle, showBack = true, footer, children } = props;
  const { strings } = useSession();
  const insets = useSafeAreaInsets();
  const hasHistory = useCanGoBack();
  // A screen opened straight from a link has nothing to go back to, so it offers the start screen.
  const navigation = !showBack
    ? null
    : hasHistory
      ? { label: strings.common.back, testID: 'back', go: () => router.back() }
      : { label: strings.common.changeRole, testID: 'start', go: () => router.replace('/') };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <AppHeader />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: footer ? spacing.xl : spacing.xxl + insets.bottom },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {navigation ? (
          <Pressable
            onPress={navigation.go}
            accessibilityRole="button"
            accessibilityLabel={navigation.label}
            testID={navigation.testID}
            style={styles.back}
          >
            <Icon name="chevron-back" size={18} color={colors.brand} />
            <Text style={styles.backText}>{navigation.label}</Text>
          </Pressable>
        ) : null}
        {breadcrumb && breadcrumb.length > 0 ? (
          <Text style={styles.breadcrumb}>{breadcrumb.join('  ›  ')}</Text>
        ) : null}
        {title ? (
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
        ) : null}
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        <View style={styles.body}>{children}</View>
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: spacing.md + insets.bottom }]}>{footer}</View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // The safe area is brand-coloured so the header runs up behind the status bar.
  safeArea: { flex: 1, backgroundColor: colors.brand },
  scroll: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: spacing.lg },
  back: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 2,
    marginLeft: -4,
  },
  backText: { color: colors.brand, fontSize: 15, fontWeight: '600' },
  breadcrumb: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  title: { ...typography.display, color: colors.text },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm },
  body: { marginTop: spacing.lg, gap: spacing.md },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    ...elevation.card,
  },
});
