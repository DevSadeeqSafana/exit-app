import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme';
import type { IconName } from './dashboard';

// The app's own dialog, in place of the system Alert. Same call as Alert.alert:
//   appAlert(title, message?, buttons?, options?)
// buttons: [{ text, style: 'default' | 'cancel' | 'destructive', onPress }]; none = one "OK".
// Dialogs queue: a dialog opened from a button's onPress shows after the current one closes.
// Mount <AppDialogHost /> once, in the root layout.

const c = theme.colors;

export type DialogButton = { text?: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void };
export type DialogTone = 'info' | 'success' | 'warning' | 'danger';
export type DialogOptions = { tone?: DialogTone; icon?: IconName };

type Dialog = { id: number; title: string; message?: string; buttons: DialogButton[]; tone: DialogTone; icon: IconName };

const TONES: Record<DialogTone, { fg: string; bg: string; icon: IconName }> = {
  info: { fg: c.navySoft, bg: '#e4eefc', icon: 'information-circle' },
  success: { fg: c.emerald, bg: '#e3f5ee', icon: 'checkmark-circle' },
  warning: { fg: c.amber, bg: '#fdf1df', icon: 'help-circle' },
  danger: { fg: c.danger, bg: '#fbe9e7', icon: 'alert-circle' }
};

const ERROR_TITLE = /unable|could not|cannot|failed|not done|not started|not allowed|not recorded|unavailable|error/i;
const SUCCESS_TITLE = /cancelled|saved|done|success|added|recorded|submitted/i;

// The tone a dialog gets when the caller does not say: from its buttons and title.
function inferTone(title: string, buttons: DialogButton[]): DialogTone {
  if (buttons.some((b) => b.style === 'destructive')) return 'danger';
  if (ERROR_TITLE.test(title)) return 'danger';
  if (buttons.length > 1) return 'warning';
  if (SUCCESS_TITLE.test(title)) return 'success';
  return 'info';
}

/* ------------------------------ Store ------------------------------ */

let queue: Dialog[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const current = () => queue[0] || null;

export function appAlert(title: string, message?: string, buttons?: DialogButton[], options: DialogOptions = {}) {
  const list = buttons && buttons.length ? buttons : [{ text: 'OK' }];
  const tone = options.tone || inferTone(title, list);
  queue = [...queue, { id: nextId++, title, message, buttons: list, tone, icon: options.icon || TONES[tone].icon }];
  emit();
}

function close(dialog: Dialog, button?: DialogButton) {
  queue = queue.filter((d) => d.id !== dialog.id);
  emit();
  button?.onPress?.();
}

/* ------------------------------ View ------------------------------ */

export function AppDialogHost() {
  const dialog = useSyncExternalStore(subscribe, current, current);
  const [scale] = useState(() => new Animated.Value(0.92));
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!dialog) return;
    scale.setValue(0.92);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 7, tension: 90 }),
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true })
    ]).start();
  }, [dialog, scale, opacity]);

  if (!dialog) return null;
  const tone = TONES[dialog.tone];
  const cancel = dialog.buttons.find((b) => b.style === 'cancel');
  // Cancel first (left / top), the main action last (right / bottom).
  const ordered = [...dialog.buttons.filter((b) => b.style === 'cancel'), ...dialog.buttons.filter((b) => b.style !== 'cancel')];
  const stacked = ordered.length > 2 || ordered.some((b) => (b.text || '').length > 16);

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => close(dialog, cancel || (dialog.buttons.length === 1 ? dialog.buttons[0] : undefined))}>
      <View style={styles.backdrop}>
        <Animated.View style={[styles.card, { opacity, transform: [{ scale }] }]} accessibilityRole="alert">
          <View style={[styles.iconWrap, { backgroundColor: tone.bg }]}>
            <Ionicons name={dialog.icon} size={30} color={tone.fg} />
          </View>
          <Text style={styles.title}>{dialog.title}</Text>
          {dialog.message ? <Text style={styles.message}>{dialog.message}</Text> : null}
          <View style={[styles.buttons, stacked && styles.buttonsStacked]}>
            {ordered.map((button, index) => {
              const kind = button.style === 'cancel' ? 'ghost' : button.style === 'destructive' ? 'danger' : 'primary';
              return (
                <Pressable
                  key={`${button.text || 'OK'}-${index}`}
                  onPress={() => close(dialog, button)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.button,
                    !stacked && styles.buttonRow,
                    kind === 'primary' && styles.primary,
                    kind === 'danger' && styles.danger,
                    kind === 'ghost' && styles.ghost,
                    pressed && styles.pressed
                  ]}
                >
                  <Text style={[styles.buttonText, kind === 'ghost' ? styles.ghostText : styles.solidText]} numberOfLines={1}>
                    {button.text || 'OK'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(11, 42, 91, 0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: c.white,
    borderRadius: theme.radius.lg,
    paddingTop: 26,
    paddingHorizontal: 22,
    paddingBottom: 20,
    alignItems: 'center',
    shadowColor: '#0b2a5b',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12
  },
  iconWrap: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { color: c.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  message: { color: '#3d4f66', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 22, alignSelf: 'stretch' },
  buttonsStacked: { flexDirection: 'column-reverse' },
  button: { minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  buttonRow: { flex: 1 },
  primary: { backgroundColor: c.navy },
  danger: { backgroundColor: c.danger },
  ghost: { backgroundColor: c.slate, borderWidth: 1, borderColor: c.border },
  pressed: { opacity: 0.8 },
  buttonText: { fontSize: 15, fontWeight: '700' },
  solidText: { color: c.white },
  ghostText: { color: c.navy }
});
