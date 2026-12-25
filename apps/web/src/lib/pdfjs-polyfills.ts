/**
 * Idempotent browser-compatibility shims for `pdfjs-dist` v6 (`legacy/build/pdf.mjs`).
 *
 * PDF.js v6 drops `core-js` polyfills for ES2024 `Promise.withResolvers` (plus ES2023
 * `Array.prototype.toSpliced` in its worker and `Array.prototype.findLast`), which crashes
 * on Chrome/Edge < 119, Firefox < 121, and Safari < 17.4. Only fills missing APIs.
 */
export function ensurePdfjsPolyfills(): void {
  if (typeof Promise !== "undefined" && typeof (Promise as { withResolvers?: unknown }).withResolvers !== "function") {
    Object.defineProperty(Promise, "withResolvers", {
      configurable: true,
      writable: true,
      value: function withResolvers<T>(this: PromiseConstructor) {
        let resolve!: (value: T | PromiseLike<T>) => void;
        let reject!: (reason?: unknown) => void;
        const Ctor = typeof this === "function" ? this : Promise;
        const promise = new Ctor<T>((res, rej) => {
          resolve = res;
          reject = rej;
        });
        return { promise, resolve, reject };
      },
    });
  }

  if (typeof Array.prototype.toSpliced !== "function") {
    Object.defineProperty(Array.prototype, "toSpliced", {
      configurable: true,
      writable: true,
      value: function toSpliced<T>(this: T[], start?: number, deleteCount?: number, ...items: T[]): T[] {
        const copy = Array.prototype.slice.call(this) as T[];
        if (arguments.length === 0) return copy;
        if (arguments.length === 1) {
          copy.splice(start as number);
        } else {
          copy.splice(start as number, deleteCount as number, ...items);
        }
        return copy;
      },
    });
  }

  if (typeof Array.prototype.findLast !== "function") {
    Object.defineProperty(Array.prototype, "findLast", {
      configurable: true,
      writable: true,
      value: function findLast<T>(
        this: T[],
        predicate: (value: T, index: number, obj: T[]) => unknown,
        thisArg?: unknown
      ): T | undefined {
        for (let i = this.length - 1; i >= 0; i--) {
          if (predicate.call(thisArg, this[i]!, i, this)) return this[i];
        }
        return undefined;
      },
    });
  }

  if (typeof Array.prototype.at !== "function") {
    Object.defineProperty(Array.prototype, "at", {
      configurable: true,
      writable: true,
      value: function at<T>(this: T[], index: number): T | undefined {
        const n = Math.trunc(Number(index)) || 0;
        const k = n < 0 ? this.length + n : n;
        if (k < 0 || k >= this.length) return undefined;
        return this[k];
      },
    });
  }

  if (typeof Object.hasOwn !== "function") {
    Object.defineProperty(Object, "hasOwn", {
      configurable: true,
      writable: true,
      value: function hasOwn(obj: object, key: PropertyKey): boolean {
        return Object.prototype.hasOwnProperty.call(Object(obj), key);
      },
    });
  }

  if (
    typeof AbortSignal !== "undefined" &&
    typeof AbortController !== "undefined" &&
    typeof (AbortSignal as { any?: unknown }).any !== "function"
  ) {
    Object.defineProperty(AbortSignal, "any", {
      configurable: true,
      writable: true,
      value: function any(signals: Iterable<AbortSignal>): AbortSignal {
        const controller = new AbortController();
        for (const sig of signals) {
          if (!sig) continue;
          if (sig.aborted) {
            controller.abort(sig.reason);
            return controller.signal;
          }
          sig.addEventListener("abort", () => controller.abort(sig.reason), {
            once: true,
            signal: controller.signal,
          });
        }
        return controller.signal;
      },
    });
  }
}
