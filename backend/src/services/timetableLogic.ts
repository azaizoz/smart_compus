export interface TimeSlotRange {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
}

/** Checks if two class slots on the same day overlap. */
export function slotsOverlap(a: TimeSlotRange, b: TimeSlotRange): boolean {
  if (a.dayOfWeek !== b.dayOfWeek) return false;
  return a.startMinute < b.endMinute && b.startMinute < a.endMinute;
}

/** Validates minute bounds (0..1439) and start < end. */
export function isValidMinuteRange(startMinute: number, endMinute: number): boolean {
  return (
    Number.isInteger(startMinute) &&
    Number.isInteger(endMinute) &&
    startMinute >= 0 &&
    endMinute <= 1440 &&
    startMinute < endMinute
  );
}
