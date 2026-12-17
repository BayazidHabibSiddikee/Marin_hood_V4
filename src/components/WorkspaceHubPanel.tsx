import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FilePlus2,
  FileText,
  FolderOpen,
  HardDrive,
  Inbox,
  Mail,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Video,
} from 'lucide-react';
import type {
  DriveFileItem,
  GmailMessageDetail,
  GmailMessageSummary,
  GoogleFormDetail,
  GoogleFormSummary,
  MeetSpaceInfo,
  PendingWorkspaceAction,
  WorkspaceHubTab,
} from '../types/desktop';

export interface WorkspaceSnapshot {
  connected: boolean;
  recentEmails: Array<{ subject: string; from: string; snippet: string }>;
  recentDriveFiles: Array<{ name: string; mimeType: string }>;
  recentForms: Array<{ name: string }>;
  activeMeetUri?: string;
}

interface WorkspaceHubPanelProps {
  token: string | null;
  activeTab: WorkspaceHubTab;
  onChangeTab: (tab: WorkspaceHubTab) => void;
  onUnauthorized: () => void;
  onReSignIn: () => void;
  onRequestConfirm: (action: PendingWorkspaceAction) => void;
  onAskMarinDraft: (prompt: string) => void;
  onSnapshotUpdate: (snapshot: WorkspaceSnapshot) => void;
  onAttachMeetToStream: (uri: string) => void;
}

