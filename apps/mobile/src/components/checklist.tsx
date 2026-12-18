import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, MIN_TOUCH_TARGET, radii, spacing, typography } from '@/theme/tokens';

import { Card } from './card';
import { Icon } from './icon';

/** `detail` is an optional second line, e.g. how the supervisor said to do the task. */
export type ChecklistItem = Readonly<{ id: string; text: string; detail?: string }>;

/** Tick-off task list with a progress bar and an "n/total" counter. */
export function Checklist(props: {
  title: string;
  items: readonly ChecklistItem[];
  checkedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  /** Extra content shown under a task, such as its photos. Not part of the tap target. */
  renderItemExtra?: (id: string) => ReactNode;
}) {
  const done = props.items.filter((item) => props.checkedIds.has(item.id)).length;
  const total = props.items.length;
  const fraction = total === 0 ? 0 : done / total;

  return (
    <Card>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {props.title}
        </Text>
        <View style={[styles.counter, done === total && total > 0 && styles.counterDone]}>
          <Text
            style={[styles.counterText, done === total && total > 0 && styles.counterTextDone]}
            testID="checklist-counter"
          >
            {done}/{total}
          </Text>
        </View>
      </View>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: total, now: done }}
      >
        <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
      </View>
      <View>
        {props.items.map((item, index) => {
          const checked = props.checkedIds.has(item.id);
          const extra = props.renderItemExtra?.(item.id);
          return (
            <View key={item.id} style={index > 0 && styles.itemDivider}>
              <Pressable
                onPress={() => props.onToggle(item.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                testID={`task-${index}`}
                style={styles.item}
              >
                <View style={[styles.box, checked && styles.boxChecked]}>
                  {checked ? <Icon name="checkmark" size={16} color={colors.onBrand} /> : null}
                </View>
                <View style={styles.itemTexts}>
                  <Text
                    style={[
                      styles.itemText,
                      item.detail ? styles.itemTextStrong : null,
                      checked && styles.itemTextChecked,
                    ]}
                  >
                    {item.text}
                  </Text>
                  {item.detail ? <Text style={styles.itemDetail}>{item.detail}</Text> : null}
                </View>
              </Pressable>
              {extra ? <View style={styles.itemExtra}>{extra}</View> : null}
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...typography.heading, color: colors.text },
  counter: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  counterDone: { backgroundColor: colors.successBackground },
  counterText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  counterTextDone: { color: colors.success },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.brand },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: spacing.md,
  },
  itemDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  itemExtra: { paddingLeft: 26 + spacing.md, paddingBottom: spacing.md },
  box: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.textTertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: colors.brand, borderColor: colors.brand },
  itemTexts: { flex: 1, gap: 2 },
  itemText: { ...typography.body, color: colors.text },
  itemTextStrong: { fontWeight: '600' },
  itemTextChecked: { color: colors.textTertiary, textDecorationLine: 'line-through' },
  itemDetail: { ...typography.caption, fontSize: 14, color: colors.textSecondary },
});
