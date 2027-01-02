"use client";

import React from "react";
import { FreeKundliPrintBooklet as BaseBooklet, type KundliPatrikaMeta } from "./FreeKundliPrintBooklet.shared";
import { PatrikaFitScope } from "./print/Patrika";

export type { KundliPatrikaMeta };

/** Memoised so that typing elsewhere on the screen does not rebuild (and re-measure) the whole booklet. */
export const FreeKundliPrintBooklet: React.NamedExoticComponent<React.ComponentProps<typeof BaseBooklet>> = React.memo(function FreeKundliPrintBooklet(
  props: React.ComponentProps<typeof BaseBooklet>
) {
  return (
    <PatrikaFitScope>
      <BaseBooklet {...props} />
    </PatrikaFitScope>
  );
});
