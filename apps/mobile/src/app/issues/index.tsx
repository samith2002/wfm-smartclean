import type { IssueSummary } from '@wfm/shared';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { apiImageSource } from '@/api/client';
import { useIssues, useResolveIssue } from '@/api/queries';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { NoticeBox } from '@/components/notice-box';
import { Pill } from '@/components/pill';
import { QueryState } from '@/components/query-state';
import { Screen } from '@/components/screen';
import { useSession } from '@/session/session-context';
import { colors, radii, spacing, typography } from '@/theme/tokens';

/** Problems workers reported, open ones first. Supervisors and managers close them here. */
export default function IssuesScreen() {
  const { strings } = useSession();
  const query = useIssues();
  const resolve = useResolveIssue();

  return (
    <Screen title={strings.issues.title} subtitle={strings.issues.hint}>
      {resolve.isError ? (
        <NoticeBox title={strings.issues.title} message={strings.issues.markFixedFailed} />
      ) : null}
      <QueryState query={query}>
        {({ issues }) => {
          const open = issues.filter((issue) => issue.status === 'open');
          const fixed = issues.filter((issue) => issue.status === 'resolved');
          if (issues.length === 0) {
            return <EmptyState message={strings.issues.empty} icon="checkmark-done-outline" />;
          }
          return (
            <>
              {open.length > 0 ? (
                <Text style={styles.groupTitle} accessibilityRole="header">
                  {strings.issues.openGroup.toUpperCase()}
                </Text>
              ) : null}
              {open.map((issue, index) => (
                <IssueCard
                  key={issue.id}
                  issue={issue}
                  testID={`issue-${index}`}
                  onResolve={() => resolve.mutate(issue.id)}
                  resolving={resolve.isPending && resolve.variables === issue.id}
                />
              ))}
              {fixed.length > 0 ? (
                <Text style={styles.groupTitle} accessibilityRole="header">
                  {strings.issues.fixedGroup.toUpperCase()}
                </Text>
              ) : null}
              {fixed.map((issue, index) => (
                <IssueCard key={issue.id} issue={issue} testID={`fixed-issue-${index}`} />
              ))}
            </>
          );
        }}
      </QueryState>
    </Screen>
  );
}

function IssueCard(props: {
  issue: IssueSummary;
  testID: string;
  onResolve?: () => void;
  resolving?: boolean;
}) {
  const { strings, language } = useSession();
  const { issue } = props;
  const reported = new Date(issue.createdAt).toLocaleString(language === 'es' ? 'es' : 'en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const open = issue.status === 'open';

  return (
    <Card testID={props.testID}>
      <View style={styles.header}>
        <View style={styles.headerTexts}>
          <Text style={styles.area}>{issue.areaName}</Text>
          <Text style={styles.place}>{`${issue.propertyName} › ${issue.departmentName}`}</Text>
        </View>
        <Pill
          label={strings.issues.status[issue.status]}
          tone={open ? 'warning' : 'success'}
          icon={open ? 'alert-circle' : 'checkmark-circle'}
        />
      </View>
      <Text style={styles.note}>{issue.note}</Text>
      {issue.hasPhoto ? (
        <Image
          source={apiImageSource(`/v1/issues/${encodeURIComponent(issue.id)}/photo`)}
          style={styles.photo}
          contentFit="cover"
          transition={150}
          accessibilityLabel={strings.issues.reportTitle}
        />
      ) : null}
      <Text style={styles.when}>{reported}</Text>
      {open && props.onResolve ? (
        <Button
          label={strings.issues.markFixed}
          variant="secondary"
          icon="checkmark-done-outline"
          busy={props.resolving === true}
          testID={`${props.testID}-fix`}
          onPress={props.onResolve}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  groupTitle: { ...typography.label, color: colors.textSecondary, marginTop: spacing.md },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  headerTexts: { flex: 1, gap: 2 },
  area: { ...typography.heading, color: colors.text },
  place: { ...typography.caption, color: colors.textSecondary },
  note: { ...typography.body, color: colors.text },
  photo: {
    width: '100%',
    height: 190,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  when: { ...typography.caption, color: colors.textTertiary },
});
