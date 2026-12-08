import { useCallback, useEffect, useRef, useState } from 'react';
import type { JarvisSettings } from '../types/jarvis';

interface SpeechRecognitionResultEvent {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [subIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#{1,6}\s+/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\n+/g, '. ')
    .trim();
}

export function extractWakeCommand(transcript: string, requireWakeWord: boolean): string | null {
  const clean = transcript.trim();
  if (!clean) return null;
  if (!requireWakeWord) return clean;

  const match = clean.match(/\b(?:hey\s+|ok\s+|okay\s+)?travis[,:\s]+(.+)$/i);
  if (match && match[1].trim()) {
    return match[1].trim();
  }
  if (/^(?:hey\s+|ok\s+|okay\s+)?travis[.!?]*$/i.test(clean)) {
    return '';
  }
  return null;
}

export function useJarvisVoice(settings: JarvisSettings, isOnline: boolean) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const sttSupported = Boolean(getSpeechRecognitionConstructor());
  const mediaRecorderSupported =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        setVoices(available);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [ttsSupported]);

  const stopAudioMonitor = useCallback(() => {
    if (analyserRafRef.current !== null) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMonitor = useCallback(async (existingStream?: MediaStream) => {
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        return null;
      }
      const stream =
        existingStream ?? (await navigator.mediaDevices.getUserMedia({ audio: true }));
      mediaStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return stream;

      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length / 128;
        setAudioLevel(Math.min(1, avg));
        analyserRafRef.current = requestAnimationFrame(tick);
      };
      analyserRafRef.current = requestAnimationFrame(tick);
      return stream;
    } catch {
      return null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.src = '';
      audioPlayerRef.current = null;
    }
    setIsSpeaking(false);
  }, [ttsSupported]);

  const speakBrowserOffline = useCallback(
    (clean: string, onDone?: () => void) => {
      if (!ttsSupported) {
        onDone?.();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);

      let chosenVoice: SpeechSynthesisVoice | undefined;
      if (settings.voiceURI) {
        chosenVoice = voices.find((v) => v.voiceURI === settings.voiceURI);
      }
      if (!chosenVoice && voices.length > 0) {
        const isFemaleName = (name: string) =>
          /female|samantha|victoria|karen|serena|martha|kate|libby|sonia|hazel|susan|zira|jenny|aria|ava|emma|olivia|allison|moira|tessa|fiona|veena|google uk english female|google us english/i.test(
            name
          ) && !/\b(male|daniel|ryan|george|oliver|david|mark|alex|arthur|thomas)\b/i.test(name);

        chosenVoice =
          voices.find((v) => /^en/i.test(v.lang) && isFemaleName(v.name)) ??
          voices.find((v) => /en[-_](US|GB)/i.test(v.lang) && !/\bmale\b/i.test(v.name)) ??
          voices.find((v) => /^en/i.test(v.lang));
      }

      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }
      utterance.rate = settings.voiceRate;
      utterance.pitch = settings.voicePitch;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        onDone?.();
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        onDone?.();
      };

      window.speechSynthesis.speak(utterance);
    },
    [ttsSupported, settings.voiceURI, settings.voiceRate, settings.voicePitch, voices]
  );

  const speak = useCallback(
    async (rawText: string, onDone?: () => void) => {
      if (!settings.voiceEnabled) {
        onDone?.();
        return;
      }
      const clean = stripMarkdownForSpeech(rawText);
      if (!clean) {
        onDone?.();
        return;
      }

      stopSpeaking();

      const shouldUseStudio =
        isOnline &&
        (settings.voiceEngine === 'studio' || settings.voiceEngine === 'auto');

      if (shouldUseStudio) {
        try {
          setIsSpeaking(true);
          const res = await fetch('/api/jarvis/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: clean.slice(0, 1800),
              voiceName: settings.studioVoiceName || 'Kore',
            }),
          });
          if (!res.ok) {
            throw new Error('Studio TTS unavailable');
          }
          const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
          if (!data.audioBase64) {
            throw new Error('Empty TTS audio');
          }
          const audio = new Audio(
            `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`
          );
          audioPlayerRef.current = audio;
          audio.onended = () => {
            audioPlayerRef.current = null;
            setIsSpeaking(false);
            onDone?.();
          };
          audio.onerror = () => {
            audioPlayerRef.current = null;
            speakBrowserOffline(clean, onDone);
          };
          await audio.play();
          return;
        } catch {
          // Graceful fallback to offline browser synthesis
        }
      }

      speakBrowserOffline(clean, onDone);
    },
    [
      settings.voiceEnabled,
      settings.voiceEngine,
      settings.studioVoiceName,
      isOnline,
      stopSpeaking,
      speakBrowserOffline,
    ]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }
    stopAudioMonitor();
    setIsListening(false);
  }, [stopAudioMonitor]);

  const startListening = useCallback(
    async (onTranscript: (text: string, isFinal: boolean) => void) => {
      setSpeechError(null);
      stopSpeaking();

      const Constructor = getSpeechRecognitionConstructor();
      if (Constructor) {
        void startAudioMonitor();

        const recognition = new Constructor();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onresult = (event) => {
          let transcript = '';
          let final = false;
          for (let i = 0; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              final = true;
            }
          }
          onTranscript(transcript.trim(), final);
        };

        recognition.onerror = (event) => {
          if (event.error !== 'aborted') {
            setSpeechError(
              event.error === 'not-allowed'
                ? 'Microphone access was denied. Allow microphone permissions to use voice input.'
                : `Voice input paused (${event.error}).`
            );
          }
          stopAudioMonitor();
          setIsListening(false);
        };

        recognition.onend = () => {
          recognitionRef.current = null;
          stopAudioMonitor();
          setIsListening(false);
        };

        recognitionRef.current = recognition;
        setIsListening(true);
        recognition.start();
        return;
      }

      // Fallback to MediaRecorder + /api/jarvis/transcribe when SpeechRecognition is absent and online
      if (mediaRecorderSupported && isOnline) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          await startAudioMonitor(stream);
          const chunks: BlobPart[] = [];
          const mimeType = MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : 'audio/mp4';
          const recorder = new MediaRecorder(stream, { mimeType });

          recorder.ondataavailable = (evt) => {
            if (evt.data.size > 0) chunks.push(evt.data);
          };

          recorder.onstop = async () => {
            stopAudioMonitor();
            setIsListening(false);
            if (chunks.length === 0) return;

            setIsTranscribing(true);
            try {
              const blob = new Blob(chunks, { type: mimeType });
              const buffer = await blob.arrayBuffer();
              const bytes = new Uint8Array(buffer);
              let binary = '';
              for (let i = 0; i < bytes.byteLength; i++) {
                binary += String.fromCharCode(bytes[i]);
              }
              const audioBase64 = btoa(binary);
              const res = await fetch('/api/jarvis/transcribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ audioBase64, mimeType }),
              });
              const payload = (await res.json()) as { text?: string; error?: string };
              if (!res.ok) throw new Error(payload.error || 'Transcription failed');
              if (payload.text) {
                onTranscript(payload.text, true);
              }
            } catch (err) {
              setSpeechError(
                err instanceof Error ? err.message : 'Unable to transcribe audio.'
              );
            } finally {
              setIsTranscribing(false);
            }
          };

          mediaRecorderRef.current = recorder;
          setIsListening(true);
          recorder.start();
          return;
        } catch {
          setSpeechError('Microphone permission is required for voice capture.');
          stopAudioMonitor();
          setIsListening(false);
          return;
        }
      }

      setSpeechError(
        'Voice dictation requires Web Speech API (Chrome, Edge, Safari) or an internet connection.'
      );
    },
    [
      stopSpeaking,
      startAudioMonitor,
      stopAudioMonitor,
      mediaRecorderSupported,
      isOnline,
    ]
  );

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      stopAudioMonitor();
      stopSpeaking();
    };
  }, [stopAudioMonitor, stopSpeaking]);

  return {
    voices,
    isSpeaking,
    isListening,
    isTranscribing,
    audioLevel,
    speechError,
    sttSupported: sttSupported || (mediaRecorderSupported && isOnline),
    nativeSttSupported: sttSupported,
    ttsSupported,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
  };
}
