import * as React from "react";
import { Dialog, DialogHeader, DialogFooter } from "./ui/Dialog";
import { ThemeButton } from "./ThemeButton";
import { AlertTriangle, AlertCircle, Info, CheckCircle2 } from "lucide-react";
import { cn } from "../utils/cn";

export type ConfirmationVariant = "danger" | "warning" | "primary" | "info";

export interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: React.ReactNode;
  description?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmationVariant;
  icon?: React.ReactNode;
  isLoading?: boolean;
  loadingText?: string;
  children?: React.ReactNode;
  confirmButtonVariant?: "primary" | "destructive" | "outline" | "secondary";
}

const variantStyles: Record<
  ConfirmationVariant,
  {
    iconBg: string;
    iconColor: string;
    defaultIcon: React.ReactNode;
    buttonVariant: "primary" | "destructive" | "outline" | "secondary";
  }
> = {
  danger: {
    iconBg: "bg-destructive/15 text-destructive border border-destructive/20",
    iconColor: "text-destructive",
    defaultIcon: <AlertTriangle className="h-5 w-5" />,
    buttonVariant: "destructive",
  },
  warning: {
    iconBg: "bg-amber-500/15 text-amber-500 border border-amber-500/20",
    iconColor: "text-amber-500",
    defaultIcon: <AlertCircle className="h-5 w-5" />,
    buttonVariant: "primary",
  },
  primary: {
    iconBg: "bg-primary/15 text-primary border border-primary/20",
    iconColor: "text-primary",
    defaultIcon: <CheckCircle2 className="h-5 w-5" />,
    buttonVariant: "primary",
  },
  info: {
    iconBg: "bg-sky-500/15 text-sky-500 border border-sky-500/20",
    iconColor: "text-sky-500",
    defaultIcon: <Info className="h-5 w-5" />,
    buttonVariant: "primary",
  },
};

export const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "primary",
  icon,
  isLoading = false,
  loadingText,
  children,
  confirmButtonVariant,
}) => {
  const currentVariant = variantStyles[variant] || variantStyles.primary;
  const displayIcon = icon ?? currentVariant.defaultIcon;
  const finalBtnVariant = confirmButtonVariant ?? currentVariant.buttonVariant;

  const handleConfirm = async () => {
    await onConfirm();
  };

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open: boolean) => !open && onClose()}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content>
          <DialogHeader>
            <div className="flex flex-row item-center gap-2">
              {displayIcon && (
                <div
                  className={cn(
                    "h-9 w-9 rounded-xl flex items-center justify-center mb-1 shadow-xs",
                    currentVariant.iconBg,
                  )}
                >
                  {displayIcon}
                </div>
              )}
              <Dialog.Title>{title}</Dialog.Title>
            </div>

            {description && (
              <Dialog.Description>{description}</Dialog.Description>
            )}
          </DialogHeader>

          {children && <div className="py-2">{children}</div>}

          <DialogFooter className="mt-4 flex items-center justify-end gap-2.5">
            <ThemeButton
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isLoading}
            >
              {cancelText}
            </ThemeButton>

            <ThemeButton
              variant={finalBtnVariant}
              size="sm"
              onClick={handleConfirm}
              isLoading={isLoading}
              loadingText={loadingText || `${confirmText}...`}
            >
              {confirmText}
            </ThemeButton>
          </DialogFooter>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default ConfirmationDialog;
