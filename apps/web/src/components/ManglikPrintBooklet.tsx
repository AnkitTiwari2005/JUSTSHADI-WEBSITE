"use client";

import React from "react";
import { ManglikPrintBooklet as BaseBooklet } from "./ManglikPrintBooklet.shared";
import { PatrikaFitScope } from "./print/Patrika";

export function ManglikPrintBooklet(props: React.ComponentProps<typeof BaseBooklet>) {
  const depKey = `${props.lang ?? "en"}|${props.report.name}|${props.report.dob}|${props.report.time}`;
  return (
    <PatrikaFitScope depKey={depKey}>
      <BaseBooklet {...props} />
    </PatrikaFitScope>
  );
}
