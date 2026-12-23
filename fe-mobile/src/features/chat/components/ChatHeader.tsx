import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { StatusPill } from '@/features/request/components/Tags';
import { brand } from '@/theme';

import type { ChatContext } from '../hooks/useChatContext';

interface ChatHeaderProps {
  ctx: ChatContext;
  connected: boolean;
  closed: boolean;
  /** "Anita is typing…" — replaces the subtitle while someone types. */
  typingLabel?: string | null;
  onBack: () => void;
}

/** Who you're talking to, whether we're live, and what the request is about. */
export function ChatHeader({ ctx, connected, closed, typingLabel, onBack }: ChatHeaderProps) {
  const { cat } = ctx;
  const Icon = cat.icon;

  const live = connected && !closed;
  const typing = live && !!typingLabel;
  const subtitle = closed
    ? 'Chat closed'
    : !connected
      ? 'Connecting…'
      : typing
        ? typingLabel
        : ctx.peerSubtitle;
  const subtitleColor = closed ? brand.inkSoft : !connected ? '#8a5c1e' : typing ? brand.leaf : brand.inkSoft;

  return (
    <View className="border-b bg-white" style={{ borderColor: brand.line }}>
      <View className="flex-row items-center gap-3 px-3 py-2.5">
        <Pressable
          onPress={onBack}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
          className="h-10 w-10 items-center justify-center rounded-full active:bg-paper"
        >
          <ArrowLeft size={22} color={brand.ink} />
        </Pressable>

        <View>
          <View
            className="h-11 w-11 items-center justify-center rounded-full"
            style={{ backgroundColor: cat.accent }}
          >
            <Text className="text-base font-extrabold text-white">{ctx.peerInitial}</Text>
          </View>
          <View
            className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white"
            style={{ backgroundColor: live ? brand.leaf : closed ? brand.line : brand.marigold }}
          />
        </View>

        <View className="flex-1">
          <View className="flex-row items-center gap-1">
            <Text className="shrink text-base font-extrabold text-ink" numberOfLines={1}>
              {ctx.peerName}
            </Text>
            {ctx.known && <ShieldCheck size={15} color={brand.leaf} />}
          </View>
          <Text
            className="text-xs"
            style={{ color: subtitleColor, fontWeight: typing ? '700' : '400' }}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        </View>

        <View
          className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
          style={{ backgroundColor: brand.tealSoft }}
          accessibilityLabel="Your phone number stays hidden"
        >
          <Lock size={11} color={brand.teal} />
          <Text className="text-[11px] font-bold" style={{ color: brand.teal }}>
            Private
          </Text>
        </View>
      </View>

      {/* What this chat is about */}
      <View
        className="mx-3 mb-2.5 flex-row items-center gap-2.5 rounded-xl px-3 py-2"
        style={{ backgroundColor: cat.soft }}
      >
        <View className="h-7 w-7 items-center justify-center rounded-lg bg-white">
          <Icon size={15} color={cat.accent} />
        </View>
        <View className="flex-1">
          <Text className="text-xs font-bold text-ink" numberOfLines={1}>
            {ctx.topic ?? `Request #${ctx.shortId}`}
          </Text>
          <Text className="text-[11px]" style={{ color: brand.inkSoft }} numberOfLines={1}>
            {ctx.known ? `${cat.label} · #${ctx.shortId}` : `#${ctx.shortId}`}
          </Text>
        </View>
        {ctx.status && <StatusPill status={ctx.status} />}
      </View>
    </View>
  );
}
