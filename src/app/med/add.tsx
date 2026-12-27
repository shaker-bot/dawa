import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { customKey } from '@/lib/drugs/profile';
import { getProducts, searchDrugs } from '@/lib/drugs/rxnorm';
import type { DrugConcept } from '@/lib/drugs/types';
import { shortName } from '@/lib/schedule';
import { useCare } from '@/store/care';
import { loadProfile } from '@/store/drugs';
import { Button, Card, Chip, HStack, ListGroup, ListItem, Loading, Notice, Screen, Section, Text, TextField, VStack } from '@/ui/kit';
import { MedForm } from '@/ui/med-form';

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
    <VStack gap="md">
      <TextField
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
      {error ? (
        <Notice tone="warning" icon="cloud-offline-outline">
          {error}
        </Notice>
      ) : null}
      {correctedTo ? <Text variant="bodySmall">{`Showing results for "${correctedTo}"`}</Text> : null}
      {results.length > 0 ? (
        <ListGroup>
          {results.map((r) => (
            <ListItem key={r.rxcui} title={r.name} onPress={() => onPickConcept(r)} />
          ))}
        </ListGroup>
      ) : null}
      {current && results.length === 0 && !error ? (
        <Text variant="body" tone="secondary">
          No matches in RxNorm. Supplements and some products are not listed.
        </Text>
      ) : null}
      {query.trim().length >= 2 ? (
        <Button
          title={`Add "${query.trim()}" as typed`}
          kind="secondary"
          icon="create-outline"
          self="start"
          onPress={() => onPickCustom(query.trim())}
        />
      ) : null}
      <Text variant="bodySmall">
        Typed-in items (vitamins, herbal products) have no FDA label, but other labels are still checked for their
        name.
      </Text>
    </VStack>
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
    <VStack gap="md">
      <VStack gap="xs">
        <Text variant="heading">{concept.name}</Text>
        <Text variant="body" tone="secondary">
          Pick the strength and form on the label, if you know it.
        </Text>
      </VStack>
      <Button title={`Not sure: just "${concept.name}"`} kind="secondary" self="start" onPress={() => onPick(concept)} />
      {error ? <Notice tone="warning">{error}</Notice> : null}
      {!products && !error ? <Loading label="Loading strengths…" /> : null}
      {products && products.length > 0 ? (
        <ListGroup>
          {products.slice(0, 60).map((p) => (
            <ListItem key={p.rxcui} title={<Text variant="body">{p.name}</Text>} onPress={() => onPick(p)} />
          ))}
        </ListGroup>
      ) : null}
    </VStack>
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
      <Screen nav={{ title: 'Add a medicine', backHref: '/people', backLabel: 'People' }}>
        <Notice tone="info">Add a person first.</Notice>
        <Button title="Add a person" self="start" onPress={() => router.replace('/person/new')} />
      </Screen>
    );
  }

  const duplicate = choice?.rxcui
    ? meds.find((m) => m.personId === person.id && m.active && m.rxcui === choice.rxcui)
    : undefined;

  return (
    <Screen nav={{ title: 'Add a medicine', backHref: `/person/${person.id}`, backLabel: person.name }}>
      {people.length > 1 && !choice ? (
        <VStack gap="sm">
          <Text variant="label" tone="default">
            For
          </Text>
          <HStack gap="sm" wrap accessibilityRole="radiogroup">
            {people.map((p) => (
              <Chip
                key={p.id}
                label={p.name}
                accessibilityRole="radio"
                selected={p.id === person.id}
                onPress={() => setForPerson(p.id)}
              />
            ))}
          </HStack>
        </VStack>
      ) : (
        <Text variant="label">{`For ${person.name}`}</Text>
      )}

      {!concept && !choice ? (
        <SearchStep onPickConcept={setConcept} onPickCustom={(name) => setChoice({ name })} />
      ) : null}

      {concept && !choice ? (
        <>
          <ProductStep concept={concept} onPick={setChoice} />
          <Button title="Back to search" kind="ghost" icon="arrow-back" self="start" onPress={() => setConcept(undefined)} />
        </>
      ) : null}

      {choice ? (
        <>
          <Card gap="xs">
            <Text variant="label">Medicine</Text>
            <Text variant="subhead">{shortName(choice.name)}</Text>
            {shortName(choice.name) !== choice.name ? <Text variant="bodySmall">{choice.name}</Text> : null}
            <Button title="Change" kind="ghost" size="sm" self="start" onPress={() => setChoice(undefined)} />
          </Card>
          {duplicate ? (
            <Notice tone="warning" icon="copy-outline" title="Already on the list">
              {`${person.name} already has ${shortName(duplicate.name)}.`}
            </Notice>
          ) : null}
          <Section title="Dose">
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
          </Section>
        </>
      ) : null}
    </Screen>
  );
}
