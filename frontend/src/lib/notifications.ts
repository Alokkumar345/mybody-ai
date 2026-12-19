import type { ReminderItem } from '../types';

const FIRED_KEY = 'mybody_ai_fired_reminders';

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.requestPermission();
}

export function sendLocalNotification(title: string, body: string): void {
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/icon.svg',
      badge: '/icon.svg',
    });
  } catch {
    // Ignore environments blocking Notification constructor
  }
}

function getFiredSet(): Set<string> {
  try {
    const raw = localStorage.getItem(FIRED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as string[];
    return new Set(parsed);
  } catch {
    return new Set();
  }
}

function saveFiredSet(s: Set<string>): void {
  const arr = Array.from(s).slice(-100);
  localStorage.setItem(FIRED_KEY, JSON.stringify(arr));
}

export function checkDueReminders(reminders: ReminderItem[], onInApp?: (r: ReminderItem) => void): void {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const currentHHMM = `${hh}:${mm}`;
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const isoDay = jsDay === 0 ? 6 : jsDay - 1; // 0=Mon..6=Sun
  const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

  const fired = getFiredSet();
  let changed = false;

  for (const r of reminders) {
    if (!r.enabled) continue;
    const allowedDays = r.days_of_week.split(',').map((d) => Number(d.trim()));
    if (!allowedDays.includes(isoDay)) continue;
    if (r.time_hhmm !== currentHHMM) continue;

    const stamp = `${dayKey}:${r.id}:${currentHHMM}`;
    if (fired.has(stamp)) continue;

    fired.add(stamp);
    changed = true;
    sendLocalNotification(`MyBody AI — ${r.title}`, r.message);
    onInApp?.(r);
  }

  if (changed) saveFiredSet(fired);
}
