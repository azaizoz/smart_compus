import { describe, expect, it } from 'vitest';
import { isValidMinuteRange, slotsOverlap } from '../src/services/timetableLogic.js';

describe('Timetable slot validation & overlap detection', () => {
  it('validates minute ranges correctly', () => {
    expect(isValidMinuteRange(510, 600)).toBe(true);
    expect(isValidMinuteRange(600, 600)).toBe(false);
    expect(isValidMinuteRange(700, 600)).toBe(false);
    expect(isValidMinuteRange(-10, 100)).toBe(false);
    expect(isValidMinuteRange(1300, 1500)).toBe(false);
  });

  it('detects overlapping slots on the same day only', () => {
    const morning = { dayOfWeek: 1, startMinute: 510, endMinute: 600 };
    const overlapping = { dayOfWeek: 1, startMinute: 570, endMinute: 660 };
    const adjacent = { dayOfWeek: 1, startMinute: 600, endMinute: 690 };
    const otherDay = { dayOfWeek: 2, startMinute: 510, endMinute: 600 };

    expect(slotsOverlap(morning, overlapping)).toBe(true);
    expect(slotsOverlap(morning, adjacent)).toBe(false);
    expect(slotsOverlap(morning, otherDay)).toBe(false);
  });
});
