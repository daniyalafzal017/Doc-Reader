import { Dialog as RadixDialog } from "radix-ui";
import { twMerge } from "tailwind-merge";
import * as React from "react";

function Overlay(
  props: Readonly<
    Omit<
      React.ComponentPropsWithoutRef<typeof RadixDialog.Overlay>,
      "className"
    >
  >,
) {
  return (
    <RadixDialog.Overlay
      className={twMerge(
        "fixed inset-0 z-50",
        "bg-black/30 backdrop-blur-sm",
        "data-[state=open]:animate-in data-[state=open]:fade-in-0",
        "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
      )}
      {...props}
    />
  );
}

function Content(
  props: Readonly<
    Omit<
      React.ComponentPropsWithoutRef<typeof RadixDialog.Content>,
      "className"
    >
  >,
) {
  return (
    <RadixDialog.Content
      className={twMerge(
        "fixed left-1/2 top-1/2 z-50",
        "-translate-x-1/2 -translate-y-1/2",
        "w-full max-w-lg",
        "max-h-[90vh] overflow-y-auto",
        "bg-card border border-border rounded-radius",
        "shadow-lg",
        "py-6 px-6",
        "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
        "data-[state=open]:slide-in-from-left data-[state=open]:slide-in-from-top",
        "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
        "data-[state=closed]:slide-out-to-left data-[state=closed]:slide-out-to-top",
        "duration-200",
      )}
      {...props}
    />
  );
}

function Title(
  props: Readonly<
    Omit<React.ComponentPropsWithoutRef<typeof RadixDialog.Title>, "className">
  >,
) {
  return (
    <RadixDialog.Title
      className={twMerge("text-lg font-semibold text-card-foreground")}
      {...props}
    />
  );
}

function Description(
  props: Readonly<
    Omit<
      React.ComponentPropsWithoutRef<typeof RadixDialog.Description>,
      "className"
    >
  >,
) {
  return (
    <RadixDialog.Description
      className={twMerge("text-sm text-muted-foreground", "mb-4")}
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
