import { Modal, Pressable, Text, View } from 'react-native';

import { ActionButton } from './ActionButton';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'success' | 'danger' | 'primary';
  /** Shows a spinner on the confirm button and locks both buttons. */
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Centered yes/no confirmation. Tapping outside or Android back = "No". */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Yes',
  cancelLabel = 'No',
  variant = 'primary',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const close = () => {
    if (!busy) onCancel();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <Pressable
        className="flex-1 items-center justify-center bg-black/50 px-6"
        onPress={close}
        accessibilityLabel={cancelLabel}
      >
        {/* Swallow taps on the card so they don't close the dialog. */}
        <Pressable
          className="w-full max-w-sm rounded-3xl bg-white p-5"
          onPress={() => {}}
          accessibilityViewIsModal
        >
          <Text className="text-center text-lg font-extrabold text-ink" accessibilityRole="header">
            {title}
          </Text>
          {!!message && <Text className="mt-1.5 text-center text-sm text-ink-soft">{message}</Text>}
          <View className="mt-5 flex-row gap-2.5">
            <ActionButton flex={1} label={cancelLabel} variant="outline" disabled={busy} onPress={onCancel} />
            <ActionButton
              flex={1}
              label={confirmLabel}
              variant={variant}
              loading={busy}
              loadingLabel={confirmLabel}
              disabled={busy}
              onPress={onConfirm}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
