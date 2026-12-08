import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Check, ArrowUp, ArrowDown, Trash2, Eraser } from 'lucide-react';

interface EditableTextProps {
  value: string;
  onChange: (newValue: string) => void;
  className?: string;
  multiline?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  darkSurface?: boolean;
  readOnly?: boolean;
  editTitle?: string;
  quickOptions?: string[];
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDeleteRow?: () => void;
}

function isMobileTouchViewport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia('(max-width: 767px)').matches ||
      window.matchMedia('(pointer: coarse)').matches
    );
  } catch {
    return window.innerWidth < 768;
  }
}

export const EditableText: React.FC<EditableTextProps> = ({
  value,
  onChange,
  className = '',
  multiline = false,
  placeholder = '',
  ariaLabel,
  darkSurface = false,
  readOnly = false,
  editTitle,
  quickOptions,
  onMoveUp,
  onMoveDown,
  onDeleteRow,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [isMobileModal, setIsMobileModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      const el = inputRef.current;
      // Delay slight tick on mobile portal mount so focus works cleanly without viewport jump
      const timer = setTimeout(() => {
        el.focus();
        if (!isMobileModal && typeof el.select === 'function') {
          el.select();
        }
      }, isMobileModal ? 40 : 0);
      return () => clearTimeout(timer);
    }
  }, [isEditing, isMobileModal]);

  const startEditing = () => {
    if (readOnly) return;
    setDraft(value);
    setConfirmDelete(false);
    setIsMobileModal(isMobileTouchViewport());
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setDraft(value);
    setConfirmDelete(false);
    setIsEditing(false);
  };

  const commit = (overrideValue?: string) => {
    const finalValue = overrideValue !== undefined ? overrideValue : draft;
    setIsEditing(false);
    setConfirmDelete(false);
    if (finalValue !== value) {
      onChange(finalValue);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      cancelEditing();
    } else if (e.key === 'Enter' && (!multiline || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      commit();
    }
  };

  const renderFormattedLine = (line: string) => {
    if (/\(Modificatif\)/i.test(line)) {
      const parts = line.split(/(\(Modificatif\))/i);
      return parts.map((part, pIdx) =>
        /^\(Modificatif\)$/i.test(part) ? (
          <strong key={pIdx} className="font-bold text-black font-pdf">
            (Modificatif)
          </strong>
        ) : (
          <React.Fragment key={pIdx}>{part}</React.Fragment>
        )
      );
    }
    return line;
  };

  if (readOnly) {
    return (
      <span className={`inline-block select-text ${className}`}>
        {value ? (
          value.split('\n').map((line, i, arr) => (
            <React.Fragment key={i}>
              {renderFormattedLine(line)}
              {i < arr.length - 1 && <br />}
            </React.Fragment>
          ))
        ) : placeholder ? (
          <span className="no-print text-[10px] italic opacity-30">{placeholder}</span>
        ) : null}
      </span>
    );
  }

  // Inline desktop input mode
  if (isEditing && !isMobileModal) {
    if (multiline) {
      return (
        <textarea
          ref={(el) => {
            inputRef.current = el;
          }}
          value={draft}
          aria-label={ariaLabel || placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => commit()}
          onKeyDown={handleKeyDown}
          rows={Math.max(2, draft.split('\n').length)}
          className={`w-full rounded px-1 py-0.5 text-center font-pdf outline-none ring-2 ${
            darkSurface
              ? 'bg-neutral-900 text-white ring-amber-400'
              : 'bg-amber-50 text-black ring-slate-900'
          } ${className}`}
        />
      );
    }
    return (
      <input
        ref={(el) => {
          inputRef.current = el;
        }}
        type="text"
        value={draft}
        aria-label={ariaLabel || placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => commit()}
        onKeyDown={handleKeyDown}
        className={`w-full min-w-[24px] rounded px-1 py-0.5 text-inherit font-pdf outline-none ring-2 ${
          darkSurface
            ? 'bg-neutral-900 text-white ring-amber-400'
            : 'bg-amber-50 text-black ring-slate-900'
        } ${className}`}
      />
    );
  }

  const mobileSheet =
    isEditing && isMobileModal && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="no-print fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={cancelEditing}
          >
            <div
              className="w-full sm:max-w-md bg-white text-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drag handle */}
              <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
                <div className="w-10 h-1.5 bg-slate-300 rounded-full" />
              </div>

              {/* Header */}
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {editTitle || ariaLabel || placeholder || 'Modifier le texte'}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Édition directe du document PDF
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cancelEditing}
                  aria-label="Fermer"
                  className="min-h-[44px] min-w-[44px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-4 space-y-4 overflow-y-auto">
                {/* Quick select chips when available */}
                {quickOptions && quickOptions.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Choix rapides (1 clic)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {quickOptions.map((opt) => {
                        const isSelected = draft.trim() === opt.trim();
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => commit(opt)}
                            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-bold border transition-colors whitespace-pre-line text-center ${
                              isSelected
                                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                            }`}
                          >
                            {opt.replace(/\n/g, ' · ')}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Legible 16px input (prevents iOS/Android auto-zoom) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Saisie manuelle
                    </label>
                    {draft && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraft('');
                          inputRef.current?.focus();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 min-h-[36px]"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        <span>Effacer</span>
                      </button>
                    )}
                  </div>
                  {multiline ? (
                    <textarea
                      ref={(el) => {
                        inputRef.current = el;
                      }}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={handleKeyDown}
                      rows={Math.max(3, Math.min(6, draft.split('\n').length + 1))}
                      placeholder={placeholder || 'Saisir le texte...'}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-base text-slate-900 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 outline-none"
                    />
                  ) : (
                    <input
                      ref={(el) => {
                        inputRef.current = el;
                      }}
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={placeholder || 'Saisir la valeur...'}
                      className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base font-semibold text-slate-900 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 outline-none"
                    />
                  )}
                </div>

                {/* Touch-friendly row reorder & delete actions */}
                {(onMoveUp || onMoveDown || onDeleteRow) && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Actions sur la ligne
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {onMoveUp && (
                        <button
                          type="button"
                          onClick={() => {
                            onMoveUp();
                            setIsEditing(false);
                          }}
                          className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <ArrowUp className="w-4 h-4" />
                          <span>Monter</span>
                        </button>
                      )}
                      {onMoveDown && (
                        <button
                          type="button"
                          onClick={() => {
                            onMoveDown();
                            setIsEditing(false);
                          }}
                          className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <ArrowDown className="w-4 h-4" />
                          <span>Descendre</span>
                        </button>
                      )}
                      {onDeleteRow && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirmDelete) {
                              setConfirmDelete(true);
                            } else {
                              onDeleteRow();
                              setIsEditing(false);
                            }
                          }}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                            confirmDelete
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>{confirmDelete ? 'Confirmer' : 'Supprimer'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Bottom CTA Row */}
              <div className="p-4 pt-3 border-t border-slate-100 bg-white grid grid-cols-2 gap-2.5 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={cancelEditing}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => commit()}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>Valider</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <span
        role="textbox"
        aria-multiline={multiline}
        data-editable-pdf="true"
        tabIndex={0}
        aria-label={ariaLabel || value || placeholder}
        title="Cliquer pour modifier"
        onClick={(e) => {
          e.stopPropagation();
          startEditing();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            startEditing();
          }
        }}
        className={`editable-pdf-text inline-block cursor-pointer rounded-sm transition-colors duration-150 ${
          darkSurface
            ? 'hover:bg-white/20 focus-visible:ring-1 focus-visible:ring-amber-300'
            : 'hover:bg-amber-200/60 focus-visible:ring-1 focus-visible:ring-slate-900'
        } ${!value ? 'min-w-[32px] min-h-[18px] opacity-40' : ''} ${className}`}
      >
        {value ? (
          value.split('\n').map((line, i, arr) => (
            <React.Fragment key={i}>
              {renderFormattedLine(line)}
              {i < arr.length - 1 && <br />}
            </React.Fragment>
          ))
        ) : placeholder ? (
          <span className="no-print text-[10px] italic opacity-50">{placeholder}</span>
        ) : null}
      </span>
      {mobileSheet}
    </>
  );
};
