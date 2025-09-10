import StickerMessage from '@/components/StickerMessage';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '@react-navigation/native';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AudioPlayer, { AudioProvider } from '../../components/AudioPlayer';
import DocumentMessage from '../../components/DocumentMessage';
import ImageMessage from '../../components/ImageMessage';
import VideoMessage from '../../components/VideoMessage';
import { db } from '../../lib/db';
import { useWebSocket } from '../../lib/useWebSocket';

interface Message {
  id: string;
  message: any;
  messageTimestamp: number;
  pushName: string;
  participant?: string;
  key?: {
    id: string;
    fromMe: boolean;
  };
  status?: string;
  mediaBase64?: string;
  transcription?: string;
  reactionEmoji?: string;
  messageType?: string;
}

export default function ChatScreen() {
  const { id: remoteJid, name: nome, instanceId: instanceIdParam } = useLocalSearchParams();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatName, setChatName] = useState('');
  const [chatAvatar, setChatAvatar] = useState('');
  const flatListRef = useRef<FlatList>(null);
  const router = useRouter();
  const [wsConnected, setWsConnected] = useState(false);
  const [loading_chat, setLoading_chat] = useState(false);
  const [chatbot, setChatbot] = useState(false);
  const [scrollToBottom, setScrollToBottom] = useState(false);
  const { colors } = useTheme();
  const key_google = 'AIzaSyD8AUUxeuO9Df465lJmy0oBvvg7rRtlenA';
  const { isConnected, subscribeToChat, unsubscribeFromChat, onMessage } = useWebSocket('ws://gerencia-whatts.neurelix.com.br');
  const inputRef = useRef<TextInput>(null);
  const [instanceId, setInstanceId] = useState('');
  const [kbHeight, setKbHeight] = useState(0);
  const insets = useSafeAreaInsets();
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [page, setPage] = useState(1);
  const [instance, setInstance] = useState<any>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const [googleChatbot, setGoogleChatbot] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const ADK_SERVER_URL = 'http://localhost:8080/api';
  const APP_NAME = 'multi_tool_agent';
  const USER_ID = 'jesuseateu';
  const ELEVEN_API_KEY = 'sk_6ff0f4d49f4b6fa2455e748531ad058a384b56c2f333efda';
  const ELEVEN_VOICES_URL = 'https://api.elevenlabs.io/v1/voices';
  const ELEVEN_TTS_URL = (voiceId: string) => `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`;
  const [elevenVoiceId, setElevenVoiceId] = useState<string | null>(null);

  // Animação de pulso durante gravação
  useEffect(() => {
    if (isRecording) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRecording]);
    // Efeito para monitorar conexão WebSocket
  useEffect(() => {
    setWsConnected(isConnected);
    console.log('Status WebSocket:', isConnected ? 'Conectado' : 'Desconectado');
  }, [isConnected]);

  // listener teclado
  useEffect(() => {
    const showSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      setKbHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      setKbHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);
  const getOrCreateSessionId = async (): Promise<string | null> => {
    if (currentSessionId) {
      console.log("DEBUG: Reutilizando ID de sessão existente.");
      return currentSessionId;
    }

    console.log("DEBUG: Tentando criar nova sessão...");
    const createSessionUrl = `${ADK_SERVER_URL}/apps/${APP_NAME}/users/${USER_ID}/sessions`;
    const headers = {"Content-Type": "application/json"};
    
    try {
      // Uma simples requisição POST para este endpoint cria uma sessão e retorna seu ID
      const response = await fetch(createSessionUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({})
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const sessionData = await response.json();
      setCurrentSessionId(sessionData.id);
      console.log(`DEBUG: Nova sessão criada: ${sessionData.id}`);
      return sessionData.id;
    } catch (error) {
      console.log(`DEBUG: Erro ao criar sessão: ${error}`);
      return null;
    }
  };

  // Efeito para carregar chat e se inscrever no WebSocket
  useEffect(() => {
    const setupChat = async () => {
      try {
        //setLoading(true);
        console.log('Carregando chat:', remoteJid);
        setChatName(nome as string || 'Nome do contato');
        console.log('instanceIdParam', instanceIdParam);
        console.log('remoteJid', remoteJid);

        const [chatData, messagesData] = await Promise.all([
          db.getConversation(remoteJid as string),
          db.getMessages(remoteJid as string, 1, 50, instanceIdParam as string) // Carrega apenas 50 mensagens inicialmente
        ]);
        console.log('Chat carregado:', {
          name: chatData.name,
          messagesCount: messagesData.length
        });
        setChatAvatar(chatData.avatar);
        console.log('Messages data:', messagesData.length);
        for (const message of messagesData) {
          if (message.message?.reactionMessage) {
            //console.log('Reaction message:', message.message.reactionMessage);
            const { key, text } = message.message.reactionMessage;
            messagesData.forEach((m: Message) => {
              if (m.key?.id === key.id) {
                m.reactionEmoji = (m.reactionEmoji || '') + text;
              }
            });
          }
        }
        setMessages(messagesData);
        // Se retornou 50 ou mais mensagens, provavelmente há mais
        setHasMoreMessages(messagesData.length >= 50);
        console.log('Mensagens iniciais carregadas:', messagesData.length);
        console.log('Há mais mensagens inicialmente:', messagesData.length >= 50);
        const stored = await AsyncStorage.getItem('@selectedInstance');
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            setInstance(parsed);
            // Usa id ou instanceId dependendo do objeto
            const id = parsed.name || parsed.id || parsed.instanceId || parsed.token || '';
            setInstanceId(id);
          } catch (e) {
            console.warn('Erro ao parsear instância salva:', e);
          }
        }
        // Se inscrever no WebSocket após carregar o chat
        if (isConnected && remoteJid) {
          //console.log('Inscrito no chat:', remoteJid);
          subscribeToChat(remoteJid as string);
        }
      } catch (error) {
        console.error('Error loading chat:', error);
      } finally {
        setLoading(false);
      }
    };

    setupChat();

    // Cancelar inscrição quando o componente desmontar
    return () => {
      if (remoteJid) {
        console.log('Cancelando inscrição do chat:', remoteJid);
        unsubscribeFromChat(remoteJid as string);
      }
    };
  }, [remoteJid, isConnected]);


  const ensureElevenVoiceId = async (name: string = 'Jessica'): Promise<string | null> => {
    try {
      if (elevenVoiceId) return elevenVoiceId;
      const res = await fetch(ELEVEN_VOICES_URL, {
        method: 'GET',
        headers: {
          'xi-api-key': ELEVEN_API_KEY
        }
      });
      if (!res.ok) {
        console.warn('Falha ao obter vozes ElevenLabs:', res.status);
        return null;
      }
      const data = await res.json();
      const voices = data?.voices || [];
      const voice = voices.find((v: any) => (v.name || '').toLowerCase() === name.toLowerCase());
      if (!voice) {
        console.warn(`Voz '${name}' não encontrada no ElevenLabs.`);
        return null;
      }
      setElevenVoiceId(voice.voice_id);
      return voice.voice_id;
    } catch (e) {
      console.warn('Exceção ao obter voice_id do ElevenLabs:', e);
      return null;
    }
  };

  const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize);
      // @ts-ignore
      binary += String.fromCharCode.apply(null, Array.from(chunk));
    }
    // @ts-ignore
    if (typeof btoa === 'function') {
      // @ts-ignore
      return btoa(binary);
    }
    // @ts-ignore
    if (globalThis.Buffer) {
      // @ts-ignore
      return globalThis.Buffer.from(binary, 'binary').toString('base64');
    }
    return '';
  };

  const synthesizeElevenLabsBase64 = async (text: string, voiceName: string = 'Jessica'): Promise<string | null> => {
    try {
      const voiceId = await ensureElevenVoiceId(voiceName);
      if (!voiceId) return null;
      const payload = {
        text,
        voice_settings: {
          stability: 0.45,
          similarity_boost: 0.8,
          style: 0.2,
          use_speaker_boost: true
        }
      };
      const res = await fetch(ELEVEN_TTS_URL(voiceId), {
        method: 'POST',
        headers: {
          'accept': 'audio/mpeg',
          'xi-api-key': ELEVEN_API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const errText = await res.text();
        console.warn('Falha no TTS ElevenLabs:', res.status, errText);
        return null;
      }
      const buffer = await res.arrayBuffer();
      const base64 = arrayBufferToBase64(buffer);
      return base64 || null;
    } catch (e) {
      console.warn('Exceção no TTS ElevenLabs:', e);
      return null;
    }
  };

  // Configurar handler para novas mensagens
  useEffect(() => {
    onMessage('new_message', async (message) => {
      console.log('Nova mensagem recebida via WebSocket:', {
        id: message.id,
        type: message.messageType,
        hasMedia: Boolean(message.mediaBase64),
        hasTranscription: Boolean(message.transcription)
      });
      console.log('Menssagem:\n\n\n\n\n\n\n', message.message);
      setMessages(prevMessages => {
        // Caso seja uma reação, atualiza apenas a mensagem alvo
        if (message.message?.reactionMessage) {
          //console.log('Reaction message:', message.message.reactionMessage);
          const { key, text } = message.message.reactionMessage;
          return prevMessages.map(m => {
            if (m.key?.id === key.id) {
              m.reactionEmoji = (m.reactionEmoji || '') + text;
            }
            return m;
          });
        }
        // Verifica se a mensagem já existe
        const exists = prevMessages.some(m => m.id === message.id);
        if (exists) {
          // Atualiza a mensagem existente
          const updatedMessages = prevMessages.map(m => 
            m.id === message.id ? { ...m, ...message } : m
          );
          console.log('Mensagem atualizada:', message.id);
          console.log('Mensagem atualizada:', message);
          return updatedMessages;
        } else {
          // Adiciona a nova mensagem
          console.log('Nova mensagem adicionada:', message.id);
          console.log('Nova mensagem adicionada:', message);
          const newMessages = [message, ...prevMessages];
          setScrollToBottom(true);
          return newMessages;
        }
      });

      // Processa o chatbot se necessário
      if (chatbot) {
        if (!message.message?.conversation && !message.message?.extendedTextMessage?.text && !message.transcription) return;
        try {
          // Pega as últimas 10 mensagens para o contexto
          const recentMessages = messages.slice(0, 20).reverse();
          const historico = recentMessages.map(m => {
            const autor = m.key?.fromMe ? 'Eu' : (nome as string);
            const conteudo = m.message?.conversation || m.message?.extendedTextMessage?.text || m.transcription;
            return `${autor}: ${conteudo}`;
          }).join('\n');

          // Última mensagem recebida (a que deve ser respondida)
          const ultimaMensagem = message.message?.conversation || message.message?.extendedTextMessage?.text || message.transcription;

          console.log('Histórico:', historico);
          // Formata o histórico de mensagens
          
          if (message.key?.fromMe) return;

          const payload = {
            "contents": [
              {
                "parts": [
                  {
                    "text": `Você é uma IA assistente dentro de um chat. \n\n[HISTÓRICO RESUMIDO]\n${historico}\n[/HISTÓRICO]\n\n[ÚLTIMA_MENSAGEM]\n${nome}: ${ultimaMensagem}\n[/ÚLTIMA_MENSAGEM]\n\nResponda APENAS essa última mensagem, como se a conversa estivesse em andamento. \n• Seja claro e objetivo. \n• Use tom natural e informal, sem excesso de formalidade.\n• Não use muitos emojis.`
                  }
                ]
              }
            ]
          };
          console.log('Payload:', payload);
          const resposta_ia = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key_google}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload)
          });

          const data_resposta = await resposta_ia.json();
          console.log('Resposta da IA:', data_resposta);

          if (data_resposta.candidates?.[0]?.content?.parts?.[0]?.text) {
            const resposta_texto = data_resposta.candidates[0].content.parts[0].text;
            const resposta_com_aviso = `Resposta gerada por uma IA:\n\n${resposta_texto}`;
            const ultimaFoiAudio = Boolean(message.message?.audioMessage);
            // Envia a resposta do chatbot
            console.log('instanceId:', instanceId, 'ultimaFoiAudio:', ultimaFoiAudio);
            if (ultimaFoiAudio) {
              // TTS e enviar como áudio (ElevenLabs, voz "Jessica")
              const ttsBase64 = await synthesizeElevenLabsBase64(resposta_texto, 'Jessica');
              if (ttsBase64 && instance?.name) {
                const numero = remoteJid?.toString().split('@')[0].toLowerCase();
                await fetch(`http://whts.neurelix.com.br/message/sendWhatsAppAudio/${instance.name}`, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'apikey': 'jesuseateu'
                  },
                  body: JSON.stringify({
                    number: numero,
                    audio: ttsBase64
                  })
                });
              } else {
                // Fallback para texto
                await fetch(`http://whts.neurelix.com.br/message/sendText/${instanceId}`, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'apikey': 'jesuseateu'
                  },
                  body: JSON.stringify({
                    number: remoteJid,
                    text: resposta_com_aviso
                  })
                });
              }
            } else {
              await fetch(`http://whts.neurelix.com.br/message/sendText/${instanceId}`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'apikey': 'jesuseateu'
                },
                body: JSON.stringify({
                  number: remoteJid,
                  text: resposta_com_aviso
                })
              });
            }
          }
        } catch (error) {
          console.error('Erro ao processar resposta do chatbot:', error);
        }
      }
      if (googleChatbot) {
        if (!message.message?.conversation && !message.message?.extendedTextMessage?.text && !message.transcription) return;
        try {
          
          const ultimaMensagem = message.message?.conversation || message.message?.extendedTextMessage?.text || message.transcription;
          
          console.log('Ultima mensagem:', ultimaMensagem);
          // Formata o histórico de mensagens
          const number = remoteJid?.toString().split('@')[0].toLocaleLowerCase();
          if (message.key?.fromMe) return;
          console.log('RemoteJid:', remoteJid);

          const resposta_ia = await sendMessageToAgent(ultimaMensagem, number);
          console.log('Resposta da IA:', resposta_ia);
          const body = {
            number: remoteJid,
            text: resposta_ia
          }
          console.log('Body:', body);
          if (resposta_ia) {
            await fetch(`http://whts.neurelix.com.br/message/sendText/${instanceId}`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'apikey': 'jesuseateu'
              },
              body: JSON.stringify(body)
            });
          }
        } catch (error) {
          console.error('Erro ao processar resposta do chatbot:', error);
        }
      }
    });
  }, [onMessage]);

  const sendMessageToAgent = async (message: string , number: string): Promise<string> => {
    console.log("DEBUG: sendMessageToAgent chamada com a mensagem:", message);
    
    const session = await getOrCreateSessionId();
    if (!session) {
      console.error("Erro ao obter ou criar sessão");
      return "Erro: Não foi possível obter ou criar um ID de sessão.";
    }
    console.log("DEBUG: Usando session:", session);

    const runSseUrl = `${ADK_SERVER_URL}/run_sse`;
    const headers = {"Content-Type": "application/json"};
    const message_to_send = `O número do contato é ${number} e a mensagem é ${message}`;
    const payload = {
      appName: APP_NAME,
      userId: USER_ID,
      sessionId: session,
      newMessage: {
        role: "user",
        parts: [
          {text: message_to_send}
        ]
      },
      streaming: false
    };

    try {
      const response = await fetch(runSseUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      console.log("DEBUG: Status da resposta:", response.status);

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      const agentResponses: string[] = [];

      while (true) {
        const {value, done} = await reader!.read();
        if (done) break;
        
        const decodedLine = decoder.decode(value);
        if (decodedLine.startsWith("data:")) {
          try {
            const eventData = JSON.parse(decodedLine.slice(5));
            if (eventData.content?.parts) {
              for (const part of eventData.content.parts) {
                if (part.text) {
                  agentResponses.push(part.text);
                }
              }
            }
            console.log("DEBUG: Evento SSE recebido:", JSON.stringify(eventData, null, 2));
          } catch (e) {
            console.error("DEBUG: Erro ao processar evento SSE:", e);
          }
        }
      }

      return agentResponses.join("") || "Nenhuma resposta de texto recebida.";

    } catch (error) {
      console.error("Erro ao comunicar com o agente:", error);
      return `Erro ao comunicar com o agente: ${error}`;
    }
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp * 1000);
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };

  const formatFullDate = (timestamp: number) => {
    const date = new Date(timestamp * 1000);
    return date.toLocaleDateString('pt-BR', { 
      day: '2-digit', 
      month: '2-digit', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const rolar_para_baixo = () => {
      if (flatListRef.current) {
        flatListRef.current.scrollToOffset({ offset: 0, animated: true });
      }
    setScrollToBottom(false);
  };

  const loadMoreMessages = async () => {
    if (loadingMore || !hasMoreMessages) return;
    setScrollToBottom(true);
    console.log('Carregando mais mensagens...', { page, hasMoreMessages, loadingMore });
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      console.log('Próxima página:', nextPage);
      const moreMessages = await db.getMessages(remoteJid as string, nextPage, 50, instanceIdParam as string);
      console.log('Mensagens carregadas:', moreMessages.length);
      
      if (moreMessages.length > 0) {
        // Processa reações nas novas mensagens
        for (const message of moreMessages) {
          if (message.message?.reactionMessage) {
            const { key, text } = message.message.reactionMessage;
            moreMessages.forEach((m: Message) => {
              if (m.key?.id === key.id) {
                m.reactionEmoji = (m.reactionEmoji || '') + text;
              }
            });
          }
        }
        
        setMessages(prev => {
          console.log('Mensagens anteriores:', prev.length);
          console.log('Novas mensagens:', moreMessages.length);
          return [...prev, ...moreMessages];
        });
        setPage(nextPage);
        // Se retornou exatamente 50 mensagens, provavelmente há mais
        // Se retornou menos de 50, chegamos ao fim
        setHasMoreMessages(moreMessages.length >= 50);
        console.log('Ainda há mais mensagens:', moreMessages.length === 50);
      } else {
        setHasMoreMessages(false);
        console.log('Não há mais mensagens para carregar');
      }
    } catch (error) {
      console.error('Erro ao carregar mais mensagens:', error);
    } finally {
      setLoadingMore(false);
      console.log('Carregamento finalizado');
    }
  };

  const getMessageContent = (message: Message) => {
    if (message.message?.conversation) {
      return message.message.conversation;
    }
    if (message.message?.extendedTextMessage?.text) {
      return message.message.extendedTextMessage.text;
    }
    if (message.message?.imageMessage) {
      return <ImageMessage base64={message.mediaBase64} />;
    }
    if (message.message?.videoMessage) {
      if (message.mediaBase64) {
      return (
        <VideoMessage
          base64={message.mediaBase64}
            uri={message.mediaBase64 ? undefined : message.message.videoMessage.url}
          />
        );
      } else {
       console.log('Video message:', message.message.videoMessage);
      }
    }
    if (message.message?.audioMessage) {
      const base64 = message.mediaBase64;
      return <AudioPlayer base64={base64} id={message.id} transcription={message.transcription} />;
    }
    if (message.message?.stickerMessage) {
      if (isValidMediaUrl(message)) {
      return (
        <StickerMessage
          base64={message.mediaBase64}
            uri={message.mediaBase64 ? undefined : message.message.stickerMessage.url}
          />
        );
      } else {
        return <Text>Sticker não suportado</Text>;
      }
    }
    if (message.message?.documentMessage) {
      const doc = message.message.documentMessage;
      return (
        <DocumentMessage
          base64={message.mediaBase64}
          uri={message.mediaBase64 ? undefined : doc.url}
          fileName={doc.fileName}
          mimeType={doc.mimetype}
        />
      );
    }
    if (message.message?.reactionMessage) {
      //console.log('Reaction message:', message.message.reactionMessage);
      return null;
    }
    return message.message.messageType;
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isOutgoing = item.key?.fromMe;
    const messageContent = getMessageContent(item);
    
    // Função auxiliar para obter a "chave" do dia no fuso horário LOCAL
    const getDayKey = (ts: number) => {
      const d = new Date(ts * 1000);
      return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); // YYYYMMDD como número
    };

    const showDateSeparator = () => {
      const currentKey = getDayKey(item.messageTimestamp);

      // A lista está invertida (mais recente primeiro), então a mensagem "anterior" é o próximo índice
      const currentIndex = messages.findIndex(m => m.id === item.id);
      if (currentIndex < messages.length - 1) {
        const nextKey = getDayKey(messages[currentIndex + 1].messageTimestamp);
        return currentKey !== nextKey;
      }
      // para a última mensagem (mais antiga) mostrar separador
      return true;
    };

    const formatDateSeparator = (timestamp: number) => {
      const date = new Date(timestamp * 1000);
      const now = new Date();
      const diff = now.getTime() - date.getTime();
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));

      if (days === 0) {
        return 'Hoje';
      } else if (days === 1) {
        return 'Ontem';
      } else if (days < 7) {
        return date.toLocaleDateString('pt-BR', { weekday: 'long' });
      } else {
        return date.toLocaleDateString('pt-BR', { 
          day: '2-digit', 
          month: '2-digit', 
          year: 'numeric' 
        });
      }
    };

    return (
      <>
        {showDateSeparator() && (
          <View style={styles.dateSeparator}>
            <Text style={styles.dateSeparatorText}>
              {formatDateSeparator(item.messageTimestamp)}
            </Text>
          </View>
        )}
        <View style={[
          styles.messageContainer,
          isOutgoing ? styles.outgoingMessage : styles.incomingMessage
        ]}>
        {!item.message?.reactionMessage?.key?.id && (
          <View style={[
            styles.messageBubble,
            isOutgoing ? styles.outgoingBubble : styles.incomingBubble
          ]}>
            {typeof messageContent === 'string' ? (
              <Text
                style={[styles.messageText, isOutgoing ? styles.outgoingText : styles.incomingText]}
              >
                {messageContent}
              </Text>
            ) : (
              // If content is a React element (e.g., ImageMessage), render it directly so touch events work properly
              <View style={{ maxWidth: '100%' }}>
                {messageContent}
              </View>
            )}
            {item.reactionEmoji && (
              <View style={[styles.reactionBadge, {right: isOutgoing ? 'auto' : 0, left: isOutgoing ? 0 : 'auto'}]}>
                <Text style={styles.reactionText}>{item.reactionEmoji}</Text>
              </View>
            )}
            {/*<Text style={{fontSize: 10, color: 'white' , backgroundColor: 'red'}}>{item.key?.id}</Text>
            <Text style={{fontSize: 10, color: 'white' , backgroundColor: 'red'}}>{item.message?.reactionMessage?.key?.id}</Text>*/}
              <View style={styles.messageFooter}>
              <Text style={[
                styles.messageTime,
                isOutgoing ? styles.outgoingTime : styles.incomingTime
              ]}>
                {formatFullDate(item.messageTimestamp)}
              </Text>
              {isOutgoing && (
                <Ionicons 
                name={item.status === 'READ' ? 'checkmark-done' : 'checkmark'} 
                size={16} 
                color="#fff" 
                style={styles.messageStatus}
                />
              )}
            </View>
            </View>
          )}
            </View>
      </>
    );
  };

  const handleSendMessage = async () => {
    inputRef.current?.focus(); 
    if (!newMessage.trim()) return; // Não envia mensagem vazia
    const mensagem = newMessage.trim();
    setNewMessage(''); 
    setLoading_chat(true);
    try {
      console.log('Enviando mensagem:', mensagem);
      const numero = remoteJid.toString().split('@')[0].toLowerCase();
      console.log('Número:', numero);
      console.log('Instance ID:', instanceId);
      const response = await fetch(`http://whts.neurelix.com.br/message/sendText/${instanceId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': 'jesuseateu'
        },
        body: JSON.stringify({
          number: numero,
          text: mensagem
        })
      });

      const data = await response.json();
      
      if (!response.ok) {
        console.log('Erro ao enviar mensagem:', data);
        Alert.alert('Erro ao enviar mensagem');
        setNewMessage(mensagem);
        return;
      }

      console.log('Mensagem enviada com sucesso:', data);
      
    } catch (error) {
      Alert.alert('Erro ao enviar mensagem');
      setNewMessage(mensagem);
    } finally {
      setLoading_chat(false);
    }
  };
  const google_chatbot = () => {
    setGoogleChatbot(!googleChatbot);
  };
  const handleChatbot = () => {
    setChatbot(!chatbot);
  };
  const handleSendMic = async () => {
    if (isRecording) {
      // Parar gravação e enviar
      try {
        if (recording) {
          await recording.stopAndUnloadAsync();
          const uri = recording.getURI();
          if (uri) {
            let audioBase64: string;
            
            if (Platform.OS === 'web') {
              // No web, usar fetch para converter blob para base64
              console.log('uri:', uri);
              const response = await fetch(uri);
              const blob = await response.blob();
              const arrayBuffer = await blob.arrayBuffer();
              const uint8Array = new Uint8Array(arrayBuffer);
              audioBase64 = btoa(String.fromCharCode(...uint8Array));
              console.log('Web base64 length:', audioBase64.length);
            } else {
              // No mobile, usar FileSystem
              const fileInfo = await FileSystem.getInfoAsync(uri);
              console.log('File info:', fileInfo);
              
              if (!fileInfo.exists || fileInfo.size === 0) {
                Alert.alert('Erro', 'Arquivo de áudio vazio ou não encontrado');
                return;
              }
              
              audioBase64 = await FileSystem.readAsStringAsync(uri, {
                encoding: FileSystem.EncodingType.Base64,
              });
              console.log('Mobile base64 length:', audioBase64.length);
            }
            
            if (audioBase64.length < 100) {
              Alert.alert('Erro', 'Áudio muito pequeno, pode estar corrompido');
              return;
            }
            
            // Enviar áudio
            const numero = remoteJid.toString().split('@')[0].toLowerCase();
            console.log('Enviando áudio para:', numero);
            console.log('Instance:', instance.name);
            console.log('Base64 length:', audioBase64.length);
            console.log('Base64 preview:', audioBase64.substring(0, 50) + '...');
            
            const response = await fetch(`http://whts.neurelix.com.br/message/sendWhatsAppAudio/${instance.name}`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'apikey': 'jesuseateu'
              },
              body: JSON.stringify({
                number: numero,
                audio: audioBase64
              })
            });
            
            console.log('Response status:', response.status);
            const responseText = await response.text();
            console.log('Response body:', responseText);

            if (!response.ok) {
              Alert.alert('Erro ao enviar áudio', `Status: ${response.status}\n${responseText}`);
            } else {
              console.log('Áudio enviado com sucesso');
              console.log('Áudio base64 enviado com tamanho:', audioBase64.length);
            }
          }
        }
      } catch (error) {
        console.error('Erro ao enviar áudio:', error);
        Alert.alert('Erro ao enviar áudio');
      } finally {
        setIsRecording(false);
        setRecording(null);
      }
    } else {
      // Iniciar gravação
      try {
        // Verificar permissões de áudio
        const { status: audioStatus } = await Audio.requestPermissionsAsync();
        console.log('Status da permissão de áudio:', audioStatus);
        
        if (audioStatus !== 'granted') {
          Alert.alert(
            'Permissão de Microfone Necessária',
            'Para gravar áudios, é necessário permitir o acesso ao microfone. Vá em Configurações > Privacidade > Microfone e ative o acesso para este app.',
            [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Abrir Configurações', onPress: () => {
                // No web, não podemos abrir configurações diretamente
                if (Platform.OS !== 'web') {
                  // Aqui você poderia usar Linking.openSettings() se necessário
                }
              }}
            ]
          );
          return;
        }

        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });

        const { recording: newRecording } = await Audio.Recording.createAsync(
          Audio.RecordingOptionsPresets.HIGH_QUALITY
        );

        setRecording(newRecording);
        setIsRecording(true);
        console.log('Gravação iniciada com sucesso');
      } catch (error) {
        console.error('Erro ao iniciar gravação:', error);
        Alert.alert(
          'Erro ao Iniciar Gravação',
          'Não foi possível iniciar a gravação. Verifique se o microfone está funcionando e se as permissões foram concedidas.',
          [{ text: 'OK' }]
        );
      }
    }
  };
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Carregando...</Text>
        <Text>{nome}</Text>
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }
// Verificar se a URL é válida antes de tentar converter
  const isValidMediaUrl = (message: Message) => {
    const mediaTypes = ['imageMessage', 'audioMessage', 'videoMessage', 'documentMessage', 'stickerMessage'];
    if (!mediaTypes.includes(message.messageType as string)) return false;
    
    const mediaData = message.message[message.messageType as string];
    if (!mediaData) return false;
    // Verificar se a URL é válida (não é apenas "https://web.whatsapp.net")
    return mediaData.url && mediaData.url !== 'https://web.whatsapp.net';
  };
  const handleContactPress = (remoteJid: string) => {
    router.push(`/contact/${remoteJid}`);
  };
  const limpa_sessao = () => {
    console.log('DEBUG: Limpando sessão...');
    console.log('DEBUG: Current session ID:', currentSessionId);
    setCurrentSessionId(null);
    console.log('DEBUG: Nova sessão ID:', currentSessionId);
  };
  const refresh_chat = () => {
    console.log('DEBUG: Atualizando chat...');
    console.log('DEBUG: RemoteJid:', remoteJid);
    console.log('DEBUG: InstanceIdParam:', instanceIdParam);
    
    // Reset do estado de paginação
    setPage(1);
    setHasMoreMessages(false);
    setLoadingMore(true);
    
    // Recarrega as mensagens mais recentes
    const reloadChat = async () => {
      try {
        console.log('DEBUG: Recarregando mensagens...');
        
        // Busca as mensagens mais recentes (página 1)
        const freshMessages = await db.getMessages(remoteJid as string, 1, 50, instanceIdParam as string);
        console.log('DEBUG: Mensagens recarregadas:', freshMessages.length);
        
        // Processa reações nas mensagens
        for (const message of freshMessages) {
          if (message.message?.reactionMessage) {
            const { key, text } = message.message.reactionMessage;
            freshMessages.forEach((m: Message) => {
              if (m.key?.id === key.id) {
                m.reactionEmoji = (m.reactionEmoji || '') + text;
              }
            });
          }
        }
        
        // Atualiza o estado das mensagens
        setMessages(freshMessages);
        
        // Se retornou 50 ou mais mensagens, provavelmente há mais
        setHasMoreMessages(freshMessages.length >= 50);
        
        console.log('DEBUG: Chat atualizado com sucesso!');
        console.log('DEBUG: Total de mensagens:', freshMessages.length);
        console.log('DEBUG: Há mais mensagens:', freshMessages.length >= 50);
        
      } catch (error) {
        console.error('DEBUG: Erro ao recarregar chat:', error);
      } finally {
        setLoadingMore(false);
      }
    };
    
    reloadChat();
  };
  return (
    <AudioProvider>
        <KeyboardAvoidingView
          style={[styles.container, { backgroundColor: colors.background, flex: 1 }]}
        >
        <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <View style={styles.headerContainer}>
          <TouchableOpacity onPress={() => router.push('/')} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#007AFF" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => refresh_chat()} style={styles.headerAvatarContainer}>
            <Ionicons name="refresh" size={24} color="#007AFF" />
          </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={() => handleContactPress(remoteJid as string)} style={styles.headerAvatarContainer}>
          <Image
            source={{ uri: chatAvatar }}
            style={styles.headerAvatar}
            />
          <Text style={[styles.headerTitle, { color: colors.text }]}>{chatName.split('@')[0].toLowerCase()}</Text>
            </TouchableOpacity>
          <View style={styles.chatbotContainer}>
          <TouchableOpacity onPress={() => limpa_sessao()} style={styles.headerAvatarContainer}>
            <Ionicons name="trash" size={24} color="#007AFF" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => google_chatbot()} style={styles.headerAvatarContainer}>
            <Image source={require('../../assets/icons/google.png')} style={{...styles.chatbotIcon, tintColor: googleChatbot ? 'rgb(0, 132, 255)' : 'rgb(255, 0, 0)'}} resizeMode="contain" />  
          </TouchableOpacity>
          <TouchableOpacity onPress={handleChatbot} style={styles.chatbot}>
            <Image source={require('../../assets/icons/chatbot.png')} style={{...styles.chatbotIcon, tintColor: chatbot ? 'rgb(0, 132, 255)' : 'rgb(255, 0, 0)'}} resizeMode="contain" />  
          </TouchableOpacity>
          </View>
        </View>

        {(() => { console.log('Renderizando chat. hasMoreMessages:', hasMoreMessages, 'messages count:', messages.length); return null; })()}
              {loadingMore ? (
                <View style={styles.loadingMoreContainer}>
                  <ActivityIndicator size="small" color="#007AFF" />
                  <Text style={styles.loadingMoreText}>Carregando...</Text>
                </View>
              ) : null}
        {!isConnected && (
          <View style={[styles.connectedContainer, {backgroundColor: 'rgba(255, 53, 53, 0.64)'}]}>
            <Text style={{color: '#fff'}}>Desconectado</Text>
          </View>
        )}
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          refreshing={loadingMore}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          inverted={true}
          maintainVisibleContentPosition={{
            minIndexForVisible: 0,
            autoscrollToTopThreshold: 10,
          }}
          onEndReached={() => {
            loadMoreMessages();
          }}
          onEndReachedThreshold={0.1}
        />
        {scrollToBottom && <TouchableOpacity style={styles.scrollToBottom} onPress={() => rolar_para_baixo()} >
          <Ionicons name="arrow-down" size={24} color="#007AFF" />
        </TouchableOpacity>}
       <View style={[styles.inputContainer, { paddingBottom: kbHeight + insets.bottom }]}>
          <TouchableOpacity style={styles.attachButton}>
            <Ionicons name="attach" size={24} color="#007AFF" />
          </TouchableOpacity>
          <View style={styles.micContainer}>
            <TouchableOpacity style={styles.attachButton} onPress={handleSendMic}>
              <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                <Ionicons name={isRecording ? "stop" : "mic"} size={24} color={isRecording ? "red" : "#007AFF"} />
              </Animated.View>
            </TouchableOpacity>
            {isRecording && (
              <View style={styles.recordingIndicator}>
                <View style={styles.recordingDot} />
                <Text style={styles.recordingText}>Gravando...</Text>
              </View>
            )}
          </View>
          <TextInput
            style={styles.input}
            ref={inputRef}
            value={newMessage}
            onChangeText={setNewMessage}
            onSubmitEditing={handleSendMessage}
            placeholder="Digite uma mensagem"
            placeholderTextColor='rgb(100, 100, 100)'
            multiline

          />
          <TouchableOpacity style={[styles.sendButton, { opacity: loading_chat ? 0.5 : 1 }]} onPress={handleSendMessage} disabled={loading_chat}>
            {loading_chat ? (
              <Ionicons name="ban" size={24} color="red" />
            ) : (
              <Ionicons name="send" size={24} color="#007AFF" />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </AudioProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingTop: StatusBar.currentHeight,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  headerAvatarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    marginRight: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  messagesList: {
    padding: 10,
  },
  messageContainer: {
    marginVertical: 5,
    maxWidth: '80%',
    paddingHorizontal: 10,
  },
  outgoingMessage: {
    alignSelf: 'flex-end',
  },
  incomingMessage: {
    alignSelf: 'flex-start',
  },
  messageBubble: {
    padding: 12,
    borderRadius: 20,
    maxWidth: '100%',
    position: 'relative',
  },
  outgoingBubble: {
    backgroundColor: '#007AFF',
    borderTopRightRadius: 4,
  },
  incomingBubble: {
    backgroundColor: '#E5E5EA',
    borderTopLeftRadius: 4,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 20,
  },
  outgoingText: {
    color: '#fff',
  },
  incomingText: {
    color: '#000',
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  messageTime: {
    fontSize: 12,
    marginRight: 4,
  },
  outgoingTime: {
    color: '#fff',
    opacity: 0.7,
  },
  incomingTime: {
    color: '#666',
  },
  messageStatus: {
    marginLeft: 2,
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    alignItems: 'center',
  },
  attachButton: {
    padding: 10,
  },
  input: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 8,
    marginHorizontal: 10,
    maxHeight: 100,
  },
  sendButton: {
    padding: 10,
  },
  chatbot: {
    marginLeft: 'auto',
  },
  chatbotContainer: {
    flexDirection: 'row',
    gap: 25,
    alignItems: 'center',
  },
  chatbotIcon: {
    width: 30,
    height: 30,
  },
  scrollToBottom: {
    position: 'absolute',
    bottom: 100,
    left: 10,
    height: 50,
    width: 50,
    backgroundColor: 'rgba(0, 174, 255, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 25,
  },
  reactionBadge: {
    position: 'absolute',
    bottom: -10,
    right: -10,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 4,
    pointerEvents: 'none',
  },
  reactionText: {
    fontSize: 14,
  },
  loadingMoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  loadingMoreText: {
    marginLeft: 5,
    color: '#007AFF',
  },
  loadMoreButton: {
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    marginTop: 10,
    marginBottom: 10,
  },
  loadMoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loadMoreText: {
    marginLeft: 5,
    color: '#007AFF',
    fontSize: 16,
  },
  loadMoreSection: {
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    marginTop: 10,
    marginBottom: 10,
  },
  dateSeparator: {
    alignSelf: 'center',
    backgroundColor: 'rgba(128,128,128,0.3)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginVertical: 10,
  },
  dateSeparatorText: {
    fontSize: 12,
    color: '#fff',
  },
  micContainer: {
    position: 'relative',
    marginLeft: 10,
  },
  recordingIndicator: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    width: 100,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'red',
    marginRight: 5,
  },
  recordingText: {
    color: '#fff',
    fontSize: 12,
  },
  connectedContainer: {
    position: 'absolute',
    top: '8.7%',
    right: '40%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    width: '20%',
    borderWidth: 1,
    borderColor: '#fff',
    height: 30,
    color: '#fff',
    borderRadius: 100,
    fontFamily: 'Roboto',
    fontWeight: 'bold',
    fontSize: 12,
  },
}); 