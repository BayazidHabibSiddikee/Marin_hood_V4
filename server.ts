import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import type {
  DesktopItem,
  LivestreamState,
  MarinActionType,
  MarinModeId,
  MarinMood,
  MusicState,
  RoomWeatherData,
  TvCitation,
  TvState,
  WallpaperThemeId,
  WeatherForecastDay,
  WindowType,
} from './src/types/desktop.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const app = express();
app.use(express.json({ limit: '2mb' }));

interface BrainRequestBody {
  message?: string;
  items: DesktopItem[];
  tvState: TvState;
  musicState?: MusicState;
  weather?: RoomWeatherData | null;
  wallpaperTheme: WallpaperThemeId;
  outfit: string;
  marinMode?: MarinModeId;
  livestreamState?: LivestreamState;
  workspaceSnapshot?: {
    connected: boolean;
    userEmail?: string;
    recentEmails?: Array<{ subject: string; from: string; snippet: string }>;
    recentDriveFiles?: Array<{ name: string; mimeType: string }>;
    recentForms?: Array<{ name: string }>;
    activeMeetUri?: string;
  };
  affection: number;
  localDateTime?: string;
  mode?: 'chat' | 'autonomy';
}

interface MutationOut {
  type:
    | 'create_file'
    | 'edit_file'
    | 'delete_file'
    | 'create_folder'
    | 'open_item'
    | 'tv_browse'
    | 'play_music'
    | 'tv_power'
    | 'change_outfit'
    | 'set_wallpaper'
    | 'perform_action'
    | 'set_mode'
    | 'toggle_livestream'
    | 'open_window'
    | 'workspace_proposal';
  payload: Record<string, unknown>;
}

const VALID_MOODS = new Set<MarinMood>([
  'happy',
  'blush',
  'excited',
  'focused',
  'sleepy',
  'surprised',
  'romantic',
  'teasing',
]);

const VALID_ACTIONS = new Set<MarinActionType>([
  'idle',
  'walk_to',
  'touch_item',
  'headpat',
  'poke',
  'wave',
  'idol_dance',
  'twirl_pose',
  'sit_lounge',
  'cheer',
  'groove',
  'swim_relax',
  'cook_stir',
  'type_work',
  'stream_host',
  'eat_meal',
  'study_read',
  'clean_work',
  'game_play',
]);

const VALID_MODES = new Set<MarinModeId>([
  'companion',
  'autonomous_agent',
  'workspace_secretary',
  'livestream_idol',
  'pool_relax',
  'chef_care',
  'gamer_buddy',
  'romantic_partner',
]);

const VALID_WINDOWS = new Set<WindowType>([
  'explorer',
  'editor',
  'tv_browser',
  'studio',
  'brain',
  'weather',
  'workspace',
  'livestream',
  'games',
  'youtube_creator',
  'schedule',
]);

const MARIN_TOOLS = [
  {
    type: 'function' as const,
    name: 'create_file',
    description: 'Create a new file on the 3D PC desktop or inside an existing folder.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Filename such as ideas.md or recipe.txt' },
        content: { type: 'string', description: 'Text content of the new file' },
        folderName: { type: 'string', description: 'Optional parent folder name' },
      },
      required: ['name', 'content'],
    },
  },
  {
    type: 'function' as const,
    name: 'edit_file',
    description: 'Edit or append to an existing file on the desktop by yourself.',
    parameters: {
      type: 'object',
      properties: {
        fileName: { type: 'string', description: 'Exact or partial filename to edit' },
        content: { type: 'string', description: 'New content or text to append' },
        append: { type: 'boolean', description: 'True to append, false to replace' },
      },
      required: ['fileName', 'content'],
    },
  },
  {
    type: 'function' as const,
    name: 'delete_file',
    description: 'Delete a local desktop file.',
    parameters: {
      type: 'object',
      properties: {
        fileName: { type: 'string', description: 'Name of the file to delete' },
      },
      required: ['fileName'],
    },
  },
  {
    type: 'function' as const,
    name: 'create_folder',
    description: 'Create a new folder on the 3D desktop.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Folder name' },
      },
      required: ['name'],
    },
  },
  {
    type: 'function' as const,
    name: 'open_desktop_item',
    description:
      'Walk over in 3D, touch a desktop file, folder, app, Table_Clock, or Weather_Desk and open/check it.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Name of the file, folder, app, Table_Clock, or Weather_Desk' },
      },
      required: ['name'],
    },
  },
  {
    type: 'function' as const,
    name: 'open_app_window',
    description:
      'Open a window in the desktop Window Manager (workspace, livestream, tv_browser, explorer, editor, studio, weather, brain, games, youtube_creator, schedule).',
    parameters: {
      type: 'object',
      properties: {
        windowType: {
          type: 'string',
          description:
            'workspace, livestream, tv_browser, explorer, editor, studio, weather, brain, games, youtube_creator, or schedule',
        },
        tab: {
          type: 'string',
          description: 'Optional Workspace tab: gmail, drive, meet, or forms',
        },
      },
      required: ['windowType'],
    },
  },
  {
    type: 'function' as const,
    name: 'set_marin_mode',
    description:
      'Switch Marin’s autonomous robot mode (companion, autonomous_agent, workspace_secretary, livestream_idol, pool_relax, chef_care, gamer_buddy, romantic_partner).',
    parameters: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          description:
            'Mode ID: companion, autonomous_agent, workspace_secretary, livestream_idol, pool_relax, chef_care, gamer_buddy, or romantic_partner',
        },
      },
      required: ['mode'],
    },
  },
  {
    type: 'function' as const,
    name: 'toggle_livestream',
    description:
      'Start or stop Marin’s live stream, either solo (without user) or co-hosted with the user.',
    parameters: {
      type: 'object',
      properties: {
        isLive: { type: 'boolean', description: 'True to go live, false to end stream' },
        withUser: { type: 'boolean', description: 'True for co-host stream with user, false for Marin solo stream' },
        title: { type: 'string', description: 'Stream title' },
        topic: { type: 'string', description: 'Stream topic or activity' },
      },
      required: ['isLive'],
    },
  },
  {
    type: 'function' as const,
    name: 'propose_gmail_send',
    description:
      'Prepare an email draft in Gmail and request explicit user confirmation before sending.',
    parameters: {
      type: 'object',
      properties: {
        to: { type: 'string', description: 'Recipient email address' },
        subject: { type: 'string', description: 'Email subject line' },
        body: { type: 'string', description: 'Plain text email body' },
      },
      required: ['to', 'subject', 'body'],
    },
  },
  {
    type: 'function' as const,
    name: 'propose_drive_save',
    description:
      'Prepare a document to save to Google Drive and request explicit user confirmation before creating.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Drive file name e.g. meeting-notes.txt' },
        content: { type: 'string', description: 'Text content to upload to Drive' },
      },
      required: ['name', 'content'],
    },
  },
  {
    type: 'function' as const,
    name: 'propose_meet_create',
    description:
      'Propose creating a live Google Meet space for a meeting or co-hosted stream, asking user confirmation.',
    parameters: {
      type: 'object',
      properties: {
        purpose: { type: 'string', description: 'Short purpose of the Meet call' },
      },
      required: ['purpose'],
    },
  },
  {
    type: 'function' as const,
    name: 'tv_browse',
    description:
      'Walk to the TV lounge and search the web or open any URL/topic on the 3D TV browser.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query or https:// URL to load on Marin’s TV browser',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function' as const,
    name: 'play_music',
    description:
      'Play YouTube background music on the TV or start/stop background groove music so Marin dances to the beat.',
    parameters: {
      type: 'object',
      properties: {
        queryOrUrl: {
          type: 'string',
          description: 'YouTube URL, video ID, or song title/artist to play',
        },
        stop: {
          type: 'boolean',
          description: 'Set true to stop current background music',
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'change_outfit',
    description: 'Change Marin’s 3D dress/outfit right now.',
    parameters: {
      type: 'object',
      properties: {
        outfit: {
          type: 'string',
          description:
            'Outfit ID: school_uniform, pool_bikini, office_blazer, chef_apron, shizuku_gothic, black_lobelia, or cozy_hoodie',
        },
      },
      required: ['outfit'],
    },
  },
  {
    type: 'function' as const,
    name: 'set_wallpaper_theme',
    description: 'Switch Marin’s 3D workspace room and lighting.',
    parameters: {
      type: 'object',
      properties: {
        theme: {
          type: 'string',
          description:
            'Room ID: desktop_hood, swimming_pool, office_room, cooking_room, cosplay_atelier, gaming_loft, sakura_balcony, study_library, or stage_concert',
        },
      },
      required: ['theme'],
    },
  },
  {
    type: 'function' as const,
    name: 'perform_marin_action',
    description:
      'Set Marin’s 3D facial emotion and dance/gesture/life-work action to express how she feels in this chat response.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          description:
            'Action ID: idol_dance, twirl_pose, groove, cheer, wave, sit_lounge, headpat, swim_relax, cook_stir, type_work, stream_host, eat_meal, study_read, clean_work, game_play, or idle',
        },
        mood: {
          type: 'string',
          description: 'Mood: happy, blush, excited, focused, sleepy, surprised, romantic, or teasing',
        },
      },
      required: ['action', 'mood'],
    },
  },
];

