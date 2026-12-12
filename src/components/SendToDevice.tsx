"use client";

import { Copy, Laptop, Loader2, Send, X } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { whatsappLink, type Project } from "@/lib/project";
import { packProject, transferUrl } from "@/lib/transfer";
import { Btn, copyText } from "./ui";

// Above this, the QR code gets too dense to scan from a screen; the link still works.
const QR_LIMIT = 2200;

export default function SendToDevice({ project, onClose }: { project: Project; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
    let alive = true;
    (async () => {
      try {
        const link = transferUrl(await packProject(project));
        if (!alive) return;
        setUrl(link);
        if (link.length <= QR_LIMIT) {
          const svg = await QRCode.toString(link, { type: "svg", errorCorrectionLevel: "L", margin: 1, color: { dark: "#161a15", light: "#ffffff" } });
          if (alive) setQr(svg);
        }
      } catch {
        if (alive) setError("This browser can't pack the project. Try Chrome, Edge or Safari.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [project]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 shadow-2xl backdrop:bg-ink-900/40"
      aria-labelledby="send-title"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="send-title" className="flex items-center gap-2 text-lg font-bold">
              <Laptop className="size-5" /> Open on another device
            </h2>
            <p className="mt-1 text-sm text-ink-600">
              Scan this on your laptop or phone, or send the link to yourself. The project travels inside the link; nothing is uploaded to our server.
            </p>
          </div>
          <button onClick={() => ref.current?.close()} className="rounded-lg p-1 text-ink-400 hover:bg-ink-50 hover:text-ink-900" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-4 grid place-items-center rounded-xl bg-ink-50 p-4">
          {error ? (
            <p className="text-sm text-rose-700">{error}</p>
          ) : !url ? (
            <Loader2 className="size-6 animate-spin text-ink-400" />
          ) : qr ? (
            <div className="size-56 [&_svg]:size-full" role="img" aria-label="QR code with the project link" dangerouslySetInnerHTML={{ __html: qr }} />
          ) : (
            <p className="text-center text-sm text-ink-600">This project is too long for a QR code. Use the link below.</p>
          )}
        </div>

        {url && (
          <>
            <div className="mt-3 flex gap-2">
              <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Project link" className="min-w-0 flex-1 truncate rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-xs text-ink-600" />
              <Btn
                onClick={async () => {
                  setCopied(await copyText(url));
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                <Copy className="size-4" /> {copied ? "Copied" : "Copy"}
              </Btn>
            </div>
            <Btn variant="whatsapp" className="mt-2 w-full" onClick={() => window.open(whatsappLink(`BriefReady project: ${project.title}\n${url}`), "_blank", "noopener")}>
              <Send className="size-4" /> Send to myself on WhatsApp
            </Btn>
            <p className="mt-3 text-[11px] text-ink-500">
              The link carries the messages and your edits; the other device rebuilds the review in a couple of seconds. Anyone with the link can open this project, so only send it to yourself.
            </p>
          </>
        )}
      </div>
    </dialog>
  );
}
