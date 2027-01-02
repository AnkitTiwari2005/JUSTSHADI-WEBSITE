"use client";

import React from "react";
import type { KundliPatrikaMeta } from "@/lib/patrika-meta";
import { KundliMatchPrintBooklet as BaseBooklet } from "./KundliMatchPrintBooklet.shared";
import { PatrikaFitScope } from "./print/Patrika";

export type { KundliPatrikaMeta };

export function KundliMatchPrintBooklet(props: React.ComponentProps<typeof BaseBooklet>) {
  const depKey = `${props.lang ?? "en"}|${props.borderStyle ?? "classic"}|${props.ayanamsa ?? "lahiri"}|${props.rahuMode ?? "true"}|${props.report.groom.name}|${props.report.bride.name}|${props.report.baseMatch?.totalScore ?? ""}`;
  return (
    <PatrikaFitScope depKey={depKey}>
      <BaseBooklet {...props} />
    </PatrikaFitScope>
  );
}
