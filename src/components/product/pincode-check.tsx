"use client";

import { MapPin } from "lucide-react";
import { useId, useState } from "react";

const PINCODE = /^[1-9][0-9]{5}$/;

/**
 * Checks an Indian pincode against the server's serviceability rules. An
 * estimate is shown only when the ServiceArea table has one for that pincode.
 */
export function PincodeCheck() {
  const id = useId();
  const [value, setValue] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  return (
    <form
      className="rounded-card border border-line bg-pearl p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!PINCODE.test(value)) {
          setResult({ ok: false, message: "Please enter a valid 6-digit pincode." });
          return;
        }
        setResult({ ok: true, message: "Checking…" });
        fetch(`/api/pincode?code=${value}`)
          .then((r) => r.json())
          .then((d: { serviceable: boolean; etaDays?: [number, number] | null }) =>
            setResult(
              d.serviceable
                ? { ok: true, message: d.etaDays ? `We deliver to ${value} in ${d.etaDays[0]}–${d.etaDays[1]} days.` : `We deliver to ${value}. Delivery time is confirmed after dispatch.` }
                : { ok: false, message: `Sorry, we don't deliver to ${value} yet.` },
            ),
          )
          .catch(() => setResult({ ok: false, message: "Couldn't check right now. Please try again." }));
      }}
    >
      <label htmlFor={`${id}-pin`} className="flex items-center gap-2 text-sm font-bold">
        <MapPin aria-hidden className="h-4 w-4 text-berry" />
        Check delivery
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id={`${id}-pin`}
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          value={value}
          onChange={(e) => {
            setValue(e.target.value.replace(/\D/g, "").slice(0, 6));
            setResult(null);
          }}
          placeholder="Enter pincode"
          aria-invalid={result && !result.ok ? true : undefined}
          aria-describedby={result ? `${id}-msg` : undefined}
          className="min-h-11 w-full flex-1 rounded-full border border-line bg-ivory px-4 text-base"
        />
        <button type="submit" className="min-h-11 rounded-full border border-berry px-5 text-xs font-bold uppercase tracking-[0.14em] text-berry hover:bg-berry hover:text-white">
          Check
        </button>
      </div>
      <p id={`${id}-msg`} role="status" className={result && !result.ok ? "mt-2 text-sm font-semibold text-cherry" : "mt-2 text-sm text-muted"}>
        {result?.message}
      </p>
    </form>
  );
}
