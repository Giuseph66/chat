import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@react-navigation/native';
import React, { useContext, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, RefreshControl, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Instance, InstanceContext } from '../../contexts/InstanceContext';
import { db } from '../../lib/db';

export default function ConfigScreen() {
  const { selectedInstance, setSelectedInstance } = useContext(InstanceContext);
  const [instances, setInstances] = useState<Instance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { colors } = useTheme();

  useEffect(() => {
    fetchInstances();
  }, []);

  const fetchInstances = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('https://whts.neurelix.com.br/instance/fetchInstances', {
        method: 'GET',
        headers: {
          apikey: 'jesuseateu',
          'Content-Type': 'application/json',
        },
      });
      if (!response.ok) {
        throw new Error('Falha ao buscar instâncias');
      }
      const data = await response.json();
      console.log(data);
      // Caso a API retorne { instances: [...] }
      const items: Instance[] = Array.isArray(data) ? data : data.instances || [];
      setInstances(items);
    } catch (err: any) {
      setError(err.message || 'Erro inesperado');
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (item: Instance) => {
    setSelectedInstance(item);
  };

  const renderItem = ({ item }: { item: Instance }) => {
    const isSelected = selectedInstance?.id === item.id;

    const avatar = item.profilePicUrl ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(item.name || item.profileName || 'Instance')}&background=random`;

    return (
      <TouchableOpacity style={styles.item} onPress={() => handleSelect(item)}>
        <Image source={{ uri: avatar }} style={styles.avatar} />
        <View style={styles.info}>
          <Text style={[styles.name, { color: colors.text }]}>{item.name || item.profileName}</Text>
          <Text style={styles.status}>Status: {item.connectionStatus}</Text>
        </View>
        {isSelected && <Ionicons name="checkmark-circle" size={24} color="#007AFF" />}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchInstances}>
          <Text style={styles.retryText}>Tentar novamente</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Instâncias</Text>
          <Text style={[styles.headerTitle, { color: colors.text }]}>api: {db.getApiUrl()}</Text>
        </View>
        <TouchableOpacity onPress={fetchInstances}>
          <Ionicons name="refresh" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={instances}
        renderItem={renderItem}
        keyExtractor={(item, index) => String(item.id || item.instanceId || index)}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={fetchInstances} />
        }
      />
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
  list: {
    padding: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingTop: StatusBar.currentHeight,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  status: {
    fontSize: 12,
    color: '#666',
  },
  itemText: {
    fontSize: 16,
  },
  errorText: {
    fontSize: 16,
    color: 'red',
    marginBottom: 10,
  },
  retryButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 5,
  },
  retryText: {
    color: '#fff',
    fontSize: 16,
  },
}); 