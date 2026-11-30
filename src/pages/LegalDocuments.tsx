import { useEffect, useState } from "react";
import { useBlocker } from "react-router";
import { FaSave, FaEye, FaEdit, FaGlobe, FaCheckCircle, FaFileContract } from "react-icons/fa";
import { api, ApiError, errorMessage } from "../lib/api";
import { useApi } from "../lib/useApi";
import { formatDateTime } from "../lib/format";
import { isBlankHtml, jsonByteSize, sanitizeHtml } from "../lib/html";
import type { ApiResponse, LegalDoc, LegalDocSummary, LegalDocType } from "../lib/types";
import { PageHeader } from "../components/ui/PageHeader";
import { Modal, FieldLabel, FieldInput, ModalBtn } from "../components/ui/Modal";
import { Alert, LoadingBlock, ErrorBlock, Spinner } from "../components/ui/States";
import { RichTextEditor } from "../components/legal/RichTextEditor";

const MAX_BYTES = 5 * 1024 * 1024; // API request limit

function saveErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 413) return "This document is too large to save (the limit is 5 MB). Remove some content, especially pasted images.";
    if (err.status === 403) return "Access denied. Only Super Admins can save legal documents.";
    if (err.status === 404) return "Unknown document type.";
  }
  return errorMessage(err);
}

/* ── One document's editor (remounted per document / per saved version) ── */

