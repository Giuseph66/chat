import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Image,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { db } from '../../lib/db';

interface Contact {
  id: string;
  remoteJid: string;
  pushName: string | null;
  profilePicUrl: string | null;
  instanceId: string;
}

export default function ContactsScreen() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [filteredContacts, setFilteredContacts] = useState<Contact[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [instanceId, setInstanceId] = useState<any>(null);
  const { colors } = useTheme();


  useEffect(() => {
    loadContacts();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredContacts(contacts);
    } else {
      const filtered = contacts.filter(contact => {
        const name = contact.pushName?.toLowerCase() || '';
        // Remove @ and everything after it for better search
        const cleanNumber = contact.remoteJid.split('@')[0].toLowerCase();
        const query = searchQuery.toLowerCase();
        return name.includes(query) || cleanNumber.includes(query);
      });
      setFilteredContacts(filtered);
    }
  }, [searchQuery, contacts]);

  const loadContacts = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('Loading contacts...');
      
      const data = await db.getContacts();
      console.log('Raw contacts data:', data);
      
      const instanceId = await db.getInstanceId();
      const parsed = JSON.parse(instanceId as string);
      console.log('Parsed instanceId for contacts:', parsed);
      
      setInstanceId(parsed);
      const filteredData = data.filter((contact: Contact) => 
        contact.id === parsed.id || contact.instanceId === parsed.id
      );
      
      console.log('Instance data:', parsed.id);
      console.log('First filtered contact:', filteredData[0]);
      console.log('Total contacts after filter:', filteredData.length);
      
      setContacts(filteredData);
      setFilteredContacts(filteredData);
    } catch (error) {
      console.error('Error loading contacts:', error);
      setError(error instanceof Error ? error.message : 'Erro ao carregar contatos');
    } finally {
      setLoading(false);
    }
  };

  const renderContact = ({ item }: { item: Contact }) => {
    // Clean number for display and search
    const cleanNumber = item.remoteJid.split('@')[0];
    
    // Se tiver foto de perfil, usa ela, senão usa a primeira letra do nome
    const avatarUrl = item.profilePicUrl || 
      `https://ui-avatars.com/api/?name=${encodeURIComponent(item.pushName || cleanNumber)}&background=random`;

      const handleConversationPress = (conversation: Contact) => {
        router.push({
          pathname: '/chat/[id]',
          params: { id: conversation.remoteJid ,
            name: conversation.pushName || cleanNumber,
            instanceId: instanceId?.id},
        });
      };
    return (
      <TouchableOpacity
        style={styles.contactItem}
        onPress={() => handleConversationPress(item)}
      >
        <Image
          source={{ uri: avatarUrl }}
          style={styles.avatar}
        />
        <View style={styles.contactInfo}>
          <Text style={[styles.name, { color: colors.text }]}>{item.pushName || cleanNumber}</Text>
          <Text style={styles.number}>{cleanNumber}</Text>
        </View>
      </TouchableOpacity>
    );
  };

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
            <Text style={[styles.headerTitle, { color: colors.text }]}>Contatos</Text>
            <Text style={[styles.headerInstance, { color: colors.text }]}>{instanceId?.name || 'Erro'}</Text>
          </View>
          <TouchableOpacity style={styles.refreshButton} onPress={loadContacts}>
            <Ionicons name="refresh" size={24} color='#007AFF' />
          </TouchableOpacity>
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="warning" size={48} color="#ff6b6b" />
          <Text style={[styles.errorTitle, { color: colors.text }]}>Erro de Conexão</Text>
          <Text style={[styles.errorMessage, { color: colors.text }]}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadContacts}>
            <Text style={styles.retryButtonText}>Tentar Novamente</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={styles.headerInfo}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Contatos</Text>
          <Text style={[styles.headerInstance, { color: colors.text }]}>{instanceId?.name}</Text>
          <Text style={[styles.headerCount, { color: colors.text }]}>{contacts.length} contatos</Text>
        </View>
        <TouchableOpacity style={styles.refreshButton} onPress={loadContacts}>
          <Ionicons name="refresh" size={24} color='#007AFF' />
        </TouchableOpacity>
      </View>
      
      {/* Search */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Buscar contatos"
          placeholderTextColor={colors.text}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>
      <FlatList
        data={filteredContacts}
        renderItem={renderContact}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    padding: 8,
  },
  list: {
    padding: 10,
  },
  contactItem: {
    flexDirection: 'row',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 15,
  },
  contactInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  name: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  number: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  refreshButton: {
    padding: 8,
  },
  /* Header styles */
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    backgroundColor: '#f6f7f8',
    paddingTop: StatusBar.currentHeight,
  },
  headerInfo: {
    flexShrink: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 2,
  },
  headerInstance: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  headerCount: {
    fontSize: 12,
    color: '#999',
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
    marginTop: 5,
    textAlign: 'center',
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