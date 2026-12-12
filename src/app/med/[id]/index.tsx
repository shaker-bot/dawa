import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { daysOfSupply, describeSchedule, formatWhen, needsRefill, shortName } from '@/lib/schedule';
import { useCare } from '@/store/care';
import { useDrugProfile, useSafetyCheck } from '@/store/drugs';
import { Button, Card, confirm, Divider, Field, Loading, Notice, Row, Screen, SectionTitle, T } from '@/ui/components';
import { Disclaimer, FindingCard, SideEffects } from '@/ui/drug-info';
import { ExplainPane, type ExplainTarget } from '@/ui/explain-pane';
import { space } from '@/ui/theme';

function SupplyCard({ medId }: { medId: string }) {
  const med = useCare((s) => s.meds.find((m) => m.id === medId))!;
  const restock = useCare((s) => s.restock);
  const [adding, setAdding] = useState('');
  if (!med.supply) return null;
  const days = daysOfSupply(med);
  return (
    <Card>
      <T variant="label">Supply</T>
      <T variant="body">{`${med.supply.onHand} on hand${days !== undefined ? ` · about ${days} days` : ''}`}</T>
      {needsRefill(med) ? (
        <Notice tone="warning" icon="cube-outline">
          Time to refill.
        </Notice>
      ) : null}
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Field
            label="Add after a refill"
            placeholder="e.g. 30"
            keyboardType="number-pad"
            value={adding}
            onChangeText={setAdding}
          />
        </View>
        <Button
          title="Add"
          kind="secondary"
          disabled={!(Number(adding) > 0)}
          onPress={() => {
            restock(med.id, Number(adding));
            setAdding('');
          }}
        />
      </View>
    </Card>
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
        <T variant="muted">This medicine was removed.</T>
      </Screen>
    );
  }

  const mine = findings.filter((f) => f.medIds.includes(med.id));
  const otherActive = personMeds.filter((m) => m.active && m.id !== med.id).length;

  return (
    <>
      <Screen>
        <Stack.Screen
          options={{
            title: shortName(med.name),
            headerRight: () => (
              <Button title="Edit" kind="ghost" compact onPress={() => router.push(`/med/${med.id}/edit`)} />
            ),
          }}
        />

        <View style={{ gap: 4 }}>
          <T variant="label">{person ? `For ${person.name}` : ''}</T>
          <T variant="title">{shortName(med.name)}</T>
          {shortName(med.name) !== med.name ? <T variant="small">{med.name}</T> : null}
          <View style={{ alignItems: 'flex-start', marginTop: space.sm }}>
            <Button
              title="Learn about this medicine"
              kind="secondary"
              compact
              icon="book-outline"
              onPress={() => setExplain({ kind: 'drug', medId: med.id })}
            />
          </View>
        </View>

        {!med.active ? (
          <Notice tone="info" icon="pause-circle-outline" title="Stopped">
            Not on the schedule and not included in the safety check.
          </Notice>
        ) : null}

        <Card>
          <T variant="label">Dose</T>
          <T variant="body">{[med.doseAmount, med.instructions].filter(Boolean).join(' · ')}</T>
          <T variant="muted">{describeSchedule(med.schedule)}</T>
        </Card>

        <SupplyCard medId={med.id} />

        {med.active ? (
          <>
            <SectionTitle>Interactions</SectionTitle>
            {pending.length > 0 ? <Loading label="Checking against the other medicines…" /> : null}
            {pending.length === 0 && mine.length === 0 ? (
              <Notice tone="ok" icon="shield-checkmark-outline">
                {otherActive === 0
                  ? `This is ${person?.name ?? 'their'}'s only medicine. Add the others to check them together.`
                  : `Nothing found between this and ${person?.name ?? 'their'}'s ${otherActive} other medicine(s).`}
              </Notice>
            ) : null}
            {mine.map((f) => (
              <FindingCard key={f.id} finding={f} onExplain={() => setExplain({ kind: 'finding', findingId: f.id })} />
            ))}
          </>
        ) : null}

        <SectionTitle>Side effects and warnings</SectionTitle>
        {profile ? <SideEffects profile={profile} /> : null}
        {loading && !profile ? <Loading label="Loading the FDA label…" /> : null}
        {error ? (
          <Notice tone="warning" icon="cloud-offline-outline" title="Drug information is incomplete">
            <T variant="body">{error}</T>
            <View style={{ alignItems: 'flex-start' }}>
              <Button title="Try again" kind="ghost" compact onPress={refresh} />
            </View>
          </Notice>
        ) : null}
        <Disclaimer />

        <SectionTitle>Recent doses</SectionTitle>
        {history.length === 0 ? (
          <T variant="muted">None recorded yet.</T>
        ) : (
          <Card style={{ gap: 0, paddingVertical: space.sm }}>
            {history.map((l, i) => (
              <View key={l.id}>
                {i > 0 ? <Divider /> : null}
                <Row
                  title={<T variant="body">{`${l.status === 'given' ? 'Given' : 'Skipped'} · ${formatWhen(l.at)}`}</T>}
                  subtitle={`by ${l.by}`}
                />
              </View>
            ))}
          </Card>
        )}

        <View style={{ gap: space.sm }}>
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
        </View>
      </Screen>
      <ExplainPane target={explain} onClose={() => setExplain(null)} meds={personMeds} findings={findings} />
    </>
  );
}