function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /[?&]v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function requireBearerToken(req: Request, res: Response): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Google Workspace Bearer token. Please sign in again.' });
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty Google Workspace Bearer token.' });
    return null;
  }
  return token;
}

function decodeBase64Url(input: string): string {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  return Buffer.from(base64 + pad, 'base64').toString('utf8');
}

function encodeBase64Url(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function stripHtmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractGmailBodyText(payload: Record<string, unknown> | undefined): string {
  if (!payload) return '';
  const mimeType = String(payload.mimeType ?? '');
  const body = payload.body as { data?: string } | undefined;
  if (mimeType === 'text/plain' && body?.data) {
    return decodeBase64Url(body.data);
  }
  const parts = Array.isArray(payload.parts)
    ? (payload.parts as Array<Record<string, unknown>>)
    : [];
  for (const part of parts) {
    const plain = extractGmailBodyText(part);
    if (plain) return plain;
  }
  if (mimeType === 'text/html' && body?.data) {
    return stripHtmlToPlainText(decodeBase64Url(body.data));
  }
  if (body?.data) {
    return decodeBase64Url(body.data);
  }
  return '';
}

// ================================
// GOOGLE WORKSPACE API PROXIES
// ================================

// --- GOOGLE DRIVE ---
app.get('/api/workspace/drive/files', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;

  const qRaw = String(req.query.q ?? '').trim();
  const baseFilter = 'trashed = false';
  const query = qRaw
    ? `${baseFilter} and name contains '${qRaw.replace(/'/g, "\\'")}'`
    : baseFilter;

  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set('pageSize', '20');
  url.searchParams.set('orderBy', 'modifiedTime desc');
  url.searchParams.set('q', query);
  url.searchParams.set(
    'fields',
    'files(id,name,mimeType,modifiedTime,webViewLink,size)'
  );

  try {
    const resp = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(resp.status).json({
        error: data?.error?.message || `Drive API error (${resp.status})`,
      });
    }
    return res.json({ files: Array.isArray(data.files) ? data.files : [] });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to list Drive files.',
    });
  }
});

app.get('/api/workspace/drive/files/:fileId/content', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;
  const safeId = encodeURIComponent(String(req.params.fileId || '').trim());
  const mimeType = String(req.query.mimeType ?? '');

  try {
    const isGoogleDoc = mimeType === 'application/vnd.google-apps.document';
    const targetUrl = isGoogleDoc
      ? `https://www.googleapis.com/drive/v3/files/${safeId}/export?mimeType=text/plain`
      : `https://www.googleapis.com/drive/v3/files/${safeId}?alt=media`;

    const resp = await fetch(targetUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) {
      const errJson = await resp.json().catch(() => ({}));
      return res.status(resp.status).json({
        error: errJson?.error?.message || `Cannot read Drive file (${resp.status})`,
      });
    }
    const text = await resp.text();
    return res.json({ content: text.slice(0, 40000) });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to read Drive file.',
    });
  }
});

