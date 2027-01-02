"use client";

import React from "react";
import type { KundliPatrikaMeta } from "@/lib/patrika-meta";
import { KundliMatchPrintBooklet as BaseBooklet } from "./KundliMatchPrintBooklet.shared";
import { PatrikaFitScope } from "./print/Patrika";

export type { KundliPatrikaMeta };

/** Memoised so that typing elsewhere on the screen does not rebuild (and re-measure) the whole booklet. */
export const KundliMatchPrintBooklet: React.NamedExoticComponent<React.ComponentProps<typeof BaseBooklet>> = React.memo(function KundliMatchPrintBooklet(
  props: React.ComponentProps<typeof BaseBooklet>
) {
  return (
    <PatrikaFitScope>
      <BaseBooklet {...props} />
    </PatrikaFitScope>
  );
});
