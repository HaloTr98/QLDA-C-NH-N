import { Pin, Plus, Save, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { MediaJob, ProductionNote } from '../../types/crm';
import { formatRelativeTimestampVN } from '../../utils/dateUtils';

interface ProductionNotesViewProps {
  notes: ProductionNote[];
  jobs: MediaJob[];
  onCreateNote: (input: { jobId?: string; title?: string }) => Promise<ProductionNote>;
  onSaveNote: (
    noteId: string,
    updates: { jobId?: string; title?: string; content?: string; pinned?: boolean }
  ) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
}

export function ProductionNotesView({
  notes,
  jobs,
  onCreateNote,
  onSaveNote,
  onDeleteNote,
}: ProductionNotesViewProps) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id ?? null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftJobId, setDraftJobId] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...notes]
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, search]);

  const activeNote =
    filteredNotes.find((n) => n.id === selectedId) ?? filteredNotes[0] ?? null;

  useEffect(() => {
    if (activeNote) {
      setDraftTitle(activeNote.title);
      setDraftContent(activeNote.content);
      setDraftJobId(activeNote.jobId);
      setIsDirty(false);
      setConfirmDelete(false);
    }
  }, [activeNote?.id]);

  const commitDraft = async () => {
    if (!activeNote || !isDirty) return;
    await onSaveNote(activeNote.id, {
      title: draftTitle,
      content: draftContent,
      jobId: draftJobId,
    });
    setIsDirty(false);
  };

  const handleCreate = async () => {
    if (isDirty) await commitDraft();
    const created = await onCreateNote({ title: 'Ghi chú sản xuất mới' });
    setSelectedId(created.id);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 border-b border-white/60 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-white/10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#E2EEF5]">
            Ghi chú sản xuất &amp; Bảng giá OS
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#E2EEF5]/70">
            Lưu bảng giá outsource, thiết bị thuê, call sheet và tự đồng bộ khi bạn lưu
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleCreate()}
          className="glass-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Tạo ghi chú mới</span>
        </button>
      </div>

      <div className="glass-panel grid min-h-[520px] grid-cols-1 overflow-hidden rounded-3xl lg:grid-cols-12">
        {/* Note List */}
        <div className="flex flex-col border-b border-white/55 lg:col-span-4 lg:border-r lg:border-b-0 dark:border-white/10">
          <div className="border-b border-white/55 p-3 dark:border-white/10">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-[#6EB6C7]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm ghi chú..."
                className="glass-input h-8.5 w-full rounded-xl pr-2.5 pl-8.5 text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-[#E2EEF5] dark:placeholder:text-[#E2EEF5]/45"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {filteredNotes.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-slate-500 dark:text-[#E2EEF5]/60">
                Chưa có ghi chú nào.
              </div>
            ) : (
              <ul className="divide-y divide-white/45 dark:divide-white/8">
                {filteredNotes.map((note) => {
                  const isSel = activeNote?.id === note.id;
                  return (
                    <li key={note.id}>
                      <button
                        type="button"
                        onClick={async () => {
                          if (isDirty) await commitDraft();
                          setSelectedId(note.id);
                        }}
                        className={`block w-full px-4 py-3 text-left transition-colors ${
                          isSel
                            ? 'bg-[#3B62C4]/14 dark:bg-[#3B62C4]/25'
                            : 'hover:bg-white/40 dark:hover:bg-white/6'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-[#E2EEF5]">
                            {note.title}
                          </span>
                          {note.pinned && (
                            <Pin className="h-3 w-3 shrink-0 text-[#4A43A8] dark:text-[#2CE6B8]" />
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                          {note.content || 'Chưa có nội dung...'}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Editor */}
        <div className="flex flex-col lg:col-span-8">
          {activeNote ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/55 bg-white/25 px-5 py-3 dark:border-white/10 dark:bg-white/5">
                <select
                  aria-label="Liên kết dự án"
                  value={draftJobId}
                  onChange={(e) => {
                    setDraftJobId(e.target.value);
                    setIsDirty(true);
                  }}
                  className="glass-input h-8.5 max-w-[240px] rounded-xl px-2.5 text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
                >
                  <option value="" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                    Ghi chú chung (không gắn job)
                  </option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id} className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                      {j.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!isDirty}
                    onClick={() => void commitDraft()}
                    className="glass-btn-primary inline-flex h-8.5 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold disabled:opacity-45 whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{isDirty ? 'Lưu thay đổi' : 'Đã lưu'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void onSaveNote(activeNote.id, { pinned: !activeNote.pinned })
                    }
                    className={`inline-flex h-8.5 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                      activeNote.pinned
                        ? 'bg-[#4A43A8]/15 text-[#4A43A8] dark:bg-[#2CE6B8]/20 dark:text-[#2CE6B8]'
                        : 'glass-btn text-slate-700 dark:text-[#E2EEF5]'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                    <span>{activeNote.pinned ? 'Đã ghim' : 'Ghim'}</span>
                  </button>

                  {confirmDelete ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void onDeleteNote(activeNote.id)}
                        className="h-8.5 rounded-xl bg-red-600 px-2.5 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        Xóa luôn
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="glass-btn h-8.5 rounded-xl px-2 text-xs text-slate-700 dark:text-[#E2EEF5]"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      aria-label="Xóa ghi chú"
                      className="flex h-8.5 w-8.5 items-center justify-center rounded-xl text-slate-500 hover:bg-red-500/15 hover:text-red-600 dark:text-[#E2EEF5]/60 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col p-6">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => {
                    setDraftTitle(e.target.value);
                    setIsDirty(true);
                  }}
                  onBlur={() => void commitDraft()}
                  placeholder="Tiêu đề ghi chú..."
                  className="w-full bg-transparent text-lg font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#E2EEF5]"
                />
                <textarea
                  value={draftContent}
                  onChange={(e) => {
                    setDraftContent(e.target.value);
                    setIsDirty(true);
                  }}
                  onBlur={() => void commitDraft()}
                  placeholder="Nội dung ghi chú..."
                  className="mt-4 min-h-[320px] flex-1 resize-none bg-transparent text-sm leading-7 text-slate-700 placeholder:text-slate-400 focus:outline-none dark:text-[#E2EEF5]/85"
                />
                <div className="mt-3 border-t border-white/55 pt-2.5 font-mono text-[11px] text-slate-500 tabular-nums dark:border-white/10 dark:text-[#6EB6C7]/80">
                  Cập nhật gần nhất: {formatRelativeTimestampVN(activeNote.updatedAt)}
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-10 text-xs text-slate-500 dark:text-[#E2EEF5]/60">
              Chọn hoặc tạo một ghi chú sản xuất mới.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