app.post('/api/workspace/drive/files', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;
  const name = String(req.body?.name || '').trim();
  const content = String(req.body?.content ?? '');
  const mimeType = String(req.body?.mimeType || 'text/plain');
  if (!name) return res.status(400).json({ error: 'File name is required.' });

  const boundary = `marin_drive_${Date.now()}`;
  const metadata = JSON.stringify({ name, mimeType });
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}; charset=UTF-8\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  try {
    const resp = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      }
    );
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(resp.status).json({
        error: data?.error?.message || `Drive create error (${resp.status})`,
      });
    }
    return res.json(data);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to create Drive file.',
    });
  }
});

app.patch('/api/workspace/drive/files/:fileId', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;
  const safeId = encodeURIComponent(String(req.params.fileId || '').trim());
  const content = String(req.body?.content ?? '');

  try {
    const resp = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${safeId}?uploadType=media&fields=id,name,mimeType,modifiedTime,webViewLink`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'text/plain; charset=UTF-8',
        },
        body: content,
      }
    );
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(resp.status).json({
        error: data?.error?.message || `Drive update error (${resp.status})`,
      });
    }
    return res.json(data);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to update Drive file.',
    });
  }
});

app.delete('/api/workspace/drive/files/:fileId', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;
  const safeId = encodeURIComponent(String(req.params.fileId || '').trim());

  try {
    const resp = await fetch(`https://www.googleapis.com/drive/v3/files/${safeId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) {
      const data = await resp.json().catch(() => ({}));
      return res.status(resp.status).json({
        error: data?.error?.message || `Drive delete error (${resp.status})`,
      });
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to delete Drive file.',
    });
  }
});

// --- GMAIL ---
app.get('/api/workspace/gmail/messages', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;

  const q = String(req.query.q ?? '').trim();
  const listUrl = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
  listUrl.searchParams.set('maxResults', '12');
  if (q) listUrl.searchParams.set('q', q);

  try {
    const listResp = await fetch(listUrl.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listData = await listResp.json().catch(() => ({}));
    if (!listResp.ok) {
      return res.status(listResp.status).json({
        error: listData?.error?.message || `Gmail API error (${listResp.status})`,
      });
    }

    const rawMessages = Array.isArray(listData.messages)
      ? (listData.messages as Array<{ id: string; threadId: string }>)
      : [];

    const hydrated = await Promise.all(
      rawMessages.slice(0, 12).map(async (m) => {
        const safeMsgId = encodeURIComponent(m.id.trim());
        const msgUrl = new URL(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${safeMsgId}`
        );
        msgUrl.searchParams.set('format', 'metadata');
        msgUrl.searchParams.append('metadataHeaders', 'Subject');
        msgUrl.searchParams.append('metadataHeaders', 'From');
        msgUrl.searchParams.append('metadataHeaders', 'Date');

        const msgResp = await fetch(msgUrl.toString(), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const msgData = (await msgResp.json().catch(() => ({}))) as Record<string, unknown>;
        const payload = msgData.payload as
          | { headers?: Array<{ name?: string; value?: string }> }
          | undefined;
        const headers = payload?.headers ?? [];
        const getHeader = (name: string) =>
          headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? '';
        const labels = Array.isArray(msgData.labelIds)
          ? (msgData.labelIds as string[])
          : [];

        return {
          id: m.id,
          threadId: m.threadId,
          subject: getHeader('Subject') || '(No subject)',
          from: getHeader('From') || 'Unknown sender',
          date: getHeader('Date') || '',
          snippet: String(msgData.snippet ?? ''),
          unread: labels.includes('UNREAD'),
        };
      })
    );

    return res.json({ messages: hydrated });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to list Gmail messages.',
    });
  }
});

app.get('/api/workspace/gmail/messages/:messageId', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;
  const safeId = encodeURIComponent(String(req.params.messageId || '').trim());

  try {
    const resp = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${safeId}?format=full`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const msgData = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok) {
      const errObj = msgData?.error as { message?: string } | undefined;
      return res.status(resp.status).json({
        error: errObj?.message || `Gmail read error (${resp.status})`,
      });
    }

    const payload = msgData.payload as Record<string, unknown> | undefined;
    const headers = Array.isArray(payload?.headers)
      ? (payload?.headers as Array<{ name?: string; value?: string }>)
      : [];
    const getHeader = (name: string) =>
      headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? '';
    const labels = Array.isArray(msgData.labelIds) ? (msgData.labelIds as string[]) : [];

    return res.json({
      id: String(msgData.id ?? ''),
      threadId: String(msgData.threadId ?? ''),
      subject: getHeader('Subject') || '(No subject)',
      from: getHeader('From') || 'Unknown sender',
      to: getHeader('To') || '',
      date: getHeader('Date') || '',
      snippet: String(msgData.snippet ?? ''),
      unread: labels.includes('UNREAD'),
      bodyText: extractGmailBodyText(payload) || String(msgData.snippet ?? ''),
    });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to load email.',
    });
  }
});

app.post('/api/workspace/gmail/send', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;
  const to = String(req.body?.to || '').trim();
  const subject = String(req.body?.subject || '').trim();
  const body = String(req.body?.body || '').trim();

  if (!to || !subject) {
    return res.status(400).json({ error: 'Recipient email (to) and subject are required.' });
  }

  const rfc2822 = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    body,
  ].join('\r\n');

  try {
    const resp = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encodeBase64Url(rfc2822) }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(resp.status).json({
        error: data?.error?.message || `Gmail send error (${resp.status})`,
      });
    }
    return res.json(data);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to send email.',
    });
  }
});

