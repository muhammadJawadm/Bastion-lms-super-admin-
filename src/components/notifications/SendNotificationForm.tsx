import { useState } from "react";
import { FaPaperPlane, FaUsers, FaBuilding, FaUserCheck, FaInbox, FaCheckCircle, FaExclamationTriangle } from "react-icons/fa";
import { api, ApiError } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import type { ApiResponse, Company, PushAudience, PushSendResult, User } from "../../lib/types";
import { Modal, FieldLabel, FieldInput, FieldTextarea, FieldSelect, ModalBtn } from "../ui/Modal";
import { Alert, Spinner } from "../ui/States";
import { UserPicker, MAX_SELECTED_USERS } from "./UserPicker";

const MAX_TITLE = 100;
const MAX_BODY = 500;

const AUDIENCES: { key: PushAudience; label: string; sub: string; icon: React.ElementType }[] = [
  { key: "all", label: "All mobile users", sub: "Every active employee on the platform", icon: FaUsers },
  { key: "company", label: "One company", sub: "Active employees of a company", icon: FaBuilding },
  { key: "users", label: "Specific users", sub: `Pick up to ${MAX_SELECTED_USERS.toLocaleString()}`, icon: FaUserCheck },
];

// What to tell the admin for each failure, per the backend contract.
function describeError(err: unknown): { message: string; checkHistory: boolean } {
  if (err instanceof ApiError) {
    if (err.status === 400 || err.status === 404) return { message: err.message, checkHistory: false };
    if (err.status === 401) return { message: "Your session has ended. Sign in again.", checkHistory: false };
    if (err.status === 403) return { message: "Access denied. Only Super Admins can send notifications.", checkHistory: false };
    if (err.status === 503) return { message: "Push notifications aren't configured on the server. Contact the backend developer.", checkHistory: false };
    if (err.status === 0) {
      return { message: "The request didn't complete. It may still have been sent, so check Sent history below before trying again.", checkHistory: true };
    }
  }
  return { message: "Server error. Some users may already have received it, so check Sent history below before trying again.", checkHistory: true };
}

function Stat({ label, value, tone = "text-gray-900" }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-lg bg-white px-3 py-2.5">
      <p className={`text-lg font-bold ${tone}`}>{value.toLocaleString()}</p>
      <p className="text-[11px] text-gray-500">{label}</p>
    </div>
  );
}

function SendResult({ r }: { r: PushSendResult }) {
  const inboxOnly = r.deviceCount === 0;
  const allFailed = r.status === "failed";
  const box = allFailed ? "border-red-200 bg-red-50" : inboxOnly ? "border-blue-200 bg-blue-50" : "border-green-200 bg-green-50";
  return (
    <div className={`rounded-xl border p-4 ${box}`}>
      <div className="flex items-start gap-2.5">
        {allFailed ? <FaExclamationTriangle className="mt-0.5 shrink-0 text-red-500" /> : inboxOnly ? <FaInbox className="mt-0.5 shrink-0 text-blue-600" /> : <FaCheckCircle className="mt-0.5 shrink-0 text-green-600" />}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900">
            {allFailed ? "Push failed on every device" : inboxOnly ? "Saved to inbox only" : "Notification sent"}
          </p>
          <p className="mt-0.5 text-xs text-gray-600">
            {allFailed
              ? "Firebase rejected it on every device. It's still in each recipient's in-app notification list."
              : inboxOnly
                ? "None of the recipients has a registered device, so no push went out. They'll see it in their in-app notification list."
                : "Delivered means Firebase accepted it, not that the user has seen it. Every recipient also has it in their in-app list."}
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Recipients (in-app)" value={r.recipientCount} />
        <Stat label="With a device" value={r.usersWithDevice} />
        <Stat label="Devices tried" value={r.deviceCount} />
        <Stat label="Delivered" value={r.successCount} tone="text-green-600" />
        <Stat label="Failed" value={r.failureCount} tone={r.failureCount ? "text-red-500" : "text-gray-900"} />
      </div>
      {r.errorCodes && r.errorCodes.length > 0 && (
        <p className="mt-3 text-[11px] text-gray-500">
          Firebase errors (for support): <span className="font-mono">{r.errorCodes.join(", ")}</span>
        </p>
      )}
    </div>
  );
}

interface SendNotificationFormProps {
  companies: Company[];
  companyNames: Record<string, string>;
  onSent: () => void;
}

