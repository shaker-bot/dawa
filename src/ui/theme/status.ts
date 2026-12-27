import type { ComponentProps } from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

import type { Strength } from '@/lib/drugs/interactions';
import { formatTime, type SlotState } from '@/lib/schedule';

import type { Palette } from './palette';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Colour roles shared by badges, notices and status pills. */
export type Tone = 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'danger';

export function toneColors(tone: Tone, c: Palette): { fg: string; bg: string } {
  switch (tone) {
    case 'primary':
      return { fg: c.onPrimarySoft, bg: c.primarySoft };
    case 'accent':
      return { fg: c.onAccentSoft, bg: c.accentSoft };
    case 'success':
      return { fg: c.success, bg: c.successSoft };
    case 'warning':
      return { fg: c.warning, bg: c.warningSoft };
    case 'danger':
      return { fg: c.danger, bg: c.dangerSoft };
    case 'neutral':
      return { fg: c.info, bg: c.infoSoft };
  }
}

export interface DoseStatusStyle {
  label: string;
  tone: Tone;
  icon: IconName;
  /** Colour of this dose's segment in the day's progress meter. */
  bar: string;
}

/** How a scheduled dose is shown in each state. `time` labels doses that are not due yet. */
export function doseStatus(state: SlotState, c: Palette, time: string): DoseStatusStyle {
  switch (state) {
    case 'given':
      return { label: 'Given', tone: 'success', icon: 'checkmark-circle', bar: c.primary };
    case 'skipped':
      return { label: 'Skipped', tone: 'neutral', icon: 'remove-circle-outline', bar: c.borderStrong };
    case 'due':
      return { label: 'Due now', tone: 'warning', icon: 'alarm-outline', bar: c.due };
    case 'late':
      return { label: 'Late', tone: 'danger', icon: 'alert-circle', bar: c.danger };
    case 'upcoming':
      return { label: formatTime(time), tone: 'neutral', icon: 'time-outline', bar: c.border };
  }
}

export interface StrengthStyle {
  label: string;
  explanation: string;
  tone: Tone;
  /** Marks a finding of this strength, so the level reads without colour. */
  icon: IconName;
}

/** How each wording strength is shown. These describe label wording, not clinical severity. */
export function strengthStyle(strength: Strength): StrengthStyle {
  switch (strength) {
    case 'avoid':
      return {
        label: 'Strong warning',
        explanation: 'The label says to avoid this, or that it is contraindicated or not recommended.',
        tone: 'danger',
        icon: 'alert-circle',
      };
    case 'caution':
      return {
        label: 'Caution',
        explanation: 'The label describes an effect, a risk, or a need to monitor or adjust the dose.',
        tone: 'warning',
        icon: 'warning-outline',
      };
    case 'mentioned':
      return {
        label: 'Mentioned',
        explanation: 'The label mentions it without saying what to do.',
        tone: 'neutral',
        icon: 'chatbox-ellipses-outline',
      };
    case 'no-effect':
      return {
        label: 'Studied: no significant effect',
        explanation: 'The label says this combination was studied and no meaningful effect was found.',
        tone: 'success',
        icon: 'checkmark-circle-outline',
      };
  }
}
