import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import type { Strength } from '@/lib/drugs/interactions';
import { useCare } from '@/store/care';
import { useSafetyCheck } from '@/store/drugs';
import { Badge, Card, Loading, Notice, Screen, SectionTitle, T } from '@/ui/components';
import { Disclaimer, FindingCard } from '@/ui/drug-info';
import { ExplainPane, type ExplainTarget } from '@/ui/explain-pane';
import { space, strengthStyle, useColors } from '@/ui/theme';

const LEVELS: Strength[] = ['avoid', 'caution', 'mentioned', 'no-effect'];

export default function SafetyScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const person = useCare((s) => s.people.find((p) => p.id === id));
  const allMeds = useCare((s) => s.meds);
  const meds = useMemo(() => allMeds.filter((m) => m.personId === id), [allMeds, id]);
  const { findings, pending } = useSafetyCheck(person, meds);
  const [explain, setExplain] = useState<ExplainTarget | null>(null);

  return (
    <>
      <Screen>
        <Stack.Screen options={{ title: person ? `Safety check: ${person.name}` : 'Safety check' }} />
        {pending.length > 0 ? <Loading label={`Looking up ${pending.length} medicine(s)…`} /> : null}
        {pending.length === 0 && findings.length === 0 ? (
          <Notice tone="ok" icon="shield-checkmark-outline" title="Nothing found">
            None of these medicines&apos; FDA labels mention the others, and no ingredients or allergies overlap.
          </Notice>
        ) : null}

        {LEVELS.map((level) => {
          const group = findings.filter((f) => f.strength === level);
          if (group.length === 0) return null;
          return (
            <View key={level} style={{ gap: space.md }}>
              <SectionTitle>{`${strengthStyle(level, c).label} (${group.length})`}</SectionTitle>
              {group.map((f) => (
                <FindingCard
                  key={f.id}
                  finding={f}
                  startOpen={level === 'avoid'}
                  onExplain={() => setExplain({ kind: 'finding', findingId: f.id })}
                />
              ))}
            </View>
          );
        })}

        <SectionTitle>What the levels mean</SectionTitle>
        <Card>
          {LEVELS.map((level) => {
            const s = strengthStyle(level, c);
            return (
              <View key={level} style={{ gap: 4 }}>
                <Badge label={s.label} color={s.color} background={s.background} />
                <T variant="small">{s.explanation}</T>
              </View>
            );
          })}
        </Card>
        <Disclaimer />
      </Screen>
      <ExplainPane target={explain} onClose={() => setExplain(null)} meds={meds} findings={findings} />
    </>
  );
}
