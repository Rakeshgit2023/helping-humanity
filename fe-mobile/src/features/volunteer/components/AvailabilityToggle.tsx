import { Power } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import { brand } from '@/theme';

export function AvailabilityToggle({
  available,
  onToggle,
}: {
  available: boolean;
  onToggle: () => void;
}) {
  const color = available ? brand.leaf : brand.inkSoft;
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: available }}
      className="flex-row items-center gap-1 rounded-full px-3 py-1.5"
      style={{ backgroundColor: available ? brand.leafSoft : '#EEEEEE' }}
    >
      <Power size={12} color={color} />
      <Text className="text-xs font-semibold" style={{ color }}>
        {available ? 'Available' : 'Offline'}
      </Text>
    </Pressable>
  );
}
