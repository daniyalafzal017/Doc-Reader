import { Dialog as RadixDialog } from "radix-ui";
import { twMerge } from "tailwind-merge";
import * as React from "react";

function Overlay({
  className,
  ...props
}: Readonly<React.ComponentPropsWithoutRef<typeof RadixDialog.Overlay>>) {
  return (
    <RadixDialog.Overlay
      className={twMerge(
        "fixed inset-0 z-50",
        "bg-black/40 backdrop-blur-sm",
        "data-[state=open]:animate-in data-[state=open]:fade-in-0",
        "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
        className,
      )}
      {...props}
    />
  );
}

function Content({
  className,
  ...props
}: Readonly<React.ComponentPropsWithoutRef<typeof RadixDialog.Content>>) {
  return (
    <RadixDialog.Content
      className={twMerge(
        "fixed left-1/2 top-1/2 z-50",
        "-translate-x-1/2 -translate-y-1/2",
        "w-[calc(100%-2rem)] max-w-lg",
        "max-h-[90vh] overflow-y-auto custom-scrollbar",
        "bg-card border border-border/80 rounded-2xl",
        "shadow-2xl",
        "py-6 px-6",
        "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
        "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
        "duration-200",
        className,
      )}
      {...props}
    />
  );
}

function Title({
  className,
  ...props
}: Readonly<React.ComponentPropsWithoutRef<typeof RadixDialog.Title>>) {
  return (
    <RadixDialog.Title
      className={twMerge("text-lg font-bold tracking-tight text-card-foreground", className)}
      {...props}
    />
  );
}

function Description({
  className,
  ...props
}: Readonly<React.ComponentPropsWithoutRef<typeof RadixDialog.Description>>) {
  return (
    <RadixDialog.Description
      className={twMerge("text-xs text-muted-foreground", "mb-3", className)}
      {...props}
    />
  );
}

export const Dialog = {
  Root: RadixDialog.Root,
  Trigger: RadixDialog.Trigger,
  Portal: RadixDialog.Portal,
  Overlay,
  Content,
  Title,
  Description,
  Close: RadixDialog.Close,
};

// Aliases for compatibility
export const DialogRoot = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogPortal = RadixDialog.Portal;
export const DialogClose = RadixDialog.Close;
export const DialogOverlay = Overlay;
export const DialogContent = Content;
export const DialogTitle = Title;
export const DialogDescription = Description;

export const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={twMerge(
      "flex flex-col space-y-1.5 text-center sm:text-left",
      className,
    )}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";

export const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={twMerge(
      "flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2",
      className,
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

export default Dialog;
