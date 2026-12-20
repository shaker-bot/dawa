import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';

import { daysOfSupply, describeSchedule, formatWhen, needsRefill, shortName } from '@/lib/schedule';
import { useCare } from '@/store/care';
import { useDrugProfile, useSafetyCheck } from '@/store/drugs';
import { Disclaimer, FindingCard, SideEffects } from '@/ui/drug-info';
import { ExplainPane, type ExplainTarget } from '@/ui/explain-pane';
import {
  Button,
  confirm,
  Fact,
  Icon,
  ListGroup,
  ListItem,
  Loading,
  Notice,
  PageHeader,
  Screen,
  Section,
  Text,
  TextField,
  VStack,
} from '@/ui/kit';
import { space } from '@/ui/theme';

/** Adds tablets after a refill. Sits under the facts, where the count it changes is shown. */
function RefillField({ medId }: { medId: string }) {
  const med = useCare((s) => s.meds.find((m) => m.id === medId))!;
  const restock = useCare((s) => s.restock);
  const [adding, setAdding] = useState('');
  return (
    <VStack gap="md" style={styles.refill}>
      {needsRefill(med) ? (
        <Notice tone="warning" icon="cube-outline">
          Time to refill.
        </Notice>
      ) : null}
      <TextField
        label="Add after a refill"
        placeholder="e.g. 30"
        keyboardType="number-pad"
        value={adding}
        onChangeText={setAdding}
        accessory={
          <Button
            title="Add"
            kind="secondary"
            disabled={!(Number(adding) > 0)}
            onPress={() => {
              restock(med.id, Number(adding));
              setAdding('');
            }}
          />
        }
      />
    </VStack>
  );
}

export default function MedicineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const med = useCare((s) => s.meds.find((m) => m.id === id));
  const person = useCare((s) => s.people.find((p) => p.id === med?.personId));
  const allMeds = useCare((s) => s.meds);
  const allLogs = useCare((s) => s.logs);
  const updateMedication = useCare((s) => s.updateMedication);
  const removeMedication = useCare((s) => s.removeMedication);
  const personMeds = useMemo(() => allMeds.filter((m) => m.personId === med?.personId), [allMeds, med?.personId]);
  const { profile, loading, error, refresh } = useDrugProfile(med);
  const { findings, pending } = useSafetyCheck(person, personMeds);
  const [explain, setExplain] = useState<ExplainTarget | null>(null);
  const history = useMemo(
    () =>
      allLogs
        .filter((l) => l.medId === id)
        .sort((a, b) => (a.at < b.at ? 1 : -1))
        .slice(0, 10),
    [allLogs, id],
  );

  if (!med) {
    return (
      <Screen>
        <Text variant="body" tone="secondary">
          This medicine was removed.
        </Text>
      </Screen>
    );
  }

  const mine = findings.filter((f) => f.medIds.includes(med.id));
  const days = daysOfSupply(med);
  const otherActive = personMeds.filter((m) => m.active && m.id !== med.id).length;

  return (
    <>
      <Screen>
        <Stack.Screen
          options={{
            title: shortName(med.name),
            headerRight: () => <Button title="Edit" kind="ghost" size="sm" onPress={() => router.push(`/med/${med.id}/edit`)} />,
          }}
        />

        <VStack gap="lg">
          <PageHeader title={shortName(med.name)} subtitle={shortName(med.name) !== med.name ? med.name : undefined} />
          <Button
            title="Learn about this medicine"
            kind="tonal"
            size="sm"
            icon="book-outline"
            self="start"
            onPress={() => setExplain({ kind: 'drug', medId: med.id })}
          />
        </VStack>

        {!med.active ? (
          <Notice tone="info" icon="pause-circle-outline" title="Stopped">
            Not on the schedule and not included in the safety check.
          </Notice>
        ) : null}

        <ListGroup>
          {person ? <Fact label="For">{person.name}</Fact> : null}
          <Fact label="Dose">{[med.doseAmount, med.instructions].filter(Boolean).join(' · ')}</Fact>
          <Fact label="When">{describeSchedule(med.schedule)}</Fact>
          {med.supply ? (
            <Fact label="On hand">
              {`${med.supply.onHand}${days !== undefined ? `, about ${days} days` : ''}`}
            </Fact>
          ) : null}
          {med.supply ? <RefillField medId={med.id} /> : null}
        </ListGroup>

        {med.active ? (
          <Section title="Interactions">
            {pending.length > 0 ? <Loading label="Checking against the other medicines…" /> : null}
            {pending.length === 0 && mine.length === 0 ? (
              <Notice tone="success" icon="shield-checkmark-outline">
                {otherActive === 0
                  ? `This is ${person?.name ?? 'their'}'s only medicine. Add the others to check them together.`
                  : `Nothing found between this and ${person?.name ?? 'their'}'s ${otherActive} other medicine(s).`}
              </Notice>
            ) : null}
            {mine.map((f) => (
              <FindingCard key={f.id} finding={f} onExplain={() => setExplain({ kind: 'finding', findingId: f.id })} />
            ))}
          </Section>
        ) : null}

        <Section title="Side effects and warnings">
          {profile ? <SideEffects profile={profile} /> : null}
          {loading && !profile ? <Loading label="Loading the FDA label…" /> : null}
          {error ? (
            <Notice
              tone="warning"
              icon="cloud-offline-outline"
              title="Drug information is incomplete"
              action={<Button title="Try again" kind="ghost" size="sm" onPress={refresh} />}>
              <Text variant="body">{error}</Text>
            </Notice>
          ) : null}
          <Disclaimer />
        </Section>

        <Section title="Recent doses">
          {history.length === 0 ? (
            <Text variant="body" tone="secondary">
              None recorded yet.
            </Text>
          ) : (
            <ListGroup>
              {history.map((l) => (
                <ListItem
                  key={l.id}
                  leading={
                    <Icon
                      name={l.status === 'given' ? 'checkmark-circle' : 'remove-circle-outline'}
                      size="lg"
                      tone={l.status === 'given' ? 'success' : 'tertiary'}
                    />
                  }
                  title={<Text variant="body">{`${l.status === 'given' ? 'Given' : 'Skipped'} · ${formatWhen(l.at)}`}</Text>}
                  subtitle={`by ${l.by}`}
                />
              ))}
            </ListGroup>
          )}
        </Section>

        <VStack gap="sm">
          <Button
            title={med.active ? 'Stop this medicine' : 'Start again'}
            kind="secondary"
            icon={med.active ? 'pause-outline' : 'play-outline'}
            onPress={() => updateMedication(med.id, { active: !med.active })}
          />
          <Button
            title="Delete"
            kind="danger"
            icon="trash-outline"
            onPress={async () => {
              if (
                await confirm(`Delete ${shortName(med.name)}?`, 'Its dose history will be deleted too.', 'Delete', true)
              ) {
                removeMedication(med.id);
                router.back();
              }
            }}
          />
        </VStack>
      </Screen>
      <ExplainPane target={explain} onClose={() => setExplain(null)} meds={personMeds} findings={findings} />
    </>
  );
}

const styles = StyleSheet.create({
  refill: { padding: space.lg },
});
