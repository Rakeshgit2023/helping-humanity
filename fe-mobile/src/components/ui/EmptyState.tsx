import { Text, View } from 'react-native';

import { ActionButton } from '@/components/ui/ActionButton';

interface EmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Big emoji above the title. */
  emoji?: string;
}

export function EmptyState({ title, description, actionLabel, onAction, emoji = '🤝' }: EmptyStateProps) {
  return (
    <View className="flex-1 items-center justify-center px-8 py-10">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-teal-soft">
        <Text className="text-3xl">{emoji}</Text>
      </View>
      <Text className="mt-4 text-center text-lg font-bold text-ink">{title}</Text>
      {description ? (
        <Text className="mt-1.5 text-center text-sm leading-5 text-ink-soft">{description}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <View className="mt-5">
          <ActionButton pill label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}
