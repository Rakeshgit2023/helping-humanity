import { Check, TriangleAlert, X } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/ui/ActionButton';
import { brand } from '@/theme';

import { OTHER_REASON, type CancelReason, type ReasonOption } from '../constants/cancelReasons';

const NOTE_MAX = 200;

interface CancelReasonSheetProps {
  visible: boolean;
  title: string;
  description: string;
  reasons: ReasonOption[];
  confirmLabel: string;
  keepLabel: string;
  /** The cancel call is in flight: locks the sheet. */
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (reason: CancelReason) => void;
}

/** Bottom sheet that asks "why?" before a requester or volunteer cancels. */
export function CancelReasonSheet(props: CancelReasonSheetProps) {
  return (
    <Modal
      visible={props.visible}
      transparent
      animationType="fade"
      onRequestClose={props.busy ? undefined : props.onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {/* Modal unmounts its children when hidden, so each opening starts with a clean form. */}
      <SheetBody {...props} />
    </Modal>
  );
}

function SheetBody({
  title,
  description,
  reasons,
  confirmLabel,
  keepLabel,
  busy,
  error,
  onClose,
  onConfirm,
}: CancelReasonSheetProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [focused, setFocused] = useState(false);

  const isOther = code === OTHER_REASON;
  const trimmed = note.trim();
  const ready = !!code && (!isOther || trimmed.length > 0);

  const select = (next: string) => {
    setCode(next);
    if (next === OTHER_REASON) inputRef.current?.focus();
  };

  const confirm = () => {
    if (!code || !ready) return;
    onConfirm({ code, ...(trimmed ? { note: trimmed } : {}) });
  };

  return (
    <View className="flex-1">
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,30,61,0.55)' }]}
        onPress={onClose}
        disabled={busy}
        accessibilityLabel="Close"
      />
      <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={styles.avoid}>
        <Animated.View
          entering={SlideInDown.duration(280)}
          accessibilityViewIsModal
          style={[styles.sheet, { marginTop: insets.top + 24, paddingBottom: insets.bottom + 12 }]}
        >
          <View className="mt-2.5 h-1 w-10 self-center rounded-full bg-line" />

          <View className="flex-row items-start gap-3 px-5 pb-3 pt-4">
            <View className="h-11 w-11 items-center justify-center rounded-2xl bg-clay-soft">
              <TriangleAlert size={22} color={brand.clay} />
            </View>
            <View className="flex-1">
              <Text className="text-lg font-extrabold text-ink" accessibilityRole="header">
                {title}
              </Text>
              <Text className="mt-0.5 text-sm text-ink-soft">{description}</Text>
            </View>
            <Pressable
              onPress={onClose}
              disabled={busy}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close"
              className="h-8 w-8 items-center justify-center rounded-full bg-paper"
            >
              <X size={18} color={brand.inkSoft} />
            </Pressable>
          </View>

          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View className="gap-2" accessibilityRole="radiogroup">
              {reasons.map((r) => (
                <ReasonRow
                  key={r.code}
                  option={r}
                  selected={r.code === code}
                  disabled={busy}
                  onPress={() => select(r.code)}
                />
              ))}
            </View>

            <View className="mb-1.5 mt-4 flex-row justify-between">
              <Text className="text-sm font-bold text-ink">
                {isOther ? 'Tell us your reason' : 'Add a note'}
                <Text className="font-normal text-ink-soft">{isOther ? ' (required)' : ' (optional)'}</Text>
              </Text>
              <Text className="text-xs text-ink-soft">
                {note.length}/{NOTE_MAX}
              </Text>
            </View>
            <TextInput
              ref={inputRef}
              value={note}
              onChangeText={setNote}
              onFocus={() => {
                setFocused(true);
                // Once the keyboard is up, bring the box above it.
                setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 250);
              }}
              onBlur={() => setFocused(false)}
              editable={!busy}
              multiline
              maxLength={NOTE_MAX}
              placeholder="Write a few words…"
              placeholderTextColor={brand.inkSoft}
              accessibilityLabel={isOther ? 'Your reason, required' : 'Note, optional'}
              style={[styles.input, { borderColor: focused ? brand.teal : brand.line }]}
            />
          </ScrollView>

          <View className="gap-1 border-t border-line px-5 pt-3">
            {!!error && (
              <Text className="mb-1 text-center text-sm font-semibold text-clay" accessibilityRole="alert">
                {error}
              </Text>
            )}
            <ActionButton
              label={confirmLabel}
              loadingLabel="Cancelling…"
              variant="danger"
              size="lg"
              loading={busy}
              disabled={!ready}
              onPress={confirm}
            />
            <ActionButton label={keepLabel} variant="ghost" disabled={busy} onPress={onClose} />
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

function ReasonRow({
  option,
  selected,
  disabled,
  onPress,
}: {
  option: ReasonOption;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const Icon = option.icon;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={option.label}
      style={[
        styles.row,
        {
          borderColor: selected ? brand.teal : brand.line,
          backgroundColor: selected ? brand.tealSoft : '#FFFFFF',
        },
      ]}
    >
      <Icon size={19} color={selected ? brand.teal : brand.inkSoft} />
      <Text
        className="flex-1 text-sm text-ink"
        style={{ fontWeight: selected ? '700' : '500' }}
      >
        {option.label}
      </Text>
      <View
        style={[
          styles.radio,
          {
            borderColor: selected ? brand.teal : '#B9C0CC',
            backgroundColor: selected ? brand.teal : 'transparent',
          },
        ]}
      >
        {selected && <Check size={13} color="#fff" strokeWidth={3.5} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  avoid: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    flexShrink: 1,
    width: '100%',
    maxWidth: 576,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 16 },
  row: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderRadius: 14,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 80,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: brand.ink,
    backgroundColor: brand.paper,
    textAlignVertical: 'top',
  },
});
