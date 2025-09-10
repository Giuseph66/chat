import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { db } from '../../lib/db';

interface Conversation {
  id: string;
  remoteJid: string;
  name: string;
  messages: Message[];
  avatar: string;
  updatedAt: string;
  instanceId?: string;
}

interface Message {
  id: string;
  message: any;
  messageTimestamp: number;
  pushName: string;
}

export default function RecentConversationsScreen() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [url, setUrl] = useState('');
  const [instanceId, setInstanceId] = useState<any>(null);
  const [loading_conversations, setLoadingConversations] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { colors } = useTheme();
  const [group, setGroup] = useState(false);

  // Lista derivada com base no filtro de grupos
  const displayConversations = React.useMemo(() => {
    if (group) return conversations.slice(0, 50); // Limita a 50 conversas
    return conversations.filter(c => c.remoteJid.endsWith('@s.whatsapp.net')).slice(0, 50);
  }, [group, conversations]);

  useEffect(() => {
    loadConversations();
  }, []);
  const loadConversations = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('Loading conversations...');
      
      const data = await db.getConversations();
      console.log('Raw conversations data:', data);
      
      const data_ordered = data.sort((a: Conversation, b: Conversation) => {
        const dateA = new Date(a.updatedAt);
        const dateB = new Date(b.updatedAt);
        return dateB.getTime() - dateA.getTime();
      });
      
      const instanceId = await db.getInstanceId();
      const parsed = JSON.parse(instanceId as string);
      console.log('Parsed instanceId for filtering:', parsed);
      
      const filteredData = data_ordered.filter((conversation: Conversation) => 
        conversation.id === parsed.id || conversation.instanceId === parsed.id
      );
      
      console.log('Instance data:', parsed.id);
      console.log('First filtered conversation:', filteredData[0]?.instanceId);
      console.log('Total conversations after filter:', filteredData.length);
      
      setConversations(filteredData);
      setUrl(await db.getUrl());
      setInstanceId(parsed);
    } catch (error) {
      console.error('Error loading conversations:', error);
      setError(error instanceof Error ? error.message : 'Erro ao carregar conversas');
    } finally {
      setLoading(false);
      setLoadingConversations(false);
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
      return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } else if (days === 1) {
      return 'Ontem';
    } else if (days < 7) {
      return date.toLocaleDateString('pt-BR', { weekday: 'long' });
    } else {
      return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    }
  };

  const getLastMessage = (conversation: Conversation) => {
    if (conversation.messages && conversation.messages.length > 0) {
      const lastMessage = conversation.messages[0];
      return {
        text: lastMessage.message?.conversation || lastMessage.message?.extendedTextMessage?.text || 'Mídia',
        time: formatTime(conversation.updatedAt),
        sender: lastMessage.pushName || 'Desconhecido'
      };
    }
    return { text: 'Nenhuma mensagem', time: '', sender: '' };
  };

  const handleConversationPress = async (conversation: Conversation) => {
    console.log('conversation', conversation);
    const instanceId = await db.getInstanceId();
    const parsed = JSON.parse(instanceId as string);
    console.log('instanceId', parsed.id);
    setLoadingConversations(true);
    router.push({
      pathname: '/chat/[id]',
      params: { id: conversation.remoteJid ,
        name: conversation.name,
        instanceId: parsed.id},
    });
    setLoadingConversations(false);
  };

  const handleContactPress = (conversation: Conversation) => {
    router.push(`/contact/${conversation.remoteJid}`);
  };

  const renderConversation = React.useCallback(({ item }: { item: Conversation }) => {
    const lastMessage = getLastMessage(item);
    
    // Se tiver foto de perfil, usa ela, senão usa a primeira letra do nome
    const avatarUrl = item.avatar || 
      `https://ui-avatars.com/api/?name=${encodeURIComponent(item.name || item.remoteJid)}&background=random`;
    
    return (
      <TouchableOpacity
        style={styles.conversationItem}
        onPress={() => handleConversationPress(item)}
        disabled={loading_conversations}
      >
        <TouchableOpacity 
          style={styles.avatarContainer}
          onPress={() => handleContactPress(item)}
          disabled={loading_conversations}
        >
          <Image
            source={{ uri: avatarUrl }}
            style={styles.avatar}
          />
        </TouchableOpacity>
        <View style={styles.conversationInfo}>
          <View style={styles.nameContainer}>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
              {item.name.split('@')[0].toLowerCase()}
            </Text>
            <Text style={styles.time}>
              {formatTime(item.updatedAt)}
            </Text>
          </View>
          <Text style={styles.lastMessage} numberOfLines={1}>
            {item.remoteJid}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }, [colors.text, loading_conversations]);
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <View style={styles.headerInfo}>
            <Text style={[styles.headerInstance, { color: colors.text }]}>{instanceId?.name || 'Erro'}</Text>
          </View>
          <TouchableOpacity style={styles.refreshButton} onPress={loadConversations}>
            <Ionicons name="refresh" size={24} color='#007AFF' />
          </TouchableOpacity>
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="warning" size={48} color="#ff6b6b" />
          <Text style={[styles.errorTitle, { color: colors.text }]}>Erro de Conexão</Text>
          <Text style={[styles.errorMessage, { color: colors.text }]}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadConversations}>
            <Text style={styles.retryButtonText}>Tentar Novamente</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

    return (
      <View style={[styles.container, { backgroundColor: colors.background, pointerEvents: loading_conversations ? 'none' : 'auto' }]}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <View style={styles.headerInfo}>
            <Text style={[styles.headerInstance, { color: colors.text }]}>{instanceId?.name}</Text>
          </View>
          <Text style={[styles.headerCount, { color: colors.text }]}>{displayConversations.length}</Text>
          <TouchableOpacity style={styles.headerGroup} onPress={() => setGroup(!group)}>
            <Ionicons name={group ? 'people' : 'person'} size={24} color='#007AFF' />
          </TouchableOpacity>
          <TouchableOpacity style={styles.refreshButton} onPress={loadConversations}>
            <Ionicons name="refresh" size={24} color='#007AFF' />
          </TouchableOpacity>
        </View>
      <FlatList
        data={displayConversations}
        renderItem={renderConversation}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        scrollEnabled={!loading_conversations}
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        windowSize={10}
        initialNumToRender={15}
        getItemLayout={(data, index) => ({
          length: 80,
          offset: 80 * index,
          index,
        })}
      />
    </View>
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
  list: {
    padding: 10,
  },
  conversationItem: {
    flexDirection: 'row',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  avatarContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 15,
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 25,
  },
  conversationInfo: {
    flex: 1,
  },
  nameContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  name: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  time: {
    fontSize: 12,
    color: '#666',
  },
  lastMessage: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  /* Header styles */
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    backgroundColor: '#f6f7f8',
    paddingTop: StatusBar.currentHeight,
  },
  headerInfo: {
    flexShrink: 1,
  },
  headerGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerUrl: {
    fontSize: 12,
    color: '#666',
  },
  headerInstance: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
  },
  headerCount: {
    fontSize: 12,
    color: '#666',
  },
  refreshButton: {
    padding: 8,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 10,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 5,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
