'use client';

import { useActionState, useEffect, useRef, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { useRouter } from 'next/navigation';

import type { AdminActionResult } from '@/app/actions';
import { buttonClasses } from '@/components/ui/Button';

type ReviewServerAction = (formData: FormData) => Promise<AdminActionResult>;

const initialState: AdminActionResult = { ok: true };

function PendingSpinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
      />
    </svg>
  );
}

export function ApproveButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={buttonClasses('success', 'sm')}
    >
      {pending && <PendingSpinner />}
      {pending ? 'Memproses…' : 'Approve'}
    </button>
  );
}

export function RejectButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={buttonClasses('danger', 'sm')}
    >
      {pending && <PendingSpinner />}
      {pending ? 'Memproses…' : 'Reject'}
    </button>
  );
}

type ActionFormBaseProps = {
  action: ReviewServerAction;
  entityField: string;
  entityValue: string;
  className?: string;
  children?: ReactNode;
  submit: ReactNode;
};

function ActionFormBase({
  action,
  entityField,
  entityValue,
  className,
  children,
  submit,
}: ActionFormBaseProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(
    async (_prev: AdminActionResult, formData: FormData) => action(formData),
    initialState,
  );
  const handledState = useRef<AdminActionResult | null>(null);

  useEffect(() => {
    if (state.ok === true && handledState.current !== state) {
      handledState.current = state;
      formRef.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  return (
    <form ref={formRef} action={formAction} className={className}>
      <input type="hidden" name={entityField} value={entityValue} />
      {children}
      {submit}
      {state.ok === false && (
        <p role="alert" className="basis-full text-sm text-red-600">
          {state.error}
        </p>
      )}
    </form>
  );
}

type EntityFormProps = {
  action: ReviewServerAction;
  entityField: string;
  entityValue: string;
};

export function ApproveForm({ action, entityField, entityValue }: EntityFormProps) {
  return (
    <ActionFormBase
      action={action}
      entityField={entityField}
      entityValue={entityValue}
      submit={<ApproveButton />}
    />
  );
}

export function RejectForm({ action, entityField, entityValue }: EntityFormProps) {
  const reasonId = `rejection-reason-${entityValue}`;
  return (
    <ActionFormBase
      action={action}
      entityField={entityField}
      entityValue={entityValue}
      className="flex flex-1 flex-wrap items-center gap-2"
      submit={<RejectButton />}
    >
      <label htmlFor={reasonId} className="sr-only">
        Alasan reject
      </label>
      <input
        id={reasonId}
        required
        name="rejectionReason"
        placeholder="Alasan reject"
        className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm transition focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      />
    </ActionFormBase>
  );
}
