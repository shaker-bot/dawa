import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Schedule, Weekday } from '@/lib/model';
import { formatTime, parseTime, sortTimes, WEEKDAY_SHORT } from '@/lib/schedule';

import { Button, Chip, Field, T } from './components';
import { space } from './theme';

const PRESETS: { time: string; label: string }[] = [
  { time: '08:00', label: 'Morning' },
  { time: '12:00', label: 'Midday' },
  { time: '18:00', label: 'Evening' },
  { time: '21:00', label: 'Bedtime' },
];

const ALL_DAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

export function ScheduleEditor({ value, onChange }: { value: Schedule; onChange: (s: Schedule) => void }) {
  const [customTime, setCustomTime] = useState('');
  const [timeError, setTimeError] = useState<string>();
  const [minHours, setMinHours] = useState(
    value.kind === 'as-needed' && value.minHoursBetween ? String(value.minHoursBetween) : '',
  );

  const scheduled = value.kind === 'scheduled' ? value : { kind: 'scheduled' as const, times: [], days: [] };

  const setTimes = (times: string[]) => onChange({ ...scheduled, times: sortTimes(times) });
  const toggleTime = (t: string) =>
    setTimes(scheduled.times.includes(t) ? scheduled.times.filter((x) => x !== t) : [...scheduled.times, t]);

  const addCustom = () => {
    const parsed = parseTime(customTime);
    if (!parsed) {
      setTimeError('Try a time like 7:30, 14:00 or 9pm.');
      return;
    }
    setTimeError(undefined);
    setCustomTime('');
    if (!scheduled.times.includes(parsed)) setTimes([...scheduled.times, parsed]);
  };

  const everyDay = scheduled.days.length === 0 || scheduled.days.length === 7;
  const toggleDay = (d: Weekday) => {
    const current = everyDay ? [] : scheduled.days;
    const next = current.includes(d) ? current.filter((x) => x !== d) : [...current, d].sort();
    onChange({ ...scheduled, days: next.length === 7 ? [] : (next as Weekday[]) });
  };

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.wrap}>
        <Chip label="On a schedule" icon="time-outline" selected={value.kind === 'scheduled'} onPress={() => onChange(scheduled)} />
        <Chip
          label="As needed"
          icon="hand-left-outline"
          selected={value.kind === 'as-needed'}
          onPress={() => onChange({ kind: 'as-needed', minHoursBetween: Number(minHours) || undefined })}
        />
      </View>

      {value.kind === 'scheduled' ? (
        <>
          <T variant="small" style={{ fontWeight: '600' }}>
            Times
          </T>
          <View style={styles.wrap}>
            {PRESETS.map((p) => (
              <Chip
                key={p.time}
                label={`${p.label} ${formatTime(p.time)}`}
                selected={scheduled.times.includes(p.time)}
                onPress={() => toggleTime(p.time)}
              />
            ))}
            {scheduled.times
              .filter((t) => !PRESETS.some((p) => p.time === t))
              .map((t) => (
                <Chip key={t} label={formatTime(t)} icon="close" selected onPress={() => toggleTime(t)} />
              ))}
          </View>
          <View style={styles.addTime}>
            <View style={{ flex: 1 }}>
              <Field
                label="Another time"
                placeholder="e.g. 7:30 or 2pm"
                value={customTime}
                onChangeText={setCustomTime}
                onSubmitEditing={addCustom}
                error={timeError}
                autoCapitalize="none"
                returnKeyType="done"
              />
            </View>
            <Button title="Add" kind="secondary" onPress={addCustom} style={{ marginTop: 22 }} />
          </View>

          <T variant="small" style={{ fontWeight: '600' }}>
            Days
          </T>
          <View style={styles.wrap}>
            <Chip label="Every day" selected={everyDay} onPress={() => onChange({ ...scheduled, days: [] })} />
            {ALL_DAYS.map((d) => (
              <Chip
                key={d}
                label={WEEKDAY_SHORT[d]}
                selected={!everyDay && scheduled.days.includes(d)}
                onPress={() => toggleDay(d)}
              />
            ))}
          </View>
        </>
      ) : (
        <Field
          label="Hours between doses (optional)"
          hint="Shows when the next dose is allowed, if the instructions say e.g. every 6 hours."
          keyboardType="number-pad"
          value={minHours}
          onChangeText={(t) => {
            setMinHours(t);
            const n = Number(t);
            onChange({ kind: 'as-needed', minHoursBetween: n > 0 ? n : undefined });
          }}
        />
      )}
    </View>
  );
}

export function scheduleError(schedule: Schedule): string | undefined {
  if (schedule.kind === 'scheduled' && schedule.times.length === 0) return 'Pick at least one time.';
  return undefined;
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  addTime: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
});