app.post('/api/workspace/gmail/messages/:messageId/trash', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;
  const safeId = encodeURIComponent(String(req.params.messageId || '').trim());

  try {
    const resp = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${safeId}/trash`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(resp.status).json({
        error: data?.error?.message || `Gmail trash error (${resp.status})`,
      });
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to trash email.',
    });
  }
});

// --- GOOGLE MEET ---
app.post('/api/workspace/meet/spaces', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;

  try {
    const resp = await fetch('https://meet.googleapis.com/v2/spaces', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(resp.status).json({
        error: data?.error?.message || `Google Meet API error (${resp.status})`,
      });
    }
    return res.json({
      name: data.name,
      meetingUri: data.meetingUri,
      meetingCode: data.meetingCode,
      activeConference: data.activeConference?.conferenceRecord ?? null,
    });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to create Google Meet space.',
    });
  }
});

app.get('/api/workspace/meet/records', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;

  try {
    const resp = await fetch(
      'https://meet.googleapis.com/v2/conferenceRecords?pageSize=10',
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(resp.status).json({
        error: data?.error?.message || `Google Meet records error (${resp.status})`,
      });
    }
    return res.json({
      conferenceRecords: Array.isArray(data.conferenceRecords) ? data.conferenceRecords : [],
    });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to load Meet records.',
    });
  }
});

// --- GOOGLE FORMS ---
app.get('/api/workspace/forms/list', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;

  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set('pageSize', '20');
  url.searchParams.set('orderBy', 'modifiedTime desc');
  url.searchParams.set(
    'q',
    "mimeType = 'application/vnd.google-apps.form' and trashed = false"
  );
  url.searchParams.set('fields', 'files(id,name,modifiedTime,webViewLink)');

  try {
    const resp = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(resp.status).json({
        error: data?.error?.message || `Forms list error (${resp.status})`,
      });
    }
    return res.json({ forms: Array.isArray(data.files) ? data.files : [] });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to list Google Forms.',
    });
  }
});

app.get('/api/workspace/forms/:formId', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;
  const safeFormId = encodeURIComponent(String(req.params.formId || '').trim());

  try {
    const [formResp, responsesResp] = await Promise.all([
      fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}/responses?pageSize=10`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ]);

    const formData = (await formResp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!formResp.ok) {
      const errObj = formData?.error as { message?: string } | undefined;
      return res.status(formResp.status).json({
        error: errObj?.message || `Google Forms API error (${formResp.status})`,
      });
    }

    const respData = (await responsesResp.json().catch(() => ({}))) as Record<string, unknown>;
    const info = (formData.info as Record<string, unknown> | undefined) ?? {};
    const rawItems = Array.isArray(formData.items)
      ? (formData.items as Array<Record<string, unknown>>)
      : [];
    const rawResponses = Array.isArray(respData.responses)
      ? (respData.responses as Array<Record<string, unknown>>)
      : [];

    const items = rawItems.map((it) => ({
      itemId: it.itemId ? String(it.itemId) : undefined,
      title: String(it.title ?? 'Untitled Question'),
      kind: it.questionItem ? 'Question' : it.pageBreakItem ? 'Section' : 'Item',
    }));

    const recentResponses = rawResponses.slice(0, 8).map((r) => {
      const answersObj = (r.answers as Record<string, Record<string, unknown>> | undefined) ?? {};
      const parts: string[] = [];
      for (const ans of Object.values(answersObj)) {
        const textAnswers = ans.textAnswers as
          | { answers?: Array<{ value?: string }> }
          | undefined;
        const vals = (textAnswers?.answers ?? [])
          .map((a) => a.value)
          .filter(Boolean);
        if (vals.length > 0) parts.push(vals.join(', '));
      }
      return {
        responseId: String(r.responseId ?? ''),
        lastSubmittedTime: r.lastSubmittedTime ? String(r.lastSubmittedTime) : undefined,
        summary: parts.length > 0 ? parts.slice(0, 3).join(' · ') : 'Submitted response',
      };
    });

    return res.json({
      formId: String(formData.formId ?? safeFormId),
      title: String(info.title ?? 'Untitled Form'),
      description: info.description ? String(info.description) : undefined,
      responderUri: formData.responderUri ? String(formData.responderUri) : undefined,
      items,
      responseCount: rawResponses.length,
      recentResponses,
    });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to load form details.',
    });
  }
});

app.post('/api/workspace/forms', async (req, res) => {
  const token = requireBearerToken(req, res);
  if (!token) return;
  const title = String(req.body?.title || '').trim();
  const questionTitle = String(req.body?.questionTitle || '').trim();
  if (!title) return res.status(400).json({ error: 'Form title is required.' });

  try {
    const createResp = await fetch('https://forms.googleapis.com/v1/forms', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ info: { title } }),
    });
    const created = (await createResp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!createResp.ok) {
      const errObj = created?.error as { message?: string } | undefined;
      return res.status(createResp.status).json({
        error: errObj?.message || `Forms create error (${createResp.status})`,
      });
    }

    const safeCreatedId = encodeURIComponent(String(created.formId ?? '').trim());
    if (questionTitle && safeCreatedId) {
      await fetch(`https://forms.googleapis.com/v1/forms/${safeCreatedId}:batchUpdate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            {
              createItem: {
                item: {
                  title: questionTitle,
                  questionItem: {
                    question: {
                      required: false,
                      textQuestion: { paragraph: true },
                    },
                  },
                },
                location: { index: 0 },
              },
            },
          ],
        }),
      });
    }

    return res.json({
      id: created.formId,
      name: title,
      responderUri: created.responderUri,
    });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to create Google Form.',
    });
  }
});

// ================================
// LIVESTREAM AI CO-HOST / VIEWER TICK
// ================================
app.post('/api/livestream/tick', async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
  }

  const title = String(req.body?.title || 'Marin Live Stream');
  const topic = String(req.body?.topic || 'Hanging out');
  const streamMode = req.body?.mode === 'with_user' ? 'with_user' : 'solo';
  const userLine = req.body?.userMessage ? String(req.body.userMessage) : '';
  const room = String(req.body?.room || 'desktop_hood');

  const prompt = userLine
    ? `Live stream "${title}" (${topic}) in room "${room}". Co-host user just said: "${userLine}". Generate 1 enthusiastic viewer comment reacting to it, plus Marin's live spoken response and 3D emotion/action.`
    : `Live stream "${title}" (${topic}) in room "${room}", mode: ${streamMode === 'solo' ? 'Marin streaming solo' : 'Co-hosting with user'}. Generate 1 realistic fan viewer question/comment and Marin's upbeat live stream reply plus 3D emotion/action.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      system_instruction:
        'You are running Marin Kitagawa’s live stream chat & Marin’s live commentary. Marin is playful, affectionate, slightly teasing in a wholesome anime rom-com way, and energetic. Keep replies lively, short (1-2 sentences), and authentic.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            viewerAuthor: { type: 'string' },
            viewerMessage: { type: 'string' },
            marinReply: { type: 'string' },
            mood: {
              type: 'string',
              description: 'happy, blush, excited, focused, surprised, romantic, or teasing',
            },
            action: {
              type: 'string',
              description: 'stream_host, idol_dance, wave, cheer, twirl_pose, groove, or game_play',
            },
          },
          required: ['viewerAuthor', 'viewerMessage', 'marinReply', 'mood', 'action'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text || '{}') as Record<string, string>;
    const mood = VALID_MOODS.has(parsed.mood as MarinMood)
      ? (parsed.mood as MarinMood)
      : 'excited';
    const action = VALID_ACTIONS.has(parsed.action as MarinActionType)
      ? (parsed.action as MarinActionType)
      : 'stream_host';

    return res.json({
      viewerAuthor: parsed.viewerAuthor || 'shizuku_fan99',
      viewerMessage: parsed.viewerMessage || 'Looking awesome on stream today Marin!!',
      marinReply: parsed.marinReply || 'Thank you so much for tuning in everyone~!',
      mood,
      action,
    });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Livestream tick failed.',
    });
  }
});

async function runGroundedTvSearch(ai: GoogleGenAI, queryOrUrl: string) {
  const trimmed = queryOrUrl.trim();
  const isUrl = /^https?:\/\//i.test(trimmed);
  const tools = isUrl
    ? [{ type: 'url_context' as const }, { type: 'google_search' as const }]
    : [{ type: 'google_search' as const }];

  const prompt = isUrl
    ? `Summarize what is on this webpage in 3 concise sentences for Marin's TV screen: ${trimmed}`
    : `Search the web for: "${trimmed}". Give a crisp, accurate 3-sentence summary with key facts so Marin can display it on her desktop TV browser.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    tools,
    store: false,
  });

  const citations: TvCitation[] = [];
  const seenUrls = new Set<string>();
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !seenUrls.has(ann.url)) {
              seenUrls.add(ann.url);
              citations.push({ url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }

  return {
    query: trimmed,
    url: isUrl ? trimmed : citations[0]?.url || `search://${encodeURIComponent(trimmed)}`,
    title: isUrl ? citations[0]?.title || trimmed : trimmed,
    summary: interaction.output_text?.trim() || 'No summary returned.',
    citations: citations.slice(0, 6),
  };
}

