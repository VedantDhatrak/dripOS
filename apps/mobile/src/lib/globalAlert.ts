import type {
  DialogAction,
  DialogOptions,
  DialogVariant,
} from '../context/DialogContext';

type DialogHandler = (options: DialogOptions) => void;

let registeredHandler: DialogHandler | null = null;
const pendingQueue: DialogOptions[] = [];

export function registerGlobalAlertHandler(handler: DialogHandler | null) {
  registeredHandler = handler;
  if (handler && pendingQueue.length > 0) {
    while (pendingQueue.length > 0) {
      const next = pendingQueue.shift();
      if (next) handler(next);
    }
  }
}

function dispatch(options: DialogOptions) {
  if (registeredHandler) {
    registeredHandler(options);
  } else {
    pendingQueue.push(options);
  }
}

/**
 * Global alert API usable from any screen, component, hook, or service.
 * All UI and behavior is controlled in one place: `src/context/DialogContext.tsx`.
 */
export const GlobalAlert = {
  show(options: DialogOptions) {
    dispatch(options);
  },

  alert(
    title: string,
    message?: string,
    actions?: DialogAction[],
    variant?: DialogVariant
  ) {
    dispatch({ title, message, actions, variant });
  },

  info(title: string, message?: string, actions?: DialogAction[]) {
    dispatch({ title, message, actions, variant: 'info' });
  },

  success(title: string, message?: string, actions?: DialogAction[]) {
    dispatch({ title, message, actions, variant: 'success' });
  },

  warning(title: string, message?: string, actions?: DialogAction[]) {
    dispatch({ title, message, actions, variant: 'warning' });
  },

  error(title: string, message?: string, actions?: DialogAction[]) {
    dispatch({ title, message, actions, variant: 'error' });
  },

  confirm(
    title: string,
    message: string,
    onConfirm: () => void,
    options?: {
      confirmText?: string;
      cancelText?: string;
      destructive?: boolean;
      variant?: DialogVariant;
    }
  ) {
    dispatch({
      title,
      message,
      variant: options?.variant ?? (options?.destructive ? 'warning' : 'info'),
      actions: [
        { text: options?.cancelText ?? 'Cancel', style: 'cancel' },
        {
          text: options?.confirmText ?? 'Confirm',
          style: options?.destructive ? 'destructive' : 'default',
          onPress: onConfirm,
        },
      ],
    });
  },
};