export function SendNotificationForm({ companies, companyNames, onSent }: SendNotificationFormProps) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  // No default: the sender must make a deliberate audience choice.
  const [audience, setAudience] = useState<PushAudience | null>(null);
  const [companyId, setCompanyId] = useState("");
  const [selected, setSelected] = useState<Map<string, User>>(() => new Map());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ message: string; checkHistory: boolean } | null>(null);
  const [result, setResult] = useState<PushSendResult | null>(null);

  // Who would actually receive it, counted from the current user list so the
  // confirm step can show a number. Only active employees get notifications.
  const usersQ = useApi<ApiResponse<User[]>>("/admin/users");
  const mobileUsers = (usersQ.data?.data ?? []).filter((u) => u.role === "user" && u.isActive);
  const recipientCount: number | null =
    audience === "users" ? selected.size :
    !usersQ.data ? null :
    audience === "all" ? mobileUsers.length :
    audience === "company" && companyId ? mobileUsers.filter((u) => u.companyId === companyId).length :
    null;

  // The backend trims before checking length, so count the trimmed text.
  const titleLen = title.trim().length;
  const bodyLen = body.trim().length;

  const validation =
    !titleLen ? "Add a title." :
    titleLen > MAX_TITLE ? `Title is limited to ${MAX_TITLE} characters.` :
    !bodyLen ? "Add a message." :
    bodyLen > MAX_BODY ? `Message is limited to ${MAX_BODY} characters.` :
    !audience ? "Choose who should receive it." :
    audience === "company" && !companyId ? "Choose a company." :
    audience === "users" && selected.size === 0 ? "Select at least one user." :
    null;

  const countText = recipientCount === null ? "" : ` (${recipientCount.toLocaleString()} recipient${recipientCount === 1 ? "" : "s"})`;
  const audienceSummary =
    audience === null ? "" :
    audience === "all" ? `All active mobile users on the platform${countText}` :
    audience === "company" ? `Active mobile users of ${companyNames[companyId] ?? "the selected company"}${countText}` :
    `${selected.size} selected user${selected.size === 1 ? "" : "s"}`;
  const reachesEveryone = audience === "all";

  const review = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    if (!validation) setConfirmOpen(true);
  };

  const send = async () => {
    if (sending || !audience) return; // no duplicate protection server-side — never double-send
    setSending(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { title: title.trim(), body: body.trim(), audience };
      if (audience === "company") payload.companyId = companyId;
      if (audience === "users") payload.userIds = [...selected.keys()];
      const res = await api.post<ApiResponse<PushSendResult>>("/admin/push-notifications", payload);
      setResult(res.data);
      setTitle("");
      setBody("");
      setSelected(new Map());
      setConfirmOpen(false);
      onSent();
    } catch (err) {
      const e = describeError(err);
      setError(e);
      setConfirmOpen(false);
      if (e.checkHistory) onSent(); // refresh history so they can see whether it went out
    }
    setSending(false);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={review} className="space-y-5 rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-base font-semibold text-gray-900">Send a notification</h2>
          <p className="mt-0.5 text-xs text-gray-400">
            Goes to mobile users only, never to admins. Each recipient sees it in their in-app list, and gets a push if they have a registered device.
          </p>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <FieldLabel>Title</FieldLabel>
            <span className={`text-[11px] ${titleLen > MAX_TITLE ? "font-semibold text-red-500" : "text-gray-400"}`}>{titleLen}/{MAX_TITLE}</span>
          </div>
          <FieldInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Safety update" />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <FieldLabel>Message</FieldLabel>
            <span className={`text-[11px] ${bodyLen > MAX_BODY ? "font-semibold text-red-500" : "text-gray-400"}`}>{bodyLen}/{MAX_BODY}</span>
          </div>
          <FieldTextarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="e.g. Please review the new site rules before your next shift." />
        </div>

        <div>
          <FieldLabel>Audience</FieldLabel>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {AUDIENCES.map((a) => (
              <button
                key={a.key}
                type="button"
                onClick={() => setAudience(a.key)}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${audience === a.key ? "border-blue-500 bg-blue-50/60 ring-2 ring-blue-100" : "border-gray-200 hover:bg-gray-50"}`}
              >
                <a.icon size={14} className={`mt-0.5 shrink-0 ${audience === a.key ? "text-blue-600" : "text-gray-400"}`} />
                <span>
                  <span className="block text-sm font-semibold text-gray-900">{a.label}</span>
                  <span className="block text-xs text-gray-500">{a.sub}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {audience === "company" && (
          <div className="max-w-md">
            <FieldLabel>Company</FieldLabel>
            <FieldSelect value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
              <option value="" disabled>Select a company…</option>
              {companies.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </FieldSelect>
          </div>
        )}

        {audience === "users" && (
          <UserPicker companies={companies} companyNames={companyNames} selected={selected} onChange={setSelected} />
        )}

        {error && (
          <Alert variant={error.checkHistory ? "warning" : "error"}>{error.message}</Alert>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-gray-100 pt-4">
          {validation && (title || body) && <span className="text-xs text-gray-400">{validation}</span>}
          <button
            type="submit"
            disabled={Boolean(validation) || sending}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            <FaPaperPlane size={12} /> Review &amp; send
          </button>
        </div>
      </form>

      {result && <SendResult r={result} />}

      <Modal
        isOpen={confirmOpen}
        onClose={() => { if (!sending) setConfirmOpen(false); }}
        title="Send this notification?"
        size="sm"
        footer={
          <>
            <ModalBtn variant="secondary" onClick={() => setConfirmOpen(false)} disabled={sending}>Cancel</ModalBtn>
            <ModalBtn variant="primary" onClick={send} disabled={sending} className="flex items-center gap-2 disabled:opacity-50">
              {sending ? <Spinner /> : <FaPaperPlane size={11} />} {sending ? "Sending…" : "Send now"}
            </ModalBtn>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <div className="rounded-lg bg-gray-50 px-3 py-2.5">
            <p className="text-xs text-gray-400">Audience</p>
            <p className="font-semibold text-gray-900">{audienceSummary}</p>
            {reachesEveryone && (
              <p className="mt-1 text-xs font-medium text-red-600">This goes to every company on the platform.</p>
            )}
          </div>
          <div className="rounded-lg border border-gray-100 px-3 py-2.5">
            <p className="font-semibold text-gray-900">{title.trim()}</p>
            <p className="mt-1 whitespace-pre-wrap text-gray-600">{body.trim()}</p>
          </div>
          <p className="text-xs text-amber-700">A sent notification can't be recalled, edited or deleted.</p>
        </div>
      </Modal>
    </div>
  );
}
