import { Copy } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { Button, Dialog } from "./game-ui";

export function ShareDialog({ code, onClose }: { code: string; onClose: () => void }) {
  const [qr, setQr] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const input = useRef<HTMLInputElement>(null);
  const url = new URL(`/play?room=${code}`, window.location.origin).toString();
  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(url, { margin: 2, width: 240, errorCorrectionLevel: "M" })
      .then((value) => {
        if (active) setQr(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [url]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyState("copied");
    } catch {
      setCopyState("manual");
      input.current?.focus();
      input.current?.select();
    }
  };
  return (
    <Dialog title="Invite your friends" onClose={onClose}>
      <p>Scan this code on each phone, or share the room link.</p>
      <div className="share-code">
        <strong>{code}</strong>
        {qr ? (
          <img alt={`QR code for room ${code}`} src={qr} width="240" height="240" />
        ) : (
          <p>Use the link below to join.</p>
        )}
      </div>
      <label className="field">
        <span>Join link</span>
        <input ref={input} readOnly value={url} onFocus={(event) => event.target.select()} />
      </label>
      <Button
        onClick={() => {
          void copy();
        }}
      >
        <Copy size={18} aria-hidden="true" />
        {copyState === "copied" ? "Link copied" : "Copy join link"}
      </Button>
      <p className="supporting-copy" role="status">
        {copyState === "manual"
          ? "Select and copy the link above, or share the room code."
          : copyState === "copied"
            ? "Ready to send to your group."
            : "The room must have space and be in the lobby for a new player to join."}
      </p>
    </Dialog>
  );
}
