"use client";

import { BusyButton } from "@/components/BusyButton";

type SaveButtonProps = {
  onClick: () => void | boolean | Promise<void | boolean>;
  className: string;
};

export function SaveButton({ onClick, className }: SaveButtonProps) {
  return (
    <BusyButton onClick={onClick} className={className} markSaved>
      Sačuvaj
    </BusyButton>
  );
}