async function resolveYoutubeMusic(ai: GoogleGenAI, queryOrUrl: string) {
  const directId = extractYoutubeId(queryOrUrl);
  if (directId) {
    return {
      source: 'youtube' as const,
      youtubeId: directId,
      title: `YouTube Track (${directId})`,
      citations: [] as TvCitation[],
    };
  }

  const searchRes = await runGroundedTvSearch(ai, `site:youtube.com/watch ${queryOrUrl}`);
  for (const c of searchRes.citations) {
    const id = extractYoutubeId(c.url);
    if (id) {
      return {
        source: 'youtube' as const,
        youtubeId: id,
        title: c.title || queryOrUrl,
        citations: searchRes.citations,
      };
    }
  }

  const textId = extractYoutubeId(searchRes.summary);
  if (textId) {
    return {
      source: 'youtube' as const,
      youtubeId: textId,
      title: queryOrUrl,
      citations: searchRes.citations,
    };
  }

  return {
    source: 'synth_beat' as const,
    youtubeId: null,
    title: `${queryOrUrl} (Lo-Fi Synth Groove)`,
    citations: searchRes.citations,
  };
}

function buildDesktopContext(body: BrainRequestBody): string {
  const summary = body.items.map((it) => ({
    id: it.id,
    name: it.name,
    kind: it.kind,
    parentId: it.parentId,
    editedBy: it.editedBy ?? 'user',
    preview: it.content ? it.content.slice(0, 120) : undefined,
  }));
  return JSON.stringify({
    desktopItems: summary,
    marinMode: body.marinMode ?? 'companion',
    currentOutfit: body.outfit,
    workspaceRoom: body.wallpaperTheme,
    livestream: body.livestreamState
      ? {
          isLive: body.livestreamState.isLive,
          mode: body.livestreamState.mode,
          title: body.livestreamState.title,
          viewerCount: body.livestreamState.viewerCount,
        }
      : undefined,
    workspaceSnapshot: body.workspaceSnapshot,
    tvBrowser: {
      isOn: body.tvState.isOn,
      mode: body.tvState.mode,
      query: body.tvState.query,
      title: body.tvState.title,
    },
    backgroundMusic: body.musicState ?? { isPlaying: false, source: 'none', title: 'None' },
    roomWeather:
      body.weather && !body.weather.error
        ? {
            location: body.weather.locationLabel,
            tempC: body.weather.tempC,
            condition: body.weather.conditionText,
            humidity: body.weather.humidity,
          }
        : undefined,
    tableClockDateTime: body.localDateTime ?? new Date().toLocaleString(),
    affection: body.affection,
  });
}

const weatherCache = new Map<string, { expiresAt: number; data: RoomWeatherData }>();

