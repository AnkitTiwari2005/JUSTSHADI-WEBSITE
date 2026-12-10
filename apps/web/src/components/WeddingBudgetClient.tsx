"use client";

import React, { useState } from "react";
import { Printer } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

export function WeddingBudgetClient() {
  const { toast } = useToast();
  const [totalBudget, setTotalBudget] = useState(1800000);
  const [guests, setGuests] = useState(250);

  const items = [
    ["Venue & Mandap (40%)", Math.round(totalBudget * 0.4)],
    ["Catering & Hospitality (28%)", Math.round(totalBudget * 0.28)],
    ["Attire, Jewellery & Makeup (16%)", Math.round(totalBudget * 0.16)],
    ["Photography & Entertainment (8%)", Math.round(totalBudget * 0.08)],
    ["Invitations, Rituals & Buffer (8%)", Math.round(totalBudget * 0.08)],
  ] as const;

  return (
    <div className="py-12 bg-ivory min-h-[80vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Free Family Planning Tool</span>
          <h1 className="font-serif text-4xl font-bold text-maroon-deep mt-1">Wedding Budget Planner</h1>
        </div>

        <div className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label htmlFor="wb-budget" className="block text-xs font-bold uppercase mb-2">
                Total Target Budget: ₹{totalBudget.toLocaleString("en-IN")}
              </label>
              <input id="wb-budget" type="range" min={500000} max={10000000} step={100000} value={totalBudget} onChange={(e) => setTotalBudget(Number(e.target.value))} className="w-full accent-maroon" />
            </div>
            <div>
              <label htmlFor="wb-guests" className="block text-xs font-bold uppercase mb-2">
                Estimated Guests: {guests}
              </label>
              <input id="wb-guests" type="range" min={50} max={1200} step={25} value={guests} onChange={(e) => setGuests(Number(e.target.value))} className="w-full accent-maroon" />
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {items.map(([lbl, val]) => (
              <div key={lbl} className="p-3.5 rounded-xl bg-white border border-maroon/10 flex justify-between text-sm">
                <span className="font-medium text-ink">{lbl}</span>
                <span className="font-bold text-maroon-deep">₹{val.toLocaleString("en-IN")}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3 pt-2 text-xs text-ink-muted">
            <span>Est. per-guest allocation: ₹{Math.round(totalBudget / guests).toLocaleString("en-IN")}</span>
            <button
              type="button"
              onClick={() => {
                toast.info("Opening print/PDF preview for your wedding budget breakdown.");
                window.print();
              }}
              className="px-5 py-2.5 rounded-full bg-maroon-deep text-ivory font-bold flex items-center gap-2 hover:bg-maroon transition-colors"
            >
              <Printer className="w-4 h-4 text-gold" /> Save / Print Budget Summary
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
