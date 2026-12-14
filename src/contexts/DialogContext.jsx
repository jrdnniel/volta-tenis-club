import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  HiExclamationTriangle,
  HiInformationCircle,
  HiPencilSquare,
  HiXMark,
} from 'react-icons/hi2';

const DialogContext = createContext(null);

// oxlint-disable-next-line react/only-export-components
export const useDialog = () => {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used within a DialogProvider');
  }
  return ctx;
};

export const DialogProvider = ({ children }) => {
  const [dialog, setDialog] = useState(null);
  const [inputValue, setInputValue] = useState('');
  const resolverRef = useRef(null);
  const inputRef = useRef(null);

  const openDialog = useCallback((config) => {
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setInputValue(config.defaultValue !== undefined ? String(config.defaultValue) : '');
      setDialog(config);
    });
  }, []);

  const closeWith = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    if (resolve) resolve(result);
  }, []);

  const showAlert = useCallback(
    (message, options = {}) =>
      openDialog({
        kind: 'alert',
        title: options.title || 'Informasi',
        message: String(message || ''),
        confirmText: options.confirmText || 'OK',
        variant: options.variant || 'info',
      }),
    [openDialog]
  );

  const showConfirm = useCallback(
    (message, options = {}) =>
      openDialog({
        kind: 'confirm',
        title: options.title || 'Konfirmasi',
        message: String(message || ''),
        confirmText: options.confirmText || 'Ya, Lanjutkan',
        cancelText: options.cancelText || 'Batal',
        variant: options.variant || 'warning',
      }),
    [openDialog]
  );

  const showPrompt = useCallback(
    (message, options = {}) =>
      openDialog({
        kind: 'prompt',
        title: options.title || 'Masukkan Data',
        message: String(message || ''),
        defaultValue: options.defaultValue ?? '',
        placeholder: options.placeholder || '',
        inputType: options.inputType || 'text',
        min: options.min,
        step: options.step,
        confirmText: options.confirmText || 'Simpan',
        cancelText: options.cancelText || 'Batal',
        variant: options.variant || 'info',
      }),
    [openDialog]
  );

  useEffect(() => {
    if (!dialog) return;
    if (dialog.kind === 'prompt') {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeWith(dialog.kind === 'alert' ? undefined : dialog.kind === 'confirm' ? false : null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dialog, closeWith]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!dialog) return;
    if (dialog.kind === 'alert') closeWith(undefined);
    else if (dialog.kind === 'confirm') closeWith(true);
    else closeWith(inputValue);
  };

  const handleCancel = () => {
    if (!dialog) return;
    if (dialog.kind === 'alert') closeWith(undefined);
    else if (dialog.kind === 'confirm') closeWith(false);
    else closeWith(null);
  };

  const isDanger = dialog?.variant === 'danger';
  const Icon =
    dialog?.kind === 'prompt'
      ? HiPencilSquare
      : dialog?.variant === 'danger' || dialog?.variant === 'warning'
        ? HiExclamationTriangle
        : HiInformationCircle;

  return (
    <DialogContext.Provider value={{ showAlert, showConfirm, showPrompt }}>
      {children}
      {dialog &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={handleCancel}
            className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-[#181A18]/55 backdrop-blur-[1px]"
          >
            <form
              onSubmit={handleSubmit}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-2xl border border-[rgba(24,26,24,0.12)] shadow-[0_16px_40px_rgba(24,26,24,0.2)] overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[rgba(24,26,24,0.08)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isDanger
                        ? 'bg-[#FCEEEE] text-[#8E2A2A]'
                        : dialog.variant === 'warning'
                          ? 'bg-[#FFFBEB] text-[#92400E]'
                          : 'bg-[#EEF4F0] text-[#163D2B]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm sm:text-base font-semibold text-[#181A18] truncate">
                    {dialog.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="w-8 h-8 rounded-lg text-[#666B66] hover:text-[#181A18] hover:bg-[#F4F2EC] flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Tutup"
                >
                  <HiXMark className="w-4 h-4" />
                </button>
              </div>

              <div className="px-5 py-4 space-y-3">
                <p className="text-sm text-[#525652] whitespace-pre-line leading-relaxed">
                  {dialog.message}
                </p>

                {dialog.kind === 'prompt' && (
                  <input
                    ref={inputRef}
                    type={dialog.inputType}
                    min={dialog.min}
                    step={dialog.step}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder={dialog.placeholder}
                    className="w-full px-3.5 py-2.5 text-sm text-[#181A18] bg-[#FAF8F3] border border-[rgba(24,26,24,0.16)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#163D2B]/20 focus:border-[#163D2B]"
                  />
                )}
              </div>

              <div className="px-5 py-3.5 bg-[#FAF8F3] border-t border-[rgba(24,26,24,0.08)] flex items-center justify-end gap-2">
                {dialog.kind !== 'alert' && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="h-9 px-4 rounded-lg text-xs sm:text-sm font-medium bg-white text-[#525652] border border-[rgba(24,26,24,0.14)] hover:bg-[#F0EEE8] transition-colors cursor-pointer"
                  >
                    {dialog.cancelText}
                  </button>
                )}
                <button
                  type="submit"
                  className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer ${
                    isDanger
                      ? 'bg-[#991B1B] hover:bg-[#7F1D1D]'
                      : 'bg-[#163D2B] hover:bg-[#112F21]'
                  }`}
                >
                  {dialog.confirmText}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </DialogContext.Provider>
  );
};
