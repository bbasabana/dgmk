"use client";

import { useEffect, useState } from "react";

/** QR code SVG généré dans le navigateur (aucun service externe). */
export function QrCode({ value, size = 168 }: { value: string; size?: number }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    import("qrcode").then((Q) => Q.toString(value, { type: "svg", margin: 1, color: { dark: "#010961", light: "#ffffff" }, errorCorrectionLevel: "M" })).then((s) => live && setSvg(s));
    return () => { live = false; };
  }, [value]);
  return <div style={{ width: size, height: size }} className="overflow-hidden rounded-2xl border border-line bg-white [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label="QR code" />;
}
