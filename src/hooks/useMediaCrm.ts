import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CSV_SOURCE_NAME,
  INITIAL_JOB_EXPENSES,
  INITIAL_MEDIA_JOBS,
  INITIAL_PRODUCTION_NOTES,
} from '../data/initialMediaJobs';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  FIELD_LIMITS,
  JobExpense,
  JobExpenseInput,
  JobStatus,
  MediaJob,
  MediaJobInput,
  ProductionNote,
  SyncState,
  ThemeMode,
} from '../types/crm';
import {
  clampMoney,
  clampProfit,
  computeJobDebt,
  normalizeExpenseCategory,
  normalizeJobStatus,
  normalizeMediaType,
} from '../utils/crmCsvParser';
import { getTodayISO } from '../utils/dateUtils';

const JOBS_STORAGE_KEY = 'media_crm_long_jobs_v2';
const NOTES_STORAGE_KEY = 'media_crm_long_notes_v2';
const EXPENSES_STORAGE_KEY = 'media_crm_long_expenses_v1';
const THEME_STORAGE_KEY = 'media_crm_long_theme_v2';

function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return `${prefix}_${rand}`;
}

function loadLocalJobs(): MediaJob[] {
  try {
    const raw = window.localStorage.getItem(JOBS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return (parsed as MediaJob[]).map((j) => {
          const status = normalizeJobStatus(String(j.status ?? ''));
          const quoteAmount = clampMoney(Number(j.quoteAmount ?? 0));
          const depositAmount = clampMoney(Number(j.depositAmount ?? 0));
          return {
            ...j,
            status,
            quoteAmount,
            depositAmount,
            debtAmount: computeJobDebt(quoteAmount, depositAmount, status),
          };
        });
      }
    }
  } catch {
    // Fallback to initial 61 rows
  }
  return INITIAL_MEDIA_JOBS;
}

function loadLocalNotes(): ProductionNote[] {
  try {
    const raw = window.localStorage.getItem(NOTES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as ProductionNote[];
      }
    }
  } catch {
    // Fallback to initial notes
  }
  return INITIAL_PRODUCTION_NOTES;
}

function loadLocalExpenses(): JobExpense[] {
  try {
    const raw = window.localStorage.getItem(EXPENSES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return (parsed as JobExpense[]).map((e) => ({
          id: String(e.id ?? makeSafeId('exp')),
          jobId: String(e.jobId ?? ''),
          partnerName: String(e.partnerName ?? 'Đối tác chưa đặt tên').slice(
            0,
            FIELD_LIMITS.partnerNameMax
          ),
          category: normalizeExpenseCategory(String(e.category ?? '')),
          roleNote: String(e.roleNote ?? '').slice(0, FIELD_LIMITS.roleNoteMax),
          amount: clampMoney(Number(e.amount ?? 0)),
          paid: Boolean(e.paid),
          paidDate: e.paid
            ? String(e.paidDate ?? '').slice(0, FIELD_LIMITS.dateMax)
            : '',
        }));
      }
    }
  } catch {
    // Fallback to extracted expenses
  }
  return INITIAL_JOB_EXPENSES;
}

function sanitizeExpenseFields(input: JobExpenseInput) {
  const paid = Boolean(input.paid);
  return {
    jobId: input.jobId.trim().slice(0, 128),
    partnerName: (input.partnerName.trim() || 'Đối tác chưa đặt tên').slice(
      0,
      FIELD_LIMITS.partnerNameMax
    ),
    category: normalizeExpenseCategory(input.category),
    roleNote: input.roleNote.trim().slice(0, FIELD_LIMITS.roleNoteMax),
    amount: clampMoney(input.amount),
    paid,
    paidDate: paid ? input.paidDate.trim().slice(0, FIELD_LIMITS.dateMax) : '',
  };
}

function loadTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Default light
  }
  return 'light';
}

