import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  Inbox,
  LogOut,
  Mail,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { JarvisSettings, SmartReminder, VaultNote } from '../types/jarvis';
import {
  fetchGmailMessages,
  getGmailAccessToken,
  googleSignIn,
  initGmailAuth,
  logoutGmail,
  sendGmailMessage,
  type EmailMessageItem,
} from '../lib/gmailAuth';
import { buildOfflineBriefingMarkdown } from '../lib/reminders';

interface EmailNotificationsPanelProps {
  settings: JarvisSettings;
  isOnline: boolean;
  reminders: SmartReminder[];
  vaultNotes: VaultNote[];
  onUpdateSettings: (patch: Partial<JarvisSettings>) => void;
  onSendToChat: (prompt: string) => void;
}

interface PendingConfirmSend {
  provider: 'gmail' | 'outlook';
  to: string;
  subject: string;
  body: string;
  label: string;
}

export const EmailNotificationsPanel: React.FC<EmailNotificationsPanelProps> = ({
  settings,
  isOnline,
  reminders,
  vaultNotes,
  onUpdateSettings,
  onSendToChat,
}) => {
  // Gmail Auth state
  const [gmailUser, setGmailUser] = useState<User | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(() => getGmailAccessToken());
  const [gmailLoggingIn, setGmailLoggingIn] = useState(false);

  // Outlook OAuth state
  const [outlookConfigured, setOutlookConfigured] = useState(false);
  const [outlookConnected, setOutlookConnected] = useState(false);
  const [outlookEmail, setOutlookEmail] = useState<string | null>(null);
  const [outlookSessionKey, setOutlookSessionKey] = useState<string | null>(null);
  const [outlookRedirectUri, setOutlookRedirectUri] = useState<string>('');
  const [outlookConnecting, setOutlookConnecting] = useState(false);

  // Inbox & Compose state
  const [providerFilter, setProviderFilter] = useState<'all' | 'gmail' | 'outlook'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [gmailMessages, setGmailMessages] = useState<EmailMessageItem[]>([]);
  const [outlookMessages, setOutlookMessages] = useState<EmailMessageItem[]>([]);
  const [selectedMsg, setSelectedMsg] = useState<EmailMessageItem | null>(null);
  const [loadingInbox, setLoadingInbox] = useState(false);

  // Compose state
  const [composeProvider, setComposeProvider] = useState<'gmail' | 'outlook'>('gmail');
  const [composeTo, setComposeTo] = useState(settings.notificationEmail || 'angetilemwaisaka@gmail.com');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [showCompose, setShowCompose] = useState(false);

  // Explicit User Confirmation modal before sending any email
  const [pendingSend, setPendingSend] = useState<PendingConfirmSend | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const notificationTarget =
    settings.notificationEmail?.trim() || 'angetilemwaisaka@gmail.com';

  // Init Firebase Gmail listener
  useEffect(() => {
    const unsub = initGmailAuth(
      (user, token) => {
        setGmailUser(user);
        setGmailToken(token);
      },
      (user) => {
        setGmailUser(user);
        setGmailToken(getGmailAccessToken());
      }
    );
    return unsub;
  }, []);

  // Load Outlook status
  const refreshOutlookStatus = useCallback(
    async (sessionOverride?: string | null) => {
      try {
        const sid = sessionOverride ?? outlookSessionKey;
        const res = await fetch('/api/outlook/status', {
          headers: sid ? { 'X-Outlook-Session': sid } : undefined,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          configured: boolean;
          connected: boolean;
          email: string | null;
          redirectUri?: string;
        };
        setOutlookConfigured(data.configured);
        setOutlookConnected(data.connected);
        setOutlookEmail(data.email);
        if (data.redirectUri) setOutlookRedirectUri(data.redirectUri);
      } catch {
        // Offline or unreachable
      }
    },
    [outlookSessionKey]
  );

  useEffect(() => {
    void refreshOutlookStatus();
  }, [refreshOutlookStatus]);

  // Listen for Outlook popup postMessage completion
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin || '';
      if (!origin.endsWith('.run.app') && !origin.includes('localhost') && !origin.includes('127.0.0.1')) {
        return;
      }
      if (event.data?.type === 'OUTLOOK_AUTH_SUCCESS') {
        const sid = typeof event.data.sessionKey === 'string' ? event.data.sessionKey : null;
        if (sid) setOutlookSessionKey(sid);
        setOutlookConnected(true);
        setOutlookEmail(event.data.email || 'Outlook Account');
        setOutlookConnecting(false);
        setStatusBanner({
          type: 'ok',
          text: `Connected Outlook account: ${event.data.email || 'Authenticated'}.`,
        });
        void refreshOutlookStatus(sid);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [refreshOutlookStatus]);

  const loadInbox = useCallback(
    async (queryOverride?: string) => {
      const q = (queryOverride ?? searchQuery).trim();
      setLoadingInbox(true);
      setStatusBanner(null);

      try {
        const tasks: Array<Promise<void>> = [];

        if (gmailToken) {
          tasks.push(
            fetchGmailMessages(gmailToken, q, 15)
              .then((msgs) => setGmailMessages(msgs))
              .catch((err) => {
                setStatusBanner({
                  type: 'err',
                  text: err instanceof Error ? err.message : 'Unable to fetch Gmail messages.',
                });
                if (!getGmailAccessToken()) setGmailToken(null);
              })
          );
        }

        if (outlookConnected) {
          tasks.push(
            fetch(`/api/outlook/messages${q ? `?q=${encodeURIComponent(q)}` : ''}`, {
              headers: outlookSessionKey ? { 'X-Outlook-Session': outlookSessionKey } : undefined,
            })
              .then(async (res) => {
                const payload = await res.json();
                if (!res.ok) throw new Error(payload.error || 'Unable to load Outlook inbox.');
                setOutlookMessages(Array.isArray(payload.messages) ? payload.messages : []);
              })
              .catch((err) => {
                setStatusBanner({
                  type: 'err',
                  text: err instanceof Error ? err.message : 'Unable to fetch Outlook messages.',
                });
              })
          );
        }

        await Promise.all(tasks);
      } finally {
        setLoadingInbox(false);
      }
    },
    [gmailToken, outlookConnected, outlookSessionKey, searchQuery]
  );

  useEffect(() => {
    if (gmailToken || outlookConnected) {
      void loadInbox();
    }
  }, [gmailToken, outlookConnected, loadInbox]);

  const handleConnectGmail = async (hintEmail?: string) => {
    if (!isOnline) {
      setStatusBanner({ type: 'err', text: 'Connect to the internet to sign in with Google.' });
      return;
    }
    setGmailLoggingIn(true);
    setStatusBanner(null);
    try {
      const { user, accessToken } = await googleSignIn(hintEmail);
      setGmailUser(user);
      setGmailToken(accessToken);
      setStatusBanner({
        type: 'ok',
        text: `Connected Gmail: ${user.email || 'Google Account'}.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Google Sign-In failed.',
      });
    } finally {
      setGmailLoggingIn(false);
    }
  };

  const handleDisconnectGmail = async () => {
    await logoutGmail();
    setGmailUser(null);
    setGmailToken(null);
    setGmailMessages([]);
    if (selectedMsg?.provider === 'gmail') setSelectedMsg(null);
  };

  const handleConnectOutlook = async () => {
    if (!isOnline) {
      setStatusBanner({ type: 'err', text: 'Connect to the internet to connect Outlook.' });
      return;
    }
    setOutlookConnecting(true);
    setStatusBanner(null);
    try {
      const res = await fetch('/api/outlook/auth/url');
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'Outlook setup is incomplete.');
      }
      const popup = window.open(data.url, 'travis_outlook_oauth', 'width=600,height=700');
      if (!popup) {
        throw new Error('Popup was blocked by your browser. Please allow popups and try again.');
      }
    } catch (err) {
      setOutlookConnecting(false);
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to start Outlook connection.',
      });
    }
  };

  const handleDisconnectOutlook = async () => {
    await fetch('/api/outlook/disconnect', {
      method: 'POST',
      headers: outlookSessionKey ? { 'X-Outlook-Session': outlookSessionKey } : undefined,
    }).catch(() => {});
    setOutlookConnected(false);
    setOutlookEmail(null);
    setOutlookSessionKey(null);
    setOutlookMessages([]);
    if (selectedMsg?.provider === 'outlook') setSelectedMsg(null);
  };

  const activeSendProvider: 'gmail' | 'outlook' | null = useMemo(() => {
    if (composeProvider === 'gmail' && gmailToken) return 'gmail';
    if (composeProvider === 'outlook' && outlookConnected) return 'outlook';
    if (gmailToken) return 'gmail';
    if (outlookConnected) return 'outlook';
    return null;
  }, [composeProvider, gmailToken, outlookConnected]);

  const requestSendEmail = (draft: PendingConfirmSend) => {
    setPendingSend(draft);
  };

  const handleConfirmSend = async () => {
    if (!pendingSend) return;
    setIsSending(true);
    setStatusBanner(null);

    try {
      if (pendingSend.provider === 'gmail') {
        if (!gmailToken) throw new Error('Please sign in with Gmail first.');
        await sendGmailMessage(gmailToken, {
          to: pendingSend.to,
          subject: pendingSend.subject,
          body: pendingSend.body,
        });
      } else {
        if (!outlookConnected) throw new Error('Please connect Outlook first.');
        const res = await fetch('/api/outlook/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(outlookSessionKey ? { 'X-Outlook-Session': outlookSessionKey } : {}),
          },
          body: JSON.stringify({
            to: pendingSend.to,
            subject: pendingSend.subject,
            body: pendingSend.body,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Failed to send Outlook email.');
        }
      }

      setStatusBanner({
        type: 'ok',
        text: `Email delivered via ${pendingSend.provider === 'gmail' ? 'Gmail' : 'Outlook'} to ${pendingSend.to}.`,
      });
      setPendingSend(null);
      setShowCompose(false);
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to send email.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleDispatchNotificationBriefing = () => {
    const provider = activeSendProvider;
    if (!provider) {
      setStatusBanner({
        type: 'err',
        text: `Sign in to ${notificationTarget} via Google Sign-In or connect Outlook first so TRAVIS can deliver notifications.`,
      });
      return;
    }
    const briefing = buildOfflineBriefingMarkdown({
      userName: settings.userName,
      reminders,
      vaultNotes,
    });
    const pendingList = reminders
      .filter((r) => !r.completed)
      .slice(0, 8)
      .map((r) => `- ${r.title} (${new Date(r.dueAt).toLocaleString()})`)
      .join('\n');

    requestSendEmail({
      provider,
      to: notificationTarget,
      subject: `TRAVIS Briefing & Reminders · ${new Date().toLocaleDateString()}`,
      body: `TRAVIS Automated Briefing Notification\n\n${briefing}\n\n${
        pendingList ? `Active Reminders:\n${pendingList}` : 'No pending reminders.'
      }`,
      label: 'Send TRAVIS Briefing & Reminders Notification',
    });
  };

  const combinedMessages = useMemo(() => {
    const list: EmailMessageItem[] = [];
    if (providerFilter === 'all' || providerFilter === 'gmail') {
      list.push(...gmailMessages);
    }
    if (providerFilter === 'all' || providerFilter === 'outlook') {
      list.push(...outlookMessages);
    }
    return list.sort((a, b) => {
      const ta = Date.parse(a.date) || 0;
      const tb = Date.parse(b.date) || 0;
      return tb - ta;
    });
  }, [gmailMessages, outlookMessages, providerFilter]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--j-border)] pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
            Email &amp; Notification Hub (Gmail + Outlook)
          </h1>
          <p className="text-sm text-slate-400">
            Connect <strong className="text-slate-200">{notificationTarget}</strong> and Outlook to read messages, summarize threads, and dispatch TRAVIS notifications with your confirmation.
          </p>
        </div>

        {(gmailToken || outlookConnected) && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadInbox()}
              disabled={loadingInbox}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--j-border)] bg-[var(--j-surface)] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingInbox ? 'animate-spin' : ''}`} />
              Refresh Inbox
            </button>
            <button
              type="button"
              onClick={() => {
                setComposeTo(notificationTarget);
                setComposeSubject('');
                setComposeBody('');
                setShowCompose(true);
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[var(--j-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Compose Email
            </button>
          </div>
        )}
      </div>

      {statusBanner && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            statusBanner.type === 'ok'
              ? 'border-[var(--j-accent-border)] bg-[var(--j-accent-soft)] text-slate-100'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusBanner.type === 'ok' ? (
              <Check className="w-4 h-4 text-[var(--j-accent)] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss status"
            className="text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Row 1: Notification Target + Gmail & Outlook Account Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Notification Recipient */}
        <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-3 hud-4k-surface">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--j-accent)]" />
              <h2 className="text-sm font-semibold text-slate-100">Notification Destination</h2>
            </div>
            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.emailNotificationsEnabled}
                onChange={(e) =>
                  onUpdateSettings({ emailNotificationsEnabled: e.target.checked })
                }
                className="accent-[var(--j-accent)]"
              />
              Active
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">
              Send TRAVIS reminders &amp; briefings to:
            </label>
            <input
              type="email"
              value={settings.notificationEmail}
              onChange={(e) => onUpdateSettings({ notificationEmail: e.target.value })}
              placeholder="angetilemwaisaka@gmail.com"
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-xs text-slate-100 focus:border-[var(--j-accent)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleDispatchNotificationBriefing}
              className="flex-1 rounded-lg bg-[var(--j-accent)] px-3 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors cursor-pointer"
            >
              Email Briefing Now
            </button>
            <button
              type="button"
              onClick={() => {
                if (!activeSendProvider) {
                  setStatusBanner({
                    type: 'err',
                    text: 'Connect Gmail or Outlook first to send a test notification.',
                  });
                  return;
                }
                requestSendEmail({
                  provider: activeSendProvider,
                  to: notificationTarget,
                  subject: 'TRAVIS Notification Test Alert',
                  body: `Hello ${settings.userName || 'Sir'},\n\nThis is a live test notification from TRAVIS confirming alerts route to ${notificationTarget}.\n\nTimestamp: ${new Date().toLocaleString()}`,
                  label: 'Send Test Notification',
                });
              }}
              className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer"
            >
              Test Alert
            </button>
          </div>
        </div>

        {/* Card 2: Gmail Connection (Official Sign-In Button) */}
        <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-3 hud-4k-surface">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-rose-400" />
              <h2 className="text-sm font-semibold text-slate-100">Gmail Account</h2>
            </div>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                gmailToken
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {gmailToken ? 'Connected' : 'Not Signed In'}
            </span>
          </div>

          {gmailToken && gmailUser ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2.5 text-xs">
                <div className="font-medium text-slate-100 truncate">
                  {gmailUser.email || 'Google Account'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {gmailUser.displayName || 'Gmail Read & Send enabled'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleConnectGmail(notificationTarget)}
                  className="flex-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer"
                >
                  Switch Gmail Account
                </button>
                <button
                  type="button"
                  onClick={() => void handleDisconnectGmail()}
                  aria-label="Sign out Gmail"
                  className="flex items-center gap-1 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Sign in with <span className="text-slate-200">{notificationTarget}</span> or any Gmail address via Google&apos;s account chooser.
              </p>
              <button
                type="button"
                disabled={gmailLoggingIn}
                onClick={() => void handleConnectGmail(notificationTarget)}
                className="gsi-material-button w-full"
              >
                <div className="gsi-material-button-state" />
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {gmailLoggingIn ? 'Signing in...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Card 3: Microsoft Outlook Connection */}
        <div className="rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-3 hud-4k-surface">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Inbox className="w-4 h-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-slate-100">Outlook Account</h2>
            </div>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                outlookConnected
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {outlookConnected ? 'Connected' : outlookConfigured ? 'Ready' : 'Needs Keys'}
            </span>
          </div>

          {outlookConnected ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2.5 text-xs">
                <div className="font-medium text-slate-100 truncate">
                  {outlookEmail || 'Outlook Account'}
                </div>
                <div className="text-[11px] text-slate-400">
                  Microsoft Graph Mail Read &amp; Send active
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleDisconnectOutlook()}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Disconnect Outlook
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                {outlookConfigured
                  ? 'Connect your Microsoft Outlook / Hotmail / Live mailbox.'
                  : 'Add MICROSOFT_CLIENT_ID & MICROSOFT_CLIENT_SECRET in AI Studio Secrets to enable Outlook.'}
              </p>
              {!outlookConfigured && outlookRedirectUri && (
                <div className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-2.5 py-2 text-[11px] font-mono text-slate-300 break-all">
                  Callback: {outlookRedirectUri}
                </div>
              )}
              <button
                type="button"
                disabled={outlookConnecting}
                onClick={() => void handleConnectOutlook()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-4 py-2.5 text-xs font-semibold text-slate-100 hover:bg-[var(--j-surface-hover)] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Mail className="w-3.5 h-3.5 text-sky-400" />
                {outlookConnecting ? 'Connecting Outlook...' : 'Connect Outlook Account'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Compose Panel */}
      {showCompose && (
        <div className="rounded-xl border border-[var(--j-accent-border)] bg-[var(--j-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--j-border)] pb-3">
            <h2 className="text-sm font-semibold text-slate-100">Compose Email</h2>
            <button
              type="button"
              onClick={() => setShowCompose(false)}
              className="text-slate-400 hover:text-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-slate-400">Send via</label>
              <select
                value={activeSendProvider ?? composeProvider}
                onChange={(e) => setComposeProvider(e.target.value as 'gmail' | 'outlook')}
                className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-xs text-slate-100 focus:border-[var(--j-accent)] focus:outline-none"
              >
                <option value="gmail" disabled={!gmailToken}>
                  Gmail {gmailUser?.email ? `(${gmailUser.email})` : '(Not signed in)'}
                </option>
                <option value="outlook" disabled={!outlookConnected}>
                  Outlook {outlookEmail ? `(${outlookEmail})` : '(Not connected)'}
                </option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-slate-400">To</label>
              <input
                type="email"
                value={composeTo}
                onChange={(e) => setComposeTo(e.target.value)}
                placeholder="recipient@example.com"
                className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-xs text-slate-100 focus:border-[var(--j-accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-slate-400">Subject</label>
            <input
              type="text"
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              placeholder="Email subject"
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-xs text-slate-100 focus:border-[var(--j-accent)] focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-slate-400">Message</label>
            <textarea
              rows={5}
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              placeholder="Write your message..."
              className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-2 text-xs text-slate-100 focus:border-[var(--j-accent)] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCompose(false)}
              className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!activeSendProvider || !composeTo.trim() || !composeSubject.trim()}
              onClick={() => {
                if (!activeSendProvider) return;
                requestSendEmail({
                  provider: activeSendProvider,
                  to: composeTo.trim(),
                  subject: composeSubject.trim(),
                  body: composeBody,
                  label: 'Send Email',
                });
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] disabled:opacity-45 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Review &amp; Send
            </button>
          </div>
        </div>
      )}

      {/* Unified Inbox Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Message List */}
        <div className="lg:col-span-5 rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {(['all', 'gmail', 'outlook'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setProviderFilter(tab)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize cursor-pointer ${
                    providerFilter === tab
                      ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)] font-semibold'
                      : 'text-slate-300 hover:bg-[var(--j-surface-hover)]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {combinedMessages.length} loaded
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadInbox(searchQuery);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search inbox..."
                className="w-full rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[var(--j-accent)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer"
            >
              Search
            </button>
          </form>

          {combinedMessages.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {gmailToken || outlookConnected
                ? loadingInbox
                  ? 'Loading messages...'
                  : 'No messages matched.'
                : 'Connect Gmail or Outlook above to view your inbox.'}
            </div>
          ) : (
            <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
              {combinedMessages.map((msg) => {
                const active = selectedMsg?.id === msg.id && selectedMsg?.provider === msg.provider;
                return (
                  <button
                    key={`${msg.provider}-${msg.id}`}
                    type="button"
                    onClick={() => setSelectedMsg(msg)}
                    className={`w-full text-left rounded-lg border p-3 transition-colors cursor-pointer space-y-1 ${
                      active
                        ? 'border-[var(--j-accent-border)] bg-[var(--j-surface-hover)]'
                        : 'border-[var(--j-border)] bg-[var(--j-input)] hover:bg-[var(--j-surface-hover)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--j-accent-text)]">
                        {msg.provider}
                        {msg.isUnread ? ' · Unread' : ''}
                      </span>
                      <span className="text-[10px] text-slate-500 truncate max-w-[120px]">
                        {msg.date ? new Date(msg.date).toLocaleDateString() : ''}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-100 line-clamp-1">
                      {msg.subject}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{msg.from}</div>
                    <div className="text-[11px] text-slate-500 line-clamp-1">{msg.snippet}</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Reader & TRAVIS Actions */}
        <div className="lg:col-span-7 rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-5 space-y-4 min-h-[300px]">
          {selectedMsg ? (
            <>
              <div className="border-b border-[var(--j-border)] pb-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--j-accent-text)]">
                    {selectedMsg.provider}
                  </span>
                  <span className="text-xs text-slate-400">
                    {selectedMsg.date ? new Date(selectedMsg.date).toLocaleString() : ''}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-100">{selectedMsg.subject}</h3>
                <div className="text-xs text-slate-400">From: {selectedMsg.from}</div>
              </div>

              <div className="max-h-[280px] overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-slate-200 pr-1">
                {selectedMsg.bodyText || selectedMsg.snippet || '(Empty message body)'}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--j-border)] pt-3">
                <button
                  type="button"
                  onClick={() =>
                    onSendToChat(
                      `Summarize this email and suggest action items:\nSubject: ${selectedMsg.subject}\nFrom: ${selectedMsg.from}\n\n${selectedMsg.bodyText || selectedMsg.snippet}`
                    )
                  }
                  className="flex items-center gap-1.5 rounded-lg bg-[var(--j-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Summarize with TRAVIS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const emailMatch = selectedMsg.from.match(/<([^>]+)>/);
                    setComposeProvider(selectedMsg.provider);
                    setComposeTo(emailMatch ? emailMatch[1] : selectedMsg.from);
                    setComposeSubject(
                      selectedMsg.subject.startsWith('Re:')
                        ? selectedMsg.subject
                        : `Re: ${selectedMsg.subject}`
                    );
                    setComposeBody('');
                    setShowCompose(true);
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Reply
                </button>
              </div>
            </>
          ) : (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-center space-y-2 text-slate-400">
              <Mail className="w-8 h-8 text-[var(--j-accent)] opacity-75" />
              <div className="text-sm font-medium text-slate-200">Select an email to read</div>
              <p className="text-xs max-w-sm">
                Pick any Gmail or Outlook message from the inbox to inspect it, reply, or summarize it with TRAVIS.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Explicit Confirmation Modal Before Sending Any Email */}
      {pendingSend && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--j-accent-border)] bg-[var(--j-surface)] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[var(--j-accent)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-100">
                  Confirm {pendingSend.label}?
                </h3>
                <p className="text-xs text-slate-400">
                  Review the recipient and message details before TRAVIS sends this email on your behalf via{' '}
                  <strong className="text-slate-200">
                    {pendingSend.provider === 'gmail' ? 'Gmail' : 'Outlook'}
                  </strong>
                  .
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] p-3 space-y-1.5 text-xs">
              <div>
                <span className="text-slate-400">To: </span>
                <span className="text-slate-100 font-medium">{pendingSend.to}</span>
              </div>
              <div>
                <span className="text-slate-400">Subject: </span>
                <span className="text-slate-100 font-medium">{pendingSend.subject}</span>
              </div>
              <div className="border-t border-[var(--j-border)] pt-2 mt-2 max-h-32 overflow-y-auto text-slate-300 whitespace-pre-wrap">
                {pendingSend.body}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSending}
                onClick={() => setPendingSend(null)}
                className="rounded-lg border border-[var(--j-border)] bg-[var(--j-input)] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSending}
                onClick={() => void handleConfirmSend()}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {isSending ? 'Sending...' : 'Confirm & Send'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
