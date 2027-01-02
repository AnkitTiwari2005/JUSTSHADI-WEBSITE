"use client";

import React from "react";
import { ManglikPrintBooklet as BaseBooklet } from "./ManglikPrintBooklet.shared";
import { PatrikaFitScope } from "./print/Patrika";

/** Memoised so that typing elsewhere on the screen does not rebuild (and re-measure) the whole booklet. */
export const ManglikPrintBooklet: React.NamedExoticComponent<React.ComponentProps<typeof BaseBooklet>> = React.memo(function ManglikPrintBooklet(
  props: React.ComponentProps<typeof BaseBooklet>
) {
  return (
    <PatrikaFitScope>
      <BaseBooklet {...props} />
    </PatrikaFitScope>
  );
});
