import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { daysOfSupply, describeSchedule, needsRefill, shortName } from '@/lib/schedule';
import { useCare } from '@/store/care';
import { useSafetyCheck } from '@/store/drugs';
import { Badge, Button, Card, Chip, Divider, EmptyState, Loading, Monogram, Notice, Row, Screen, SectionTitle, T } from '@/ui/components';
import { Disclaimer, FindingCard } from '@/ui/drug-info';
import { space, useColors } from '@/ui/theme';

export default function PersonScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const person = useCare((s) => s.people.find((p) => p.id === id));
  const allMeds = useCare((s) => s.meds);
  const meds = useMemo(() => allMeds.filter((m) => m.personId === id), [allMeds, id]);
  const active = meds.filter((m) => m.active);
  const stopped = meds.filter((m) => !m.active);
  const { findings, pending } = useSafetyCheck(person, meds);

  if (!person) {
    return (
      <Screen>
        <T variant="muted">This person was removed.</T>
      </Screen>
    );
  }

  const important = findings.filter((f) => f.strength === 'avoid' || f.strength === 'caution');

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: person.name,
          headerRight: () => (
            <Button title="Edit" kind="ghost" compact onPress={() => router.push(`/person/${person.id}/edit`)} />
          ),
        }}
      />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Monogram name={person.name} color={person.color} size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="label">{`${active.length} active ${active.length === 1 ? 'medicine' : 'medicines'}`}</T>
          <T variant="title" accessibilityRole="header">
            {person.name}
          </T>
        </View>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, alignItems: 'center' }}>
        <T variant="small" style={{ fontWeight: '600' }}>
          Allergies:
        </T>
        {person.allergies.length ? (
          person.allergies.map((a) => <Chip key={a} label={a} icon="alert-circle-outline" />)
        ) : (
          <T variant="small">None recorded</T>
        )}
      </View>

      <SectionTitle
        action={
          <Button
            title="Add"
            icon="add"
            kind="ghost"
            compact
            onPress={() => router.push({ pathname: '/med/add', params: { personId: person.id } })}
          />
        }>
        Medicines
      </SectionTitle>
      {active.length === 0 ? (
        <EmptyState
          icon="medkit-outline"
          title={`No medicines for ${person.name} yet`}
          body="Include over-the-counter medicines and supplements too: they are a common source of interactions."
          action={
            <Button
              title="Add a medicine"
              icon="add"
              onPress={() => router.push({ pathname: '/med/add', params: { personId: person.id } })}
            />
          }
        />
      ) : (
        <Card style={{ gap: 0, paddingVertical: space.sm }}>
          {active.map((m, i) => {
            const days = daysOfSupply(m);
            return (
              <View key={m.id}>
                {i > 0 ? <Divider /> : null}
                <Row
                  title={shortName(m.name)}
                  subtitle={`${m.doseAmount} · ${describeSchedule(m.schedule)}${days !== undefined ? ` · ${days} days left` : ''}`}
                  right={
                    needsRefill(m) ? <Badge label="Refill" color={c.warning} background={c.warningSoft} /> : undefined
                  }
                  onPress={() => router.push(`/med/${m.id}`)}
                />
              </View>
            );
          })}
        </Card>
      )}

      {active.length > 0 ? (
        <>
          <SectionTitle
            action={
              findings.length > 0 ? (
                <Button
                  title="See all"
                  kind="ghost"
                  compact
                  onPress={() => router.push(`/person/${person.id}/safety`)}
                />
              ) : undefined
            }>
            Safety check
          </SectionTitle>
          {pending.length > 0 ? <Loading label={`Looking up ${pending.length} medicine(s) in FDA labels…`} /> : null}
          {pending.length === 0 && important.length === 0 ? (
            <Notice tone="ok" icon="shield-checkmark-outline" title="Nothing flagged in the labels">
              {active.length === 1
                ? 'Add their other medicines, including over-the-counter ones, to check them together.'
                : findings.length > 0
                  ? `${findings.length} other mention(s) with milder wording. See all for details.`
                  : 'The FDA labels of these medicines do not mention each other.'}
            </Notice>
          ) : null}
          {important.slice(0, 3).map((f) => (
            <FindingCard key={f.id} finding={f} />
          ))}
          {important.length > 3 ? (
            <Button
              title={`See all ${findings.length} findings`}
              kind="secondary"
              onPress={() => router.push(`/person/${person.id}/safety`)}
            />
          ) : null}
          <Disclaimer />
        </>
      ) : null}

      {stopped.length > 0 ? (
        <>
          <SectionTitle>Stopped</SectionTitle>
          <Card style={{ gap: 0, paddingVertical: space.sm }}>
            {stopped.map((m, i) => (
              <View key={m.id}>
                {i > 0 ? <Divider /> : null}
                <Row title={shortName(m.name)} subtitle="Not checked for interactions" onPress={() => router.push(`/med/${m.id}`)} />
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {person.notes ? (
        <>
          <SectionTitle>Notes</SectionTitle>
          <T variant="body">{person.notes}</T>
        </>
      ) : null}
    </Screen>
  );
}
