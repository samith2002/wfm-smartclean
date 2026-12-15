import { LANGUAGES, type Language } from '@wfm/shared';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSession } from '@/session/session-context';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/tokens';

/** Brand bar shown at the top of every screen, with the English/Spanish switch. */
export function AppHeader() {
  const { role, strings, language, setLanguage } = useSession();
  const subtitle = role ? strings.portal[role] : '';

  return (
    <View style={styles.bar}>
      <View style={styles.logo} accessible={false}>
        <Text style={styles.logoText}>WFM</Text>
      </View>
      <View style={styles.titles}>
        <Text style={styles.appName}>{strings.appName}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      <View style={styles.languages} accessibilityRole="radiogroup">
        {LANGUAGES.map((option) => (
          <LanguagePill
            key={option}
            language={option}
            selected={option === language}
            onSelect={setLanguage}
          />
        ))}
      </View>
    </View>
  );
}

const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', es: 'Español' };

function LanguagePill(props: {
  language: Language;
  selected: boolean;
  onSelect: (language: Language) => void;
}) {
  return (
    <Pressable
      onPress={() => props.onSelect(props.language)}
      accessibilityRole="radio"
      accessibilityState={{ selected: props.selected }}
      accessibilityLabel={LANGUAGE_NAMES[props.language]}
      testID={`language-${props.language}`}
      hitSlop={6}
      style={[styles.pill, props.selected && styles.pillSelected]}
    >
      <Text style={[styles.pillText, props.selected && styles.pillTextSelected]}>
        {props.language.toUpperCase()}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    backgroundColor: colors.brand,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.onBrand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: colors.brand, fontWeight: '800', fontSize: 13, letterSpacing: 0.5 },
  titles: { flex: 1 },
  appName: { color: colors.onBrand, fontWeight: '700', fontSize: 16 },
  subtitle: { color: colors.onBrandMuted, fontSize: 12, marginTop: 1 },
  languages: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.brandDark,
  },
  pill: {
    minWidth: MIN_TOUCH_TARGET,
    height: 30,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  pillSelected: { backgroundColor: colors.onBrand },
  pillText: { color: colors.onBrandMuted, fontSize: 12, fontWeight: '700' },
  pillTextSelected: { color: colors.brand },
});
