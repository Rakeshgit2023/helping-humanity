import { Text, View } from 'react-native';

import { brand } from '@/theme';

export function DaySeparator({ label }: { label: string }) {
  return (
    <View className="my-3 flex-row items-center gap-3 px-6">
      <View className="h-px flex-1" style={{ backgroundColor: brand.line }} />
      <View className="rounded-full px-3 py-1" style={{ backgroundColor: '#EFEBE0' }}>
        <Text className="text-[11px] font-bold uppercase tracking-wide" style={{ color: brand.inkSoft }}>
          {label}
        </Text>
      </View>
      <View className="h-px flex-1" style={{ backgroundColor: brand.line }} />
    </View>
  );
}
