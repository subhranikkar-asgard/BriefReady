import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { Copy, Modal } from "./Controls";

export function Share({
  text,
  kind,
}: {
  text: string;
  kind: "brief" | "questions";
}) {
  const [show, toggle] = useState(false);
  // Never link to a private document or build a share URL from the project envelope.
  const url = show
    ? "https://wa.me/?text=" + encodeURIComponent(text.toWellFormed())
    : "";
  return (
    <>
      <button disabled={!text.trim()} onClick={() => toggle(true)}>
        <MessageCircle />
        WhatsApp
      </button>
      {show && (
        <Modal title="WhatsApp preview" close={() => toggle(false)}>
          <div className="share-draft">
            <p>
              Check the client {kind}. Opening the draft shares this text with
              WhatsApp. You choose the recipient and send it yourself.
            </p>
            <div className="share-text" tabIndex={0}>
              {text}
            </div>
            {url.length > 2000 ? (
              <p>
                Too long for a reliable link. Copy the text and paste it into
                WhatsApp.
              </p>
            ) : (
              <p>If WhatsApp is unavailable, copy the text below.</p>
            )}
            <div className="cluster">
              {url.length <= 2000 && (
                <a
                  referrerPolicy="no-referrer"
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open WhatsApp draft
                </a>
              )}
              <Copy value={text} name="draft" />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
