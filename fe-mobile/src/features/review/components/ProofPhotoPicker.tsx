import * as ImagePicker from 'expo-image-picker';
import { Camera, ImagePlus, X } from 'lucide-react-native';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import type { RequestPhoto } from '@/features/request/types/request.types';
import { brand } from '@/theme';

import { MAX_REPORT_PHOTOS } from '../constants/review.constants';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // server limit
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface ProofPhotoPickerProps {
  photos: RequestPhoto[];
  onChange: (photos: RequestPhoto[]) => void;
  accent: string;
  soft: string;
}

/** Up to 3 proof photos, from the camera (first choice — it's proof) or the gallery. */
export function ProofPhotoPicker({ photos, onChange, accent, soft }: ProofPhotoPickerProps) {
  const full = photos.length >= MAX_REPORT_PHOTOS;

  const add = async (source: 'camera' | 'library') => {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Camera access needed',
          'Allow camera access in Settings to take a proof photo.',
        );
        return;
      }
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync({
            ...options,
            allowsMultipleSelection: true,
            selectionLimit: MAX_REPORT_PHOTOS - photos.length,
          });
    if (result.canceled) return;

    const picked: RequestPhoto[] = [];
    let tooLarge = false;
    for (const asset of result.assets) {
      if (!asset?.uri) continue;
      if (asset.fileSize && asset.fileSize > MAX_PHOTO_BYTES) {
        tooLarge = true;
        continue;
      }
      // quality < 1 re-encodes, so anything unexpected (e.g. HEIC) is a JPEG by now.
      const type =
        asset.mimeType && ALLOWED_TYPES.includes(asset.mimeType) ? asset.mimeType : 'image/jpeg';
      picked.push({
        uri: asset.uri,
        type,
        name: `proof-${Date.now()}-${picked.length + 1}.${type.split('/')[1]}`,
      });
    }
    if (tooLarge) Alert.alert('Photo too large', 'Each photo must be under 5 MB.');
    // The same gallery picture picked twice would be one photo with two keys.
    const fresh = picked.filter((p) => !photos.some((x) => x.uri === p.uri));
    if (fresh.length) onChange([...photos, ...fresh].slice(0, MAX_REPORT_PHOTOS));
  };

  const chooseSource = () =>
    Alert.alert(
      'Add a proof photo',
      'A clear photo of the finished work helps the requester confirm it.',
      [
        { text: 'Take photo', onPress: () => void add('camera') },
        { text: 'Choose from gallery', onPress: () => void add('library') },
        { text: 'Cancel', style: 'cancel' },
      ],
    );

  const remove = (uri: string) => onChange(photos.filter((p) => p.uri !== uri));

  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        {Array.from({ length: MAX_REPORT_PHOTOS }, (_, i) => {
          const photo = photos[i];
          if (photo) {
            return (
              <Animated.View
                key={photo.uri}
                entering={ZoomIn.springify().damping(16)}
                className="flex-1 overflow-hidden rounded-2xl"
                style={{ height: 112 }}
              >
                <Image source={{ uri: photo.uri }} style={{ width: '100%', height: '100%' }} />
                {i === 0 && (
                  <View className="absolute bottom-1.5 left-1.5 rounded-full bg-black/55 px-2 py-0.5">
                    <Text className="text-[10px] font-bold text-white">Cover</Text>
                  </View>
                )}
                <Pressable
                  onPress={() => remove(photo.uri)}
                  hitSlop={8}
                  className="absolute right-1.5 top-1.5 h-6 w-6 items-center justify-center rounded-full bg-white/90"
                  accessibilityLabel={`Remove photo ${i + 1}`}
                >
                  <X size={13} color={brand.ink} />
                </Pressable>
              </Animated.View>
            );
          }
          const isNext = i === photos.length;
          return (
            <Pressable
              key={`empty-${i}`}
              onPress={isNext ? chooseSource : undefined}
              disabled={!isNext || full}
              className="flex-1 items-center justify-center rounded-2xl active:opacity-80"
              style={{
                height: 112,
                backgroundColor: isNext ? soft : '#fff',
                borderWidth: 2,
                borderStyle: 'dashed',
                borderColor: isNext ? `${accent}77` : brand.line,
                opacity: isNext ? 1 : 0.6,
              }}
              accessibilityRole="button"
              accessibilityLabel="Add proof photo"
            >
              {isNext ? (
                <Animated.View entering={FadeIn} className="items-center gap-1 px-1">
                  {i === 0 ? (
                    <Camera size={22} color={accent} />
                  ) : (
                    <ImagePlus size={20} color={accent} />
                  )}
                  <Text className="text-center text-xs font-bold" style={{ color: accent }}>
                    {i === 0 ? 'Add photo' : 'Add more'}
                  </Text>
                </Animated.View>
              ) : (
                <ImagePlus size={18} color={brand.line} />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