function sanitizeJobFields(input: MediaJobInput, sortOrder: number) {
  const status = normalizeJobStatus(input.status);
  const quoteAmount = clampMoney(input.quoteAmount);
  const depositAmount = clampMoney(input.depositAmount);
  const debtAmount = computeJobDebt(quoteAmount, depositAmount, status);

  return {
    name: (input.name.trim() || 'Dự án chưa đặt tên').slice(
      0,
      FIELD_LIMITS.nameMax
    ),
    client: input.client.trim().slice(0, FIELD_LIMITS.clientMax),
    mediaType: normalizeMediaType(input.mediaType),
    status,
    createdDate: input.createdDate.trim().slice(0, FIELD_LIMITS.dateMax),
    quoteDate: input.quoteDate.trim().slice(0, FIELD_LIMITS.dateMax),
    onsetDate: input.onsetDate.trim().slice(0, FIELD_LIMITS.dateMax),
    deadline: input.deadline.trim().slice(0, FIELD_LIMITS.dateMax),
    quoteAmount,
    depositAmount,
    debtAmount,
    costAmount: clampMoney(input.costAmount),
    profitAmount: clampProfit(input.profitAmount),
    notes: input.notes.trim().slice(0, FIELD_LIMITS.notesMax),
    sortOrder: Math.max(0, Math.min(100000, Math.round(sortOrder))),
  };
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function useMediaCrm(isOnline: boolean) {
  const [jobs, setJobs] = useState<MediaJob[]>(loadLocalJobs);
  const [notes, setNotes] = useState<ProductionNote[]>(loadLocalNotes);
  const [expenses, setExpenses] = useState<JobExpense[]>(loadLocalExpenses);
  const [theme, setTheme] = useState<ThemeMode>(loadTheme);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Keep latest local data accessible for first-time cloud upload
  const localJobsRef = useRef<MediaJob[]>(jobs);
  const localNotesRef = useRef<ProductionNote[]>(notes);
  const localExpensesRef = useRef<JobExpense[]>(expenses);
  const reconciledUidRef = useRef<string | null>(null);
  const remoteExpenseIdsRef = useRef<Set<string>>(new Set());
  localJobsRef.current = jobs;
  localNotesRef.current = notes;
  localExpensesRef.current = expenses;

  // Persist locally on every change (macOS offline-first cache)
  useEffect(() => {
    try {
      window.localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(jobs));
    } catch {
      // Ignore storage quota errors
    }
  }, [jobs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // Ignore
    }
  }, [notes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        EXPENSES_STORAGE_KEY,
        JSON.stringify(expenses)
      );
    } catch {
      // Ignore
    }
  }, [expenses]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        remoteExpenseIdsRef.current = new Set();
        setSyncState('local');
        setSyncError(null);
      }
    });
    return unsub;
  }, []);

  // Sync offline indicator state
  useEffect(() => {
    if (!isOnline && user) {
      setSyncState('offline');
    } else if (isOnline && user && syncState === 'offline') {
      setSyncState('synced');
    }
  }, [isOnline, user, syncState]);

  // Upload batch helper (chunks safely under 450 ops per batch)
  const uploadAllToCloud = useCallback(
    async (
      uid: string,
      jobsToUpload: MediaJob[],
      notesToUpload: ProductionNote[],
      expensesToUpload: JobExpense[]
    ) => {
      const metaPath = `users/${uid}/meta/syncState`;
      try {
        setSyncState('syncing');
        const batch = writeBatch(db);
        const uploadedJobIds = new Set<string>();

        for (const job of jobsToUpload) {
          const safeId = /^[a-zA-Z0-9_-]+$/.test(job.id)
            ? job.id.slice(0, 128)
            : makeSafeId('job');
          uploadedJobIds.add(safeId);
          const ref = doc(db, `users/${uid}/mediaJobs`, safeId);
          batch.set(ref, {
            ownerId: uid,
            ...sanitizeJobFields(job, job.sortOrder),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        for (const note of notesToUpload) {
          const safeNoteId = /^[a-zA-Z0-9_-]+$/.test(note.id)
            ? note.id.slice(0, 128)
            : makeSafeId('note');
          const ref = doc(db, `users/${uid}/notes`, safeNoteId);
          batch.set(ref, {
            ownerId: uid,
            jobId: note.jobId.slice(0, 128),
            title: (note.title.trim() || 'Ghi chú chưa đặt tên').slice(
              0,
              FIELD_LIMITS.noteTitleMax
            ),
            content: note.content.slice(0, FIELD_LIMITS.noteContentMax),
            pinned: Boolean(note.pinned),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        let uploadedExpenseCount = 0;
        for (const exp of expensesToUpload) {
          if (!uploadedJobIds.has(exp.jobId)) continue;
          const safeExpId = /^[a-zA-Z0-9_-]+$/.test(exp.id)
            ? exp.id.slice(0, 128)
            : makeSafeId('exp');
          const ref = doc(db, `users/${uid}/expenses`, safeExpId);
          batch.set(ref, {
            ownerId: uid,
            ...sanitizeExpenseFields(exp),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          uploadedExpenseCount += 1;
        }

        batch.set(doc(db, metaPath), {
          ownerId: uid,
          csvImported: true,
          totalImported: jobsToUpload.length,
          sourceFile: CSV_SOURCE_NAME,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, `users/${uid}/meta/expensesSync`), {
          ownerId: uid,
          csvImported: true,
          totalImported: uploadedExpenseCount,
          sourceFile: 'extracted_expenses_v1',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await batch.commit();
        setLastSyncedAt(new Date().toISOString());
        setSyncState('synced');
      } catch (error) {
        setSyncState('error');
        setSyncError('Không thể đồng bộ lên Firebase. Vui lòng thử lại.');
        handleFirestoreError(error, OperationType.WRITE, metaPath);
      }
    },
    []
  );

  // Firestore real-time subscription once signed in
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;

    let unsubJobs: (() => void) | null = null;
    let unsubNotes: (() => void) | null = null;
    let unsubExpenses: (() => void) | null = null;
    let cancelled = false;

    const bootstrapAndSubscribe = async () => {
      setSyncState('connecting');
      setSyncError(null);

      // 1. Check sentinel syncState doc & expensesSync doc
      const metaPath = `users/${uid}/meta/syncState`;
      const expensesMetaPath = `users/${uid}/meta/expensesSync`;
      try {
        const metaSnap = await getDoc(doc(db, metaPath));
        if (cancelled) return;

        if (!metaSnap.exists()) {
          // First-time cloud sync: push all 61 real CSV projects + notes + extracted expenses once
          await uploadAllToCloud(
            uid,
            localJobsRef.current,
            localNotesRef.current,
            localExpensesRef.current
          );
          if (cancelled) return;
        } else {
          // Existing user: seed extracted expenses once if expensesSync sentinel does not exist yet
          const expMetaSnap = await getDoc(doc(db, expensesMetaPath));
          if (cancelled) return;
          if (!expMetaSnap.exists()) {
            const existingJobsSnap = await getDocs(
              query(
                collection(db, `users/${uid}/mediaJobs`),
                where('ownerId', '==', uid),
                limit(500)
              )
            );
            if (cancelled) return;
            const remoteJobIds = new Set(existingJobsSnap.docs.map((d) => d.id));
            const batch = writeBatch(db);
            let seededCount = 0;
            const seededIds: string[] = [];
            for (const exp of localExpensesRef.current) {
              if (!remoteJobIds.has(exp.jobId)) continue;
              const safeExpId = /^[a-zA-Z0-9_-]+$/.test(exp.id)
                ? exp.id.slice(0, 128)
                : makeSafeId('exp');
              batch.set(doc(db, `users/${uid}/expenses`, safeExpId), {
                ownerId: uid,
                ...sanitizeExpenseFields(exp),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              seededIds.push(safeExpId);
              seededCount += 1;
            }
            batch.set(doc(db, expensesMetaPath), {
              ownerId: uid,
              csvImported: true,
              totalImported: seededCount,
              sourceFile: 'extracted_expenses_v1',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await batch.commit();
            seededIds.forEach((id) => remoteExpenseIdsRef.current.add(id));
            if (cancelled) return;
          }
        }
      } catch (error) {
        if (!cancelled) {
          setSyncState('error');
          setSyncError('Lỗi kiểm tra trạng thái đồng bộ đám mây.');
          try {
            handleFirestoreError(error, OperationType.GET, metaPath);
          } catch {
            // Captured into syncError banner without crashing offline workspace
          }
        }
        return;
      }

      // 2. Subscribe to mediaJobs live
      const jobsPath = `users/${uid}/mediaJobs`;
      const jobsQuery = query(
        collection(db, jobsPath),
        where('ownerId', '==', uid),
        limit(500)
      );
      unsubJobs = onSnapshot(
        jobsQuery,
        (snapshot) => {
          const driftedDocs: { id: string; debtAmount: number }[] = [];
          const remoteJobs: MediaJob[] = snapshot.docs.map((d) => {
            const data = d.data();
            const status = normalizeJobStatus(String(data.status ?? ''));
            const quoteAmount = clampMoney(Number(data.quoteAmount ?? 0));
            const depositAmount = clampMoney(Number(data.depositAmount ?? 0));
            const rawDebt = clampMoney(Number(data.debtAmount ?? 0));
            const expectedDebt = computeJobDebt(
              quoteAmount,
              depositAmount,
              status
            );
            if (rawDebt !== expectedDebt) {
              driftedDocs.push({ id: d.id, debtAmount: expectedDebt });
            }
            return {
              id: d.id,
              name: String(data.name ?? ''),
              client: String(data.client ?? ''),
              mediaType: normalizeMediaType(String(data.mediaType ?? '')),
              status,
              createdDate: String(data.createdDate ?? ''),
              quoteDate: String(data.quoteDate ?? ''),
              onsetDate: String(data.onsetDate ?? ''),
              deadline: String(data.deadline ?? ''),
              quoteAmount,
              depositAmount,
              debtAmount: expectedDebt,
              costAmount: clampMoney(Number(data.costAmount ?? 0)),
              profitAmount: clampProfit(Number(data.profitAmount ?? 0)),
              notes: String(data.notes ?? ''),
              sortOrder: Number(data.sortOrder ?? 0),
            };
          });
          remoteJobs.sort((a, b) => a.sortOrder - b.sortOrder);
          setJobs(remoteJobs);
          setLastSyncedAt(new Date().toISOString());
          setSyncState(navigator.onLine ? 'synced' : 'offline');

          // Reconcile any legacy Firestore debt values once per signed-in session
          if (reconciledUidRef.current !== uid) {
            reconciledUidRef.current = uid;
            if (driftedDocs.length > 0) {
              const reconcileBatch = writeBatch(db);
              for (const item of driftedDocs) {
                reconcileBatch.update(doc(db, jobsPath, item.id), {
                  debtAmount: item.debtAmount,
                  updatedAt: serverTimestamp(),
                });
              }
              void reconcileBatch.commit().catch((error) => {
                try {
                  handleFirestoreError(error, OperationType.UPDATE, jobsPath);
                } catch {
                  // Logged structured JSON error
                }
              });
            }
          }
        },
        (error) => {
          setSyncState('error');
          setSyncError('Mất kết nối đồng bộ dự án.');
          try {
            handleFirestoreError(error, OperationType.LIST, jobsPath);
          } catch {
            // Logged structured JSON error
          }
        }
      );

      // 3. Subscribe to notes live
      const notesPath = `users/${uid}/notes`;
      const notesQuery = query(
        collection(db, notesPath),
        where('ownerId', '==', uid),
        limit(200)
      );
      unsubNotes = onSnapshot(
        notesQuery,
        (snapshot) => {
          const remoteNotes: ProductionNote[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              jobId: String(data.jobId ?? ''),
              title: String(data.title ?? ''),
              content: String(data.content ?? ''),
              pinned: Boolean(data.pinned),
              updatedAt: tsToIso(data.updatedAt),
            };
          });
          setNotes(remoteNotes);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, notesPath);
          } catch {
            // Logged structured JSON error
          }
        }
      );
      // 4. Subscribe to expenses live
      const expensesPath = `users/${uid}/expenses`;
      const expensesQuery = query(
        collection(db, expensesPath),
        where('ownerId', '==', uid),
        limit(1000)
      );
      unsubExpenses = onSnapshot(
        expensesQuery,
        (snapshot) => {
          remoteExpenseIdsRef.current = new Set(snapshot.docs.map((d) => d.id));
          const remoteExpenses: JobExpense[] = snapshot.docs.map((d) => {
            const data = d.data();
            const paid = Boolean(data.paid);
            return {
              id: d.id,
              jobId: String(data.jobId ?? ''),
              partnerName: String(data.partnerName ?? ''),
              category: normalizeExpenseCategory(String(data.category ?? '')),
              roleNote: String(data.roleNote ?? ''),
              amount: clampMoney(Number(data.amount ?? 0)),
              paid,
              paidDate: paid ? String(data.paidDate ?? '') : '',
            };
          });
          setExpenses(remoteExpenses);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, expensesPath);
          } catch {
            // Logged structured JSON error
          }
        }
      );
    };

    void bootstrapAndSubscribe();

    return () => {
      cancelled = true;
      if (unsubJobs) unsubJobs();
      if (unsubNotes) unsubNotes();
      if (unsubExpenses) unsubExpenses();
    };
  }, [authReady, uid, uploadAllToCloud]);

  // --- Auth actions ---
  const signInWithGoogle = useCallback(async () => {
    setSyncError(null);
    setSyncState('connecting');
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (error) {
      setSyncState('local');
      const message =
        error instanceof Error ? error.message : 'Đăng nhập không thành công.';
      if (!message.includes('popup-closed-by-user')) {
        setSyncError('Không thể đăng nhập Google. Vui lòng thử lại.');
      }
      return false;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setSyncState('local');
    setSyncError(null);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // --- Job CRUD (with optional atomic itemized expenses) ---
  const createJob = useCallback(
    async (
      input: MediaJobInput,
      jobExpenses?: JobExpenseInput[]
    ): Promise<MediaJob> => {
      const id = makeSafeId('job');
      const maxOrder = localJobsRef.current.reduce(
        (max, j) => Math.max(max, j.sortOrder),
        0
      );
      const nextSortOrder = maxOrder + 1;

      const preparedExpenses: JobExpense[] = (jobExpenses ?? []).map((e) => ({
        id: makeSafeId('exp'),
        ...sanitizeExpenseFields({ ...e, jobId: id }),
      }));

      const effectiveCost =
        preparedExpenses.length > 0
          ? preparedExpenses.reduce((sum, e) => sum + e.amount, 0)
          : input.costAmount;
      const effectiveProfit =
        input.status === 'Hủy'
          ? 0
          : preparedExpenses.length > 0
          ? input.quoteAmount - effectiveCost
          : input.profitAmount;

      const sanitized = sanitizeJobFields(
        {
          ...input,
          costAmount: effectiveCost,
          profitAmount: effectiveProfit,
        },
        nextSortOrder
      );
      const newJob: MediaJob = { id, ...sanitized };

      setJobs((prev) => [...prev, newJob]);
      if (preparedExpenses.length > 0) {
        setExpenses((prev) => [...prev, ...preparedExpenses]);
      }

      if (uid) {
        const path = `users/${uid}/mediaJobs/${id}`;
        try {
          setSyncState('syncing');
          const batch = writeBatch(db);
          batch.set(doc(db, path), {
            ownerId: uid,
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          for (const exp of preparedExpenses) {
            batch.set(doc(db, `users/${uid}/expenses/${exp.id}`), {
              ownerId: uid,
              ...sanitizeExpenseFields(exp),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
          setSyncState('synced');
        } catch (error) {
          setSyncState('error');
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      }
      return newJob;
    },
    [uid]
  );

  const updateJob = useCallback(
    async (
      jobId: string,
      input: MediaJobInput,
      jobExpenses?: JobExpenseInput[]
    ) => {
      const existing = localJobsRef.current.find((j) => j.id === jobId);
      const sortOrder = existing?.sortOrder ?? 0;

      const existingJobExpenses = localExpensesRef.current.filter(
        (e) => e.jobId === jobId
      );
      const existingExpMap = new Map(existingJobExpenses.map((e) => [e.id, e]));

      const hasExpenseSync = Array.isArray(jobExpenses);
      const nextJobExpenses: JobExpense[] = hasExpenseSync
        ? jobExpenses.map((e) => ({
            id: e.id && existingExpMap.has(e.id) ? e.id : makeSafeId('exp'),
            ...sanitizeExpenseFields({ ...e, jobId }),
          }))
        : existingJobExpenses;

      const effectiveCost =
        hasExpenseSync && nextJobExpenses.length > 0
          ? nextJobExpenses.reduce((sum, e) => sum + e.amount, 0)
          : input.costAmount;
      const effectiveProfit =
        input.status === 'Hủy'
          ? 0
          : hasExpenseSync && nextJobExpenses.length > 0
          ? input.quoteAmount - effectiveCost
          : input.profitAmount;

      const sanitized = sanitizeJobFields(
        {
          ...input,
          costAmount: effectiveCost,
          profitAmount: effectiveProfit,
        },
        sortOrder
      );

      setJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, ...sanitized } : j))
      );

      if (hasExpenseSync) {
        setExpenses((prev) => [
          ...prev.filter((e) => e.jobId !== jobId),
          ...nextJobExpenses,
        ]);
      }

      if (uid) {
        const path = `users/${uid}/mediaJobs/${jobId}`;
        try {
          setSyncState('syncing');
          const batch = writeBatch(db);
          batch.update(doc(db, path), {
            ...sanitized,
            updatedAt: serverTimestamp(),
          });

          if (hasExpenseSync) {
            const nextIds = new Set(nextJobExpenses.map((e) => e.id));
            for (const oldExp of existingJobExpenses) {
              if (!nextIds.has(oldExp.id) && remoteExpenseIdsRef.current.has(oldExp.id)) {
                batch.delete(doc(db, `users/${uid}/expenses/${oldExp.id}`));
              }
            }
            for (const exp of nextJobExpenses) {
              const fields = sanitizeExpenseFields(exp);
              if (existingExpMap.has(exp.id) && remoteExpenseIdsRef.current.has(exp.id)) {
                batch.update(doc(db, `users/${uid}/expenses/${exp.id}`), {
                  partnerName: fields.partnerName,
                  category: fields.category,
                  roleNote: fields.roleNote,
                  amount: fields.amount,
                  paid: fields.paid,
                  paidDate: fields.paidDate,
                  updatedAt: serverTimestamp(),
                });
              } else {
                batch.set(doc(db, `users/${uid}/expenses/${exp.id}`), {
                  ownerId: uid,
                  ...fields,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
            }
          }

          await batch.commit();
          setSyncState('synced');
        } catch (error) {
          setSyncState('error');
          setSyncError('Không thể cập nhật dự án lên Firebase. Vui lòng thử lại.');
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      }
    },
    [uid]
  );

  const quickUpdateJobStatus = useCallback(
    async (jobId: string, nextStatus: JobStatus) => {
      const target = localJobsRef.current.find((j) => j.id === jobId);
      if (!target) return;

      const nextDebt = computeJobDebt(
        target.quoteAmount,
        target.depositAmount,
        nextStatus
      );
      let nextProfit = target.profitAmount;

      if (nextStatus === 'Hủy') {
        nextProfit = 0;
      } else if (target.status === 'Hủy') {
        nextProfit = clampProfit(target.quoteAmount - target.costAmount);
      }

      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: nextStatus,
                debtAmount: nextDebt,
                profitAmount: nextProfit,
              }
            : j
        )
      );

      if (uid) {
        const path = `users/${uid}/mediaJobs/${jobId}`;
        try {
          setSyncState('syncing');
          await updateDoc(doc(db, path), {
            status: nextStatus,
            debtAmount: nextDebt,
            profitAmount: nextProfit,
            updatedAt: serverTimestamp(),
          });
          setSyncState('synced');
        } catch (error) {
          setSyncState('error');
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      }
    },
    [uid]
  );

  const deleteJob = useCallback(
    async (jobId: string) => {
      const orphanExpenses = localExpensesRef.current.filter(
        (e) => e.jobId === jobId
      );
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      if (orphanExpenses.length > 0) {
        setExpenses((prev) => prev.filter((e) => e.jobId !== jobId));
      }
      if (uid) {
        const path = `users/${uid}/mediaJobs/${jobId}`;
        try {
          setSyncState('syncing');
          const batch = writeBatch(db);
          batch.delete(doc(db, path));
          for (const exp of orphanExpenses) {
            batch.delete(doc(db, `users/${uid}/expenses/${exp.id}`));
          }
          await batch.commit();
          setSyncState('synced');
        } catch (error) {
          setSyncState('error');
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      }
    },
    [uid]
  );

  // --- Itemized Expenses & Partner Payables CRUD ---
  const addExpense = useCallback(
    async (input: JobExpenseInput): Promise<JobExpense | null> => {
      const parentJob = localJobsRef.current.find((j) => j.id === input.jobId);
      if (!parentJob) return null;

      const id = makeSafeId('exp');
      const fields = sanitizeExpenseFields(input);
      const newExpense: JobExpense = { id, ...fields };

      const prevJobExpenses = localExpensesRef.current.filter(
        (e) => e.jobId === input.jobId
      );
      const nextCost =
        prevJobExpenses.reduce((sum, e) => sum + e.amount, 0) +
        newExpense.amount;
      const nextProfit =
        parentJob.status === 'Hủy'
          ? 0
          : clampProfit(parentJob.quoteAmount - nextCost);

      setExpenses((prev) => [...prev, newExpense]);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === parentJob.id
            ? { ...j, costAmount: nextCost, profitAmount: nextProfit }
            : j
        )
      );

      if (uid) {
        const expPath = `users/${uid}/expenses/${id}`;
        try {
          setSyncState('syncing');
          const batch = writeBatch(db);
          batch.set(doc(db, expPath), {
            ownerId: uid,
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, `users/${uid}/mediaJobs/${parentJob.id}`), {
            costAmount: nextCost,
            profitAmount: nextProfit,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          setSyncState('synced');
        } catch (error) {
          setSyncState('error');
          handleFirestoreError(error, OperationType.CREATE, expPath);
        }
      }
      return newExpense;
    },
    [uid]
  );

  const updateExpense = useCallback(
    async (expenseId: string, input: JobExpenseInput) => {
      const target = localExpensesRef.current.find((e) => e.id === expenseId);
      if (!target) return;

      const fields = sanitizeExpenseFields(input);
      const jobChanged = fields.jobId !== target.jobId;
      const nextExpenseId = jobChanged ? makeSafeId('exp') : expenseId;
      const updatedExpense: JobExpense = { id: nextExpenseId, ...fields };

      const oldParentJob = localJobsRef.current.find(
        (j) => j.id === target.jobId
      );
      const newParentJob = localJobsRef.current.find(
        (j) => j.id === fields.jobId
      );

      const nextExpensesList = localExpensesRef.current.map((e) =>
        e.id === expenseId ? updatedExpense : e
      );

      const affectedJobs = new Map<
        string,
        { costAmount: number; profitAmount: number }
      >();

      const recalcJob = (job: MediaJob | undefined) => {
        if (!job) return;
        const sum = nextExpensesList
          .filter((e) => e.jobId === job.id)
          .reduce((s, e) => s + e.amount, 0);
        const profit =
          job.status === 'Hủy' ? 0 : clampProfit(job.quoteAmount - sum);
        affectedJobs.set(job.id, { costAmount: sum, profitAmount: profit });
      };

      recalcJob(oldParentJob);
      if (jobChanged) recalcJob(newParentJob);

      setExpenses(nextExpensesList);
      if (affectedJobs.size > 0) {
        setJobs((prev) =>
          prev.map((j) => {
            const patch = affectedJobs.get(j.id);
            return patch ? { ...j, ...patch } : j;
          })
        );
      }

      if (uid) {
        const expPath = `users/${uid}/expenses/${nextExpenseId}`;
        try {
          setSyncState('syncing');
          const batch = writeBatch(db);
          if (jobChanged) {
            if (remoteExpenseIdsRef.current.has(expenseId)) {
              batch.delete(doc(db, `users/${uid}/expenses/${expenseId}`));
            }
            batch.set(doc(db, expPath), {
              ownerId: uid,
              ...fields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else if (remoteExpenseIdsRef.current.has(expenseId)) {
            batch.update(doc(db, expPath), {
              partnerName: fields.partnerName,
              category: fields.category,
              roleNote: fields.roleNote,
              amount: fields.amount,
              paid: fields.paid,
              paidDate: fields.paidDate,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(doc(db, expPath), {
              ownerId: uid,
              ...fields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          for (const [jobIdKey, patch] of affectedJobs.entries()) {
            batch.update(doc(db, `users/${uid}/mediaJobs/${jobIdKey}`), {
              costAmount: patch.costAmount,
              profitAmount: patch.profitAmount,
              updatedAt: serverTimestamp(),
            });
          }

          await batch.commit();
          if (jobChanged) {
            remoteExpenseIdsRef.current.delete(expenseId);
          }
          remoteExpenseIdsRef.current.add(nextExpenseId);
          setSyncState('synced');
        } catch (error) {
          setSyncState('error');
          setSyncError('Không thể cập nhật khoản chi lên Firebase. Vui lòng thử lại.');
          handleFirestoreError(error, OperationType.UPDATE, expPath);
        }
      }
    },
    [uid]
  );

  const renamePartner = useCallback(
    async (oldName: string, newName: string): Promise<number> => {
      const cleanedNewName = newName
        .trim()
        .slice(0, FIELD_LIMITS.partnerNameMax);
      const oldNormalized = oldName.trim().toLowerCase();
      if (!cleanedNewName || cleanedNewName.toLowerCase() === oldNormalized) {
        return 0;
      }

      const targets = localExpensesRef.current.filter(
        (e) => e.partnerName.trim().toLowerCase() === oldNormalized
      );
      if (targets.length === 0) return 0;

      const targetIds = new Set(targets.map((e) => e.id));
      setExpenses((prev) =>
        prev.map((e) =>
          targetIds.has(e.id) ? { ...e, partnerName: cleanedNewName } : e
        )
      );

      if (uid) {
        const expensesPath = `users/${uid}/expenses`;
        try {
          setSyncState('syncing');
          const batch = writeBatch(db);
          for (const item of targets) {
            if (remoteExpenseIdsRef.current.has(item.id)) {
              batch.update(doc(db, expensesPath, item.id), {
                partnerName: cleanedNewName,
                updatedAt: serverTimestamp(),
              });
            } else {
              batch.set(doc(db, expensesPath, item.id), {
                ownerId: uid,
                ...sanitizeExpenseFields({
                  ...item,
                  partnerName: cleanedNewName,
                }),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
          await batch.commit();
          targets.forEach((item) => remoteExpenseIdsRef.current.add(item.id));
          setSyncState('synced');
        } catch (error) {
          setSyncState('error');
          setSyncError('Không thể đổi tên đối tác trên Firebase. Vui lòng thử lại.');
          handleFirestoreError(error, OperationType.UPDATE, expensesPath);
        }
      }
      return targets.length;
    },
    [uid]
  );

  const toggleExpensePaid = useCallback(
    async (expenseId: string, nextPaid: boolean) => {
      const target = localExpensesRef.current.find((e) => e.id === expenseId);
      if (!target) return;

      const nextPaidDate = nextPaid ? getTodayISO() : '';
      setExpenses((prev) =>
        prev.map((e) =>
          e.id === expenseId
            ? { ...e, paid: nextPaid, paidDate: nextPaidDate }
            : e
        )
      );

      if (uid) {
        const expPath = `users/${uid}/expenses/${expenseId}`;
        try {
          setSyncState('syncing');
          if (remoteExpenseIdsRef.current.has(expenseId)) {
            await updateDoc(doc(db, expPath), {
              paid: nextPaid,
              paidDate: nextPaidDate,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, expPath), {
              ownerId: uid,
              ...sanitizeExpenseFields({
                ...target,
                paid: nextPaid,
                paidDate: nextPaidDate,
              }),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            remoteExpenseIdsRef.current.add(expenseId);
          }
          setSyncState('synced');
        } catch (error) {
          setSyncState('error');
          setSyncError('Không thể cập nhật trạng thái thanh toán đối tác.');
          handleFirestoreError(error, OperationType.UPDATE, expPath);
        }
      }
    },
    [uid]
  );

  const settlePartnerExpenses = useCallback(
    async (partnerName: string) => {
      const normalized = partnerName.trim().toLowerCase();
      const targets = localExpensesRef.current.filter(
        (e) => !e.paid && e.partnerName.trim().toLowerCase() === normalized
      );
      if (targets.length === 0) return;

      const today = getTodayISO();
      const targetIds = new Set(targets.map((e) => e.id));
      setExpenses((prev) =>
        prev.map((e) =>
          targetIds.has(e.id) ? { ...e, paid: true, paidDate: today } : e
        )
      );

      if (uid) {
        const expensesPath = `users/${uid}/expenses`;
        try {
          setSyncState('syncing');
          const batch = writeBatch(db);
          for (const item of targets) {
            if (remoteExpenseIdsRef.current.has(item.id)) {
              batch.update(doc(db, expensesPath, item.id), {
                paid: true,
                paidDate: today,
                updatedAt: serverTimestamp(),
              });
            } else {
              batch.set(doc(db, expensesPath, item.id), {
                ownerId: uid,
                ...sanitizeExpenseFields({
                  ...item,
                  paid: true,
                  paidDate: today,
                }),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
          await batch.commit();
          targets.forEach((item) => remoteExpenseIdsRef.current.add(item.id));
          setSyncState('synced');
        } catch (error) {
          setSyncState('error');
          setSyncError('Không thể tất toán đối tác trên Firebase.');
          handleFirestoreError(error, OperationType.UPDATE, expensesPath);
        }
      }
    },
    [uid]
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      const target = localExpensesRef.current.find((e) => e.id === expenseId);
      if (!target) return;

      const parentJob = localJobsRef.current.find((j) => j.id === target.jobId);
      const remainingForJob = localExpensesRef.current.filter(
        (e) => e.jobId === target.jobId && e.id !== expenseId
      );
      const nextCost = remainingForJob.reduce((sum, e) => sum + e.amount, 0);
      const nextProfit = parentJob
        ? parentJob.status === 'Hủy'
          ? 0
          : clampProfit(parentJob.quoteAmount - nextCost)
        : 0;

      setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
      if (parentJob) {
        setJobs((prev) =>
          prev.map((j) =>
            j.id === parentJob.id
              ? { ...j, costAmount: nextCost, profitAmount: nextProfit }
              : j
          )
        );
      }

      if (uid) {
        const expPath = `users/${uid}/expenses/${expenseId}`;
        try {
          setSyncState('syncing');
          const batch = writeBatch(db);
          if (remoteExpenseIdsRef.current.has(expenseId)) {
            batch.delete(doc(db, expPath));
          }
          if (parentJob) {
            batch.update(doc(db, `users/${uid}/mediaJobs/${parentJob.id}`), {
              costAmount: nextCost,
              profitAmount: nextProfit,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
          remoteExpenseIdsRef.current.delete(expenseId);
          setSyncState('synced');
        } catch (error) {
          setSyncState('error');
          setSyncError('Không thể xóa khoản chi trên Firebase.');
          handleFirestoreError(error, OperationType.DELETE, expPath);
        }
      }
    },
    [uid]
  );

  // Import CSV jobs (either append or replace all)
  const importJobsBatch = useCallback(
    async (importedJobs: MediaJob[], mode: 'replace' | 'append') => {
      if (mode === 'append') {
        const maxOrder = localJobsRef.current.reduce(
          (m, j) => Math.max(m, j.sortOrder),
          0
        );
        const prepared = importedJobs.map((j, idx) => ({
          ...j,
          id: makeSafeId('job'),
          sortOrder: maxOrder + idx + 1,
        }));
        setJobs((prev) => [...prev, ...prepared]);

        if (uid) {
          const path = `users/${uid}/mediaJobs`;
          try {
            setSyncState('syncing');
            const batch = writeBatch(db);
            for (const item of prepared) {
              batch.set(doc(db, path, item.id), {
                ownerId: uid,
                ...sanitizeJobFields(item, item.sortOrder),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            await batch.commit();
            setSyncState('synced');
          } catch (error) {
            setSyncState('error');
            handleFirestoreError(error, OperationType.WRITE, path);
          }
        }
      } else {
        // Replace: delete old remote docs then write new batch
        const oldIds = localJobsRef.current.map((j) => j.id);
        setJobs(importedJobs);

        if (uid) {
          const path = `users/${uid}/mediaJobs`;
          try {
            setSyncState('syncing');
            const newIdSet = new Set(importedJobs.map((j) => j.id));
            const batch = writeBatch(db);
            for (const oldId of oldIds) {
              if (!newIdSet.has(oldId)) {
                batch.delete(doc(db, path, oldId));
              }
            }
            for (const item of importedJobs) {
              batch.set(doc(db, path, item.id), {
                ownerId: uid,
                ...sanitizeJobFields(item, item.sortOrder),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            batch.set(doc(db, `users/${uid}/meta/syncState`), {
              ownerId: uid,
              csvImported: true,
              totalImported: importedJobs.length,
              sourceFile: CSV_SOURCE_NAME,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await batch.commit();
            setLastSyncedAt(new Date().toISOString());
            setSyncState('synced');
          } catch (error) {
            setSyncState('error');
            handleFirestoreError(error, OperationType.WRITE, path);
          }
        }
      }
    },
    [uid]
  );

  const restoreOriginalCsv = useCallback(async () => {
    await importJobsBatch(INITIAL_MEDIA_JOBS, 'replace');
    const oldExpIds = localExpensesRef.current.map((e) => e.id);
    setExpenses(INITIAL_JOB_EXPENSES);

    if (uid) {
      const expPath = `users/${uid}/expenses`;
      try {
        const newIds = new Set(INITIAL_JOB_EXPENSES.map((e) => e.id));
        const batch = writeBatch(db);
        for (const oldId of oldExpIds) {
          if (!newIds.has(oldId)) {
            batch.delete(doc(db, expPath, oldId));
          }
        }
        for (const exp of INITIAL_JOB_EXPENSES) {
          batch.set(doc(db, expPath, exp.id), {
            ownerId: uid,
            ...sanitizeExpenseFields(exp),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, `users/${uid}/meta/expensesSync`), {
          ownerId: uid,
          csvImported: true,
          totalImported: INITIAL_JOB_EXPENSES.length,
          sourceFile: 'extracted_expenses_v1',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, expPath);
      }
    }
  }, [importJobsBatch, uid]);

  // --- Production Notes CRUD (debounced cloud save happens from caller on blur/save) ---
  const createNote = useCallback(
    async (input: { jobId?: string; title?: string; content?: string }) => {
      const id = makeSafeId('note');
      const now = new Date().toISOString();
      const title = (input.title?.trim() || 'Ghi chú sản xuất mới').slice(
        0,
        FIELD_LIMITS.noteTitleMax
      );
      const content = (input.content ?? '').slice(
        0,
        FIELD_LIMITS.noteContentMax
      );
      const jobId = (input.jobId ?? '').slice(0, 128);

      const newNote: ProductionNote = {
        id,
        jobId,
        title,
        content,
        pinned: false,
        updatedAt: now,
      };
      setNotes((prev) => [newNote, ...prev]);

      if (uid) {
        const path = `users/${uid}/notes/${id}`;
        try {
          await setDoc(doc(db, path), {
            ownerId: uid,
            jobId,
            title,
            content,
            pinned: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      }
      return newNote;
    },
    [uid]
  );

  const saveNote = useCallback(
    async (
      noteId: string,
      updates: { jobId?: string; title?: string; content?: string; pinned?: boolean }
    ) => {
      const target = localNotesRef.current.find((n) => n.id === noteId);
      if (!target) return;

      const nextTitle = (
        (updates.title ?? target.title).trim() || 'Ghi chú chưa đặt tên'
      ).slice(0, FIELD_LIMITS.noteTitleMax);
      const nextContent = (updates.content ?? target.content).slice(
        0,
        FIELD_LIMITS.noteContentMax
      );
      const nextJobId = (updates.jobId ?? target.jobId).slice(0, 128);
      const nextPinned =
        typeof updates.pinned === 'boolean' ? updates.pinned : target.pinned;
      const now = new Date().toISOString();

      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? {
                ...n,
                jobId: nextJobId,
                title: nextTitle,
                content: nextContent,
                pinned: nextPinned,
                updatedAt: now,
              }
            : n
        )
      );

      if (uid) {
        const path = `users/${uid}/notes/${noteId}`;
        try {
          await updateDoc(doc(db, path), {
            jobId: nextJobId,
            title: nextTitle,
            content: nextContent,
            pinned: nextPinned,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      }
    },
    [uid]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      if (uid) {
        const path = `users/${uid}/notes/${noteId}`;
        try {
          await deleteDoc(doc(db, path));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      }
    },
    [uid]
  );

  return {
    jobs,
    notes,
    expenses,
    theme,
    user,
    authReady,
    syncState,
    syncError,
    lastSyncedAt,
    toggleTheme,
    signInWithGoogle,
    signOutUser,
    createJob,
    updateJob,
    quickUpdateJobStatus,
    deleteJob,
    addExpense,
    updateExpense,
    renamePartner,
    toggleExpensePaid,
    settlePartnerExpenses,
    deleteExpense,
    importJobsBatch,
    restoreOriginalCsv,
    createNote,
    saveNote,
    deleteNote,
  };
}
