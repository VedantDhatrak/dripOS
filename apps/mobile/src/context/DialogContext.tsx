import { Ionicons } from '@expo/vector-icons';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { GlassView } from '../components/GlassView';
import { registerGlobalAlertHandler } from '../lib/globalAlert';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

export type DialogVariant = 'info' | 'success' | 'warning' | 'error';

export interface DialogAction {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface DialogOptions {
  title: string;
  message?: string;
  variant?: DialogVariant;
  actions?: DialogAction[];
}

interface DialogContextValue {
  showDialog: (options: DialogOptions) => void;
  alert: (
    title: string,
    message?: string,
    actions?: DialogAction[],
    variant?: DialogVariant
  ) => void;
}

const DialogContext = createContext<DialogContextValue | null>(null);

function inferVariant(title: string, actions?: DialogAction[]): DialogVariant {
  if (actions?.some((a) => a.style === 'destructive')) {
    return 'warning';
  }
  const lower = title.toLowerCase();
  if (
    lower.includes('fail') ||
    lower.includes('error') ||
    lower.includes('invalid') ||
    lower.includes('mismatch') ||
    lower.includes('weak') ||
    lower.includes('missing') ||
    lower.includes('denied') ||
    lower.includes('cannot') ||
    lower.includes('required')
  ) {
    return 'error';
  }
  if (
    lower.includes('logged') ||
    lower.includes('sent') ||
    lower.includes('updated') ||
    lower.includes('saved') ||
    lower.includes('success')
  ) {
    return 'success';
  }
  if (lower.includes('no new') || lower.includes('no rescue') || lower.includes('empty')) {
    return 'warning';
  }
  return 'info';
}

export function DialogProvider({ children }: { children: ReactNode }) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [queue, setQueue] = useState<DialogOptions[]>([]);

  const current = queue[0] ?? null;

  const showDialog = useCallback((options: DialogOptions) => {
    setQueue((prev) => [...prev, options]);
  }, []);

  useEffect(() => {
    registerGlobalAlertHandler(showDialog);
    return () => registerGlobalAlertHandler(null);
  }, [showDialog]);

  const alert = useCallback(
    (
      title: string,
      message?: string,
      actions?: DialogAction[],
      variant?: DialogVariant
    ) => {
      showDialog({
        title,
        message,
        actions,
        variant: variant ?? inferVariant(title, actions),
      });
    },
    [showDialog]
  );

  const dismiss = useCallback(() => {
    setQueue((prev) => prev.slice(1));
  }, []);

  const handleActionPress = (action?: DialogAction) => {
    dismiss();
    action?.onPress?.();
  };

  const resolvedActions: DialogAction[] =
    current?.actions && current.actions.length > 0
      ? current.actions
      : [{ text: 'OK', style: 'default' }];

  const variant: DialogVariant =
    current?.variant ??
    (current ? inferVariant(current.title, current.actions) : 'info');

  const iconConfig = (() => {
    switch (variant) {
      case 'success':
        return {
          name: 'checkmark-circle' as const,
          color: palette.success,
          bg: palette.successSoft,
          border: palette.successBorder,
        };
      case 'error':
        return {
          name: 'alert-circle' as const,
          color: palette.danger,
          bg: palette.dangerSoft,
          border: palette.dangerBorder,
        };
      case 'warning':
        return {
          name: 'warning' as const,
          color: palette.warning,
          bg: palette.warningSoft,
          border: palette.warningBorder,
        };
      default:
        return {
          name: 'sparkles' as const,
          color: palette.secondaryLight,
          bg: palette.secondarySoft,
          border: palette.secondaryBorder,
        };
    }
  })();

  const cancelAction = resolvedActions.find((a) => a.style === 'cancel');

  return (
    <DialogContext.Provider value={{ showDialog, alert }}>
      {children}
      <Modal
        visible={Boolean(current)}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => {
          if (cancelAction) {
            handleActionPress(cancelAction);
          } else if (resolvedActions.length === 1) {
            handleActionPress(resolvedActions[0]);
          } else {
            dismiss();
          }
        }}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            if (cancelAction) {
              handleActionPress(cancelAction);
            } else if (resolvedActions.length === 1) {
              handleActionPress(resolvedActions[0]);
            }
          }}
        >
          <Pressable style={styles.cardWrap} onPress={() => undefined}>
            <GlassView variant="elevated" blur style={styles.card}>
              <View
                style={[
                  styles.iconBadge,
                  {
                    backgroundColor: iconConfig.bg,
                    borderColor: iconConfig.border,
                  },
                ]}
              >
                <Ionicons
                  name={iconConfig.name}
                  size={24}
                  color={iconConfig.color}
                />
              </View>

              <Text style={styles.title}>{current?.title}</Text>
              {current?.message ? (
                <Text style={styles.message}>{current.message}</Text>
              ) : null}

              <View
                style={[
                  styles.actionsRow,
                  resolvedActions.length > 2 && styles.actionsCol,
                ]}
              >
                {resolvedActions.map((action, idx) => {
                  const isCancel = action.style === 'cancel';
                  const isDestructive = action.style === 'destructive';
                  return (
                    <Pressable
                      key={`${action.text}-${idx}`}
                      onPress={() => handleActionPress(action)}
                      style={[
                        styles.btn,
                        resolvedActions.length <= 2 && styles.btnFlex,
                        isCancel
                          ? styles.btnCancel
                          : isDestructive
                            ? styles.btnDestructive
                            : styles.btnPrimary,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={action.text}
                    >
                      <Text
                        style={[
                          styles.btnText,
                          isCancel
                            ? styles.btnTextCancel
                            : isDestructive
                              ? styles.btnTextDestructive
                              : styles.btnTextPrimary,
                        ]}
                      >
                        {action.text}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </GlassView>
          </Pressable>
        </Pressable>
      </Modal>
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used inside DialogProvider');
  }
  return ctx;
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  backdrop: {
    flex: 1,
    backgroundColor: p.backdrop,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    padding: 24,
  },
  cardWrap: {
    width: '100%' as const,
    maxWidth: 360,
  },
  card: {
    borderRadius: 24,
    padding: 22,
    alignItems: 'center' as const,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginBottom: 14,
  },
  title: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 18,
    textAlign: 'center' as const,
    marginBottom: 6,
  },
  message: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center' as const,
    marginBottom: 20,
  },
  actionsRow: {
    flexDirection: 'row' as const,
    gap: 10,
    width: '100%' as const,
  },
  actionsCol: {
    flexDirection: 'column' as const,
  },
  btn: {
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  btnFlex: {
    flex: 1,
  },
  btnPrimary: {
    backgroundColor: p.secondary,
    borderColor: p.secondaryBorder,
  },
  btnCancel: {
    backgroundColor: p.glassSurface,
    borderColor: p.glassBorder,
  },
  btnDestructive: {
    backgroundColor: p.dangerSoft,
    borderColor: p.dangerBorder,
  },
  btnText: {
    ...t.button,
    fontSize: 14,
  },
  btnTextPrimary: {
    color: p.onSecondary,
  },
  btnTextCancel: {
    color: p.textSecondary,
  },
  btnTextDestructive: {
    color: p.danger,
  },
});