function DocumentEditor({ doc, onSaved, onDirtyChange }: {
  doc: LegalDoc;
  onSaved: (saved: LegalDoc) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [title, setTitle] = useState(doc.title);
  const [html, setHtml] = useState(doc.content);
  // The editor normalises HTML on load, so the baseline is what it reports, not the raw string.
  const [baseline, setBaseline] = useState<string | null>(null);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = title.trim() !== doc.title || (baseline !== null && html !== baseline);
  useEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);

  const blank = isBlankHtml(html);
  const titleBlank = !title.trim();

  const review = () => {
    setError(null);
    if (titleBlank) { setError("Add a title."); return; }
    // An empty editor still sends <p></p> — never let that wipe a live document.
    if (blank) { setError("The document is empty. Add content before saving."); return; }
    if (jsonByteSize({ title, content: html }) > MAX_BYTES) {
      setError("This document is over the 5 MB limit. Remove some content, especially pasted images.");
      return;
    }
    setConfirmOpen(true);
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      // PUT replaces the whole document, so always send the full HTML.
      const res = await api.put<ApiResponse<LegalDoc>>(`/legal-documents/${doc.type}`, { title: title.trim(), content: html });
      setConfirmOpen(false);
      setSaving(false);
      onDirtyChange(false);
      onSaved(res.data);
    } catch (err) {
      setError(saveErrorMessage(err));
      setConfirmOpen(false);
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full max-w-md">
          <FieldLabel>Title</FieldLabel>
          <FieldInput value={title} onChange={(e) => setTitle(e.target.value)} disabled={saving} />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-gray-200 bg-white p-0.5">
            {(["edit", "preview"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${mode === m ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-50"}`}
              >
                {m === "edit" ? <FaEdit size={10} /> : <FaEye size={11} />} {m === "edit" ? "Edit" : "Preview"}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={review}
            disabled={saving || !dirty}
            title={dirty ? undefined : "No changes to save"}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? <Spinner /> : <FaSave size={12} />} {saving ? "Saving…" : "Save & publish"}
          </button>
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}
      {dirty && !error && <p className="text-xs font-medium text-amber-600">Unsaved changes</p>}

      {/* Kept mounted in preview mode so undo history and cursor survive the toggle. */}
      <div className={mode === "edit" ? "" : "hidden"}>
        <RichTextEditor
          initialHtml={doc.content}
          onChange={setHtml}
          onReady={(normalised) => { setBaseline(normalised); setHtml(normalised); }}
          disabled={saving}
        />
        <p className="mt-2 text-xs text-gray-400">
          Images are uploaded to the media library and linked, not embedded. Pasted images are removed; use the image button instead.
        </p>
      </div>

      {mode === "preview" && (
        <div className="rounded-xl border border-gray-200 bg-white">
          <div className="border-b border-gray-100 px-5 py-2.5 text-xs text-gray-400">Preview, as users will see it</div>
          {blank ? (
            <p className="px-5 py-10 text-center text-sm text-gray-400">Nothing to preview yet.</p>
          ) : (
            <div className="legal-content px-5 py-4" dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />
          )}
        </div>
      )}

      <Modal
        isOpen={confirmOpen}
        onClose={() => { if (!saving) setConfirmOpen(false); }}
        title="Publish changes?"
        size="sm"
        footer={
          <>
            <ModalBtn variant="secondary" onClick={() => setConfirmOpen(false)} disabled={saving}>Cancel</ModalBtn>
            <ModalBtn variant="primary" onClick={save} disabled={saving} className="flex items-center gap-2 disabled:opacity-50">
              {saving ? <Spinner /> : <FaGlobe size={11} />} {saving ? "Publishing…" : "Publish now"}
            </ModalBtn>
          </>
        }
      >
        <div className="space-y-2 text-sm text-gray-600">
          <p>
            <span className="font-semibold text-gray-800">{title.trim()}</span> goes live immediately. Everyone sees it in the apps and at sign-up.
          </p>
          <p className="text-xs text-amber-700">There are no drafts or version history. The current published version is replaced and can't be restored.</p>
        </div>
      </Modal>
    </div>
  );
}

/* ── Page ── */

export default function LegalDocuments() {
  const listQ = useApi<ApiResponse<LegalDocSummary[]>>("/legal-documents");
  const docs = listQ.data?.data ?? [];
  const [active, setActive] = useState<LegalDocType>("privacy-policy");
  const [pendingType, setPendingType] = useState<LegalDocType | null>(null);
  const [dirty, setDirty] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const docQ = useApi<ApiResponse<LegalDoc>>(`/legal-documents/${active}`);
  const doc = docQ.data?.data;

  // Leaving the page inside the app with unsaved changes.
  const blocker = useBlocker(dirty);
  // Closing or reloading the browser tab.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const openTab = (type: LegalDocType) => {
    if (type === active) return;
    if (dirty) { setPendingType(type); return; }
    setSavedNotice(null);
    setActive(type);
  };

  const discardAndSwitch = () => {
    if (!pendingType) return;
    setDirty(false);
    setSavedNotice(null);
    setActive(pendingType);
    setPendingType(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Legal Documents"
        subtitle="Privacy Policy, Terms & Conditions and Third-Party Licenses. Shared by every company and shown in the apps."
      />

      {listQ.error ? (
        <div className="rounded-xl border border-gray-100 bg-white shadow-sm"><ErrorBlock message={listQ.error} onRetry={listQ.reload} /></div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(listQ.loading ? [] : docs).map((d) => {
            const isActive = d.type === active;
            return (
              <button
                key={d.type}
                type="button"
                onClick={() => openTab(d.type)}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${isActive ? "border-blue-500 bg-blue-50/60 ring-2 ring-blue-100" : "border-gray-200 bg-white hover:bg-gray-50"}`}
              >
                <FaFileContract size={16} className={`mt-0.5 shrink-0 ${isActive ? "text-blue-600" : "text-gray-400"}`} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-gray-900">{d.title}</span>
                  <span className={`block text-xs ${d.updatedAt ? "text-gray-500" : "font-medium text-amber-600"}`}>
                    {d.updatedAt ? `Last updated ${formatDateTime(d.updatedAt)}` : "Not published"}
                  </span>
                </span>
              </button>
            );
          })}
          {listQ.loading && <div className="sm:col-span-3"><LoadingBlock /></div>}
        </div>
      )}

      {savedNotice && (
        <Alert variant="success"><span className="flex items-center gap-2"><FaCheckCircle size={13} /> {savedNotice}</span></Alert>
      )}

      {docQ.loading ? <LoadingBlock label="Loading document…" /> : docQ.error || !doc ? (
        <div className="rounded-xl border border-gray-100 bg-white shadow-sm"><ErrorBlock message={docQ.error ?? "Couldn't load this document."} onRetry={docQ.reload} /></div>
      ) : (
        <DocumentEditor
          // New version saved → fresh editor seeded with exactly what the server stored.
          key={`${doc.type}:${doc.updatedAt ?? "new"}`}
          doc={doc}
          onDirtyChange={setDirty}
          onSaved={(saved) => {
            setSavedNotice(`${saved.title} published.`);
            listQ.reload();
            docQ.reload();
          }}
        />
      )}

      {/* Switching documents with unsaved changes */}
      <Modal
        isOpen={pendingType !== null}
        onClose={() => setPendingType(null)}
        title="Discard unsaved changes?"
        size="sm"
        footer={
          <>
            <ModalBtn variant="secondary" onClick={() => setPendingType(null)}>Keep editing</ModalBtn>
            <ModalBtn variant="danger" onClick={discardAndSwitch}>Discard changes</ModalBtn>
          </>
        }
      >
        <p className="text-sm text-gray-600">You have changes to this document that haven't been saved. They'll be lost if you switch.</p>
      </Modal>

      {/* Leaving the page with unsaved changes */}
      <Modal
        isOpen={blocker.state === "blocked"}
        onClose={() => blocker.reset?.()}
        title="Leave without saving?"
        size="sm"
        footer={
          <>
            <ModalBtn variant="secondary" onClick={() => blocker.reset?.()}>Keep editing</ModalBtn>
            <ModalBtn variant="danger" onClick={() => blocker.proceed?.()}>Leave page</ModalBtn>
          </>
        }
      >
        <p className="text-sm text-gray-600">Your changes to this document haven't been saved and will be lost.</p>
      </Modal>
    </div>
  );
}
