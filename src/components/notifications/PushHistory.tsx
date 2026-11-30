import { useState } from "react";
import { Link } from "react-router";
import { useApi } from "../../lib/useApi";
import { formatDateTime } from "../../lib/format";
import type { Paginated, PushHistoryItem } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { LoadingBlock, ErrorBlock, EmptyBlock } from "../ui/States";
import { TableCard, Th, Td, SecondaryButton } from "../ui/PageHeader";

const PER_PAGE = 10;

function statusVariant(s: PushHistoryItem["status"]): "success" | "danger" | "info" {
  if (s === "sent") return "success";
  if (s === "failed") return "danger";
  return "info";
}

function AudienceCell({ n }: { n: PushHistoryItem }) {
  if (n.audience === "all") return <Badge variant="purple">All mobile users</Badge>;
  if (n.audience === "company") {
    return n.companyId ? (
      <Link to={`/companies/${n.companyId._id}`} className="text-blue-600 hover:underline">{n.companyId.name}</Link>
    ) : <span className="text-gray-400">Deleted company</span>;
  }
  // History doesn't return the selected userIds — only the count is known.
  return <Badge variant="info">Selected users</Badge>;
}

export function PushHistory() {
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi<Paginated<PushHistoryItem>>("/admin/push-notifications", {
    pageNo: page, perPage: PER_PAGE,
  });
  const rows = data?.data ?? [];
  const pg = data?.pagination;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400">Sent history</h2>
        <button onClick={reload} className="text-xs font-semibold text-blue-600 hover:text-blue-800">Refresh</button>
      </div>
      <TableCard
        footer={pg && !loading && !error ? (
          <div className="flex items-center justify-between gap-3">
            <span>{pg.total} sent · page {pg.pageNo} of {Math.max(1, pg.totalPages)}</span>
            <div className="flex gap-2">
              <SecondaryButton className="px-3! py-1! text-xs!" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</SecondaryButton>
              <SecondaryButton className="px-3! py-1! text-xs!" disabled={page >= pg.totalPages} onClick={() => setPage((p) => p + 1)}>Next</SecondaryButton>
            </div>
          </div>
        ) : undefined}
      >
        {loading ? <LoadingBlock /> : error ? <ErrorBlock message={error} onRetry={reload} /> : rows.length === 0 ? (
          <EmptyBlock label="Nothing sent yet." />
        ) : (
          <table className="min-w-full">
            <thead className="bg-gray-50/70">
              <tr><Th>Date</Th><Th>Notification</Th><Th>Audience</Th><Th>Sent by</Th><Th>Recipients</Th><Th>Devices</Th><Th>Status</Th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((n) => (
                <tr key={n._id} className="align-top hover:bg-gray-50/60">
                  <Td className="whitespace-nowrap text-gray-500">{formatDateTime(n.createdAt)}</Td>
                  <Td>
                    <p className="font-medium text-gray-900">{n.title}</p>
                    <p className="max-w-xs truncate text-xs text-gray-400" title={n.body}>{n.body}</p>
                  </Td>
                  <Td><AudienceCell n={n} /></Td>
                  <Td className="text-gray-500">{n.sentBy?.name ?? "—"}</Td>
                  <Td>{n.recipientCount.toLocaleString()}</Td>
                  <Td className="whitespace-nowrap">
                    {n.deviceCount === 0 ? (
                      <span className="text-xs text-gray-400">Inbox only</span>
                    ) : (
                      <span className="text-xs">
                        <span className="font-semibold text-green-600">{n.successCount} delivered</span>
                        {n.failureCount > 0 && <span className="font-semibold text-red-500"> · {n.failureCount} failed</span>}
                        <span className="text-gray-400"> of {n.deviceCount}</span>
                      </span>
                    )}
                  </Td>
                  <Td><Badge variant={statusVariant(n.status)}>{n.status}</Badge></Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableCard>
    </div>
  );
}
