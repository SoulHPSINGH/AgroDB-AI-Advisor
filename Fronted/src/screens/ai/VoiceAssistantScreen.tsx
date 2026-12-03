import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Alert, Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { useAudioRecorder, AudioModule, RecordingPresets } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { aiService } from '../../services/aiService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';

export const VoiceAssistantScreen: React.FC = () => {
  const [lang, setLang] = useState<'hi' | 'hinglish' | 'en'>('hi');
  const [transcript, setTranscript] = useState('');
  const [answer, setAnswer] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const speak = (text: string) => {
    Speech.stop();
    setSpeaking(true);
    Speech.speak(text.replace(/\*\*/g, ''), {
      language: lang === 'hi' ? 'hi-IN' : 'en-IN',
      rate: 0.95,
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const askAI = async (queryText: string) => {
    if (!queryText.trim()) return;
    setLoading(true);
    try {
      const res = await aiService.chat({
        message: queryText.trim(),
        language: lang,
        save_advisory: true,
      });
      setAnswer(res.reply);
      speak(res.structured_advisory.suggested_treatment || res.reply);
    } catch (err) {
      Alert.alert('AI Error', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleTapToSpeak = async () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
        setListening(true);
        rec.onresult = (event: any) => {
          const text = event.results[0][0].transcript;
          setTranscript(text);
          setListening(false);
          askAI(text);
        };
        rec.onerror = () => setListening(false);
        rec.onend = () => setListening(false);
        rec.start();
        return;
      }
    }

    if (listening) {
      try {
        await recorder.stop();
      } catch {
        // ignore
      }
      setListening(false);
      if (transcript.trim()) {
        askAI(transcript);
      } else {
        Alert.alert(
          'Voice Captured',
          'Offline speech-to-text transcription requires a native STT engine; type or tap a spoken prompt below to hear the AI reply aloud.'
        );
      }
      return;
    }

    const perm = await AudioModule.requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Microphone Permission', 'Microphone access is needed for voice capture.');
      return;
    }
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
      setListening(true);
    } catch {
      Alert.alert('Voice Input', 'Type or pick a quick voice query below to hear the spoken AI answer.');
    }
  };

  return (
    <View style={styles.root}>
      <CustomHeader title="Voice AI Assistant" subtitle="Tap to Speak • Hindi & English TTS" dark />
      <ScrollView contentContainerStyle={styles.scroll}>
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
            {listening ? 'Listening... Tap to stop' : 'Tap to Speak'}
          </Text>
        </View>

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
            <Text style={styles.answerTitle}>AI Agronomist Answer</Text>
            <Text style={styles.answerBody}>{answer}</Text>
            <View style={styles.ttsRow}>
              <CustomButton
                title="Repeat Answer"
                variant="secondary"
                onPress={() => speak(answer)}
                style={{ flex: 1 }}
              />
              <CustomButton
                title={speaking ? 'Stop Speaking' : 'Stop'}
                variant="danger"
                onPress={() => { Speech.stop(); setSpeaking(false); }}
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
  langRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 20 },
  langPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: COLORS.aiCardBg },
  langPillActive: { backgroundColor: COLORS.accent },
  langText: { color: '#CBD5E1', fontWeight: '700' },
  langTextActive: { color: COLORS.primary },
  micWrap: { alignItems: 'center', marginVertical: 14 },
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
  card: { backgroundColor: COLORS.white, borderRadius: 16, padding: 14, marginTop: 12 },
  answerCard: { backgroundColor: COLORS.aiCardBg, borderRadius: 16, padding: 16, marginTop: 14, borderWidth: 1, borderColor: '#115E59' },
  answerTitle: { color: '#34D399', fontSize: 15, fontWeight: '800', marginBottom: 8 },
  answerBody: { color: COLORS.white, fontSize: 14, lineHeight: 21 },
  ttsRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
});
