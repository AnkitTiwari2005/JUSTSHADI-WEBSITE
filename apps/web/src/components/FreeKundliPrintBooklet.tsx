"use client";

import React from "react";
import { FreeKundliPrintBooklet as BaseBooklet, type KundliPatrikaMeta } from "./FreeKundliPrintBooklet.shared";
import { PatrikaFitScope } from "./print/Patrika";

export type { KundliPatrikaMeta };

export function FreeKundliPrintBooklet(props: React.ComponentProps<typeof BaseBooklet>) {
  const depKey = `${props.lang ?? "en"}|${props.gender ?? "male"}|${props.borderStyle ?? "classic"}|${props.ayanamsa ?? "lahiri"}|${props.rahuMode ?? "true"}|${props.report.name}|${props.report.dob}|${props.report.time}`;
  return (
    <PatrikaFitScope depKey={depKey}>
      <BaseBooklet {...props} />
    </PatrikaFitScope>
  );
}
