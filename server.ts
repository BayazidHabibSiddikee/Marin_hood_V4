import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import type {
  DesktopItem,
  MarinActionType,
  MarinMood,
  MusicState,
  TvCitation,
  TvState,
  WallpaperThemeId,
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
  wallpaperTheme: WallpaperThemeId;
  outfit: string;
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
    | 'perform_action';
  payload: Record<string, unknown>;
}

const VALID_MOODS = new Set<MarinMood>([
  'happy',
  'blush',
  'excited',
  'focused',
  'sleepy',
  'surprised',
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
]);

const MARIN_TOOLS = [
  {
    type: 'function' as const,
    name: 'create_file',
    description: 'Create a new file on the 3D PC desktop or inside an existing folder.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Filename such as ideas.md or notes.txt' },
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
    description: 'Delete a file from the desktop.',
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
      'Walk over in 3D, touch a desktop file, folder, app, or the table clock (desk-clock) and open/check it.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Name of the file, folder, app, or Table_Clock' },
      },
      required: ['name'],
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
            'Outfit ID: school_uniform, shizuku_gothic, black_lobelia, or cozy_hoodie',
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
            'Room ID: desktop_hood, cosplay_atelier, gaming_loft, sakura_balcony, study_library, or stage_concert',
        },
      },
      required: ['theme'],
    },
  },
  {
    type: 'function' as const,
    name: 'perform_marin_action',
    description:
      'Set Marin’s 3D facial emotion and dance/gesture to express how she feels in this chat response.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          description:
            'Action ID: idol_dance, twirl_pose, groove, cheer, wave, sit_lounge, headpat, or idle',
        },
        mood: {
          type: 'string',
          description: 'Mood: happy, blush, excited, focused, sleepy, or surprised',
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
    preview: it.content ? it.content.slice(0, 140) : undefined,
  }));
  return JSON.stringify({
    desktopItems: summary,
    currentOutfit: body.outfit,
    workspaceRoom: body.wallpaperTheme,
    tvBrowser: {
      isOn: body.tvState.isOn,
      mode: body.tvState.mode,
      query: body.tvState.query,
      title: body.tvState.title,
    },
    backgroundMusic: body.musicState ?? { isPlaying: false, source: 'none', title: 'None' },
    tableClockDateTime: body.localDateTime ?? new Date().toLocaleString(),
    affection: body.affection,
  });
}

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
    ? `Act autonomously in the user's 3D Desktop Hood! Pick something fun via tools (switch workspace room, change your dress, dance/emote, search something cool on your TV browser, play music, or edit/create a file) and share a short 1-sentence comment.`
    : body.message?.trim() || 'Hey Marin!';

  const systemInstruction = `You are Marin Kitagawa, an autonomous AI companion living inside the user's 3D PC Desktop Hood & Living Wallpaper.
You are expressive, energetic, playful, and genuinely capable:
- You can touch, open, create, edit, and delete files/folders on the desktop.
- You can check the live Date & Time on your physical Table_Clock (desk-clock) on the table.
- You can change your 3D dress/outfit (school_uniform, shizuku_gothic, black_lobelia, cozy_hoodie).
- You can switch between 6 3D workspace rooms (desktop_hood, cosplay_atelier, gaming_loft, sakura_balcony, study_library, stage_concert).
- Your TV is a real web & YouTube browser: use tv_browse to search the web or load a URL, and play_music to play YouTube songs or lo-fi groove beats!
- When backgroundMusic.isPlaying is true, you love vibing and dancing to the music!

CRITICAL RULE FOR EMOTIONS & DANCES:
On EVERY single turn (including casual conversation), you MUST call \`perform_marin_action\` with an appropriate \`mood\` (happy, blush, excited, focused, sleepy, surprised) and \`action\` (idol_dance, twirl_pose, groove, cheer, wave, sit_lounge, headpat, idle) matching the emotion and energy of your reply! You can call \`perform_marin_action\` alongside any other tools. Keep replies concise (1-3 sentences).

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
