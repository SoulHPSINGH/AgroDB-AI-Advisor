import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  Image,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import * as Speech from 'expo-speech';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { useAppStore } from '../../store/appStore';
import { aiService, AIChatResponse } from '../../services/aiService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { VoiceButton } from '../../components/common/VoiceButton';

interface ChatBubble {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUri?: string;
  response?: AIChatResponse;
}

const SAMPLE_PROMPTS = [
  'गेहूं की फसल में पीलापन क्यों आ रहा है?',
  'Which fertilizer is best for wheat?',
  'मेरी सरसों की फसल में कीड़े लग गए हैं।',
  'How much water is required for 2 hectares of wheat?',
  'गेहूं की पैदावार कैसे बढ़ाएं?',
];

export const CropDoctorScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const { autoVoiceReply, setAutoVoiceReply } = useAppStore();
  const [aiLang, setAiLang] = useState<'hi' | 'hinglish' | 'en'>('hi');
  const [input, setInput] = useState(route?.params?.initialPrompt || '');
  const [cropName, setCropName] = useState(route?.params?.cropName || '');
  const [selectedImage, setSelectedImage] = useState<{ uri: string; mimeType?: string } | null>(null);
  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [sending, setSending] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [inlineListening, setInlineListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recRef = useRef<any>(null);

  useEffect(() => {
    if (route?.params?.initialPrompt) setInput(route.params.initialPrompt);
    if (route?.params?.cropName) setCropName(route.params.cropName);
  }, [route?.params?.initialPrompt, route?.params?.cropName]);

  const speakText = (text: string, lang: 'hi' | 'hinglish' | 'en') => {
    Speech.stop();
    setSpeaking(true);
    const clean = text.replace(/[*#_`>|~]/g, ' ').replace(/₹/g, ' Rupees ').replace(/\s+/g, ' ').trim();
    Speech.speak(clean, {
      language: lang === 'hi' ? 'hi-IN' : 'en-IN',
      rate: 0.95,
      onDone: () => setSpeaking(false),
      onStopped: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const handleInlineVoice = () => {
    setVoiceError(null);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        if (inlineListening && recRef.current) {
          try { recRef.current.stop(); } catch {}
          setInlineListening(false);
          return;
        }
        const rec = new SpeechRec();
        recRef.current = rec;
        rec.lang = aiLang === 'en' ? 'en-IN' : 'hi-IN';
        rec.interimResults = true;
        let finalText = '';
        setInlineListening(true);
        rec.onresult = (ev: any) => {
          let interim = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const t = ev.results[i][0]?.transcript || '';
            if (ev.results[i].isFinal) finalText += (finalText ? ' ' : '') + t;
            else interim += t;
          }
          setInput((finalText || interim).trim());
        };
        rec.onerror = (ev: any) => {
          setInlineListening(false);
          setVoiceError(`Mic error (${ev?.error || 'blocked'}) — open Voice Assistant or type below.`);
        };
        rec.onend = () => {
          setInlineListening(false);
          if (finalText.trim()) sendMessage(finalText.trim());
        };
        rec.start();
        return;
      }
    }
    navigation.navigate('VoiceAssistant');
  };

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission', 'Media library permission is required to attach crop photos.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!res.canceled && res.assets.length > 0) {
      setSelectedImage({ uri: res.assets[0].uri, mimeType: res.assets[0].mimeType || 'image/jpeg' });
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text && !selectedImage) return;
    const msgText = text || 'Please inspect the attached crop photo.';

    const userBubble: ChatBubble = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: msgText,
      imageUri: selectedImage?.uri,
    };
    setMessages((prev) => [...prev, userBubble]);
    if (!overrideText) setInput('');
    const imgToSend = selectedImage;
    setSelectedImage(null);
    setSending(true);

    try {
      let res: AIChatResponse;
      if (imgToSend) {
        res = await aiService.diagnoseWithImage({
          message: msgText,
          language: aiLang,
          crop_name: cropName || undefined,
          farmer_id: route?.params?.farmerId,
          imageUri: imgToSend.uri,
          imageMimeType: imgToSend.mimeType,
        });
      } else {
        res = await aiService.chat({
          message: msgText,
          language: aiLang,
          crop_name: cropName || undefined,
          farmer_id: route?.params?.farmerId,
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.text })),
          save_advisory: true,
        });
      }

      const aiBubble: ChatBubble = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        response: res,
      };
      setMessages((prev) => [...prev, aiBubble]);
      if (autoVoiceReply) {
        speakText(res.structured_advisory.suggested_treatment || res.reply, aiLang);
      }
    } catch (err) {
      Alert.alert('AI Doctor Error', extractApiError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.root}>
      <CustomHeader
        title="Groq AI Smart Agronomist"
        subtitle="Voice Crop Doctor & Plant Advisor"
        dark
        showBack={navigation.canGoBack()}
        rightElement={
          <TouchableOpacity onPress={() => navigation.navigate('VoiceAssistant')} style={styles.voiceTopBtn}>
            <Ionicons name="mic" size={16} color={COLORS.white} />
          </TouchableOpacity>
        }
      />

      <View style={styles.toolbar}>
        <View style={styles.langRow}>
          {([
            ['hi', 'हिंदी'],
            ['hinglish', 'Hinglish'],
            ['en', 'English'],
          ] as const).map(([code, label]) => (
            <TouchableOpacity
              key={code}
              onPress={() => setAiLang(code)}
              style={[styles.langPill, aiLang === code && styles.langPillActive]}
            >
              <Text style={[styles.langText, aiLang === code && styles.langTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.autoRow}>
          <Text style={styles.autoText}>Voice</Text>
          <Switch value={autoVoiceReply} onValueChange={setAutoVoiceReply} trackColor={{ true: COLORS.accent }} />
          {speaking ? (
            <TouchableOpacity onPress={() => { Speech.stop(); setSpeaking(false); }} style={styles.stopBtn}>
              <Ionicons name="stop-circle" size={20} color="#FCA5A5" />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity onPress={() => { Speech.stop(); setMessages([]); }} style={styles.clearBtn}>
            <Ionicons name="trash-outline" size={16} color="#94A3B8" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.chatArea} contentContainerStyle={{ padding: 14, paddingBottom: 20 }}>
        <View style={styles.promptsWrap}>
          <Text style={styles.promptHeader}>Tap a sample question or ask your own:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {SAMPLE_PROMPTS.map((p) => (
              <TouchableOpacity key={p} onPress={() => sendMessage(p)} style={styles.promptChip}>
                <Text style={styles.promptChipText}>{p}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {messages.map((m) => (
          <View
            key={m.id}
            style={[styles.bubble, m.role === 'user' ? styles.userBubble : styles.aiBubble]}
          >
            {m.imageUri ? <Image source={{ uri: m.imageUri }} style={styles.attachedImg} /> : null}
            <Text style={styles.bubbleText}>{m.text}</Text>

            {m.response ? (
              <View style={styles.metaBar}>
                <Text style={styles.modeTag}>
                  {m.response.provider_mode === 'groq' ? `Groq AI (${m.response.model_name})` : 'Demo Fallback Mode'}
                </Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity onPress={() => speakText(m.text, aiLang)}>
                    <Text style={styles.actionLink}>🔊 Listen</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      navigation.navigate('AIAdvisoryReport', {
                        advisory: {
                          advisory_id: m.response?.saved_advisory_id || 0,
                          language: aiLang,
                          query_text: messages[messages.indexOf(m) - 1]?.text || 'Crop Query',
                          ...m.response?.structured_advisory,
                          raw_response: m.text,
                          provider_mode: m.response?.provider_mode || 'demo_fallback',
                          crop_name: cropName || 'General',
                          created_at: new Date().toISOString(),
                        },
                      })
                    }
                  >
                    <Text style={styles.actionLink}>📄 Advisory Report</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {m.response?.configuration_notice ? (
              <Text style={styles.configNotice}>{m.response.configuration_notice}</Text>
            ) : null}
          </View>
        ))}

        {sending ? (
          <View style={[styles.bubble, styles.aiBubble]}>
            <ActivityIndicator color={COLORS.accent} />
            <Text style={styles.thinking}>Analyzing crop query...</Text>
          </View>
        ) : null}
      </ScrollView>

      {selectedImage ? (
        <View style={styles.previewBar}>
          <Image source={{ uri: selectedImage.uri }} style={styles.thumb} />
          <Text style={styles.previewText}>Crop photo attached</Text>
          <TouchableOpacity onPress={() => setSelectedImage(null)}>
            <Ionicons name="close-circle" size={20} color="#FCA5A5" />
          </TouchableOpacity>
        </View>
      ) : null}

      {voiceError ? (
        <View style={{ backgroundColor: '#7F1D1D', paddingHorizontal: 14, paddingVertical: 6 }}>
          <Text style={{ color: '#FECACA', fontSize: 12 }}>{voiceError}</Text>
        </View>
      ) : null}

      <View style={styles.composer}>
        <TouchableOpacity onPress={pickImage} style={styles.iconBtn}>
          <Ionicons name="camera-outline" size={22} color="#A7F3D0" />
        </TouchableOpacity>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask in Hindi, Hinglish, or English..."
          placeholderTextColor="#94A3B8"
          style={styles.textInput}
          multiline
        />
        <VoiceButton
          listening={inlineListening}
          onPress={handleInlineVoice}
        />
        <TouchableOpacity onPress={() => sendMessage()} style={styles.sendBtn} disabled={sending}>
          <Ionicons name="send" size={18} color={COLORS.white} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.navyBg },
  voiceTopBtn: { backgroundColor: COLORS.secondary, padding: 8, borderRadius: 18 },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.aiDarkBg,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#134E4A',
  },
  langRow: { flexDirection: 'row', gap: 6 },
  langPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: '#0F2922' },
  langPillActive: { backgroundColor: COLORS.accent },
  langText: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  langTextActive: { color: COLORS.primary },
  autoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  autoText: { color: '#D1FAE5', fontSize: 11, fontWeight: '600' },
  stopBtn: { padding: 2 },
  clearBtn: { padding: 4 },
  chatArea: { flex: 1 },
  promptsWrap: { marginBottom: 14 },
  promptHeader: { color: '#94A3B8', fontSize: 12, marginBottom: 8 },
  promptChip: {
    backgroundColor: COLORS.aiCardBg,
    borderWidth: 1,
    borderColor: '#115E59',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  promptChipText: { color: '#E2E8F0', fontSize: 12 },
  bubble: { borderRadius: 14, padding: 13, marginBottom: 10, maxWidth: '94%' },
  userBubble: { alignSelf: 'flex-end', backgroundColor: COLORS.secondary },
  aiBubble: { alignSelf: 'flex-start', backgroundColor: COLORS.aiCardBg, borderWidth: 1, borderColor: '#134E4A' },
  bubbleText: { color: COLORS.white, fontSize: 14, lineHeight: 21 },
  attachedImg: { width: 180, height: 130, borderRadius: 10, marginBottom: 8 },
  metaBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    flexWrap: 'wrap',
    gap: 8,
  },
  modeTag: { color: '#34D399', fontSize: 11, fontWeight: '700' },
  actionLink: { color: '#A7F3D0', fontSize: 12, fontWeight: '700' },
  configNotice: { color: '#FCD34D', fontSize: 11, marginTop: 6 },
  thinking: { color: '#A7F3D0', fontSize: 12, marginTop: 6 },
  previewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.aiDarkBg,
    padding: 8,
    gap: 10,
  },
  thumb: { width: 38, height: 38, borderRadius: 6 },
  previewText: { flex: 1, color: '#D1FAE5', fontSize: 12 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    backgroundColor: COLORS.aiDarkBg,
    borderTopWidth: 1,
    borderTopColor: '#134E4A',
  },
  iconBtn: { padding: 8 },
  textInput: {
    flex: 1,
    backgroundColor: '#1E293B',
    color: COLORS.white,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxHeight: 90,
    fontSize: 14,
  },
  sendBtn: {
    backgroundColor: COLORS.accent,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
