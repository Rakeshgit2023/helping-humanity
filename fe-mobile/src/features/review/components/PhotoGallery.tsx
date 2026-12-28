import { X } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Image, Modal, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface PhotoGalleryProps {
  photos: string[];
  /** Thumbnail height. */
  height?: number;
}

/** Row of proof-photo thumbnails. Tap one to view them full screen and swipe between them. */
export function PhotoGallery({ photos, height = 96 }: PhotoGalleryProps) {
  const [openAt, setOpenAt] = useState<number | null>(null);
  if (photos.length === 0) return null;

  return (
    <>
      <View className="flex-row gap-2">
        {photos.map((uri, i) => (
          <Pressable
            key={uri}
            onPress={() => setOpenAt(i)}
            className="flex-1 overflow-hidden rounded-xl active:opacity-80"
            style={{ height, maxWidth: photos.length === 1 ? '100%' : undefined }}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Open photo ${i + 1} of ${photos.length}`}
          >
            <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          </Pressable>
        ))}
      </View>
      <PhotoViewer photos={photos} index={openAt} onClose={() => setOpenAt(null)} />
    </>
  );
}

function PhotoViewer({
  photos,
  index,
  onClose,
}: {
  photos: string[];
  index: number | null;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(0);

  return (
    <Modal
      visible={index != null}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
      onShow={() => setCurrent(index ?? 0)}
    >
      <View className="flex-1 bg-black">
        {index != null && (
          <FlatList
            data={photos}
            horizontal
            pagingEnabled
            initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            showsHorizontalScrollIndicator={false}
            keyExtractor={(uri) => uri}
            onMomentumScrollEnd={(e) =>
              setCurrent(Math.round(e.nativeEvent.contentOffset.x / width))
            }
            renderItem={({ item }) => (
              <View style={{ width, height }} className="items-center justify-center">
                <Image
                  source={{ uri: item }}
                  style={{ width, height: height * 0.8 }}
                  resizeMode="contain"
                />
              </View>
            )}
          />
        )}
        <View
          className="absolute left-0 right-0 flex-row items-center justify-between px-4"
          style={{ top: insets.top + 8 }}
        >
          <Text className="text-sm font-bold text-white">
            {photos.length > 1 ? `${current + 1} / ${photos.length}` : ''}
          </Text>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            className="h-10 w-10 items-center justify-center rounded-full bg-white/20"
            accessibilityLabel="Close photo"
          >
            <X size={22} color="#fff" />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