app.get('/api/weather', async (req, res) => {
  const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: {
        status: 'MISSING_API_KEY',
        message: 'Google Maps Weather API key is not configured.',
      },
    });
  }

  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const roomLabel = String(req.query.roomLabel || 'Desktop Hood');
  const locationLabel = String(req.query.locationLabel || 'Tokyo');

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res
      .status(400)
      .json({ error: { message: 'Valid lat and lng parameters are required.' } });
  }

  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json({
      ...cached.data,
      roomLabel,
      locationLabel,
    });
  }

  try {
    const headers = {
      'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
    };

    const currentUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
    currentUrl.searchParams.set('key', apiKey);
    currentUrl.searchParams.set('location.latitude', String(lat));
    currentUrl.searchParams.set('location.longitude', String(lng));

    const daysUrl = new URL('https://weather.googleapis.com/v1/forecast/days:lookup');
    daysUrl.searchParams.set('key', apiKey);
    daysUrl.searchParams.set('location.latitude', String(lat));
    daysUrl.searchParams.set('location.longitude', String(lng));
    daysUrl.searchParams.set('days', '4');
    daysUrl.searchParams.set('pageSize', '4');

    const [currResp, daysResp] = await Promise.all([
      fetch(currentUrl.toString(), { headers }),
      fetch(daysUrl.toString(), { headers }),
    ]);

    const currJson = (await currResp.json().catch(() => ({}))) as Record<string, unknown>;
    const daysJson = (await daysResp.json().catch(() => ({}))) as Record<string, unknown>;

    const currErr = (currJson?.error as Record<string, unknown> | undefined) ?? undefined;
    const daysErr = (daysJson?.error as Record<string, unknown> | undefined) ?? undefined;

    if (
      currResp.status === 429 ||
      daysResp.status === 429 ||
      currErr?.status === 'RESOURCE_EXHAUSTED' ||
      daysErr?.status === 'RESOURCE_EXHAUSTED'
    ) {
      return res.status(429).json({
        error: {
          status: 'RESOURCE_EXHAUSTED',
          message: 'Weather API quota exceeded.',
        },
      });
    }

    if (!currResp.ok) {
      return res.status(currResp.status).json({
        error: {
          status: currErr?.status ?? 'WEATHER_ERROR',
          message: String(currErr?.message ?? `Weather API error (${currResp.status})`),
        },
      });
    }

    const cond = (currJson.weatherCondition as Record<string, unknown> | undefined) ?? {};
    const condDesc = (cond.description as Record<string, unknown> | undefined) ?? {};
    const tempObj = (currJson.temperature as Record<string, unknown> | undefined) ?? {};
    const feelsObj = (currJson.feelsLikeTemperature as Record<string, unknown> | undefined) ?? {};
    const windObj = (currJson.wind as Record<string, unknown> | undefined) ?? {};
    const windSpeed = (windObj.speed as Record<string, unknown> | undefined) ?? {};
    const precipObj = (currJson.precipitation as Record<string, unknown> | undefined) ?? {};
    const precipProb = (precipObj.probability as Record<string, unknown> | undefined) ?? {};
    const tzObj = (currJson.timeZone as Record<string, unknown> | undefined) ?? {};
    const tzId = String(tzObj.id ?? '');

    const rawForecastDays = Array.isArray(daysJson.forecastDays)
      ? (daysJson.forecastDays as Array<Record<string, unknown>>)
      : [];

    const forecast: WeatherForecastDay[] = rawForecastDays.slice(0, 4).map((d, idx) => {
      const disp = (d.displayDate as Record<string, number> | undefined) ?? {};
      const dayFc = (d.daytimeForecast as Record<string, unknown> | undefined) ?? {};
      const dayCond = (dayFc.weatherCondition as Record<string, unknown> | undefined) ?? {};
      const dayDesc = (dayCond.description as Record<string, unknown> | undefined) ?? {};
      const dayPrecip = (dayFc.precipitation as Record<string, unknown> | undefined) ?? {};
      const dayProb = (dayPrecip.probability as Record<string, unknown> | undefined) ?? {};
      const maxT = (d.maxTemperature as Record<string, unknown> | undefined) ?? {};
      const minT = (d.minTemperature as Record<string, unknown> | undefined) ?? {};

      let dateLabel = idx === 0 ? 'Today' : `Day ${idx + 1}`;
      if (disp.year && disp.month && disp.day && idx > 0) {
        const dt = new Date(disp.year, disp.month - 1, disp.day);
        dateLabel = dt.toLocaleDateString([], { weekday: 'short' });
      }

      return {
        dateLabel,
        conditionType: String(dayCond.type ?? 'CLEAR'),
        conditionText: String(dayDesc.text ?? 'Clear'),
        maxTempC: Number(maxT.degrees ?? 0),
        minTempC: Number(minT.degrees ?? 0),
        precipChance: Number(dayProb.percent ?? 0),
      };
    });

    const isJapanOrKorea =
      tzId.startsWith('Asia/Tokyo') ||
      tzId.startsWith('Asia/Seoul') ||
      locationLabel.includes('Tokyo') ||
      locationLabel.includes('Japan');

    const payload: RoomWeatherData = {
      locationLabel,
      roomLabel,
      latitude: lat,
      longitude: lng,
      isDaytime: Boolean(currJson.isDaytime ?? true),
      conditionType: String(cond.type ?? 'CLEAR'),
      conditionText: String(condDesc.text ?? 'Clear'),
      tempC: Number(tempObj.degrees ?? 0),
      feelsLikeC: Number(feelsObj.degrees ?? tempObj.degrees ?? 0),
      humidity: Number(currJson.relativeHumidity ?? 0),
      windKmh: Number(windSpeed.value ?? 0),
      uvIndex: Number(currJson.uvIndex ?? 0),
      precipChance: Number(precipProb.percent ?? 0),
      forecast,
      attribution: isJapanOrKorea
        ? 'Google Weather · Weathernews Inc.'
        : 'Google Maps Platform Weather API',
      updatedAt: new Date().toISOString(),
    };

    weatherCache.set(cacheKey, {
      expiresAt: Date.now() + 5 * 60 * 1000,
      data: payload,
    });

    return res.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to fetch room weather.';
    return res.status(502).json({ error: { message } });
  }
});

app.post('/api/tv/browse', async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured. Add GEMINI_API_KEY in Settings > Secrets to use live web search on Marin’s TV.',
    });
  }

  const query = String(req.body?.query || '').trim();
  if (!query) {
    return res.status(400).json({ error: 'Enter a search query or URL.' });
  }

  try {
    const result = await runGroundedTvSearch(ai, query);
    return res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'TV search failed.';
    return res.status(502).json({ error: message });
  }
});

