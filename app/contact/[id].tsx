import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@react-navigation/native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { db } from '../../lib/db';

interface Contact {
  id: string;
  remoteJid: string;
  pushName: string | null;
  profilePicUrl: string | null;
  nome_edit: string | null;
  Ultimo_nome: string | null;
  instanceId: string;
}

export default function ContactProfile() {
  const { id: remoteJid } = useLocalSearchParams();
  const router = useRouter();
  const [contact, setContact] = useState<Contact | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNumber, setNewNumber] = useState('');
  const [saving, setSaving] = useState(false);
  const { colors } = useTheme();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadContact();
  }, [remoteJid]);

  const loadContact = async () => {
    try {
      setError(null);
      setLoading(true);
      const data = await db.getContact(remoteJid as string);

      const cleanNumber = data.remoteJid.split('@')[0].toLowerCase();
      setContact(data);
      setNewNumber(cleanNumber);
      setNewName(data.nome_edit || data.Ultimo_nome || data.pushName || cleanNumber);
    } catch (error) {
      console.error('Error loading contact:', error);
      setError(error instanceof Error ? error.message : 'Erro ao carregar contato');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!contact) return;
    
    try {
      setError(null);
      setSaving(true);
      const updatedContact = await db.updateContact(contact.remoteJid, contact.instanceId, newName);
      setContact(updatedContact);
      setEditing(false);
    } catch (error) {
      console.error('Error updating contact:', error);
      setError(error instanceof Error ? error.message : 'Erro ao atualizar contato');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#128C7E" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity 
          style={styles.retryButton}
          onPress={loadContact}
        >
          <Text style={styles.retryButtonText}>Tentar Novamente</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!contact) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Contato não encontrado</Text>
        <TouchableOpacity 
          style={styles.retryButton}
          onPress={loadContact}
        >
          <Text style={styles.retryButtonText}>Tentar Novamente</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const displayName = contact.nome_edit || contact.Ultimo_nome || contact.pushName || contact.remoteJid;
  const avatarUrl = contact.profilePicUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=random`;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style={colors.background === '#fff' ? 'dark' : 'light'} />
      
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.card }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Perfil do Contato</Text>
      </View>

      {/* Profile Content */}
      <View style={styles.content}>
        <Image
          source={{ uri: avatarUrl }}
          style={styles.avatar}
        />

        <View style={styles.infoContainer}>
          {editing ? (
            <View style={styles.editContainer}>
              <TextInput
                style={[styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]}
                value={newName}
                onChangeText={setNewName}
                placeholder="Nome do contato"
                placeholderTextColor={colors.text}
              />
              <View style={styles.editButtons}>
                <TouchableOpacity 
                  style={[styles.button, styles.cancelButton]} 
                  onPress={() => {
                    setEditing(false);
                    setNewName(displayName);
                  }}
                >
                  <Text style={styles.buttonText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.button, styles.saveButton]} 
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Text style={styles.buttonText}>Salvar</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.nameContainer}>
              <Text style={styles.name}>{displayName}</Text>
              <TouchableOpacity 
                style={styles.editButton}
                onPress={() => setEditing(true)}
              >
                <Ionicons name="pencil" size={20} color="#128C7E" />
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.detailsContainer}>
            <Text style={styles.label}>Número</Text>
            <Text style={styles.value}>{newNumber}</Text>
          </View>

          {contact.pushName && (
            <View style={styles.detailsContainer}>
              <Text style={styles.label}>Nome Original</Text>
              <Text style={styles.value}>{contact.pushName}</Text>
            </View>
          )}

          {contact.Ultimo_nome && (
            <View style={styles.detailsContainer}>
              <Text style={styles.label}>Último Nome</Text>
              <Text style={styles.value}>{contact.Ultimo_nome}</Text>
            </View>
          )}
        </View>
      </View>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: '#666',
    fontSize: 16,
  },
  header: {
    backgroundColor: '#128C7E',
    paddingTop: 60,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backButton: {
    marginRight: 16,
  },
  headerTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignSelf: 'center',
    marginBottom: 20,
  },
  infoContainer: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginRight: 8,
  },
  editButton: {
    padding: 4,
  },
  editContainer: {
    marginBottom: 20,
  },
  input: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    fontSize: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  editButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  button: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#666',
  },
  saveButton: {
    backgroundColor: '#128C7E',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  detailsContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#ddd',
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  value: {
    fontSize: 16,
    color: '#333',
  },
  retryButton: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#128C7E',
    borderRadius: 8,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
}); 