import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Dimensions, Image, Modal, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';

interface StickerMessageProps {
  base64?: string;
  uri?: string;
}

export default function StickerMessage({ base64, uri }: StickerMessageProps) {
  const [full, setFull] = useState(false);
  if (!base64 && !uri) return null;

  const isMobile = Platform.OS === 'ios' || Platform.OS === 'android';
  
  // Para mobile, converter webp para jpeg se necessário
  const getImageUri = () => {
    if (!base64) return uri!;
    
    if (isMobile) {
      // No mobile, sempre usar jpeg para garantir compatibilidade
      return `data:image/jpeg;base64,${base64}`;
    } else {
      // No web, manter webp para suportar animação
      return `data:image/webp;base64,${base64}`;
    }
  };
  
  const imageUri = getImageUri();
  
  return (
    <>
      <TouchableOpacity onPress={() => setFull(true)}>
        <Image source={{ uri: imageUri }} style={styles.thumb} resizeMode="contain" />
      </TouchableOpacity>
      <Modal visible={full} transparent animationType="fade" onRequestClose={() => setFull(false)}>
        <View style={styles.modal}>
          <TouchableOpacity style={styles.close} onPress={() => setFull(false)}>
            <Ionicons name="close" size={30} color="#fff" />
          </TouchableOpacity>
          <Image source={{ uri: imageUri }} style={styles.full} resizeMode="contain" />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  thumb: {
    width: 120,
    height: 120,
  },
  modal: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.9)',
  },
  full: {
    width: Dimensions.get('window').width - 40,
    height: Dimensions.get('window').width - 40,
  },
  close: {
    position: 'absolute',
    top: 50,
    right: 20,
    padding: 10,
  },
}); 