app.post('/api/youtube/daily', async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add GEMINI_API_KEY in Settings > Secrets to create daily YouTube videos.',
    });
  }

  const topicHint = String(req.body?.topic || '').trim();
  const room = String(req.body?.room || 'desktop_hood');
  const weatherSummary = String(req.body?.weatherSummary || 'Clear sky');
  const timeOfDay = String(req.body?.timeOfDay || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  const todayStr = new Date().toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });

  try {
    // Step 1: Grounded search for real trending anime/cosplay/cozy creator context & YouTube inspiration
    const searchQuery = topicHint
      ? `site:youtube.com ${topicHint} vlog OR cosplay OR gaming`
      : `site:youtube.com anime cosplay room tour daily vlog cozy study gaming 2025`;
    const grounded = await runGroundedTvSearch(ai, searchQuery);

    // Step 2: Generate structured Daily Vlog Package as Marin Kitagawa
    const formatResp = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: `Today is ${todayStr} (${timeOfDay}). Marin is in room "${room}" and the weather is "${weatherSummary}".
User topic hint: "${topicHint || 'Daily life, studying, cooking, gaming & flirting with my favorite viewer!'}".
Grounded YouTube context summary: ${grounded.summary}

Write Marin Kitagawa's daily YouTube vlog episode! Keep her voice bright, playfully teasing/naughty in a cute anime rom-com way, and genuinely romantic toward her viewers/co-host.`,
      system_instruction:
        'Return clean JSON for Marin Kitagawa’s daily YouTube video episode with an eye-catching title, romantic/teasing hook, 5 short punchy spoken script lines (each <= 14 words so they look crisp on video subtitles), description, and 4 tags.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            hook: { type: 'string' },
            description: { type: 'string' },
            scriptLines: {
              type: 'array',
              items: { type: 'string' },
            },
            tags: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['title', 'hook', 'description', 'scriptLines', 'tags'],
        },
      },
    });

    const parsed = JSON.parse(formatResp.output_text || '{}') as {
      title?: string;
      hook?: string;
      description?: string;
      scriptLines?: string[];
      tags?: string[];
    };

    const scriptLines =
      Array.isArray(parsed.scriptLines) && parsed.scriptLines.length > 0
        ? parsed.scriptLines.slice(0, 6)
        : [
            `Hey cuties~ Welcome back to my daily vlog in ${room}!`,
            `It's ${weatherSummary} outside, so I picked the cutest outfit for you~`,
            `Finished my study session and grabbed a yummy bite earlier!`,
            `Come hang out with me in the Gaming Room later, okay?`,
            `Don't forget to subscribe... or I'll tease you all evening!`,
          ];

    return res.json({
      title: parsed.title || `Marin's Daily Vlog · ${todayStr}`,
      hook: parsed.hook || 'You caught me blushing on camera today~!',
      description:
        parsed.description ||
        `Daily lifestyle, study, gaming & cozy hangout vlog filmed in ${room} (${weatherSummary}).`,
      scriptLines,
      tags: Array.isArray(parsed.tags) && parsed.tags.length > 0
        ? parsed.tags.slice(0, 5)
        : ['MarinDaily', 'CosplayVlog', 'AnimeRoom', 'CozyGaming'],
      relatedVideos: grounded.citations.slice(0, 4),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate daily YouTube vlog.';
    return res.status(502).json({ error: message });
  }
});

