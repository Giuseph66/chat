import { Ionicons } from '@expo/vector-icons';
import { ResizeMode, Video } from 'expo-av';
import React, { useState } from 'react';
import { Dimensions, Modal, StyleSheet, TouchableOpacity, View } from 'react-native';

interface VideoMessageProps {
  base64?: string;
  uri?: string;
}

export default function VideoMessage({ base64, uri }: VideoMessageProps) {
  const [isFullScreen, setIsFullScreen] = useState(false);
  if (!base64 && !uri) return null;
  const videoUri = base64 ? `data:video/mp4;base64,${base64}` : uri!;

  const renderVideo = (isModal: boolean) => (
    <Video
      source={{ uri: videoUri }}
      style={isModal ? styles.fullVideo : styles.thumbnail}
      useNativeControls
      resizeMode={ResizeMode.CONTAIN}
      shouldPlay={false}
    />
  );

  return (
    <>
      <TouchableOpacity activeOpacity={0.9} onPress={() => setIsFullScreen(true)}>
        {renderVideo(false)}
        </TouchableOpacity>

      <Modal visible={isFullScreen} transparent animationType="fade" onRequestClose={() => setIsFullScreen(false)}>
        <View style={styles.modalContainer}>
          {renderVideo(true)}
          <TouchableOpacity style={styles.closeButton} onPress={() => setIsFullScreen(false)}>
            <Ionicons name="close" size={30} color="#fff" />
          </TouchableOpacity>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  thumbnail: {
    width: 200,
    height: 200,
    borderRadius: 8,
    backgroundColor: '#000',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
  },
  fullVideo: {
    width: Dimensions.get('window').width - 40,
    height: Dimensions.get('window').height - 40,
  },
  closeButton: {
    position: 'absolute',
    top: 40,
    right: 20,
    padding: 10,
  },
}); 