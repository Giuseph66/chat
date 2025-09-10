import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '@react-navigation/native';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { db } from '../../lib/db';

interface Contact {
  id: string;
  remoteJid: string;
  pushName: string | null;
  profilePicUrl: string | null;
  instanceId: string;
}

type Mode = 'all' | 'selected';

export default function BotConfigScreen() {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [instance, setInstance] = useState<any>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [search, setSearch] = useState('');

  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<Mode>('selected');
  const [includeGroups, setIncludeGroups] = useState(false);
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [geminiKeys, setGeminiKeys] = useState<string[]>([]);
  const [newKey, setNewKey] = useState('');
  const [persona, setPersona] = useState('Você é um atendente humano, empático, claro e objetivo.');
  const [greeting, setGreeting] = useState('Olá! Sou do atendimento, como posso te ajudar hoje?');
  const [autoGreet, setAutoGreet] = useState(false);
  const [quietStart, setQuietStart] = useState('22:00');
  const [quietEnd, setQuietEnd] = useState('08:00');
  const [rateLimit, setRateLimit] = useState('2');
  const [maxCtx, setMaxCtx] = useState('10');
  const [burst, setBurst] = useState('2');
  const [batchDelay, setBatchDelay] = useState('10');
  const [inactivity, setInactivity] = useState('10');
  const [stopwords, setStopwords] = useState<string>('pare, cancelar bot');
  const [escalate, setEscalate] = useState<string>('humano, atendente, suporte');
  const [showOnlySelected, setShowOnlySelected] = useState(false);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    let base = contacts;
    if (showOnlySelected) {
      base = base.filter(c => selectedContacts.includes(c.remoteJid));
    }
    if (!q) return base;
    return base.filter(c => (c.pushName || '').toLowerCase().includes(q) || c.remoteJid.split('@')[0].includes(q));
  }, [search, contacts, showOnlySelected, selectedContacts]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const stored = await AsyncStorage.getItem('@selectedInstance');
      const parsed = stored ? JSON.parse(stored) : { id: 'Giuseph', name: 'Giuseph' };
      setInstance(parsed);
      const cfgResp = await db.getBotConfig(parsed.id || parsed.instanceId || parsed.name || 'Giuseph');
      const cfg = cfgResp?.config || {};
      setEnabled(Boolean(cfg.enabled));
      setMode((cfg.mode as Mode) || 'selected');
      setIncludeGroups(Boolean(cfg.includeGroups));
      setSelectedContacts(Array.isArray(cfg.selectedContacts) ? cfg.selectedContacts : []);
      setGeminiKeys(Array.isArray(cfg.geminiKeys) ? cfg.geminiKeys : []);
      const st = cfg.settings || {};
      setPersona(st.persona || 'Você é um atendente humano, empático, claro e objetivo.');
      setGreeting(st.greeting || 'Olá! Sou do atendimento, como posso te ajudar hoje?');
      setAutoGreet(Boolean(st.autoGreet));
      setQuietStart(st.quietHours?.start || '22:00');
      setQuietEnd(st.quietHours?.end || '08:00');
      setRateLimit(String(st.rateLimitPerContactPerMinute ?? 2));
      setMaxCtx(String(st.maxConversationContextMessages ?? 10));
      setBurst(String(st.burstTokensPerContact ?? st.rateLimitPerContactPerMinute ?? 2));
      setBatchDelay(String(st.batchDelaySeconds ?? 10));
      setInactivity(String(st.inactivityMinutes ?? 10));
      setStopwords((st.stopwords || []).join(', '));
      setEscalate((st.escalateKeywords || []).join(', '));
      const list = await db.getContacts();
      setContacts(list);
    } catch (e: any) {
      setError(e.message || 'Falha ao carregar');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleContact = (remoteJid: string) => {
    setSelectedContacts(prev => prev.includes(remoteJid) ? prev.filter(j => j !== remoteJid) : [...prev, remoteJid]);
  };

  const addKey = () => {
    const k = newKey.trim();
    if (!k) return;
    setGeminiKeys(prev => [...prev, k]);
    setNewKey('');
  };

  const removeKey = (k: string) => {
    setGeminiKeys(prev => prev.filter(x => x !== k));
  };

  const save = async () => {
    try {
      if (!instance) return;
      setSaving(true);
      const config = {
        enabled,
        mode,
        includeGroups,
        selectedContacts,
        geminiKeys,
        settings: {
          persona,
          greeting,
          autoGreet,
          quietHours: { start: quietStart, end: quietEnd },
          rateLimitPerContactPerMinute: Number(rateLimit) || 2,
          maxConversationContextMessages: Number(maxCtx) || 10,
          burstTokensPerContact: Number(burst) || Number(rateLimit) || 2,
          batchDelaySeconds: Number(batchDelay) || 10,
          inactivityMinutes: Number(inactivity) || 10,
          stopwords: stopwords.split(',').map(s => s.trim()).filter(Boolean),
          escalateKeywords: escalate.split(',').map(s => s.trim()).filter(Boolean)
        }
      };
      const id = instance.id || instance.instanceId || instance.name || 'Giuseph';
      await db.saveBotConfig(id, config);
      Alert.alert('Sucesso', 'Configuração salva');
    } catch (e: any) {
      Alert.alert('Erro', e.message || 'Falha ao salvar');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={{ color: colors.text }}>{error}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }] }>
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Bot de Atendimento</Text>
          <Text style={[styles.headerSub, { color: colors.text }]}>{instance?.name || instance?.id}</Text>
        </View>
        <View style={styles.headerButtons}>
          <TouchableOpacity onPress={loadData} style={styles.reloadBtn} disabled={loading}>
            {loading ? <ActivityIndicator size="small" color="#007AFF" /> : (
              <Ionicons name="refresh" size={20} color="#007AFF" />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={save} style={styles.saveBtn} disabled={saving}>
            {saving ? <ActivityIndicator size="small" color="#fff" /> : (
              <>
                <Ionicons name="save" size={18} color="#fff" />
                <Text style={styles.saveText}>Salvar</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <View style={styles.section}>
        <Text style={[styles.label, { color: colors.text }]}>Status</Text>
        <TouchableOpacity style={styles.switchRow} onPress={() => setEnabled(!enabled)}>
          <Ionicons name={enabled ? 'toggle' : 'toggle-outline'} size={28} color={enabled ? '#34C759' : '#999'} />
          <Text style={[styles.switchText, { color: colors.text }]}>{enabled ? 'Ativado' : 'Desativado'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: colors.text }]}>Escopo</Text>
        <View style={styles.row}>
          <TouchableOpacity onPress={() => setMode('all')} style={[styles.chip, { borderColor: mode === 'all' ? '#007AFF' : colors.border, backgroundColor: mode === 'all' ? 'rgba(0,122,255,0.12)' : 'transparent' }]}>
            <Text style={{ color: colors.text }}>Todos os contatos</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setMode('selected')} style={[styles.chip, { borderColor: mode === 'selected' ? '#007AFF' : colors.border, backgroundColor: mode === 'selected' ? 'rgba(0,122,255,0.12)' : 'transparent' }]}>
            <Text style={{ color: colors.text }}>Contatos selecionados</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.switchRow} onPress={() => setIncludeGroups(!includeGroups)}>
          <Ionicons name={includeGroups ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={includeGroups ? '#007AFF' : colors.text} />
          <Text style={[styles.switchText, { color: colors.text }]}>Incluir grupos</Text>
        </TouchableOpacity>
      </View>

      {mode === 'selected' && (
        <View style={styles.section}>
          <Text style={[styles.label, { color: colors.text }]}>Contatos</Text>
          <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 6 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity style={{ paddingRight: 8 }} onPress={() => setShowOnlySelected(!showOnlySelected)}>
                <Ionicons name={showOnlySelected ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={showOnlySelected ? '#007AFF' : colors.text} />
              </TouchableOpacity>
              <Text style={{ color: colors.text }}>Mostrar apenas selecionados</Text>
            </View>
          </View>
          <View style={styles.searchRow}>
            <Ionicons name="search" size={18} color="#666" />
            <TextInput placeholder="Buscar contato" placeholderTextColor="#666" style={[styles.input, { color: colors.text }]} value={search} onChangeText={setSearch} />
          </View>
          <FlatList
            data={filteredContacts}
            keyExtractor={(item) => item.id}
            style={{ maxHeight: 260 }}
            nestedScrollEnabled
            renderItem={({ item }) => {
              const selected = selectedContacts.includes(item.remoteJid);
              return (
                <TouchableOpacity style={styles.contactRow} onPress={() => toggleContact(item.remoteJid)}>
                  <Ionicons name={selected ? 'checkbox' : 'square-outline'} size={22} color={selected ? '#007AFF' : colors.text} />
                  <View style={{ marginLeft: 10 }}>
                    <Text style={{ color: colors.text, fontWeight: '600' }}>{item.pushName || item.remoteJid.split('@')[0]}</Text>
                    <Text style={{ color: '#666', fontSize: 12 }}>{item.remoteJid}</Text>
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}

      <View style={styles.section}>
        <Text style={[styles.label, { color: colors.text }]}>Chaves da Gemini (rodízio)</Text>
        <View style={styles.row}>
          <TextInput placeholder="AIza..." placeholderTextColor="#666" style={[styles.input, { color: colors.text, flex: 1 }]} value={newKey} onChangeText={setNewKey} />
          <TouchableOpacity style={styles.addBtn} onPress={addKey}>
            <Ionicons name="add" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={styles.keysList}>
          {geminiKeys.map((k) => (
            <View key={k} style={styles.keyItem}>
              <Text style={{ color: colors.text, flex: 1 }} numberOfLines={1}>{k}</Text>
              <TouchableOpacity onPress={() => removeKey(k)}>
                <Ionicons name="trash" size={18} color="#ff3b30" />
              </TouchableOpacity>
            </View>
          ))}
          {geminiKeys.length === 0 && (
            <Text style={{ color: '#666', fontSize: 12 }}>Adicione ao menos 1 chave</Text>
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: colors.text }]}>Comportamento</Text>
        <Text style={[styles.smallLabel, { color: colors.text }]}>Persona</Text>
        <TextInput multiline placeholder="Persona do agente" placeholderTextColor="#666" style={[styles.input, { color: colors.text }]} value={persona} onChangeText={setPersona} />
        <Text style={[styles.smallLabel, { color: colors.text }]}>Saudação</Text>
        <TextInput multiline placeholder="Mensagem de saudação" placeholderTextColor="#666" style={[styles.input, { color: colors.text }]} value={greeting} onChangeText={setGreeting} />
        <TouchableOpacity style={styles.switchRow} onPress={() => setAutoGreet(!autoGreet)}>
          <Ionicons name={autoGreet ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={autoGreet ? '#007AFF' : colors.text} />
          <Text style={[styles.switchText, { color: colors.text }]}>Enviar saudação automática</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: colors.text }]}>Regras</Text>
        
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 12, marginBottom: 2 }}>Horário de início do modo silêncio</Text>
            <TextInput
              placeholder="Início silêncio (HH:MM)"
              placeholderTextColor="#666"
              style={[styles.input, { color: colors.text }]}
              value={quietStart}
              onChangeText={setQuietStart}
            />
          </View>
          <Text style={{ width: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 12, marginBottom: 2 }}>Horário de fim do modo silêncio</Text>
            <TextInput
              placeholder="Fim silêncio (HH:MM)"
              placeholderTextColor="#666"
              style={[styles.input, { color: colors.text }]}
              value={quietEnd}
              onChangeText={setQuietEnd}
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 12, marginBottom: 2 }}>Limite de mensagens por minuto por contato</Text>
            <TextInput
              placeholder="Rate/min por contato"
              keyboardType="numeric"
              placeholderTextColor="#666"
              style={[styles.input, { color: colors.text }]}
              value={rateLimit}
              onChangeText={setRateLimit}
            />
          </View>
          <Text style={{ width: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 12, marginBottom: 2 }}>Máximo de mensagens no contexto</Text>
            <TextInput
              placeholder="Máx. contexto"
              keyboardType="numeric"
              placeholderTextColor="#666"
              style={[styles.input, { color: colors.text }]}
              value={maxCtx}
              onChangeText={setMaxCtx}
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 12, marginBottom: 2 }}>Burst (mensagens extras permitidas por contato)</Text>
            <TextInput
              placeholder="Burst por contato"
              keyboardType="numeric"
              placeholderTextColor="#666"
              style={[styles.input, { color: colors.text }]}
              value={burst}
              onChangeText={setBurst}
            />
          </View>
          <Text style={{ width: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 12, marginBottom: 2 }}>Delay para envio em lote (segundos)</Text>
            <TextInput
              placeholder="Delay lote (segundos)"
              keyboardType="numeric"
              placeholderTextColor="#666"
              style={[styles.input, { color: colors.text }]}
              value={batchDelay}
              onChangeText={setBatchDelay}
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 12, marginBottom: 2 }}>Tempo de inatividade para encerrar contexto (minutos)</Text>
            <TextInput
              placeholder="Inatividade (minutos)"
              keyboardType="numeric"
              placeholderTextColor="#666"
              style={[styles.input, { color: colors.text }]}
              value={inactivity}
              onChangeText={setInactivity}
            />
          </View>
        </View>

        <Text style={[styles.smallLabel, { color: colors.text, marginTop: 10 }]}>Stopwords (palavras que param o bot, separadas por vírgula)</Text>
        <TextInput
          placeholder="pare, cancelar bot"
          placeholderTextColor="#666"
          style={[styles.input, { color: colors.text }]}
          value={stopwords}
          onChangeText={setStopwords}
        />

        <Text style={[styles.smallLabel, { color: colors.text, marginTop: 10 }]}>Palavras de escalonamento (exemplo: humano, atendente, suporte)</Text>
        <TextInput
          placeholder="humano, atendente, suporte"
          placeholderTextColor="#666"
          style={[styles.input, { color: colors.text }]}
          value={escalate}
          onChangeText={setEscalate}
        />
      </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingTop: StatusBar.currentHeight,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerSub: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reloadBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(0,122,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  saveText: {
    color: '#fff',
    fontWeight: '600',
    marginLeft: 6,
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  smallLabel: {
    fontSize: 13,
    marginTop: 8,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  switchText: {
    marginLeft: 8,
    fontSize: 16,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 10,
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 6,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  addBtn: {
    height: 40,
    width: 40,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    marginLeft: 8,
  },
  keysList: {
    marginTop: 8,
    gap: 8,
  },
  keyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 10,
  },
  scrollContent: {
    paddingBottom: 24,
  },
});


