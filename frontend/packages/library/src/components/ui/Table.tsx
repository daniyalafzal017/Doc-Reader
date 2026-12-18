import React from "react";
import { cn } from "../../utils/cn";

type RootProps = {
  children: React.ReactNode;
  className?: string;
};

function Root(props: Readonly<RootProps>) {
  return (
    <div className={cn("w-full overflow-x-auto rounded-xl border border-border bg-card shadow-xs", props.className)}>
      <table className="min-w-full border-collapse text-xs text-left">{props.children}</table>
    </div>
  );
}

type HeaderProps = {
  children: React.ReactNode;
  sticky?: boolean;
  className?: string;
};

function Header(props: Readonly<HeaderProps>) {
  return (
    <thead
      className={cn(
        "bg-secondary/80 text-secondary-foreground font-semibold uppercase tracking-wider text-[11px]",
        props.sticky && "sticky top-0 z-10",
        props.className
      )}
    >
      {props.children}
    </thead>
  );
}

type BodyProps = {
  children: React.ReactNode;
  className?: string;
};

function Body(props: Readonly<BodyProps>) {
  return (
    <tbody className={cn("bg-card text-card-foreground divide-y divide-border/40", props.className)}>
      {props.children}
    </tbody>
  );
}

type FooterProps = {
  children: React.ReactNode;
  className?: string;
};

function Footer(props: Readonly<FooterProps>) {
  return (
    <tfoot className={cn("bg-secondary text-secondary-foreground border-t border-border font-medium", props.className)}>
      {props.children}
    </tfoot>
  );
}

type RowProps = {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
};

function Row(props: Readonly<RowProps>) {
  return (
    <tr
      onClick={props.onClick}
      className={cn(
        "border-b border-border/40 last:border-b-0 hover:bg-muted/40 transition-colors",
        props.onClick && "cursor-pointer",
        props.className
      )}
    >
      {props.children}
    </tr>
  );
}

type HeaderCellProps = {
  children: React.ReactNode;
  align?: "left" | "center" | "right";
  width?: string;
  className?: string;
};

function HeaderCell(props: Readonly<HeaderCellProps>) {
  return (
    <th
      className={cn(
        "px-4 py-3 font-semibold text-left select-none",
        props.align === "center" && "text-center",
        props.align === "right" && "text-right",
        props.className,
      )}
      style={props.width ? { width: props.width } : undefined}
    >
      {props.children}
    </th>
  );
}

type CellProps = {
  children: React.ReactNode;
  align?: "left" | "center" | "right";
  className?: string;
  width?: string;
};

function Cell(props: Readonly<CellProps>) {
  return (
    <td
      className={cn(
        "px-4 py-3 text-left",
        props.align === "center" && "text-center",
        props.align === "right" && "text-right",
        props.className,
      )}
      style={props.width ? { width: props.width } : undefined}
    >
      {props.children}
    </td>
  );
}

export const Table = {
  Root,
  Header,
  Body,
  Footer,
  Row,
  HeaderCell,
  Cell,
};

// Aliases for seamless interoperability
export const TableHeader = Header;
export const TableBody = Body;
export const TableFooter = Footer;
export const TableRow = Row;
export const TableHead = HeaderCell;
export const TableCell = Cell;

export default Table;
