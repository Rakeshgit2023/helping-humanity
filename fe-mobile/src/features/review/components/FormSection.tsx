import { CheckCircle2 } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { brand } from '@/theme';

interface FormSectionProps {
  step: number;
  title: string;
  /** Turns the step number into a green tick. */
  done: boolean;
  /** Right-aligned helper, e.g. "2/3" or "120/500". */
  hint?: string;
  /** Adds the red asterisk. Default true. */
  required?: boolean;
  children: React.ReactNode;
}

/** Numbered step of a full-screen form (volunteer's work report, requester's review). */
export function FormSection({
  step,
  title,
  done,
  hint,
  required = true,
  children,
}: FormSectionProps) {
  return (
    <View>
      <View className="mb-2 flex-row items-center gap-2">
        <View
          className="h-6 w-6 items-center justify-center rounded-full"
          style={{ backgroundColor: done ? brand.leaf : brand.ink }}
        >
          {done ? (
            <CheckCircle2 size={14} color="#fff" strokeWidth={3} />
          ) : (
            <Text className="text-xs font-extrabold text-white">{step}</Text>
          )}
        </View>
        <Text className="flex-1 text-sm font-bold text-ink">
          {title}
          {required ? (
            <Text className="text-clay"> *</Text>
          ) : (
            <Text className="text-xs font-semibold text-ink-soft"> (optional)</Text>
          )}
        </Text>
        {!!hint && <Text className="text-xs text-ink-soft">{hint}</Text>}
      </View>
      {children}
    </View>
  );
}
