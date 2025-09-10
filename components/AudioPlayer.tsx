import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

// Contexto para gerenciar o áudio atual
interface AudioContextType {
  currentAudio: {
    base64: string;
    id: string;
  } | null;
  setCurrentAudio: (audio: { base64: string; id: string } | null) => void;
}

const AudioContext = createContext<AudioContextType>({
  currentAudio: null,
  setCurrentAudio: () => {},
});

export const AudioProvider = ({ children }: { children: React.ReactNode }) => {
  const [currentAudio, setCurrentAudio] = useState<{ base64: string; id: string } | null>(null);

  return (
    <AudioContext.Provider value={{ currentAudio, setCurrentAudio }}>
      {children}
    </AudioContext.Provider>
  );
};

export const useAudio = () => useContext(AudioContext);

interface AudioPlayerProps {
  base64?: string;
  id: string;
  isFloating?: boolean;
  transcription?: string;
}

export default function AudioPlayer({ base64, id, isFloating = false, transcription }: AudioPlayerProps) {
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [duration, setDuration] = useState<number>(0);
  const [position, setPosition] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const { currentAudio, setCurrentAudio } = useAudio();
  const [slideAnim] = useState(new Animated.Value(0));
  const [isExpanded, setIsExpanded] = useState(false);
  const audioRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    return sound
      ? () => {
          sound.unloadAsync();
        }
      : undefined;
  }, [sound]);

  useEffect(() => {
    if (currentAudio?.id !== id && isPlaying) {
      stopPlayback();
    }
  }, [currentAudio]);

  const loadAudio = async () => {
    if (!base64) return;

    try {
      setIsLoading(true);
      const uri = `data:audio/ogg;base64,${base64}`;
      
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: false },
        onPlaybackStatusUpdate
      );

      setSound(newSound);
      const status = await newSound.getStatusAsync();
      if (status.isLoaded) {
        setDuration(status.durationMillis || 0);
      }
    } catch (error) {
      console.error('Error loading audio:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const onPlaybackStatusUpdate = (status: any) => {
    if (status.isLoaded) {
      setPosition(status.positionMillis);
      setIsPlaying(status.isPlaying);
    }
  };

  const togglePlayback = async () => {
    if (!sound) {
      await loadAudio();
      return;
    }

    try {
      if (isPlaying) {
        await sound.pauseAsync();
        setCurrentAudio(null);
      } else {
        setCurrentAudio({ base64: base64!, id });
        await sound.playAsync();
        if (isFloating) {
          Animated.spring(slideAnim, {
            toValue: 1,
            useNativeDriver: true,
          }).start();
        }
      }
    } catch (error) {
      console.error('Error toggling playback:', error);
    }
  };

  const stopPlayback = async () => {
    if (sound) {
      await sound.stopAsync();
      await sound.setPositionAsync(0);
      setIsPlaying(false);
      setPosition(0);
    }
  };

  const togglePlaybackRate = async () => {
    if (!sound) return;
    
    const newRate = playbackRate === 1.0 ? 2.0 : 1.0;
    setPlaybackRate(newRate);
    await sound.setRateAsync(newRate, true);
  };

  const seekToStart = async () => {
    if (!sound) return;
    await sound.setPositionAsync(0);
    setPosition(0);
  };

  const formatTime = (milliseconds: number) => {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const renderControls = () => (
    <>
      <View style={styles.controls}>
        <TouchableOpacity onPress={seekToStart} style={styles.controlButton}>
          <Ionicons name="refresh" size={20} color="#007AFF" />
        </TouchableOpacity>
        <TouchableOpacity onPress={togglePlayback} style={styles.controlButton}>
          <Ionicons
            name={isPlaying ? 'pause' : 'play'}
            size={24}
            color="#007AFF"
          />
        </TouchableOpacity>
        <TouchableOpacity onPress={togglePlaybackRate} style={styles.controlButton}>
          <Text style={styles.speedText}>{playbackRate}x</Text>
        </TouchableOpacity>
      </View>
    </>
  );

  // Transcrição agora fica separada, abaixo do áudio
  const renderTranscription = () => (
    transcription ? (
      <View style={styles.transcriptionContainer}>
        <Text style={styles.transcriptionText}>
          {isExpanded ? transcription : `${transcription?.slice(0, 50)}...`}
        </Text>
        {transcription.length > 50 && (
          <TouchableOpacity 
            onPress={() => setIsExpanded(!isExpanded)}
            style={styles.expandButton}
          >
            {isExpanded ? 
              <Ionicons name="chevron-up" size={16} color="#007AFF" /> : 
              <Ionicons name="chevron-down" size={16} color="#007AFF" />
            }
          </TouchableOpacity>
        )}
      </View>
    ) : null
  );

  if (isLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="small" color="#007AFF" />
      </View>
    );
  }

  const playerContent = (
    <View style={[styles.container, isFloating && styles.floatingContainer]}>
      <View style={styles.controlsContainer}>
      {renderControls()}
      <View style={styles.progressBar}>
        <View
          style={[
            styles.progress,
            { width: `${(position / duration) * 100}%` }
          ]}
          />
      </View>
      <View style={styles.timeContainer}>
        <Text style={styles.timeText}>
          {formatTime(position)} / {formatTime(duration)}
        </Text>
      </View>
      </View>
      {renderTranscription()}
    </View>
  );

  if (isFloating) {
    return (
      <Animated.View
        style={[
          styles.floatingWrapper,
          {
            transform: [
              {
                translateY: slideAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-100, 0],
                }),
              },
            ],
          },
        ]}
      >
        {playerContent}
      </Animated.View>
    );
  }

  return playerContent;
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    alignItems: 'center',
    padding: 8,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
    minWidth: 200,
  },
  floatingWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
  },
  floatingContainer: {
    margin: 10,
    backgroundColor: 'rgba(240, 240, 240, 0.95)',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  controlsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  controls: {
    backgroundColor: 'rgba(88, 32, 32, 0)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  controlButton: {
    padding: 8,
  },
  speedText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: '#ddd',
    borderRadius: 2,
    marginHorizontal: 8,
  },
  progress: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 2,
  },
  timeContainer: {
    minWidth: 80,
    alignItems: 'flex-end',
  },
  timeText: {
    fontSize: 12,
    color: '#666',
  },
  transcriptionContainer: {
    marginTop: 8,
    padding: 8,
    backgroundColor: 'rgba(255, 4, 4, 0)',
    borderRadius: 8,
    maxWidth: '100%',
  },
  transcriptionText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  expandButton: {
    marginTop: 4,
    alignSelf: 'flex-end',
    padding: 4,
  },
}); 