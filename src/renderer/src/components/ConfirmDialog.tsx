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
  /** Lo que se está pidiendo confirmar, o null si el diálogo está cerrado. */
  request: ConfirmRequest | null
  onClose(): void
}

/** Un solo diálogo de confirmación para toda la app (reemplaza al `confirm` del navegador). */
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
