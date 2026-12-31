import type { PropsWithChildren } from 'react';
import { View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

interface ScreenProps extends PropsWithChildren {
  className?: string;
  padded?: boolean;
  backgroundClassName?: string;
  /** Leave out 'bottom' on tab screens: the tab bar already sits above the home indicator. */
  edges?: Edge[];
}

const ALL_EDGES: Edge[] = ['top', 'right', 'bottom', 'left'];
/** For screens inside the bottom tabs. */
export const TAB_EDGES: Edge[] = ['top', 'right', 'left'];

export function Screen({
  children,
  className = '',
  padded = true,
  backgroundClassName = 'bg-white',
  edges = ALL_EDGES,
}: ScreenProps) {
  return (
    <SafeAreaView edges={edges} className={`flex-1 ${backgroundClassName}`}>
      {/* max-w keeps content readable on tablets/web; on phones it fills the width */}
      <View className={`w-full max-w-xl flex-1 self-center ${padded ? 'px-5 py-6' : ''} ${className}`}>
        {children}
      </View>
    </SafeAreaView>
  );
}
