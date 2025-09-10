import AsyncStorage from "@react-native-async-storage/async-storage";

// Configuração da API
let API_URL = 'http://gerencia-whatts.neurelix.com.br/api'; // Substitua pelo IP do seu servidor
export const db = {
  async getInstanceId() {
    try {
      let instanceId = await AsyncStorage.getItem('@selectedInstance');
      if (!instanceId) {
        // Guarantee a valid JSON structure for later JSON.parse usage
        const defaultInstance = { name: 'Giuseph' };
        instanceId = JSON.stringify(defaultInstance);
        // Persist the default instance so subsequent reads are consistent
        await AsyncStorage.setItem('@selectedInstance', instanceId);
      }
      console.log('getInstanceId result:', instanceId);
      return instanceId;
    } catch (error) {
      console.error('Error in getInstanceId:', error);
      const defaultInstance = { name: 'Giuseph' };
      return JSON.stringify(defaultInstance);
    }
  },
  async getHeader() {
    try {
      const instanceId = await this.getInstanceId();
      const parsed = JSON.parse(instanceId as string);
      console.log('Parsed instanceId:', parsed);
      const header = {
        'Content-Type': 'application/json',
        'instanceId': parsed.Setting?.instanceId || parsed.id || parsed.instanceId
      }
      console.log('Generated header:', header);
      return header;
    } catch (error) {
      console.error('Error in getHeader:', error);
      return {
        'Content-Type': 'application/json',
        'instanceId': 'default'
      };
    }
  },
  // Permite alterar a URL da API dinamicamente
  setApiUrl(url: string) {
    API_URL = url;
    console.log('API URL updated to:', url);
  },
  // Exponho a URL atual da API
  getApiUrl() {
    return API_URL;
  },
  // Mantido por compatibilidade: retorna a URL atual da API
  async getUrl() {
    return API_URL;
  },
  async getConversations() {
    try {
      console.log('Fetching conversations from:', `${API_URL}/conversations`);
      const headers = await this.getHeader();
      console.log('Using headers:', headers);
      
      const response = await fetch(`${API_URL}/conversations`, {
        headers
      });
      
      console.log('Conversations response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Conversations API error:', errorText);
        throw new Error(`Failed to fetch conversations: ${response.status} - ${errorText}`);
      }
      
      const data = await response.json();
      console.log('Conversations data received:', data?.length || 0, 'items');
      return data;
    } catch (error) {
      console.error('Error in getConversations:', error);
      throw error;
    }
  },
  async getConversation(remoteJid: string) {
    try {
      console.log('Fetching conversation for:', remoteJid);
      const response = await fetch(`${API_URL}/chats/${remoteJid}`, {
        headers: await this.getHeader()
      });
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Conversation API error:', errorText);
        throw new Error(`Failed to fetch conversation: ${response.status} - ${errorText}`);
      }
      return response.json();
    } catch (error) {
      console.error('Error in getConversation:', error);
      throw error;
    }
  },
  async getMessages(remoteJid: string, page: number = 1, limit: number = 50, instanceId: string) {
    try {
      console.log('Fetching messages for:', remoteJid, 'page:', page, 'limit:', limit);
      const response = await fetch(`${API_URL}/chats/${remoteJid}/messages?page=${page}&limit=${limit}&instanceId=${instanceId}`, {
        headers: await this.getHeader()
      });
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Messages API error:', errorText);
        throw new Error(`Failed to fetch messages: ${response.status} - ${errorText}`);
      }
      return response.json();
    } catch (error) {
      console.error('Error in getMessages:', error);
      throw error;
    }
  },
  async getContacts() {
    try {
      console.log('Fetching contacts from:', `${API_URL}/contacts`);
      const headers = await this.getHeader();
      console.log('Using headers for contacts:', headers);
      
      const response = await fetch(`${API_URL}/contacts`, {
        headers
      });
      
      console.log('Contacts response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Contacts API error:', errorText);
        throw new Error(`Failed to fetch contacts: ${response.status} - ${errorText}`);
      }
      
      const data = await response.json();
      console.log('Contacts data received:', data?.length || 0, 'items');
      return data;
    } catch (error) {
      console.error('Error in getContacts:', error);
      throw error;
    }
  },
  async getContact(remoteJid: string) {
    console.log("Getting contact for remoteJid:", remoteJid);
    try {
      const response = await fetch(`${API_URL}/contact/${remoteJid}`, {
        method: 'GET',
        headers: await this.getHeader()
      });
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Contato não encontrado');
        }
        const errorText = await response.text();
        console.error('Contact API error:', errorText);
        throw new Error(`Falha ao buscar contato: ${response.status} - ${errorText}`);
      }
      return response.json();
    } catch (error) {
      console.error('Error in getContact:', error);
      throw error;
    }
  },
  async updateContact(remoteJid: string, instanceId: string, nome_edit: string) {
    try {
      const response = await fetch(`${API_URL}/contacts/update`, {
        method: 'POST',
        headers: await this.getHeader(),
        body: JSON.stringify({ 
          remoteJid, 
          pushName: nome_edit, 
          instanceId 
        }),
      });
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Update contact API error:', errorText);
        throw new Error(`Falha ao atualizar contato: ${response.status} - ${errorText}`);
      }
      return response.json();
    } catch (error) {
      console.error('Error in updateContact:', error);
      throw error;
    }
  },
  // ===== Bot Config (client) =====
  async getBotConfig(instanceIdOverride?: string) {
    try {
      const headers = await this.getHeader();
      const instanceId = instanceIdOverride || (headers as any).instanceId || 'Giuseph';
      const response = await fetch(`${API_URL}/bot/config?instanceId=${encodeURIComponent(instanceId)}`);
      if (!response.ok) throw new Error('Falha ao obter config do bot');
      return response.json();
    } catch (e) {
      console.warn('getBotConfig fallback local:', e);
      const local = await AsyncStorage.getItem('@bot_config');
      return local ? JSON.parse(local) : { instanceId: 'Giuseph', config: { enabled: false } };
    }
  },
  async saveBotConfig(instanceId: string, config: any) {
    try {
      const response = await fetch(`${API_URL}/bot/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instanceId, config })
      });
      if (!response.ok) throw new Error('Falha ao salvar config do bot');
      const data = await response.json();
      await AsyncStorage.setItem('@bot_config', JSON.stringify(data));
      return data;
    } catch (e) {
      console.warn('saveBotConfig fallback local:', e);
      const local = { instanceId, config };
      await AsyncStorage.setItem('@bot_config', JSON.stringify(local));
      return local;
    }
  }
}; 