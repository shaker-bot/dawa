import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { customKey } from '@/lib/drugs/profile';
import { getProducts, searchDrugs } from '@/lib/drugs/rxnorm';
import type { DrugConcept } from '@/lib/drugs/types';
import { shortName } from '@/lib/schedule';
import { useCare } from '@/store/care';
import { loadProfile } from '@/store/drugs';
import { Button, Card, Divider, Field, Loading, Notice, Row, Screen, SectionTitle, T } from '@/ui/components';
import { MedForm } from '@/ui/med-form';
import { space } from '@/ui/theme';

type Choice = { rxcui?: string; name: string };

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

function SearchStep({ onPickConcept, onPickCustom }: { onPickConcept: (c: DrugConcept) => void; onPickCustom: (name: string) => void }) {
  const [query, setQuery] = useState('');
  const debounced = useDebounced(query.trim(), 350);
  // Results are kept with the query they answer, so a short or changed query never shows stale results.
  const [answer, setAnswer] = useState<{ query: string; concepts: DrugConcept[]; correctedTo?: string; error?: string }>();

  useEffect(() => {
    if (debounced.length < 3) return;
    let cancelled = false;
    searchDrugs(debounced).then(
      (r) => {
        if (!cancelled) setAnswer({ query: debounced, concepts: r.concepts, correctedTo: r.correctedTo });
      },
      () => {
        if (!cancelled)
          setAnswer({
            query: debounced,
            concepts: [],
            error: 'Search is unavailable. Check the connection, or add the medicine as typed.',
          });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const searching = debounced.length >= 3;
  const current = searching && answer?.query === debounced ? answer : undefined;
  const loading = searching && !current;
  const results = current?.concepts ?? [];
  const correctedTo = current?.correctedTo;
  const error = current?.error;

  return (
    <View style={{ gap: space.md }}>
      <Field
        label="Medicine name"
        placeholder="Brand or generic, e.g. Lipitor or atorvastatin"
        value={query}
        onChangeText={setQuery}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        hint="Searches the US National Library of Medicine's RxNorm list."
      />
      {loading ? <Loading label="Searching…" /> : null}
      {error ? <Notice tone="warning" icon="cloud-offline-outline">{error}</Notice> : null}
      {correctedTo ? <T variant="small">{`Showing results for "${correctedTo}"`}</T> : null}
      {results.length > 0 ? (
        <Card style={{ gap: 0, paddingVertical: space.sm }}>
          {results.map((r, i) => (
            <View key={r.rxcui}>
              {i > 0 ? <Divider /> : null}
              <Row title={r.name} onPress={() => onPickConcept(r)} />
            </View>
          ))}
        </Card>
      ) : null}
      {current && results.length === 0 && !error ? (
        <T variant="muted">No matches in RxNorm. Supplements and some products are not listed.</T>
      ) : null}
      {query.trim().length >= 2 ? (
        <Button
          title={`Add "${query.trim()}" as typed`}
          kind="secondary"
          icon="create-outline"
          onPress={() => onPickCustom(query.trim())}
        />
      ) : null}
      <T variant="small">
        Typed-in items (vitamins, herbal products) have no FDA label, but other labels are still checked for their
        name.
      </T>
    </View>
  );
}

function ProductStep({ concept, onPick }: { concept: DrugConcept; onPick: (c: Choice) => void }) {
  const [products, setProducts] = useState<DrugConcept[]>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    getProducts(concept)
      .then((p) => !cancelled && setProducts(p))
      .catch(() => !cancelled && setError('Could not load strengths.'));
    return () => {
      cancelled = true;
    };
  }, [concept]);

  return (
    <View style={{ gap: space.md }}>
      <T variant="title">{concept.name}</T>
      <T variant="muted">Pick the strength and form on the label, if you know it.</T>
      <Button title={`Not sure: just "${concept.name}"`} kind="secondary" onPress={() => onPick(concept)} />
      {error ? <Notice tone="warning">{error}</Notice> : null}
      {!products && !error ? <Loading label="Loading strengths…" /> : null}
      {products && products.length > 0 ? (
        <Card style={{ gap: 0, paddingVertical: space.sm }}>
          {products.slice(0, 60).map((p, i) => (
            <View key={p.rxcui}>
              {i > 0 ? <Divider /> : null}
              <Row title={<T variant="body">{p.name}</T>} onPress={() => onPick(p)} />
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}

export default function AddMedicineScreen() {
  const { personId } = useLocalSearchParams<{ personId?: string }>();
  const people = useCare((s) => s.people);
  const meds = useCare((s) => s.meds);
  const addMedication = useCare((s) => s.addMedication);
  const [forPerson, setForPerson] = useState(personId ?? people[0]?.id);
  const [concept, setConcept] = useState<DrugConcept>();
  const [choice, setChoice] = useState<Choice>();

  const person = people.find((p) => p.id === forPerson);
  if (!person) {
    return (
      <Screen>
        <Notice tone="info">Add a person first.</Notice>
        <Button title="Add a person" onPress={() => router.replace('/person/new')} />
      </Screen>
    );
  }

  const duplicate = choice?.rxcui
    ? meds.find((m) => m.personId === person.id && m.active && m.rxcui === choice.rxcui)
    : undefined;

  return (
    <Screen>
      {people.length > 1 && !choice ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {people.map((p) => (
            <Button
              key={p.id}
              title={p.name}
              compact
              kind={p.id === person.id ? 'primary' : 'secondary'}
              onPress={() => setForPerson(p.id)}
            />
          ))}
        </View>
      ) : (
        <T variant="label">{`For ${person.name}`}</T>
      )}

      {!concept && !choice ? (
        <SearchStep onPickConcept={setConcept} onPickCustom={(name) => setChoice({ name })} />
      ) : null}

      {concept && !choice ? (
        <>
          <ProductStep concept={concept} onPick={setChoice} />
          <Button title="Back to search" kind="ghost" onPress={() => setConcept(undefined)} />
        </>
      ) : null}

      {choice ? (
        <>
          <Card>
            <T variant="label">Medicine</T>
            <T variant="heading">{shortName(choice.name)}</T>
            {shortName(choice.name) !== choice.name ? <T variant="small">{choice.name}</T> : null}
            <Button
              title="Change"
              kind="ghost"
              compact
              style={{ alignSelf: 'flex-start' }}
              onPress={() => setChoice(undefined)}
            />
          </Card>
          {duplicate ? (
            <Notice tone="warning" icon="copy-outline" title="Already on the list">
              {`${person.name} already has ${shortName(duplicate.name)}.`}
            </Notice>
          ) : null}
          <SectionTitle>Dose</SectionTitle>
          <MedForm
            productName={choice.name}
            submitLabel="Save medicine"
            onSubmit={(value) => {
              const med = addMedication({
                personId: person.id,
                name: choice.name,
                rxcui: choice.rxcui,
                profileKey: choice.rxcui ?? customKey(choice.name),
                ...value,
              });
              loadProfile(med).catch(() => undefined);
              router.replace(`/med/${med.id}`);
            }}
          />
        </>
      ) : null}
    </Screen>
  );
}
