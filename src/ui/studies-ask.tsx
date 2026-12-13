import { router } from 'expo-router';
import { useState } from 'react';

import { askAboutStudies, StudiesError, type StudySummary } from '@/lib/studies';
import { apiBase } from '@/lib/sync';
import { useAuth } from '@/store/auth';

import { openLink } from './drug-info';
import { Button, Chip, HStack, ListGroup, ListItem, Notice, Section, Text, TextField, VStack } from './kit';

/**
 * Asks, only when the person taps, for a Grok summary of published studies. The medicine name
 * and the question go to the server. A person's name, doses and allergies do not.
 */
export function StudiesAsk({
  drug,
  ingredients,
  classes,
  prompts,
}: {
  drug: string;
  ingredients: string[];
  classes: string[];
  prompts: readonly { label: string; question: string }[];
}) {
  const status = useAuth((s) => s.status);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [answer, setAnswer] = useState<StudySummary | null>(null);
  const ready = question.trim().length >= 12;

  const ask = async () => {
    if (!ready || loading) return;
    setLoading(true);
    setError(undefined);
    try {
      const auth = useAuth.getState();
      const summary = await askAboutStudies(
        {
          drug: drug.trim().slice(0, 160),
          ingredients: ingredients.map((name) => name.trim()).filter(Boolean).slice(0, 6),
          classes: classes.map((name) => name.trim()).filter(Boolean).slice(0, 6),
          question: question.trim().slice(0, 400),
        },
        auth.status === 'signed-in' ? () => useAuth.getState().getAccessToken() : null,
      );
      setAnswer(summary);
    } catch (err) {
      setAnswer(null);
      setError(err instanceof StudiesError ? err.message : 'The study search failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Section title="Published studies">
      <Text variant="bodySmall">
        Ask about published studies. Grok searches PubMed, Cochrane, ClinicalTrials.gov and the FDA, then summarizes
        the pages it opened. The medicine name and your question are sent. Leave out this person&apos;s name and health
        details. Not medical advice.
      </Text>
      {apiBase === null ? (
        <Text variant="body" tone="secondary">
          Study questions run on Dawa&apos;s server, which this build is not pointed at.
        </Text>
      ) : status === 'signed-out' ? (
        <VStack gap="sm" align="start">
          <Text variant="body">Sign in to ask about published studies.</Text>
          <Button title="Sign in" kind="secondary" size="sm" self="start" onPress={() => router.push('/sign-in')} />
        </VStack>
      ) : status === 'loading' ? (
        <Text variant="body" tone="secondary">
          Checking sign-in…
        </Text>
      ) : (
        <VStack gap="md">
          <HStack gap="sm" wrap>
            {prompts.map((prompt) => (
              <Chip
                key={prompt.question}
                label={prompt.label}
                selected={question === prompt.question}
                accessibilityRole="radio"
                onPress={() => setQuestion(prompt.question)}
              />
            ))}
          </HStack>
          <TextField
            label="Question"
            hint="A short question. It is sent with the medicine name only."
            value={question}
            onChangeText={setQuestion}
            multiline
            maxLength={400}
            editable={!loading}
            placeholder="What do published studies say?"
          />
          <Button
            title="Ask Grok"
            icon="search-outline"
            loading={loading}
            disabled={!ready}
            self="start"
            onPress={() => void ask()}
          />
          {loading ? <Text variant="bodySmall">Looking through published studies. This can take a little while.</Text> : null}
          {error ? (
            <Notice tone="warning" icon="cloud-offline-outline" title="No summary">
              {error}
            </Notice>
          ) : null}
          {answer ? <Answer summary={answer} /> : null}
        </VStack>
      )}
    </Section>
  );
}

function Answer({ summary }: { summary: StudySummary }) {
  return (
    <VStack gap="md">
      <Text variant="body" selectable>
        {summary.overview}
      </Text>
      {summary.studies.length > 0 ? (
        <ListGroup>
          {summary.studies.map((study) => (
            <ListItem
              key={study.url}
              title={study.title}
              subtitle={[study.source, study.year].filter(Boolean).join(' · ') || undefined}
              external
              onPress={() => openLink(study.url)}>
              <Text variant="body" selectable>
                {study.finding}
              </Text>
            </ListItem>
          ))}
        </ListGroup>
      ) : null}
      {summary.limits ? (
        <VStack gap="xs">
          <Text variant="label">What this does not settle</Text>
          <Text variant="body" selectable>
            {summary.limits}
          </Text>
        </VStack>
      ) : null}
      <Text variant="bodySmall">
        Written by Grok from the pages it cited. It can be wrong or incomplete, and it is not a reason to start, stop
        or change a medicine. Ask a pharmacist or doctor.
      </Text>
    </VStack>
  );
}

export const DRUG_STUDY_PROMPTS = [
  { label: 'What studies say', question: 'What do published studies say about this medicine?' },
  { label: 'Side effects', question: 'What do published studies say about its side effects?' },
  { label: 'Large reviews', question: 'What do large reviews of this medicine conclude?' },
] as const;

export const COMBINATION_STUDY_PROMPTS = [
  { label: 'Using them together', question: 'What do published studies say about using these together?' },
  { label: 'Risks of combining', question: 'What do published studies say about the risks of combining them?' },
] as const;
