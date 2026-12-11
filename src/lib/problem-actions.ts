'use client';

import type { ScopedMutator } from 'swr';
import { toast } from '@/components/ui/toast';
import { getConfidenceIntervalPreviews, type Confidence } from '@/lib/scheduling';

let activeMutate: ScopedMutator | null = null;

export function registerAppMutate(mutateFn: ScopedMutator) {
  activeMutate = mutateFn;
}

async function revalidateProblemCaches(fallbackMutate?: ScopedMutator) {
  const mutateFn = activeMutate ?? fallbackMutate;
  if (!mutateFn) return;
  await Promise.all([
    mutateFn((key: unknown) => typeof key === 'string' && key.startsWith('/api/problems/due')),
    mutateFn((key: unknown) => typeof key === 'string' && key.startsWith('/api/problems/revised-today')),
    mutateFn('/api/streak'),
    mutateFn('/api/activity'),
    mutateFn('/api/problems'),
  ]);
}

export async function undoProblemRevision(
  problemId: string,
  options?: {
    fallbackMutate?: ScopedMutator;
    onSuccess?: () => void;
  }
): Promise<void> {
  toast.dismiss(`revise-${problemId}`);

  const work = async () => {
    const res = await fetch(`/api/problems/${problemId}/undo-revision`, {
      method: 'POST',
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error ?? 'Failed to undo revision');
    }

    options?.onSuccess?.();
    await revalidateProblemCaches(options?.fallbackMutate);
  };

  await toast.promise(work, {
    id: `undo-${problemId}`,
    loading: 'Undoing revision...',
    success: 'Revision undone',
    error: (err) => (err instanceof Error ? err.message : 'Failed to undo revision'),
  });
}

export async function reviseProblemWithToast(
  problem: { id: string; title?: string; currentStep?: number },
  confidence: Confidence,
  options?: {
    fallbackMutate?: ScopedMutator;
    onSuccess?: (updated: any) => void;
    onUndoSuccess?: () => void;
  }
): Promise<any> {
  const preview = getConfidenceIntervalPreviews(problem.currentStep ?? 0)[confidence];
  const confLabel = confidence.charAt(0) + confidence.slice(1).toLowerCase();
  const title = problem.title || 'Problem';

  const work = async () => {
    const res = await fetch(`/api/problems/${problem.id}/revise`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confidence }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.error ?? 'Failed to log revision');
    }

    options?.onSuccess?.(json);
    await revalidateProblemCaches(options?.fallbackMutate);
    return json;
  };

  return toast.promise(work, {
    id: `revise-${problem.id}`,
    loading: `Saving ${title}...`,
    success: (json: any) => ({
      title,
      description:
        json?.status === 'MASTERED'
          ? 'Graduated to Mastered'
          : `${confLabel} · ${preview.short}`,
      action: {
        label: 'Undo',
        onClick: () => {
          void undoProblemRevision(problem.id, {
            fallbackMutate: options?.fallbackMutate,
            onSuccess: options?.onUndoSuccess,
          });
        },
      },
    }),
    error: (err) => (err instanceof Error ? err.message : 'Failed to submit revision'),
  });
}

export async function reactivateProblemWithToast(
  problemId: string,
  options?: {
    fallbackMutate?: ScopedMutator;
    onSuccess?: (updated: any) => void;
  }
): Promise<any> {
  const work = async () => {
    const res = await fetch(`/api/problems/${problemId}/revise-again`, { method: 'PATCH' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.error ?? 'Failed to reactivate problem');
    }

    options?.onSuccess?.(json);
    const mutateFn = activeMutate ?? options?.fallbackMutate;
    if (mutateFn) {
      await mutateFn((key: unknown) => typeof key === 'string' && key.startsWith('/api/problems/due'));
    }
    return json;
  };

  return toast.promise(work, {
    id: `reactivate-${problemId}`,
    loading: 'Moving to active rotation...',
    success: {
      title: 'Moved back into rotation',
      description: 'Next review in 3 days',
    },
    error: (err) => (err instanceof Error ? err.message : 'Failed to reactivate problem'),
  });
}
