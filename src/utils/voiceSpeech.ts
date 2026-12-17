// Web Speech API wrapper for hands-free voice recognition & optional Marin TTS readback

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isVoiceRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isVoiceSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export class MarinVoiceRecognizer {
  private recognition: SpeechRecognitionInstance | null = null;
  private listening = false;

  public get isListening(): boolean {
    return this.listening;
  }

  public start(callbacks: {
    onStart?: () => void;
    onInterim: (text: string) => void;
    onFinal: (text: string) => void;
    onError: (message: string) => void;
    onEnd: () => void;
  }) {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError(
        'Web Speech API is not supported in this browser. Try Chrome, Edge, or Safari.'
      );
      return;
    }

    this.stop();

    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      this.listening = true;
      callbacks.onStart?.();
    };

    rec.onresult = (event) => {
      let interim = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const part = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalText += part;
        } else {
          interim += part;
        }
      }
      if (interim.trim()) {
        callbacks.onInterim(interim.trim());
      }
      if (finalText.trim()) {
        callbacks.onFinal(finalText.trim());
      }
    };

    rec.onerror = (event) => {
      this.listening = false;
      const code = event.error;
      if (code === 'no-speech') {
        callbacks.onError('No speech detected — tap the mic and speak clearly.');
      } else if (code === 'not-allowed' || code === 'service-not-allowed') {
        callbacks.onError('Microphone permission denied. Allow mic access in browser settings.');
      } else if (code === 'aborted') {
        // intentional stop
      } else {
        callbacks.onError(`Voice recognition error: ${code}`);
      }
    };

    rec.onend = () => {
      this.listening = false;
      this.recognition = null;
      callbacks.onEnd();
    };

    this.recognition = rec;
    try {
      rec.start();
    } catch (err) {
      this.listening = false;
      this.recognition = null;
      callbacks.onError(
        err instanceof Error ? err.message : 'Unable to start microphone.'
      );
    }
  }

  public stop() {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    this.listening = false;
  }
}

export function speakMarinVoice(text: string, muted: boolean) {
  if (muted || !isVoiceSynthesisSupported()) return;
  const clean = text.replace(/[*_`~#]/g, '').trim();
  if (!clean) return;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = 1.06;
    utter.pitch = 1.18;
    const voices = synth.getVoices();
    const preferred =
      voices.find(
        (v) =>
          v.lang.startsWith('en') &&
          /female|samantha|victoria|karen|zira|aria|jenny|natural|google us english/i.test(
            v.name
          )
      ) ?? voices.find((v) => v.lang.startsWith('en'));
    if (preferred) {
      utter.voice = preferred;
    }
    synth.speak(utter);
  } catch {
    // ignore speech synthesis restrictions
  }
}

export function stopMarinVoice() {
  if (!isVoiceSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
