import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { useAudioRecorder, AudioModule, RecordingPresets } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { aiService } from '../../services/aiService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';

const QUICK_VOICE_PROMPTS: Record<'hi' | 'hinglish' | 'en', string[]> = {
  hi: [
    'गेहूं की फसल में पीलापन क्यों आ रहा है?',
    'धान की फसल में कीड़े लग गए हैं, क्या करें?',
    'सरसों में खाद और सिंचाई कब दें?',
  ],
  hinglish: [
    'Gehu ki pattiya peeli pad rahi hain, kya upay karein?',
    'Dhan mein keede lag gaye hain, kaun si dawa daalein?',
    'Drip irrigation aur NPK schedule batayein',
  ],
  en: [
    'Why are my wheat leaves turning yellow?',
    'How to control pests in paddy crop safely?',
    'Best NPK fertilizer and drip irrigation plan for wheat',
  ],
};

function cleanForSpeech(raw: string): string {
  return (raw || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*#_`>|~]/g, ' ')
    .replace(/₹/g, ' Rupees ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const VoiceAssistantScreen: React.FC = () => {
  const [lang, setLang] = useState<'hi' | 'hinglish' | 'en'>('hi');
  const [transcript, setTranscript] = useState('');
  const [answer, setAnswer] = useState('');
  const [providerLabel, setProviderLabel] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recognitionRef = useRef<any>(null);
  const transcriptRef = useRef('');

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // ignore
      }
      Speech.stop();
    };
  }, []);

  const speak = (text: string) => {
    const cleaned = cleanForSpeech(text);
    if (!cleaned) return;
    Speech.stop();
    setSpeaking(true);
    const speechLang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    try {
      Speech.speak(cleaned, {
        language: speechLang,
        rate: 0.96,
        onDone: () => setSpeaking(false),
        onStopped: () => setSpeaking(false),
        onError: () => setSpeaking(false),
      });
    } catch {
      setSpeaking(false);
    }
  };

  const stopSpeech = () => {
    Speech.stop();
    if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const askAI = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) {
      setErrorMessage('Please speak or type a farming question first.');
      return;
    }
    setErrorMessage(null);
    setStatusMessage('Fetching AI Agronomist answer from backend...');
    setLoading(true);
    try {
      const res = await aiService.chat({
        message: trimmed,
        language: lang,
        save_advisory: true,
      });
      setAnswer(res.reply);
      setProviderLabel(
        res.provider_mode === 'groq'
          ? `Live Groq AI (${res.model_name})`
          : 'Backend Agronomic Engine (Demo Fallback)'
      );
      setStatusMessage('Response received — playing voice reply.');
      speak(res.structured_advisory.suggested_treatment || res.reply);
    } catch (err) {
      setErrorMessage(extractApiError(err));
      setStatusMessage(null);
    } finally {
      setLoading(false);
    }
  };

  const handleTapToSpeak = async () => {
    setErrorMessage(null);

    // Web Speech Recognition (Chrome / Edge)
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (listening && recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        setListening(false);
        setStatusMessage('Voice capture stopped.');
        return;
      }

      if (SpeechRec) {
        try {
          stopSpeech();
          const rec = new SpeechRec();
          recognitionRef.current = rec;
          rec.lang = lang === 'en' ? 'en-IN' : 'hi-IN';
          rec.interimResults = true;
          rec.maxAlternatives = 1;
          let finalText = '';

          rec.onstart = () => {
            setListening(true);
            setStatusMessage(
              lang === 'en'
                ? 'Listening (English)... speak your farming question.'
                : 'Sun raha hoon (Hindi/Hinglish)... apna sawal bolein.'
            );
          };

          rec.onresult = (event: any) => {
            let interim = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const seg = event.results[i][0]?.transcript || '';
              if (event.results[i].isFinal) {
                finalText += (finalText ? ' ' : '') + seg;
              } else {
                interim += seg;
              }
            }
            const combined = (finalText || interim).trim();
            if (combined) {
              setTranscript(combined);
              transcriptRef.current = combined;
            }
          };

          rec.onerror = (ev: any) => {
            setListening(false);
            recognitionRef.current = null;
            const code = ev?.error || 'unknown';
            if (code === 'not-allowed' || code === 'service-not-allowed') {
              setErrorMessage('Microphone permission blocked in browser. Allow mic access or use quick prompts below.');
            } else if (code === 'no-speech') {
              setErrorMessage('No speech detected. Speak closer to the microphone or tap a quick prompt below.');
            } else if (code === 'audio-capture') {
              setErrorMessage('No microphone found on this device. You can type or tap a quick prompt below.');
            } else {
              setErrorMessage(`Voice recognition error (${code}). You can type or tap a quick prompt below.`);
            }
            setStatusMessage(null);
          };

          rec.onend = () => {
            setListening(false);
            recognitionRef.current = null;
            const textToAsk = (finalText || transcriptRef.current).trim();
            if (textToAsk && finalText.trim()) {
              askAI(textToAsk);
            }
          };

          rec.start();
          return;
        } catch (err: any) {
          setListening(false);
          setErrorMessage(err?.message || 'Could not start browser speech recognition.');
        }
      }
    }

    // Native / Fallback audio recording -> Server Whisper transcription (/api/ai/transcribe)
    if (listening) {
      setListening(false);
      try {
        await recorder.stop();
        const uri = recorder.uri;
        if (uri) {
          setStatusMessage('Transcribing recorded audio on server...');
          const stt = await aiService.transcribeAudio({ audioUri: uri, language: lang });
          if (stt.text) {
            setTranscript(stt.text);
            await askAI(stt.text);
            return;
          }
          if (stt.notice) {
            setErrorMessage(stt.notice);
          }
        }
      } catch (err) {
        setErrorMessage(extractApiError(err));
      }
      if (transcriptRef.current.trim()) {
        await askAI(transcriptRef.current);
      } else {
        setStatusMessage('Type your question or tap a quick voice prompt below.');
      }
      return;
    }

    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setErrorMessage('Microphone permission denied. Allow mic access or type/tap a quick prompt below.');
        return;
      }
      await recorder.prepareToRecordAsync();
      recorder.record();
      setListening(true);
      setStatusMessage('Recording audio... tap the mic again when finished.');
    } catch {
      setErrorMessage(
        'Live voice-to-text requires Chrome/Edge Web Speech API or native mic + GROQ_API_KEY. Type or tap a prompt below to hear spoken AI replies.'
      );
    }
  };

  return (
    <View style={styles.root}>
      <CustomHeader title="Voice AI Assistant" subtitle="Live Hindi, Hinglish & English Voice Agronomist" dark />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.langRow}>
          {([
            ['hi', 'हिंदी'],
            ['hinglish', 'Hinglish'],
            ['en', 'English'],
          ] as const).map(([code, label]) => (
            <TouchableOpacity
              key={code}
              onPress={() => setLang(code)}
              style={[styles.langPill, lang === code && styles.langPillActive]}
            >
              <Text style={[styles.langText, lang === code && styles.langTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.micWrap}>
          <TouchableOpacity
            onPress={handleTapToSpeak}
            style={[styles.micCircle, listening && styles.micListening]}
            activeOpacity={0.85}
          >
            <Ionicons name={listening ? 'mic' : 'mic-outline'} size={52} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.micLabel}>
            {listening ? 'Listening... Tap to Stop' : 'Tap to Speak'}
          </Text>
          {statusMessage ? <Text style={styles.statusText}>{statusMessage}</Text> : null}
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color="#FECACA" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {QUICK_VOICE_PROMPTS[lang].map((prompt) => (
            <TouchableOpacity
              key={prompt}
              onPress={() => {
                setTranscript(prompt);
                askAI(prompt);
              }}
              style={styles.quickChip}
            >
              <Ionicons name="volume-high-outline" size={14} color="#FDE68A" />
              <Text style={styles.quickChipText}>{prompt}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.card}>
          <CustomInput
            label="Voice Transcript / Query"
            value={transcript}
            onChangeText={setTranscript}
            placeholder="गेहूं की फसल में पीलापन क्यों आ रहा है?"
          />
          <CustomButton title="Ask Voice Agronomist" onPress={() => askAI(transcript)} loading={loading} />
        </View>

        {answer ? (
          <View style={styles.answerCard}>
            <View style={styles.answerHead}>
              <Text style={styles.answerTitle}>AI Agronomist Answer</Text>
              {providerLabel ? <Text style={styles.providerTag}>{providerLabel}</Text> : null}
            </View>
            <Text style={styles.answerBody}>{answer}</Text>
            <View style={styles.ttsRow}>
              <CustomButton
                title="🔊 Repeat Answer"
                variant="secondary"
                onPress={() => speak(answer)}
                style={{ flex: 1 }}
              />
              <CustomButton
                title={speaking ? '🔇 Stop Speaking' : '🔇 Stop'}
                variant="danger"
                onPress={stopSpeech}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.navyBg },
  scroll: { padding: 16, paddingBottom: 40 },
  langRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 18 },
  langPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: COLORS.aiCardBg },
  langPillActive: { backgroundColor: COLORS.accent },
  langText: { color: '#CBD5E1', fontWeight: '700' },
  langTextActive: { color: COLORS.primary },
  micWrap: { alignItems: 'center', marginVertical: 10 },
  micCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: COLORS.accent,
  },
  micListening: { backgroundColor: COLORS.danger, borderColor: '#FCA5A5' },
  micLabel: { color: '#D1FAE5', fontSize: 15, fontWeight: '700', marginTop: 12 },
  statusText: { color: '#93C5FD', fontSize: 12, fontWeight: '600', marginTop: 6, textAlign: 'center' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(185, 28, 28, 0.35)',
    borderWidth: 1,
    borderColor: '#F87171',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 10,
  },
  errorText: { color: '#FECACA', fontSize: 12, flex: 1 },
  chipRow: { gap: 8, paddingVertical: 10 },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.aiCardBg,
    borderWidth: 1,
    borderColor: '#1E4E45',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  quickChipText: { color: '#ECFDF5', fontSize: 12, fontWeight: '600' },
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 14, marginTop: 8 },
  answerCard: { backgroundColor: COLORS.aiCardBg, borderRadius: 16, padding: 16, marginTop: 14, borderWidth: 1, borderColor: '#115E59' },
  answerHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  answerTitle: { color: '#34D399', fontSize: 15, fontWeight: '800' },
  providerTag: { color: '#A7F3D0', fontSize: 11, fontWeight: '700' },
  answerBody: { color: COLORS.white, fontSize: 14, lineHeight: 21 },
  ttsRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
});
