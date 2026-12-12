export interface ScheduleStatus {
  dueDate: string | null;
  dueOdometer: number | null;
  status: "overdue" | "due" | "due_soon" | "on_track" | "missing_baseline";
  daysRemaining?: number;
  kmRemaining?: number;
}

export function addCalendarMonthsClamped(baseDate: Date, months: number): Date {
  const d = new Date(baseDate);
  const targetMonth = d.getMonth() + months;
  d.setMonth(targetMonth);

  // If the day overflowed (e.g. Jan 31 -> Mar 3 because Feb has only 28 days),
  // clamp to the last day of the target month
  if (d.getMonth() !== ((targetMonth % 12) + 12) % 12) {
    d.setDate(0); // Sets to last day of previous month (which is the target month)
  }

  return d;
}

export function evaluateSchedule(
  currentDate: Date,
  currentOdoKm: number,
  lastServiceDate: Date | null,
  lastServiceOdoKm: number | null,
  intervalMonths?: number | null,
  intervalKm?: number | null
): ScheduleStatus {
  if (!lastServiceDate && !lastServiceOdoKm) {
    return {
      dueDate: null,
      dueOdometer: null,
      status: "missing_baseline",
    };
  }

  let dueDate: Date | null = null;
  if (lastServiceDate && intervalMonths) {
    dueDate = addCalendarMonthsClamped(lastServiceDate, intervalMonths);
  }

  let dueOdo: number | null = null;
  if (lastServiceOdoKm !== null && intervalKm) {
    dueOdo = lastServiceOdoKm + intervalKm;
  }

  let isOverdue = false;
  let isDue = false;
  let isDueSoon = false;

  let daysRemaining: number | undefined;
  if (dueDate) {
    const diffTime = dueDate.getTime() - currentDate.getTime();
    daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (daysRemaining < 0) isOverdue = true;
    else if (daysRemaining === 0) isDue = true;
    else if (daysRemaining <= 30) isDueSoon = true;
  }

  let kmRemaining: number | undefined;
  if (dueOdo !== null) {
    kmRemaining = dueOdo - currentOdoKm;
    if (kmRemaining < 0) isOverdue = true;
    else if (kmRemaining === 0) isDue = true;
    else if (kmRemaining <= 500) isDueSoon = true;
  }

  let status: ScheduleStatus["status"] = "on_track";
  if (isOverdue) status = "overdue";
  else if (isDue) status = "due";
  else if (isDueSoon) status = "due_soon";

  return {
    dueDate: dueDate ? dueDate.toISOString().split("T")[0] : null,
    dueOdometer: dueOdo,
    status,
    daysRemaining,
    kmRemaining,
  };
}
