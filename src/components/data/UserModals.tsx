import { useState } from "react";
import { FaEdit } from "react-icons/fa";
import { api, errorMessage } from "../../lib/api";
import { formatDate, formatDateTime, initials, avatarColor, ROLE_LABEL } from "../../lib/format";
import { Modal, FieldLabel, FieldInput, FieldSelect, ModalBtn } from "../ui/Modal";
import { Alert, Spinner } from "../ui/States";
import { Badge } from "../ui/Badge";
import type { User } from "../../lib/types";

/* ── Shared helper ──────────────────────────────────────────────────────── */

function InfoField({ label, value, children }: { label: string; value?: string; children?: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">{label}</p>
      {children ?? <p className="text-sm text-gray-800">{value ?? "—"}</p>}
    </div>
  );
}

/* ── View User Modal ────────────────────────────────────────────────────── */

interface ViewUserModalProps {
  user: User | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: () => void;
}

export function ViewUserModal({ user, isOpen, onClose, onEdit }: ViewUserModalProps) {
  if (!user) return null;

  const roleBadge = (role: User["role"]): "purple" | "info" | "neutral" =>
    role === "platform_admin" ? "purple" : role === "client_admin" ? "info" : "neutral";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="User Details"
      size="md"
      footer={
        <>
          <ModalBtn variant="secondary" type="button" onClick={onClose}>Close</ModalBtn>
          <ModalBtn variant="primary" type="button" onClick={onEdit}>
            <FaEdit size={11} className="mr-1.5" /> Edit
          </ModalBtn>
        </>
      }
    >
      {/* Avatar + name */}
      <div className="mb-5 flex items-center gap-4 border-b border-gray-100 pb-5">
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white ${avatarColor(user.name)}`}
        >
          {initials(user.name)}
        </div>
        <div className="min-w-0">
          <h4 className="text-base font-semibold text-gray-900">{user.name}</h4>
          <p className="text-sm text-gray-500">{user.email}</p>
          <p className="mt-0.5 font-mono text-[11px] text-gray-400">{user._id}</p>
        </div>
      </div>

      {/* Detail grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <InfoField label="Role">
          <Badge variant={roleBadge(user.role)}>{ROLE_LABEL[user.role]}</Badge>
        </InfoField>
        <InfoField label="Status">
          <div className="flex flex-wrap gap-1">
            <Badge variant={user.isActive ? "success" : "danger"}>
              {user.isActive ? "Active" : "Inactive"}
            </Badge>
            {user.mustChangePassword && <Badge variant="warning">Temp password</Badge>}
          </div>
        </InfoField>
        <InfoField label="Job Title" value={user.jobTitle || "—"} />
        <InfoField label="Department" value={user.department || "—"} />
        <InfoField label="Last Login" value={formatDateTime(user.lastLoginAt)} />
        <InfoField label="Created" value={formatDate(user.createdAt)} />
        <InfoField label="Verified" value={user.is_verified ? "Yes" : "No"} />
        <InfoField label="Updated" value={formatDate(user.updatedAt)} />
      </div>
    </Modal>
  );
}

/* ── Edit User Modal ────────────────────────────────────────────────────── */

interface EditUserModalProps {
  user: User | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

type EditForm = {
  name: string;
  jobTitle: string;
  department: string;
  role: string;
  isActive: string;
};

export function EditUserModal({ user, isOpen, onClose, onSaved }: EditUserModalProps) {
  const [form, setForm] = useState<EditForm>({
    name: "",
    jobTitle: "",
    department: "",
    role: "user",
    isActive: "true",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync form state whenever a different user is opened
  const [lastUserId, setLastUserId] = useState<string | null>(null);
  if (user && user._id !== lastUserId) {
    setLastUserId(user._id);
    setForm({
      name: user.name ?? "",
      jobTitle: user.jobTitle ?? "",
      department: user.department ?? "",
      role: user.role ?? "user",
      isActive: user.isActive ? "true" : "false",
    });
    setError(null);
  }

  const set = (k: keyof EditForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const close = () => {
    if (busy) return;
    setError(null);
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/users/${user._id}`, {
        name: form.name.trim(),
        jobTitle: form.jobTitle.trim() || undefined,
        department: form.department.trim() || undefined,
        role: form.role,
        isActive: form.isActive === "true",
      });
      setBusy(false);
      onClose();
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  if (!user) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      title="Edit User"
      size="md"
      footer={
        <>
          <ModalBtn variant="secondary" type="button" onClick={close} disabled={busy}>Cancel</ModalBtn>
          <ModalBtn
            variant="primary"
            type="submit"
            form="edit-user-form"
            disabled={busy}
            className="flex items-center gap-2 disabled:opacity-50"
          >
            {busy && <Spinner />} Save Changes
          </ModalBtn>
        </>
      }
    >
      <form id="edit-user-form" onSubmit={submit} className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}

        {/* Read-only email reminder */}
        <div className="rounded-lg bg-gray-50 px-4 py-3 text-xs text-gray-500">
          <span className="font-semibold text-gray-700">Email:</span> {user.email}
          <span className="ml-2 text-gray-400">(not editable here)</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FieldLabel>Full name</FieldLabel>
            <FieldInput required value={form.name} onChange={set("name")} />
          </div>
          <div>
            <FieldLabel>Job Title</FieldLabel>
            <FieldInput value={form.jobTitle} onChange={set("jobTitle")} />
          </div>
          <div>
            <FieldLabel>Department</FieldLabel>
            <FieldInput value={form.department} onChange={set("department")} />
          </div>
          <div>
            <FieldLabel>Role</FieldLabel>
            <FieldSelect value={form.role} onChange={set("role")}>
              <option value="user">Employee</option>
              <option value="client_admin">Company Admin</option>
            </FieldSelect>
          </div>
          <div>
            <FieldLabel>Status</FieldLabel>
            <FieldSelect value={form.isActive} onChange={set("isActive")}>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </FieldSelect>
          </div>
        </div>
      </form>
    </Modal>
  );
}
