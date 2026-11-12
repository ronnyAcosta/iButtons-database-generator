import type { ReactNode } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@renderer/components/ui/alert-dialog'

export interface ConfirmRequest {
  title: string
  description: ReactNode
  confirmLabel: string
  isDestructive?: boolean
  onConfirm(): void
}

interface ConfirmDialogProps {
  /** What is being confirmed, or null if the dialog is closed. */
  request: ConfirmRequest | null
  onClose(): void
}

/** A single confirmation dialog for the whole app (replaces the browser's `confirm`). */
export function ConfirmDialog({ request, onClose }: ConfirmDialogProps): React.JSX.Element {
  return (
    <AlertDialog open={request !== null} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{request?.title}</AlertDialogTitle>
          <AlertDialogDescription>{request?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant={request?.isDestructive ? 'destructive' : 'default'}
            onClick={() => request?.onConfirm()}
          >
            {request?.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
