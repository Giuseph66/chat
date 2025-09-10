import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Dimensions, Image, Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import ImageViewer from 'react-native-image-zoom-viewer';

interface ImageMessageProps {
  base64?: string;
}

export default function ImageMessage({ base64 }: ImageMessageProps) {
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [error, setError] = useState(false);

  if (!base64) return null;

  const imageUri = `data:image/jpeg;base64,${base64}`;

  const handleImageError = () => {
    setError(true);
  };

  if (error) {
    return (
      <View style={[styles.image, styles.errorContainer]}>
        <Ionicons name="image" size={40} color="#666" />
      </View>
    );
  }

  return (
    <>
      <TouchableOpacity 
        onPress={() => setIsFullScreen(true)}
        activeOpacity={0.8}
      >
        <Image
          source={{ uri: imageUri }}
          style={styles.image}
          resizeMode="cover"
          onError={handleImageError}
        />
      </TouchableOpacity>

      <Modal
        visible={isFullScreen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsFullScreen(false)}
      >
        <ImageViewer
          imageUrls={[{ url: imageUri }]}
          enableSwipeDown
          backgroundColor="rgba(0,0,0,0.9)"
          onSwipeDown={() => setIsFullScreen(false)}
          onCancel={() => setIsFullScreen(false)}
          renderHeader={() => (
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setIsFullScreen(false)}
            >
              <Ionicons name="close" size={30} color="white" />
            </TouchableOpacity>
          )}
        />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  image: {
    width: 200,
    height: 200,
    borderRadius: 8,
  },
  modalContainer: {
    flex: 1,
    margin: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
},
fullScreenImage: {
    borderRadius: 50,
    width: Dimensions.get('window').width - 40,
    height: Dimensions.get('window').height - 40,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    zIndex: 10,
  },
  closeButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 100,
    padding: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    color: 'white',
    borderRadius: 100,
  },
  errorContainer: {
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
}); 