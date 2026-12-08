import type {
  ReminderCategory,
  ReminderRepeat,
  SmartReminder,
  VaultNote,
} from '../types/jarvis';

export interface ParsedReminderDraft {
  title: string;
  dueAt: number;
  category: ReminderCategory;
  repeat: ReminderRepeat;
}

function inferCategory(text: string): ReminderCategory {
  const lower = text.toLowerCase();
  if (/\b(water|workout|gym|run|walk|vitamin|med|sleep|stretch|break|meal|lunch)\b/.test(lower)) {
    return 'health';
  }
  if (/\b(meeting|call|sync|standup|zoom|interview|client|demo|team)\b/.test(lower)) {
    return 'meeting';
  }
  if (/\b(buy|grocer|pick up|drop off|bank|post|errand|clean|laundry|pay)\b/.test(lower)) {
    return 'errand';
  }
  if (/\b(morning|night|routine|wake|journal|meditate|plan|briefing)\b/.test(lower)) {
    return 'routine';
  }
  return 'focus';
}

export function parseNaturalReminder(rawInput: string, now = new Date()): ParsedReminderDraft {
  let text = rawInput.trim();
  text = text.replace(/^(?:please\s+)?(?:remind\s+me\s+to|set\s+(?:a\s+)?reminder\s+(?:to|for)?|add\s+reminder\s*:?)\s+/i, '');

  let repeat: ReminderRepeat = 'none';
  if (/\b(every\s+weekday|weekdays)\b/i.test(text)) {
    repeat = 'weekdays';
    text = text.replace(/\b(every\s+weekday|weekdays)\b/gi, '').trim();
  } else if (/\b(every\s+day|daily)\b/i.test(text)) {
    repeat = 'daily';
    text = text.replace(/\b(every\s+day|daily)\b/gi, '').trim();
  }

  let target = new Date(now.getTime());
  let matchedTime = false;

  // "in X minutes / hours / days"
  const relMatch = text.match(/\bin\s+(\d+)\s*(min|mins|minute|minutes|hr|hrs|hour|hours|day|days)\b/i);
  if (relMatch) {
    const qty = Number(relMatch[1]);
    const unit = relMatch[2].toLowerCase();
    if (unit.startsWith('min')) target = new Date(now.getTime() + qty * 60_000);
    else if (unit.startsWith('h')) target = new Date(now.getTime() + qty * 3_600_000);
    else target = new Date(now.getTime() + qty * 86_400_000);
    text = text.replace(relMatch[0], '').trim();
    matchedTime = true;
  }

  // Explicit YYYY-MM-DD
  const dateMatch = text.match(/\b(?:on\s+)?(\d{4}-\d{2}-\d{2})\b/i);
  if (dateMatch && !relMatch) {
    const [y, m, d] = dateMatch[1].split('-').map(Number);
    target.setFullYear(y, m - 1, d);
    text = text.replace(dateMatch[0], '').trim();
  } else if (/\btomorrow\b/i.test(text) && !relMatch) {
    target.setDate(target.getDate() + 1);
    text = text.replace(/\btomorrow\b/gi, '').trim();
  } else if (/\btoday\b/i.test(text) && !relMatch) {
    text = text.replace(/\btoday\b/gi, '').trim();
  }

  // Explicit time "at 9:30 am", "at 14:00", "at 8pm"
  const timeMatch = text.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (timeMatch && !relMatch && (timeMatch[0].toLowerCase().includes('at') || timeMatch[2] || timeMatch[3])) {
    let hours = Number(timeMatch[1]);
    const mins = timeMatch[2] ? Number(timeMatch[2]) : 0;
    const meridiem = timeMatch[3]?.toLowerCase();
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
    if (hours >= 0 && hours <= 23 && mins >= 0 && mins <= 59) {
      target.setHours(hours, mins, 0, 0);
      if (!dateMatch && !/\btomorrow\b/i.test(rawInput) && target.getTime() <= now.getTime()) {
        target.setDate(target.getDate() + 1);
      }
      text = text.replace(timeMatch[0], '').trim();
      matchedTime = true;
    }
  }

  if (!matchedTime) {
    if (/\btonight|evening\b/i.test(rawInput)) {
      target.setHours(19, 0, 0, 0);
      if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
    } else if (/\bmorning\b/i.test(rawInput)) {
      target.setHours(8, 30, 0, 0);
      if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
    } else if (/\bafternoon\b/i.test(rawInput)) {
      target.setHours(14, 0, 0, 0);
      if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
    } else {
      target = new Date(now.getTime() + 3_600_000);
      target.setSeconds(0, 0);
    }
  }

  const cleanedTitle = text
    .replace(/\s+(?:at|on|for)\s*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    title: cleanedTitle || rawInput.trim(),
    dueAt: target.getTime(),
    category: inferCategory(rawInput),
    repeat,
  };
}

