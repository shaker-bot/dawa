import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import type { Strength } from '@/lib/drugs/interactions';
import { useCare } from '@/store/care';
import { useSafetyCheck } from '@/store/drugs';
import { Disclaimer, FindingList } from '@/ui/drug-info';
import { ExplainPane, type ExplainTarget } from '@/ui/explain-pane';
import { Badge, Card, Loading, Notice, Screen, Section, Text, VStack } from '@/ui/kit';
import { strengthStyle, useColumns } from '@/ui/theme';

const LEVELS: Strength[] = ['avoid', 'caution', 'mentioned', 'no-effect'];

export default function SafetyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const columns = useColumns();
  const person = useCare((s) => s.people.find((p) => p.id === id));
  const allMeds = useCare((s) => s.meds);
  const meds = useMemo(() => allMeds.filter((m) => m.personId === id), [allMeds, id]);
  const { findings, pending } = useSafetyCheck(person, meds);
  const [explain, setExplain] = useState<ExplainTarget | null>(null);

  const legend = (
    <Section title="What the levels mean">
      <Card variant="flat" gap="lg">
        {LEVELS.map((level) => {
          const s = strengthStyle(level);
          return (
            <VStack key={level} gap="xs">
              <Badge label={s.label} tone={s.tone} icon={s.icon} />
              <Text variant="bodySmall">{s.explanation}</Text>
            </VStack>
          );
        })}
      </Card>
    </Section>
  );

  return (
    <>
      <Screen
        nav={{
          title: person ? `Safety check: ${person.name}` : 'Safety check',
          backHref: person ? `/person/${person.id}` : '/people',
          backLabel: person?.name ?? 'People',
        }}
        aside={columns ? legend : undefined}>
        {pending.length > 0 ? <Loading label={`Looking up ${pending.length} medicine(s)…`} /> : null}
        {pending.length === 0 && findings.length === 0 ? (
          <Notice tone="success" icon="shield-checkmark-outline" title="Nothing found">
            None of these medicines&apos; FDA labels mention the others, and no ingredients or allergies overlap.
          </Notice>
        ) : null}

        {LEVELS.map((level) => {
          const group = findings.filter((f) => f.strength === level);
          if (group.length === 0) return null;
          return (
            <Section key={level} title={`${strengthStyle(level).label} (${group.length})`}>
              {/* The heading names the level, so the rows do not repeat it. */}
              <FindingList
                findings={group}
                showLevel={false}
                startOpen={level === 'avoid'}
                onExplain={(f) => setExplain({ kind: 'finding', findingId: f.id })}
              />
            </Section>
          );
        })}

        {columns ? null : legend}
        <Disclaimer />
      </Screen>
      <ExplainPane target={explain} onClose={() => setExplain(null)} meds={meds} findings={findings} />
    </>
  );
}
