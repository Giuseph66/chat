import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
// @ts-ignore – expo-sharing lacks TypeScript types in some setups
import * as Sharing from 'expo-sharing';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface DocumentMessageProps {
  base64?: string;
  uri?: string;
  fileName?: string;
  mimeType?: string;
}

export default function DocumentMessage({ base64, uri, fileName, mimeType }: DocumentMessageProps) {
  if (!base64 && !uri) return null;
  const safeFileName = fileName || 'document';
  const dataUri = base64 ? `data:${mimeType || 'application/octet-stream'};base64,${base64}` : uri!;

  const getFileIcon = () => {
    const extension = safeFileName.split('.').pop()?.toLowerCase();
    switch (extension) {
      case 'pdf':
        return 'document-text';
      case 'doc':
      case 'docx':
        return 'document';
      case 'xls':
      case 'xlsx':
        return 'grid';
      case 'ppt':
      case 'pptx':
        return 'easel';
      default:
        return 'document';
    }
  };

  const handleDownload = async () => {
    try {
      const fileUri = `${FileSystem.cacheDirectory}${safeFileName}`;
      if (base64) {
      await FileSystem.writeAsStringAsync(fileUri, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      } else {
        await FileSystem.downloadAsync(dataUri, fileUri);
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri);
      }
    } catch (error) {
      console.error('Error downloading file:', error);
    }
  };

  return (
    <TouchableOpacity style={styles.container} onPress={handleDownload}>
      <View style={styles.iconContainer}>
        <Ionicons name={getFileIcon()} size={24} color="#007AFF" />
      </View>
      <View style={styles.infoContainer}>
        <Text style={styles.fileName} numberOfLines={1}>
          {safeFileName}
        </Text>
        <Text style={styles.fileType}>
          {mimeType || 'Documento'}
        </Text>
      </View>
      <Ionicons name="download" size={24} color="#007AFF" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    padding: 12,
    borderRadius: 8,
    minWidth: 200,
    maxWidth: 300,
  },
  iconContainer: {
    marginRight: 12,
  },
  infoContainer: {
    flex: 1,
    marginRight: 12,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000',
  },
  fileType: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
}); 