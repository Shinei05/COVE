/**
 * ─── Toast & Confirm — Usage Reference ──────────────────────────────────────
 *
 * TOAST
 * ──────
 * import { useToast } from '../contexts/ToastContext';
 *
 * const { success, error, warning, info, toast, dismiss } = useToast();
 *
 * // Shorthand
 * success('Saved!', 'Your changes have been saved.');
 * error('Failed', 'Could not connect to the server.');
 * warning('Heads up', 'This action cannot be undone.');
 * info('FYI', 'A new version is available.');
 *
 * // Full control
 * const id = toast({
 *   variant: 'success',
 *   title: 'Upload complete',
 *   message: '3 files uploaded successfully.',
 *   duration: 6000,       // ms — omit for 4s default, 0 for persistent
 * });
 * dismiss(id);            // manually dismiss
 *
 *
 * CONFIRM
 * ────────
 * import { useConfirm } from '../contexts/ConfirmContext';
 *
 * const { confirm } = useConfirm();
 *
 * // Basic — awaitable, resolves true (confirm) or false (cancel/escape)
 * const ok = await confirm({
 *   title: 'Delete board',
 *   message: 'This will permanently delete the board and all its cards.',
 *   variant: 'danger',                   // 'danger' | 'warning' | 'success' | 'info'
 *   confirmLabel: 'Yes, delete',
 *   cancelLabel: 'Keep it',
 * });
 * if (ok) deleteBoard(id);
 *
 * // Custom icon
 * import { LogOut } from 'lucide-react';
 * const ok = await confirm({
 *   title: 'Log Out',
 *   message: 'Are you sure you want to log out of your account?',
 *   variant: 'danger',
 *   icon: LogOut,
 *   confirmLabel: 'Log Out',
 * });
 *
 *
 * VARIANT COLOURS
 * ────────────────
 * success  → green    (default icon: CheckCircle2)
 * error    → red      (default icon: XCircle)        [toast only]
 * warning  → amber    (default icon: AlertTriangle)
 * info     → blue     (default icon: Info)
 * danger   → red      (default icon: Trash2)         [confirm only]
 */
export {};
