import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  SafeAreaView,
  Alert,
  ActivityIndicator,
  ScrollView,
  TextInput,
  Clipboard,
  Share,
  Image 
} from 'react-native';
// We replace the old image picker with the new crop picker
import ImagePicker from 'react-native-image-crop-picker';
import { uploadImageForOCR } from '@services/api';
import { useAuth } from '@store/AuthContext';

interface HistoryItem {
  id: string;
  imageUri: string;
  text: string;
  timestamp: Date;
}

const HomeScreen = () => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [extractedText, setExtractedText] = useState('');
  const [currentImageUri, setCurrentImageUri] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const { logout } = useAuth();

  const cleanOcrText = (text: string) => {
    if (!text) return '';
    return text
      .replace(/^[|>\-=~_.,\s\d]+|[|>\-=~_.,\s\d]+$/gm, '')
      .replace(/\|/g, '') 
      .replace(/\s{2,}/g, ' ') 
      .replace(/\n{3,}/g, '\n\n') 
      .trim();
  };

  const handleOpenCamera = async () => {
    try {
      const image = await ImagePicker.openCamera({
        cropping: true, // This enables the crop square!
        freeStyleCropEnabled: true, // Lets the user freely adjust the rectangle
        mediaType: 'photo',
        compressImageQuality: 0.8,
      });

      handleImagePickerResult(image);
    } catch (error: any) {
      // The library throws an error if the user just presses back/cancel
      if (error.message !== 'User cancelled image selection') {
        console.error('Error opening camera:', error);
        Alert.alert('Error', 'Could not open the camera.');
      }
    }
  };

  const handleOpenGallery = async () => {
    try {
      const image = await ImagePicker.openPicker({
        cropping: true, // Forces them to crop the image they select from gallery
        freeStyleCropEnabled: true,
        mediaType: 'photo',
        compressImageQuality: 0.8,
      });

      handleImagePickerResult(image);
    } catch (error: any) {
      if (error.message !== 'User cancelled image selection') {
        console.error('Error opening gallery:', error);
        Alert.alert('Error', 'Could not open the gallery.');
      }
    }
  };

  const handleImagePickerResult = (image: any) => {
    // With react-native-image-crop-picker, the URI is located in the 'path' property
    if (!image || !image.path) return;

    setCurrentImageUri(image.path);
    processPhoto(image.path, image.mime || 'image/jpeg');
  };

  const processPhoto = async (uri: string, mimeType: string) => {
    setIsProcessing(true);
    setExtractedText('');

    try {
      const response = await uploadImageForOCR(uri, mimeType);
      
      if (response && response.text) {
        const cleanedText = cleanOcrText(response.text);
        setExtractedText(cleanedText);
        
        const newItem: HistoryItem = {
          id: Date.now().toString(),
          imageUri: uri,
          text: cleanedText,
          timestamp: new Date(),
        };
        
        setHistory(prevHistory => [newItem, ...prevHistory]); 
        
      } else {
        Alert.alert('Warning', 'Image uploaded, but no text was returned.');
      }
    } catch (error: any) {
      console.error('Upload Error:', error);
      Alert.alert('Upload Failed', error.message || 'Failed to process the image.');
    } finally {
      setIsProcessing(false);
    }
  };

  const copyToClipboard = (textToCopy: string) => {
    Clipboard.setString(textToCopy);
    Alert.alert('Copied!', 'Text copied to clipboard.');
  };

  const shareText = async (textToShare: string) => {
    try {
      await Share.share({
        message: textToShare,
        title: 'Extracted Text',
      });
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const handleHistoryItemPress = (item: HistoryItem) => {
    setExtractedText(item.text);
    setCurrentImageUri(item.imageUri);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        
        <View style={styles.header}>
          <Text style={styles.title}>Dashboard</Text>
          <Text style={styles.subtitle}>What would you like to do today?</Text>
        </View>

        <View style={styles.grid}>
          <TouchableOpacity 
            style={[styles.card, isProcessing && styles.cardDisabled]} 
            onPress={handleOpenCamera}
            disabled={isProcessing}
          >
            {isProcessing ? (
              <ActivityIndicator color="#CCFF00" size="large" />
            ) : (
              <View style={styles.cardContent}>
                <Text style={styles.cardIcon}>📷</Text>
                <Text style={styles.cardTitle}>Scan Document</Text>
                <Text style={styles.cardSubtitle}>Take a new photo</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.card, isProcessing && styles.cardDisabled]} 
            onPress={handleOpenGallery}
            disabled={isProcessing}
          >
             {isProcessing ? (
              <ActivityIndicator color="#CCFF00" size="large" />
            ) : (
              <View style={styles.cardContent}>
                <Text style={styles.cardIcon}>🖼️</Text>
                <Text style={styles.cardTitle}>Upload Image</Text>
                <Text style={styles.cardSubtitle}>Select from gallery</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Current Result */}
        {extractedText !== '' && (
           <View style={styles.resultContainer}>
             <View style={styles.resultHeader}>
               <Text style={styles.resultTitle}>Current Extraction:</Text>
               <View style={styles.actionButtonsRow}>
                 <TouchableOpacity onPress={() => copyToClipboard(extractedText)} style={styles.actionButton}>
                   <Text style={styles.actionButtonText}>Copy</Text>
                 </TouchableOpacity>
                 <TouchableOpacity onPress={() => shareText(extractedText)} style={[styles.actionButton, styles.shareButton]}>
                   <Text style={styles.shareButtonText}>Share</Text>
                 </TouchableOpacity>
               </View>
             </View>
             
             {currentImageUri && (
                <Image source={{ uri: currentImageUri }} style={styles.resultImage} />
             )}
             
             <TextInput
                style={styles.resultTextInput}
                multiline={true}
                value={extractedText}
                onChangeText={setExtractedText} 
                scrollEnabled={false} 
             />
           </View>
        )}

        {/* History Section */}
        {history.length > 0 && (
          <View style={styles.historySection}>
            <Text style={styles.historySectionTitle}>Recent Scans</Text>
            
            {history.slice(0, 5).map((item) => (
              <TouchableOpacity 
                key={item.id} 
                style={styles.historyCard}
                onPress={() => handleHistoryItemPress(item)}
              >
                <Image source={{ uri: item.imageUri }} style={styles.historyThumbnail} />
                <View style={styles.historyContent}>
                  <Text style={styles.historyText} numberOfLines={2}>
                    {item.text}
                  </Text>
                  <Text style={styles.historyDate}>
                    {item.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - {item.timestamp.toLocaleDateString()}
                  </Text>
                </View>
                <View style={styles.historyActions}>
                    <TouchableOpacity onPress={() => copyToClipboard(item.text)} style={styles.historyActionButton}>
                        <Text style={styles.historyActionText}>📋</Text>
                    </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={styles.footer}>
          <TouchableOpacity 
            style={styles.logoutButton} 
            onPress={logout}
          >
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000000', 
  },
  container: {
    flexGrow: 1, 
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 24, 
  },
  header: {
    marginBottom: 40,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 16,
    color: '#A1A1AA',
    marginTop: 8,
  },
  grid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 16, 
  },
  card: {
    width: '47%', 
    backgroundColor: '#111111',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 20,
    aspectRatio: 1, 
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardDisabled: {
    opacity: 0.6,
  },
  cardContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardIcon: {
    fontSize: 40, 
    marginBottom: 12,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 4,
  },
  cardSubtitle: {
    color: '#71717A',
    fontSize: 12,
    textAlign: 'center',
  },
  resultContainer: {
    marginTop: 30,
    padding: 16,
    backgroundColor: '#111111', 
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#27272A',
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#27272A',
  },
  resultTitle: {
    color: '#FFFFFF', 
    fontWeight: '700',
    fontSize: 16,
  },
  resultImage: {
    width: '100%',
    height: 100,
    borderRadius: 8,
    marginBottom: 16,
    opacity: 0.8,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    backgroundColor: '#27272A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 8,
  },
  shareButton: {
    backgroundColor: '#CCFF00', 
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  shareButtonText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: 'bold',
  },
  resultTextInput: {
    color: '#D4D4D8', 
    fontSize: 15,
    lineHeight: 24,
    paddingTop: 0,
    paddingBottom: 0,
    textAlignVertical: 'top', 
  },
  historySection: {
    marginTop: 40,
  },
  historySectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  historyCard: {
    flexDirection: 'row',
    backgroundColor: '#111111',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#27272A',
    padding: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  historyThumbnail: {
    width: 50,
    height: 50,
    borderRadius: 6,
    backgroundColor: '#27272A',
  },
  historyContent: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
  historyText: {
    color: '#D4D4D8',
    fontSize: 14,
    marginBottom: 4,
  },
  historyDate: {
    color: '#71717A',
    fontSize: 12,
  },
  historyActions: {
    marginLeft: 8,
  },
  historyActionButton: {
    padding: 8,
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
  },
  historyActionText: {
    fontSize: 16,
  },
  footer: {
    flex: 1,
    justifyContent: 'flex-end',
    marginTop: 40, 
  },
  logoutButton: {
    width: '100%',
    height: 56,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#27272A',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default HomeScreen;