export const WorkspaceHubPanel: React.FC<WorkspaceHubPanelProps> = ({
  token,
  activeTab,
  onChangeTab,
  onUnauthorized,
  onReSignIn,
  onRequestConfirm,
  onAskMarinDraft,
  onSnapshotUpdate,
  onAttachMeetToStream,
}) => {
  const [error, setError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);

  // Gmail state
  const [gmailQuery, setGmailQuery] = useState('');
  const [gmailLoading, setGmailLoading] = useState(false);
  const [emails, setEmails] = useState<GmailMessageSummary[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<GmailMessageDetail | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');

  // Drive state
  const [driveQuery, setDriveQuery] = useState('');
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [selectedDriveFile, setSelectedDriveFile] = useState<DriveFileItem | null>(null);
  const [driveContent, setDriveContent] = useState('');
  const [newDriveOpen, setNewDriveOpen] = useState(false);
  const [newDriveName, setNewDriveName] = useState('');
  const [newDriveContent, setNewDriveContent] = useState('');

  // Meet state
  const [meetLoading, setMeetLoading] = useState(false);
  const [createdMeet, setCreatedMeet] = useState<MeetSpaceInfo | null>(null);
  const [meetRecords, setMeetRecords] = useState<
    Array<{ name?: string; startTime?: string; endTime?: string }>
  >([]);
  const [copiedUri, setCopiedUri] = useState(false);

  // Forms state
  const [formsLoading, setFormsLoading] = useState(false);
  const [formsList, setFormsList] = useState<GoogleFormSummary[]>([]);
  const [selectedForm, setSelectedForm] = useState<GoogleFormDetail | null>(null);
  const [newFormOpen, setNewFormOpen] = useState(false);
  const [newFormTitle, setNewFormTitle] = useState('');
  const [newFormQuestion, setNewFormQuestion] = useState('');

  const apiFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      if (!token) {
        setNeedsReauth(true);
        throw new Error('Google Workspace session expired. Please sign in again.');
      }
      const headers = new Headers(init?.headers || {});
      headers.set('Authorization', `Bearer ${token}`);
      if (init?.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const resp = await fetch(url, { ...init, headers });
      if (resp.status === 401) {
        setNeedsReauth(true);
        onUnauthorized();
        throw new Error('Google Workspace token expired (401). Click Re-authenticate below.');
      }
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(String(data?.error || `Workspace request failed (${resp.status})`));
      }
      setNeedsReauth(false);
      return data;
    },
    [token, onUnauthorized]
  );

  // Update parent snapshot whenever Workspace lists change
  useEffect(() => {
    onSnapshotUpdate({
      connected: Boolean(token) && !needsReauth,
      recentEmails: emails.slice(0, 5).map((e) => ({
        subject: e.subject,
        from: e.from,
        snippet: e.snippet,
      })),
      recentDriveFiles: driveFiles.slice(0, 6).map((f) => ({
        name: f.name,
        mimeType: f.mimeType,
      })),
      recentForms: formsList.slice(0, 5).map((f) => ({ name: f.name })),
      activeMeetUri: createdMeet?.meetingUri,
    });
  }, [token, needsReauth, emails, driveFiles, formsList, createdMeet, onSnapshotUpdate]);

  const loadGmail = useCallback(
    async (query = gmailQuery) => {
      setGmailLoading(true);
      setError(null);
      try {
        const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
        const data = await apiFetch(`/api/workspace/gmail/messages${qs}`);
        setEmails(Array.isArray(data.messages) ? data.messages : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load Gmail.');
      } finally {
        setGmailLoading(false);
      }
    },
    [apiFetch, gmailQuery]
  );

  const openGmailDetail = async (id: string) => {
    setGmailLoading(true);
    setError(null);
    try {
      const data = (await apiFetch(
        `/api/workspace/gmail/messages/${encodeURIComponent(id)}`
      )) as GmailMessageDetail;
      setSelectedEmail(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load message.');
    } finally {
      setGmailLoading(false);
    }
  };

  const loadDrive = useCallback(
    async (query = driveQuery) => {
      setDriveLoading(true);
      setError(null);
      try {
        const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
        const data = await apiFetch(`/api/workspace/drive/files${qs}`);
        setDriveFiles(Array.isArray(data.files) ? data.files : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load Google Drive.');
      } finally {
        setDriveLoading(false);
      }
    },
    [apiFetch, driveQuery]
  );

  const openDriveFile = async (file: DriveFileItem) => {
    setSelectedDriveFile(file);
    setDriveContent('');
    const isTextLike =
      file.mimeType.startsWith('text/') ||
      file.mimeType === 'application/json' ||
      file.mimeType === 'application/vnd.google-apps.document';
    if (!isTextLike) {
      setDriveContent(
        `Preview unavailable for ${file.mimeType}. Open directly in Google Drive below.`
      );
      return;
    }

    setDriveLoading(true);
    setError(null);
    try {
      const data = await apiFetch(
        `/api/workspace/drive/files/${encodeURIComponent(file.id)}/content?mimeType=${encodeURIComponent(
          file.mimeType
        )}`
      );
      setDriveContent(String(data.content ?? ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read Drive file content.');
    } finally {
      setDriveLoading(false);
    }
  };

  const loadMeetRecords = useCallback(async () => {
    setMeetLoading(true);
    setError(null);
    try {
      const data = await apiFetch('/api/workspace/meet/records');
      setMeetRecords(Array.isArray(data.conferenceRecords) ? data.conferenceRecords : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Meet records.');
    } finally {
      setMeetLoading(false);
    }
  }, [apiFetch]);

  const loadForms = useCallback(async () => {
    setFormsLoading(true);
    setError(null);
    try {
      const data = await apiFetch('/api/workspace/forms/list');
      setFormsList(Array.isArray(data.forms) ? data.forms : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Google Forms.');
    } finally {
      setFormsLoading(false);
    }
  }, [apiFetch]);

  const openFormDetail = async (formId: string) => {
    setFormsLoading(true);
    setError(null);
    try {
      const data = (await apiFetch(
        `/api/workspace/forms/${encodeURIComponent(formId)}`
      )) as GoogleFormDetail;
      setSelectedForm(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load form details.');
    } finally {
      setFormsLoading(false);
    }
  };

  // Auto-load current tab when opened or switched
  useEffect(() => {
    if (!token) return;
    if (activeTab === 'gmail' && emails.length === 0) {
      void loadGmail('');
    } else if (activeTab === 'drive' && driveFiles.length === 0) {
      void loadDrive('');
    } else if (activeTab === 'meet' && meetRecords.length === 0) {
      void loadMeetRecords();
    } else if (activeTab === 'forms' && formsList.length === 0) {
      void loadForms();
    }
  }, [
    activeTab,
    token,
    emails.length,
    driveFiles.length,
    meetRecords.length,
    formsList.length,
    loadGmail,
    loadDrive,
    loadMeetRecords,
    loadForms,
  ]);

  const handleConfirmSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const to = composeTo.trim();
    const subject = composeSubject.trim();
    const body = composeBody.trim();
    if (!to || !subject) return;

    onRequestConfirm({
      id: `gmail-send-${Date.now()}`,
      service: 'gmail',
      actionLabel: 'Send Gmail Message',
      summary: 'Confirm sending this email from your connected Google account.',
      details: [`To: ${to}`, `Subject: ${subject}`, `Body: ${body.slice(0, 180)}`],
      execute: async () => {
        await apiFetch('/api/workspace/gmail/send', {
          method: 'POST',
          body: JSON.stringify({ to, subject, body }),
        });
        setComposeOpen(false);
        setComposeTo('');
        setComposeSubject('');
        setComposeBody('');
        await loadGmail();
      },
    });
  };

  const handleConfirmTrashEmail = (msg: GmailMessageSummary) => {
    onRequestConfirm({
      id: `gmail-trash-${msg.id}`,
      service: 'gmail',
      actionLabel: 'Move Email to Trash',
      summary: 'Are you sure you want to move this email to Gmail Trash?',
      details: [`From: ${msg.from}`, `Subject: ${msg.subject}`],
      destructive: true,
      execute: async () => {
        await apiFetch(`/api/workspace/gmail/messages/${encodeURIComponent(msg.id)}/trash`, {
          method: 'POST',
        });
        setSelectedEmail(null);
        await loadGmail();
      },
    });
  };

  const handleConfirmCreateDrive = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newDriveName.trim();
    if (!name) return;

    onRequestConfirm({
      id: `drive-create-${Date.now()}`,
      service: 'drive',
      actionLabel: 'Create Google Drive File',
      summary: 'Confirm uploading this new plain-text document to your Google Drive.',
      details: [`File: ${name}`, `Preview: ${newDriveContent.slice(0, 160)}`],
      execute: async () => {
        await apiFetch('/api/workspace/drive/files', {
          method: 'POST',
          body: JSON.stringify({ name, content: newDriveContent, mimeType: 'text/plain' }),
        });
        setNewDriveOpen(false);
        setNewDriveName('');
        setNewDriveContent('');
        await loadDrive();
      },
    });
  };

  const handleConfirmSaveDrive = () => {
    if (!selectedDriveFile) return;
    onRequestConfirm({
      id: `drive-save-${selectedDriveFile.id}`,
      service: 'drive',
      actionLabel: 'Save Changes to Drive File',
      summary: 'Overwrite the contents of this Google Drive file with your edits?',
      details: [`File: ${selectedDriveFile.name}`, `Length: ${driveContent.length} characters`],
      execute: async () => {
        await apiFetch(`/api/workspace/drive/files/${encodeURIComponent(selectedDriveFile.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ content: driveContent }),
        });
        await loadDrive();
      },
    });
  };

  const handleConfirmDeleteDrive = (file: DriveFileItem) => {
    onRequestConfirm({
      id: `drive-del-${file.id}`,
      service: 'drive',
      actionLabel: 'Delete Google Drive File',
      summary: 'Permanently delete this file from Google Drive?',
      details: [`File: ${file.name}`, `Type: ${file.mimeType}`],
      destructive: true,
      execute: async () => {
        await apiFetch(`/api/workspace/drive/files/${encodeURIComponent(file.id)}`, {
          method: 'DELETE',
        });
        setSelectedDriveFile(null);
        await loadDrive();
      },
    });
  };

  const handleConfirmCreateMeet = () => {
    onRequestConfirm({
      id: `meet-create-${Date.now()}`,
      service: 'meet',
      actionLabel: 'Create Google Meet Room',
      summary: 'Create a new Google Meet space in your Google Workspace account?',
      details: ['Creates an active meeting URL you can copy or link to a live stream.'],
      execute: async () => {
        const space = (await apiFetch('/api/workspace/meet/spaces', {
          method: 'POST',
        })) as MeetSpaceInfo;
        setCreatedMeet(space);
        await loadMeetRecords();
      },
    });
  };

  const handleConfirmCreateForm = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newFormTitle.trim();
    if (!title) return;

    onRequestConfirm({
      id: `forms-create-${Date.now()}`,
      service: 'forms',
      actionLabel: 'Create Google Form',
      summary: 'Create a new Google Form in your account?',
      details: [
        `Title: ${title}`,
        ...(newFormQuestion.trim() ? [`Initial Question: ${newFormQuestion.trim()}`] : []),
      ],
      execute: async () => {
        await apiFetch('/api/workspace/forms', {
          method: 'POST',
          body: JSON.stringify({ title, questionTitle: newFormQuestion.trim() }),
        });
        setNewFormOpen(false);
        setNewFormTitle('');
        setNewFormQuestion('');
        await loadForms();
      },
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0b0e17] text-slate-100">
      {/* Service Tabs */}
      <div className="flex items-center gap-1 border-b border-white/10 bg-[#101421] px-3 py-2">
        {(
          [
            { id: 'gmail', label: 'Gmail', icon: <Mail className="h-3.5 w-3.5 text-rose-400" /> },
            {
              id: 'drive',
              label: 'Drive',
              icon: <HardDrive className="h-3.5 w-3.5 text-sky-400" />,
            },
            {
              id: 'meet',
              label: 'Meet',
              icon: <Video className="h-3.5 w-3.5 text-emerald-400" />,
            },
            {
              id: 'forms',
              label: 'Forms',
              icon: <FileText className="h-3.5 w-3.5 text-amber-400" />,
            },
          ] as Array<{ id: WorkspaceHubTab; label: string; icon: React.ReactNode }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeTab(tab.id)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white/14 text-white'
                : 'text-slate-400 hover:bg-white/8 hover:text-slate-200'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Inline Connect / Re-Auth or Error Banner */}
      {(!token || needsReauth || error) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/12 px-4 py-2 text-xs text-amber-200">
          <span className="min-w-0 flex-1">
            {!token
              ? 'Google Workspace is optional — connect Google to read or manage Gmail, Drive, Meet & Forms.'
              : error || 'Session requires re-authentication.'}
          </span>
          {(!token || needsReauth) && (
            <button
              type="button"
              onClick={onReSignIn}
              className="rounded-lg bg-amber-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
            >
              {token ? 'Re-authenticate Google' : 'Connect Google'}
            </button>
          )}
        </div>
      )}

      {/* TAB: GMAIL */}
      {activeTab === 'gmail' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-2 border-b border-white/8 bg-[#121623] px-3 py-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadGmail(gmailQuery);
              }}
              className="flex min-w-0 flex-1 items-center gap-1.5"
            >
              <input
                type="text"
                value={gmailQuery}
                onChange={(e) => setGmailQuery(e.target.value)}
                placeholder="Search Gmail (e.g. is:unread or sender)..."
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080a10] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/18"
              >
                Search
              </button>
            </form>
            <button
              type="button"
              onClick={() => void loadGmail(gmailQuery)}
              title="Refresh Inbox"
              className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${gmailLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                setComposeOpen((c) => !c);
                setSelectedEmail(null);
              }}
              className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Compose</span>
            </button>
          </div>

          <div className="desktop-scroll min-h-0 flex-1 overflow-y-auto p-3">
            {composeOpen ? (
              <form onSubmit={handleConfirmSendEmail} className="space-y-2.5">
                <div className="text-xs font-semibold text-white">Compose Gmail Message</div>
                <input
                  type="email"
                  required
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  placeholder="To (recipient@example.com)"
                  className="w-full rounded-lg border border-white/10 bg-[#080a10] px-3 py-2 text-xs text-slate-100 focus:border-rose-500 focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full rounded-lg border border-white/10 bg-[#080a10] px-3 py-2 text-xs text-slate-100 focus:border-rose-500 focus:outline-none"
                />
                <textarea
                  rows={6}
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder="Write your email body..."
                  className="w-full resize-none rounded-lg border border-white/10 bg-[#080a10] p-3 text-xs text-slate-100 focus:border-rose-500 focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setComposeOpen(false)}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Review & Send</span>
                  </button>
                </div>
              </form>
            ) : selectedEmail ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEmail(null)}
                    className="rounded-lg bg-white/10 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/16"
                  >
                    Back to Inbox
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onAskMarinDraft(
                          `Read this email from "${selectedEmail.from}" with subject "${selectedEmail.subject}" and prepare a polite reply draft using propose_gmail_send. Email excerpt: "${selectedEmail.bodyText.slice(
                            0,
                            500
                          )}"`
                        )
                      }
                      className="flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Marin Draft Reply</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmTrashEmail(selectedEmail)}
                      className="rounded-lg border border-red-500/30 bg-red-500/15 p-1.5 text-red-300 hover:bg-red-500/25"
                      title="Move to Trash"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#121623] p-3.5">
                  <h4 className="font-display text-sm font-semibold text-white select-text">
                    {selectedEmail.subject}
                  </h4>
                  <div className="mt-1 text-[11px] text-slate-400 select-text">
                    From: {selectedEmail.from}
                  </div>
                  {selectedEmail.date && (
                    <div className="text-[11px] text-slate-500">{selectedEmail.date}</div>
                  )}
                  <div className="mt-3 border-t border-white/8 pt-3 whitespace-pre-wrap text-xs leading-relaxed text-slate-200 select-text">
                    {selectedEmail.bodyText || selectedEmail.snippet || '(Empty message body)'}
                  </div>
                </div>
              </div>
            ) : gmailLoading ? (
              <div className="space-y-2 py-2">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-14 rounded-xl border border-white/8 bg-[#121623]/70"
                  />
                ))}
              </div>
            ) : emails.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center text-xs text-slate-400">
                <Inbox className="mb-2 h-6 w-6 text-slate-500" />
                <p>No Gmail messages matched this view.</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {emails.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => void openGmailDetail(m.id)}
                    className="flex w-full flex-col gap-0.5 rounded-xl border border-white/8 bg-[#121623] px-3 py-2.5 text-left hover:border-white/25"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-xs ${
                          m.unread ? 'font-bold text-white' : 'font-medium text-slate-200'
                        }`}
                      >
                        {m.subject}
                      </span>
                      {m.unread && (
                        <span className="shrink-0 rounded bg-rose-600/30 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200">
                          Unread
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-sky-300">{m.from}</div>
                    <div className="truncate text-[11px] text-slate-400">{m.snippet}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: DRIVE */}
      {activeTab === 'drive' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-2 border-b border-white/8 bg-[#121623] px-3 py-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadDrive(driveQuery);
              }}
              className="flex min-w-0 flex-1 items-center gap-1.5"
            >
              <input
                type="text"
                value={driveQuery}
                onChange={(e) => setDriveQuery(e.target.value)}
                placeholder="Search Drive files by name..."
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080a10] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/18"
              >
                Search
              </button>
            </form>
            <button
              type="button"
              onClick={() => void loadDrive(driveQuery)}
              title="Refresh Drive"
              className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${driveLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                setNewDriveOpen((v) => !v);
                setSelectedDriveFile(null);
              }}
              className="flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-500 whitespace-nowrap"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>New Doc</span>
            </button>
          </div>

          <div className="desktop-scroll min-h-0 flex-1 overflow-y-auto p-3">
            {newDriveOpen ? (
              <form onSubmit={handleConfirmCreateDrive} className="space-y-2.5">
                <div className="text-xs font-semibold text-white">Create Google Drive File</div>
                <input
                  type="text"
                  required
                  value={newDriveName}
                  onChange={(e) => setNewDriveName(e.target.value)}
                  placeholder="File name (e.g. stream-script.txt)"
                  className="w-full rounded-lg border border-white/10 bg-[#080a10] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
                <textarea
                  rows={6}
                  value={newDriveContent}
                  onChange={(e) => setNewDriveContent(e.target.value)}
                  placeholder="Document text content..."
                  className="w-full resize-none rounded-lg border border-white/10 bg-[#080a10] p-3 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setNewDriveOpen(false)}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                  >
                    Review & Save to Drive
                  </button>
                </div>
              </form>
            ) : selectedDriveFile ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDriveFile(null)}
                    className="rounded-lg bg-white/10 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/16"
                  >
                    Back to Drive
                  </button>
                  <div className="flex items-center gap-1.5">
                    {selectedDriveFile.webViewLink && (
                      <a
                        href={selectedDriveFile.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 rounded-lg border border-white/12 px-2.5 py-1 text-xs text-sky-300 hover:bg-white/10"
                      >
                        <span>Open in Drive</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleConfirmDeleteDrive(selectedDriveFile)}
                      className="rounded-lg border border-red-500/30 bg-red-500/15 p-1.5 text-red-300 hover:bg-red-500/25"
                      title="Delete File"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="text-xs font-semibold text-white">{selectedDriveFile.name}</div>
                <textarea
                  rows={8}
                  value={driveContent}
                  onChange={(e) => setDriveContent(e.target.value)}
                  readOnly={!selectedDriveFile.mimeType.startsWith('text/')}
                  className="w-full resize-none rounded-lg border border-white/10 bg-[#080a10] p-3 font-mono text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                />
                {selectedDriveFile.mimeType.startsWith('text/') && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleConfirmSaveDrive}
                      className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      Review & Update Drive File
                    </button>
                  </div>
                )}
              </div>
            ) : driveLoading ? (
              <div className="space-y-2 py-2">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-12 rounded-xl border border-white/8 bg-[#121623]/70"
                  />
                ))}
              </div>
            ) : driveFiles.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center text-xs text-slate-400">
                <FolderOpen className="mb-2 h-6 w-6 text-slate-500" />
                <p>No Drive files matched this search.</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {driveFiles.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#121623] px-3 py-2 hover:border-white/25"
                  >
                    <button
                      type="button"
                      onClick={() => void openDriveFile(f)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-xs font-medium text-white">{f.name}</div>
                      <div className="truncate text-[11px] text-slate-400">{f.mimeType}</div>
                    </button>
                    {f.webViewLink && (
                      <a
                        href={f.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg p-1.5 text-sky-300 hover:bg-white/10"
                        title="Open in Google Drive"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: MEET */}
      {activeTab === 'meet' && (
        <div className="desktop-scroll flex min-h-0 flex-1 flex-col space-y-3 overflow-y-auto p-3.5">
          <div className="rounded-xl border border-white/10 bg-[#121623] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-white">Google Meet Spaces</div>
                <div className="text-[11px] text-slate-400">
                  Start an instant Google Meet call or attach one to your co-hosted live stream.
                </div>
              </div>
              <button
                type="button"
                onClick={handleConfirmCreateMeet}
                disabled={meetLoading}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
              >
                <Video className="h-3.5 w-3.5" />
                <span>Create Meet Room</span>
              </button>
            </div>

            {createdMeet && (
              <div className="mt-3 space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <div className="text-[11px] font-mono uppercase text-emerald-300">
                  Active Meet Space · Code: {createdMeet.meetingCode}
                </div>
                <div className="break-all font-mono text-xs text-white select-text">
                  {createdMeet.meetingUri}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={createdMeet.meetingUri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>Join Meet</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(createdMeet.meetingUri).catch(() => {});
                      setCopiedUri(true);
                      setTimeout(() => setCopiedUri(false), 1800);
                    }}
                    className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/18"
                  >
                    {copiedUri ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedUri ? 'Copied' : 'Copy Link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAttachMeetToStream(createdMeet.meetingUri)}
                    className="flex items-center gap-1 rounded-lg bg-rose-600/25 px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-600/40"
                  >
                    <Radio className="h-3 w-3" />
                    <span>Link to Live Stream</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">Recent Conference Records</span>
              <button
                type="button"
                onClick={() => void loadMeetRecords()}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                title="Refresh Meet Records"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${meetLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {meetRecords.length === 0 ? (
              <div className="rounded-xl border border-white/8 bg-[#121623] p-4 text-center text-xs text-slate-400">
                No past conference records returned for this account yet.
              </div>
            ) : (
              meetRecords.map((rec, idx) => (
                <div
                  key={`${rec.name || idx}`}
                  className="rounded-xl border border-white/8 bg-[#121623] px-3 py-2 text-xs"
                >
                  <div className="truncate font-mono text-[11px] text-slate-200">
                    {rec.name || 'Conference Record'}
                  </div>
                  {rec.startTime && (
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Started: {new Date(rec.startTime).toLocaleString()}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: FORMS */}
      {activeTab === 'forms' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-white/8 bg-[#121623] px-3 py-2">
            <span className="text-xs font-medium text-slate-300">Your Google Forms</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void loadForms()}
                title="Refresh Forms"
                className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/10"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${formsLoading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewFormOpen((v) => !v);
                  setSelectedForm(null);
                }}
                className="flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Form</span>
              </button>
            </div>
          </div>

          <div className="desktop-scroll min-h-0 flex-1 overflow-y-auto p-3">
            {newFormOpen ? (
              <form onSubmit={handleConfirmCreateForm} className="space-y-2.5">
                <div className="text-xs font-semibold text-white">Create New Google Form</div>
                <input
                  type="text"
                  required
                  value={newFormTitle}
                  onChange={(e) => setNewFormTitle(e.target.value)}
                  placeholder="Form title (e.g. Livestream Viewer Q&A)"
                  className="w-full rounded-lg border border-white/10 bg-[#080a10] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={newFormQuestion}
                  onChange={(e) => setNewFormQuestion(e.target.value)}
                  placeholder="Optional first question (e.g. What cosplay should Marin try next?)"
                  className="w-full rounded-lg border border-white/10 bg-[#080a10] px-3 py-2 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setNewFormOpen(false)}
                    className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
                  >
                    Review & Create Form
                  </button>
                </div>
              </form>
            ) : selectedForm ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedForm(null)}
                    className="rounded-lg bg-white/10 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/16"
                  >
                    Back to Forms
                  </button>
                  <div className="flex items-center gap-1.5">
                    {selectedForm.responderUri && (
                      <a
                        href={selectedForm.responderUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 rounded-lg border border-white/12 px-2.5 py-1 text-xs text-amber-300 hover:bg-white/10"
                      >
                        <span>Responder Link</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onAskMarinDraft(
                          `Summarize these Google Form responses for "${selectedForm.title}" (${selectedForm.responseCount} responses): ${selectedForm.recentResponses
                            .map((r) => r.summary)
                            .join(' | ')}`
                        )
                      }
                      className="flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Marin Summarize</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#121623] p-3.5">
                  <h4 className="font-display text-sm font-semibold text-white">
                    {selectedForm.title}
                  </h4>
                  {selectedForm.description && (
                    <p className="mt-1 text-xs text-slate-400">{selectedForm.description}</p>
                  )}
                  <div className="mt-2 text-[11px] text-amber-300">
                    {selectedForm.items.length} items · {selectedForm.responseCount} recent responses
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-400">Questions</div>
                  {selectedForm.items.map((q, idx) => (
                    <div
                      key={q.itemId || idx}
                      className="rounded-lg border border-white/8 bg-[#121623] px-3 py-2 text-xs text-slate-200"
                    >
                      <span className="mr-2 font-mono text-[10px] text-amber-400">{q.kind}</span>
                      <span>{q.title}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-400">Recent Responses</div>
                  {selectedForm.recentResponses.length === 0 ? (
                    <div className="rounded-lg border border-white/8 bg-[#121623] px-3 py-2.5 text-xs text-slate-400">
                      No submissions yet.
                    </div>
                  ) : (
                    selectedForm.recentResponses.map((r) => (
                      <div
                        key={r.responseId}
                        className="rounded-lg border border-white/8 bg-[#121623] px-3 py-2 text-xs text-slate-200 select-text"
                      >
                        {r.summary}
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : formsLoading ? (
              <div className="space-y-2 py-2">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-12 rounded-xl border border-white/8 bg-[#121623]/70"
                  />
                ))}
              </div>
            ) : formsList.length === 0 ? (
              <div className="rounded-xl border border-white/8 bg-[#121623] p-6 text-center text-xs text-slate-400">
                No Google Forms found yet. Create one above!
              </div>
            ) : (
              <div className="space-y-1.5">
                {formsList.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#121623] px-3 py-2.5 hover:border-white/25"
                  >
                    <button
                      type="button"
                      onClick={() => void openFormDetail(f.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-xs font-medium text-white">{f.name}</div>
                      {f.modifiedTime && (
                        <div className="text-[11px] text-slate-400">
                          Updated {new Date(f.modifiedTime).toLocaleDateString()}
                        </div>
                      )}
                    </button>
                    {f.webViewLink && (
                      <a
                        href={f.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg p-1.5 text-amber-300 hover:bg-white/10"
                        title="Open in Google Forms"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