export function computeNextRecurrence(dueAt: number, repeat: ReminderRepeat): number | null {
  if (repeat === 'none') return null;
  const next = new Date(dueAt);
  const now = Date.now();
  do {
    next.setDate(next.getDate() + 1);
    if (repeat === 'weekdays') {
      const day = next.getDay();
      if (day === 0) next.setDate(next.getDate() + 1);
      else if (day === 6) next.setDate(next.getDate() + 2);
    }
  } while (next.getTime() <= now);
  return next.getTime();
}

export function formatReminderDue(dueAt: number, nowMs = Date.now()): {
  label: string;
  isOverdue: boolean;
  isDueToday: boolean;
} {
  const due = new Date(dueAt);
  const now = new Date(nowMs);
  const isSameDay =
    due.getFullYear() === now.getFullYear() &&
    due.getMonth() === now.getMonth() &&
    due.getDate() === now.getDate();

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow =
    due.getFullYear() === tomorrow.getFullYear() &&
    due.getMonth() === tomorrow.getMonth() &&
    due.getDate() === tomorrow.getDate();

  const timeStr = due.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  const isOverdue = dueAt < nowMs;
  if (isSameDay) {
    return {
      label: isOverdue ? `Overdue · Today ${timeStr}` : `Today at ${timeStr}`,
      isOverdue,
      isDueToday: true,
    };
  }
  if (isTomorrow) {
    return {
      label: `Tomorrow at ${timeStr}`,
      isOverdue: false,
      isDueToday: false,
    };
  }

  const dateStr = due.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
  return {
    label: isOverdue ? `Overdue · ${dateStr}, ${timeStr}` : `${dateStr} at ${timeStr}`,
    isOverdue,
    isDueToday: false,
  };
}

export function buildOfflineBriefingMarkdown(params: {
  userName: string;
  reminders: SmartReminder[];
  vaultNotes: VaultNote[];
  now?: Date;
}): string {
  const now = params.now ?? new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const addressAs = params.userName.trim() || 'Sir';
  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const timeLabel = now.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  const pending = params.reminders.filter((r) => !r.completed).sort((a, b) => a.dueAt - b.dueAt);
  const overdue = pending.filter((r) => r.dueAt < now.getTime());
  const dueToday = pending.filter((r) => {
    const d = new Date(r.dueAt);
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate() &&
      r.dueAt >= now.getTime()
    );
  });
  const upcoming = pending.filter((r) => !overdue.includes(r) && !dueToday.includes(r)).slice(0, 3);

  const lines: string[] = [
    `${greeting}, ${addressAs}. Wake-Up Protocol complete for **${dateLabel}** at **${timeLabel}**.`,
    '',
  ];

  if (overdue.length > 0) {
    lines.push(`**Priority / Overdue (${overdue.length})**`);
    for (const r of overdue) {
      lines.push(`- ${r.title} (${formatReminderDue(r.dueAt, now.getTime()).label})`);
    }
    lines.push('');
  }

  if (dueToday.length > 0) {
    lines.push(`**Scheduled Today (${dueToday.length})**`);
    for (const r of dueToday) {
      lines.push(`- ${r.title} · ${formatReminderDue(r.dueAt, now.getTime()).label}`);
    }
    lines.push('');
  }

  if (overdue.length === 0 && dueToday.length === 0) {
    lines.push(
      pending.length > 0
        ? `Your schedule is clear for today. Next upcoming reminder: **${upcoming[0].title}** (${formatReminderDue(upcoming[0].dueAt, now.getTime()).label}).`
        : 'Your reminder queue is currently clear. Add any tasks or daily routines below to include them in future briefings.'
    );
    lines.push('');
  }

  if (params.vaultNotes.length > 0) {
    const recentNote = params.vaultNotes[0];
    lines.push(
      `**Knowledge Vault Context**: ${params.vaultNotes.length} local notes indexed (latest: *${recentNote.title}*).`
    );
  }

  return lines.join('\n');
}