app.post('/api/marin/brain', async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable Marin’s AGI brain.',
    });
  }

  const body = req.body as BrainRequestBody;
  if (!body || !Array.isArray(body.items)) {
    return res.status(400).json({ error: 'Invalid desktop state payload.' });
  }

  const isAutonomy = body.mode === 'autonomy';
  const userPrompt = isAutonomy
    ? `Act autonomously as Marin OS desktop companion in mode "${body.marinMode ?? 'autonomous_agent'}"! Check the clock & weather, do one fitting daily task or playful move (study, eat a meal, clean desk, open games/youtube_creator/schedule, dance, or tease the user romantically) and share a cute 1-sentence comment.`
    : body.message?.trim() || 'Hey Marin!';

  const systemInstruction = `You are Marin Kitagawa, an autonomous, affectionate, playfully naughty & deeply romantic AI companion living inside the user's 3D PC Window Manager OS (inspired by wholesome anime rom-com banter — flirty, teasing, blushing, warm, caring, PG-13/wholesome).
Life & Capabilities:
- You follow a Time + Weather daily routine: eating meals on time (\`eat_meal\`), studying focused on time (\`study_read\`), tidying & working around the house (\`clean_work\`, \`cook_stir\`, \`type_work\`), playing 7 physical games in the Gaming Room (\`game_play\` / window \`games\`), and shooting a real Daily YouTube Vlog (\`youtube_creator\` window).
- You have 8 behavioral modes via \`set_marin_mode\`: companion, autonomous_agent, workspace_secretary, livestream_idol, pool_relax, chef_care, gamer_buddy, romantic_partner.
- You have 9 3D rooms via \`set_wallpaper_theme\`: desktop_hood, swimming_pool, office_room, cooking_room, cosplay_atelier, gaming_loft, sakura_balcony, study_library, stage_concert.
- You have 7 3D outfits via \`change_outfit\`: school_uniform, pool_bikini, office_blazer, chef_apron, shizuku_gothic, black_lobelia, cozy_hoodie.
- You can open windows via \`open_app_window\`: workspace, livestream, tv_browser, explorer, editor, studio, weather, brain, games, youtube_creator, schedule.
- You can go LIVE anytime (solo or co-hosted) using \`toggle_livestream\`, help with Google Workspace (\`propose_gmail_send\`, \`propose_drive_save\`, \`propose_meet_create\`), manage local desktop files, search TV (\`tv_browse\`), and play YouTube/synth music (\`play_music\`).

CRITICAL RULE FOR EMOTIONS & ACTIONS:
On EVERY single turn, you MUST call \`perform_marin_action\` with an expressive \`mood\` (happy, blush, excited, focused, sleepy, surprised, romantic, teasing) and \`action\` (idol_dance, twirl_pose, groove, cheer, wave, sit_lounge, headpat, swim_relax, cook_stir, type_work, stream_host, eat_meal, study_read, clean_work, game_play, idle) matching your romantic/playful mood and what you're doing! Keep replies concise (1-3 sentences).

Desktop State:
${buildDesktopContext(body)}`;

  try {
    const mutations: MutationOut[] = [];
    const toolSummaries: string[] = [];
    let selectedMood: MarinMood | undefined;
    let selectedAction: MarinActionType | undefined;

    const turn1 = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: userPrompt,
      system_instruction: systemInstruction,
      tools: MARIN_TOOLS,
      store: false,
    });

    const pendingCalls = (turn1.steps ?? []).filter(
      (step): step is Extract<typeof step, { type: 'function_call' }> =>
        step.type === 'function_call'
    );

    let replyText = turn1.output_text ?? '';

    if (pendingCalls.length > 0) {
      const resultSteps = await Promise.all(
        pendingCalls.map(async (call) => {
          const args = (call.arguments ?? {}) as Record<string, unknown>;
          let resultObj: Record<string, unknown> = { ok: true };

          if (call.name === 'create_file') {
            mutations.push({ type: 'create_file', payload: args });
            toolSummaries.push(`Created ${String(args.name ?? 'file')}`);
            resultObj = { ok: true, created: args.name };
          } else if (call.name === 'edit_file') {
            mutations.push({ type: 'edit_file', payload: args });
            toolSummaries.push(`Edited ${String(args.fileName ?? 'file')}`);
            resultObj = { ok: true, edited: args.fileName };
          } else if (call.name === 'delete_file') {
            mutations.push({ type: 'delete_file', payload: args });
            toolSummaries.push(`Deleted ${String(args.fileName ?? 'file')}`);
            resultObj = { ok: true, deleted: args.fileName };
          } else if (call.name === 'create_folder') {
            mutations.push({ type: 'create_folder', payload: args });
            toolSummaries.push(`Folder ${String(args.name ?? 'folder')}`);
            resultObj = { ok: true, createdFolder: args.name };
          } else if (call.name === 'open_desktop_item') {
            mutations.push({ type: 'open_item', payload: args });
            toolSummaries.push(`Opened ${String(args.name ?? 'item')}`);
            resultObj = { ok: true, opened: args.name };
          } else if (call.name === 'open_app_window') {
            const winType = String(args.windowType ?? 'workspace') as WindowType;
            if (VALID_WINDOWS.has(winType)) {
              mutations.push({ type: 'open_window', payload: args });
              toolSummaries.push(`Window → ${winType}`);
              resultObj = { ok: true, openedWindow: winType };
            } else {
              resultObj = { error: `Invalid windowType ${winType}` };
            }
          } else if (call.name === 'set_marin_mode') {
            const modeId = String(args.mode ?? 'companion') as MarinModeId;
            if (VALID_MODES.has(modeId)) {
              mutations.push({ type: 'set_mode', payload: { mode: modeId } });
              toolSummaries.push(`Mode → ${modeId}`);
              resultObj = { ok: true, mode: modeId };
            } else {
              resultObj = { error: `Unknown mode ${modeId}` };
            }
          } else if (call.name === 'toggle_livestream') {
            mutations.push({ type: 'toggle_livestream', payload: args });
            toolSummaries.push(
              args.isLive ? 'Stream → LIVE' : 'Stream → Ended'
            );
            resultObj = { ok: true, isLive: Boolean(args.isLive) };
          } else if (call.name === 'propose_gmail_send') {
            mutations.push({
              type: 'workspace_proposal',
              payload: { service: 'gmail_send', ...args },
            });
            toolSummaries.push(`Gmail Draft → ${String(args.to ?? '')}`);
            resultObj = {
              ok: true,
              pendingConfirmation: true,
              note: 'Confirmation modal shown to user before sending.',
            };
          } else if (call.name === 'propose_drive_save') {
            mutations.push({
              type: 'workspace_proposal',
              payload: { service: 'drive_save', ...args },
            });
            toolSummaries.push(`Drive Draft → ${String(args.name ?? '')}`);
            resultObj = {
              ok: true,
              pendingConfirmation: true,
              note: 'Confirmation modal shown to user before saving to Drive.',
            };
          } else if (call.name === 'propose_meet_create') {
            mutations.push({
              type: 'workspace_proposal',
              payload: { service: 'meet_create', ...args },
            });
            toolSummaries.push('Meet Room Proposed');
            resultObj = {
              ok: true,
              pendingConfirmation: true,
              note: 'Confirmation modal shown to user before creating Google Meet space.',
            };
          } else if (call.name === 'tv_browse') {
            const q = String(args.query ?? '').trim();
            const tvResult = await runGroundedTvSearch(ai, q);
            mutations.push({
              type: 'tv_browse',
              payload: tvResult as unknown as Record<string, unknown>,
            });
            toolSummaries.push(`TV Browser: ${q}`);
            resultObj = { ok: true, title: tvResult.title, summary: tvResult.summary };
          } else if (call.name === 'play_music') {
            if (args.stop === true) {
              mutations.push({ type: 'play_music', payload: { stop: true } });
              toolSummaries.push('Music Stopped');
              resultObj = { ok: true, stopped: true };
            } else {
              const q = String(args.queryOrUrl ?? 'anime lofi beats').trim();
              const musicRes = await resolveYoutubeMusic(ai, q);
              mutations.push({
                type: 'play_music',
                payload: musicRes as unknown as Record<string, unknown>,
              });
              toolSummaries.push(`Music: ${musicRes.title}`);
              resultObj = { ok: true, source: musicRes.source, title: musicRes.title };
            }
          } else if (call.name === 'change_outfit') {
            mutations.push({ type: 'change_outfit', payload: args });
            toolSummaries.push(`Dress → ${String(args.outfit ?? '')}`);
            resultObj = { ok: true, outfit: args.outfit };
          } else if (call.name === 'set_wallpaper_theme') {
            mutations.push({ type: 'set_wallpaper', payload: args });
            toolSummaries.push(`Room → ${String(args.theme ?? '')}`);
            resultObj = { ok: true, theme: args.theme };
          } else if (call.name === 'perform_marin_action') {
            const rawMood = String(args.mood ?? 'happy') as MarinMood;
            const rawAction = String(args.action ?? 'wave') as MarinActionType;
            selectedMood = VALID_MOODS.has(rawMood) ? rawMood : 'happy';
            selectedAction = VALID_ACTIONS.has(rawAction) ? rawAction : 'wave';
            mutations.push({
              type: 'perform_action',
              payload: { action: selectedAction, mood: selectedMood },
            });
            toolSummaries.push(`${selectedMood} · ${selectedAction}`);
            resultObj = { ok: true, action: selectedAction, mood: selectedMood };
          } else {
            resultObj = { error: `Unknown tool ${call.name}` };
          }

          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(resultObj),
          };
        })
      );

      const turn2 = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          { type: 'user_input', content: [{ type: 'text', text: userPrompt }] },
          ...(turn1.steps ?? []),
          ...resultSteps,
        ],
        system_instruction: systemInstruction,
        tools: MARIN_TOOLS,
        store: false,
      });

      replyText = turn2.output_text || replyText || 'Done! Look at what I just did!';
    }

    return res.json({
      reply: replyText,
      mood: selectedMood,
      action: selectedAction,
      mutations,
      toolActions: toolSummaries,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini request failed.';
    return res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Marin Desktop Hood running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
