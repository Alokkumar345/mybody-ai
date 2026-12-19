import React, { useEffect, useState } from 'react';
import { Bell, Download, Moon, Plus, Sun, Trash2 } from 'lucide-react';
import { API_BASE, apiRequest, getToken } from '../lib/api';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendLocalNotification,
} from '../lib/notifications';
import { useTheme } from '../context/ThemeContext';
import type { ReminderItem } from '../types';
import { Badge, Button, Card, Input, PageHeader } from '../components/ui';

export function SettingsPage({ onRemindersChanged }: { onRemindersChanged: (r: ReminderItem[]) => void }) {
  const { theme, setTheme } = useTheme();
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(getNotificationPermission());
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [time, setTime] = useState('16:00');
  const [statusMsg, setStatusMsg] = useState('');

  const load = async () => {
    try {
      const rows = await apiRequest<ReminderItem[]>('/reminders');
      setReminders(rows);
      onRemindersChanged(rows);
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Failed to load reminders.');
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enableNotifications = async () => {
    const res = await requestNotificationPermission();
    setPerm(res);
    if (res === 'granted') {
      sendLocalNotification('MyBody AI Reminders Active', 'You will receive scheduled notifications while the app is open.');
    }
  };

  const toggleReminder = async (r: ReminderItem) => {
    await apiRequest(`/reminders/${r.id}`, {
      method: 'PUT',
      body: JSON.stringify({ enabled: !r.enabled }),
    });
    await load();
  };

  const updateTime = async (r: ReminderItem, newTime: string) => {
    await apiRequest(`/reminders/${r.id}`, {
      method: 'PUT',
      body: JSON.stringify({ time_hhmm: newTime }),
    });
    await load();
  };

  const deleteReminder = async (id: number) => {
    await apiRequest(`/reminders/${id}`, { method: 'DELETE' });
    await load();
  };

  const addReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    await apiRequest('/reminders', {
      method: 'POST',
      body: JSON.stringify({
        reminder_type: 'custom',
        title: title.trim(),
        message: message.trim(),
        time_hhmm: time,
      }),
    });
    setTitle('');
    setMessage('');
    await load();
  };

  const downloadBackup = async () => {
    const token = getToken();
    try {
      const res = await fetch(`${API_BASE}/export/backup`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        setStatusMsg('Backup export failed.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mybody-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Full JSON backup downloaded safely.');
    } catch {
      setStatusMsg('Backup export failed — check backend connection.');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" subtitle="Appearance, local notification reminders, and private data backup" />

      {/* Theme & Backup */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="text-sm font-semibold">Appearance</h2>
          <p className="text-xs text-slate-500 dark:text-emerald-200/60">
            Choose between modern dark mode (recommended) and light mode.
          </p>
          <div className="flex gap-2">
            <Button variant={theme === 'dark' ? 'primary' : 'secondary'} onClick={() => setTheme('dark')}>
              <Moon className="h-4 w-4" /> Dark Mode
            </Button>
            <Button variant={theme === 'light' ? 'primary' : 'secondary'} onClick={() => setTheme('light')}>
              <Sun className="h-4 w-4" /> Light Mode
            </Button>
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold">Backup &amp; Privacy</h2>
          <p className="text-xs text-slate-500 dark:text-emerald-200/60">
            Export all your profile, food logs, workouts, sleep, habits, measurements, and reminders as JSON.
          </p>
          <Button variant="secondary" onClick={() => void downloadBackup()}>
            <Download className="h-4 w-4" /> Export Full JSON Backup
          </Button>
          {statusMsg && <p className="text-xs text-emerald-500">{statusMsg}</p>}
        </Card>
      </div>

      {/* Browser Notifications */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-semibold">Daily Reminders &amp; Notifications</h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-emerald-200/60">
              Browser permission status: <strong className="capitalize">{perm}</strong>. Reminders check every 30 seconds while MyBody AI is open.
            </p>
          </div>
          {perm !== 'granted' && perm !== 'unsupported' && (
            <Button size="sm" onClick={() => void enableNotifications()}>
              Enable Browser Notifications
            </Button>
          )}
          {perm === 'granted' && <Badge tone="green">Notifications Allowed</Badge>}
        </div>

        <div className="space-y-2">
          {reminders.map((r) => (
            <div key={r.id} className="card-elevated flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">{r.title}</p>
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">{r.message}</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={r.time_hhmm}
                  onChange={(e) => void updateTime(r, e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs focus-ring dark:border-[#24392f] dark:bg-[#0c1410]"
                />
                <button
                  onClick={() => void toggleReminder(r)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    r.enabled ? 'bg-emerald-500/20 text-emerald-500' : 'bg-slate-200 text-slate-500 dark:bg-[#1a2923]'
                  }`}
                >
                  {r.enabled ? 'On' : 'Off'}
                </button>
                <button onClick={() => void deleteReminder(r.id)} aria-label="Delete reminder" className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/10">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={addReminder} className="grid grid-cols-1 gap-2 border-t border-slate-200 pt-4 dark:border-[#1f3028] sm:grid-cols-4">
          <Input placeholder="Reminder title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <Input placeholder="Message" value={message} onChange={(e) => setMessage(e.target.value)} required />
          <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
          <Button type="submit" size="sm">
            <Plus className="h-3.5 w-3.5" /> Add Reminder
          </Button>
        </form>
      </Card>
    </div>
  );
}
