/**
 * Idempotent browser-compatibility shims for `pdfjs-dist` v6 (`legacy/build/pdf.mjs`).
 *
 * PDF.js v6 drops some built-in polyfills and uses ES2023-ES2025 helpers
 * (`Promise.withResolvers`, `Promise.try`, `Array.prototype.toSpliced`, `findLast`, `at`,
 * `Object.hasOwn`, `AbortSignal.any`, `Map.prototype.getOrInsert[Computed]`,
 * `Math.sumPrecise`, `Uint8Array.prototype.toHex`), which can crash on older office
 * Chrome/Edge (< 119 / < 134), Firefox (< 121), and Safari (< 17.4). Only fills missing APIs.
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

  if (typeof Promise !== "undefined" && typeof (Promise as { try?: unknown }).try !== "function") {
    Object.defineProperty(Promise, "try", {
      configurable: true,
      writable: true,
      value: function tryFn<T>(this: PromiseConstructor, fn: (...args: unknown[]) => T | PromiseLike<T>, ...args: unknown[]) {
        const Ctor = typeof this === "function" ? this : Promise;
        return new Ctor<T>((resolve, reject) => {
          try {
            resolve(fn(...args));
          } catch (err) {
            reject(err);
          }
        });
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

  if (typeof Map !== "undefined") {
    const mapProto = Map.prototype as unknown as {
      getOrInsert?: (key: unknown, defaultValue: unknown) => unknown;
      getOrInsertComputed?: (key: unknown, callback: (key: unknown) => unknown) => unknown;
    };
    if (typeof mapProto.getOrInsert !== "function") {
      Object.defineProperty(Map.prototype, "getOrInsert", {
        configurable: true,
        writable: true,
        value: function getOrInsert<K, V>(this: Map<K, V>, key: K, defaultValue: V): V {
          if (this.has(key)) return this.get(key)!;
          this.set(key, defaultValue);
          return defaultValue;
        },
      });
    }
    if (typeof mapProto.getOrInsertComputed !== "function") {
      Object.defineProperty(Map.prototype, "getOrInsertComputed", {
        configurable: true,
        writable: true,
        value: function getOrInsertComputed<K, V>(this: Map<K, V>, key: K, callback: (k: K) => V): V {
          if (this.has(key)) return this.get(key)!;
          const val = callback(key);
          this.set(key, val);
          return val;
        },
      });
    }
  }

  if (typeof Math !== "undefined" && typeof (Math as { sumPrecise?: unknown }).sumPrecise !== "function") {
    Object.defineProperty(Math, "sumPrecise", {
      configurable: true,
      writable: true,
      value: function sumPrecise(items: Iterable<number>): number {
        let sum = 0;
        let comp = 0;
        for (const x of items) {
          const y = Number(x) - comp;
          const t = sum + y;
          comp = t - sum - y;
          sum = t;
        }
        return sum;
      },
    });
  }

  if (
    typeof Uint8Array !== "undefined" &&
    typeof (Uint8Array.prototype as unknown as { toHex?: unknown }).toHex !== "function"
  ) {
    Object.defineProperty(Uint8Array.prototype, "toHex", {
      configurable: true,
      writable: true,
      value: function toHex(this: Uint8Array): string {
        let out = "";
        for (let i = 0; i < this.length; i++) {
          out += this[i]!.toString(16).padStart(2, "0");
        }
        return out;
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
