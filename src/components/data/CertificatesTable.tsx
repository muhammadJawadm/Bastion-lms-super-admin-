import { useState } from "react";
import { Link } from "react-router";
import { FaTrash, FaFilePdf } from "react-icons/fa";
import { api, errorMessage } from "../../lib/api";
import { useApi, useAllPages, useDebounced } from "../../lib/useApi";
import { useToast } from "../../lib/useToast";
import { formatDate } from "../../lib/format";
import type { ApiResponse, Certificate, User } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { LoadingBlock, ErrorBlock, EmptyBlock, Spinner } from "../ui/States";
import { SearchInput, TableCard, Th, Td, IconButton } from "../ui/PageHeader";

interface CertificatesTableProps {
  companyId?: string;
  companyNames?: Record<string, string>;
}

export function CertificatesTable({ companyId, companyNames = {} }: CertificatesTableProps) {
  const [search, setSearch] = useState("");
  const [toRevoke, setToRevoke] = useState<Certificate | null>(null);
  const q = useDebounced(search).toLowerCase();

  const toast = useToast();
  const [opening, setOpening] = useState<string | null>(null);

  // The backend pages certificates (10 a page by default) — load all of them.
  const { rows, loading, error, reload } = useAllPages<Certificate>("/certificates", { companyId });

  // Opens the certificate PDF, building it first if it hasn't been generated yet.
  const openPdf = async (c: Certificate) => {
    if (c.pdfUrl) { window.open(c.pdfUrl, "_blank", "noopener,noreferrer"); return; }
    // Open the tab now (inside the click) so the browser doesn't block it as a popup.
    const tab = window.open("", "_blank");
    setOpening(c._id);
    try {
      const res = await api.post<ApiResponse<Certificate>>(`/certificates/${c._id}/generate`);
      const url = res.data?.pdfUrl;
      if (!url) throw new Error("The PDF could not be created.");
      if (tab) tab.location.href = url; else window.open(url, "_blank", "noopener,noreferrer");
      reload();
    } catch (err) {
      tab?.close();
      toast.show(errorMessage(err), "error");
    }
    setOpening(null);
  };
  // Certificates only carry userId — resolve names from the user list.
  const { data: usersRes } = useApi<ApiResponse<User[]>>("/admin/users", { companyId });
  const userById: Record<string, User> = {};
  (usersRes?.data ?? []).forEach((u) => { userById[u._id] = u; });

  const [now] = useState(() => Date.now());
  const certs = (rows ?? []).filter((c) => {
    if (!q) return true;
    const u = userById[c.userId];
    return [c.certificateTitle, c.certificateNumber, u?.name, u?.email].some((v) => v?.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search title, number or learner…" />
      </div>

      <TableCard footer={!loading && !error ? `${certs.length} certificate${certs.length === 1 ? "" : "s"}` : undefined}>
        {loading ? <LoadingBlock /> : error ? <ErrorBlock message={error} onRetry={reload} /> : certs.length === 0 ? (
          <EmptyBlock label="No certificates issued yet." />
        ) : (
          <table className="min-w-full">
            <thead className="bg-gray-50/70">
              <tr>
                <Th>Certificate</Th>
                <Th>Learner</Th>
                {!companyId && <Th>Company</Th>}
                <Th>Score</Th>
                <Th>Issued</Th>
                <Th>Expires</Th>
                <Th />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {certs.map((c) => {
                const u = userById[c.userId];
                const expired = c.expiresAt ? new Date(c.expiresAt).getTime() < now : false;
                return (
                  <tr key={c._id} className="hover:bg-gray-50/60">
                    <Td>
                      <p className="font-medium text-gray-900">{c.certificateTitle}</p>
                      <p className="font-mono text-xs text-gray-400">{c.certificateNumber}</p>
                    </Td>
                    <Td>
                      <p className="text-gray-800">{u?.name ?? <span className="text-gray-400">Unknown user</span>}</p>
                      <p className="text-xs text-gray-400">{u?.email ?? ""}</p>
                    </Td>
                    {!companyId && (
                      <Td>
                        <Link to={`/companies/${c.companyId}`} className="text-blue-600 hover:underline">
                          {companyNames[c.companyId] ?? "Unknown company"}
                        </Link>
                      </Td>
                    )}
                    <Td>{c.score === null || c.score === undefined ? <span className="text-gray-400">—</span> : `${c.score}%`}</Td>
                    <Td className="whitespace-nowrap text-gray-500">{formatDate(c.issuedAt)}</Td>
                    <Td className="whitespace-nowrap">
                      {c.expiresAt ? (
                        expired ? <Badge variant="danger">Expired {formatDate(c.expiresAt)}</Badge> : <span className="text-gray-500">{formatDate(c.expiresAt)}</span>
                      ) : <span className="text-gray-400">Never</span>}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        {c.pdfUrl ? (
                          <a
                            href={c.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open PDF"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50"
                          >
                            <FaFilePdf size={12} />
                          </a>
                        ) : (
                          <IconButton
                            title="Build and open PDF"
                            disabled={opening === c._id}
                            onClick={() => openPdf(c)}
                          >
                            {opening === c._id ? <Spinner /> : <FaFilePdf size={12} />}
                          </IconButton>
                        )}
                        <IconButton danger title="Revoke certificate" onClick={() => setToRevoke(c)}><FaTrash size={11} /></IconButton>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </TableCard>

      <ConfirmDialog
        isOpen={toRevoke !== null}
        onClose={() => setToRevoke(null)}
        title="Revoke certificate"
        confirmLabel="Revoke"
        message={<p>Revoke <span className="font-semibold text-gray-800">{toRevoke?.certificateTitle}</span> ({toRevoke?.certificateNumber})? The record is deleted permanently.</p>}
        onConfirm={() => api.del(`/certificates/${toRevoke!._id}`)}
        onDone={reload}
        successMessage="Certificate revoked successfully."
      />
    </div>
  );
}
