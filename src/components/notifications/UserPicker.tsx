import { useState } from "react";
import { FaTimes } from "react-icons/fa";
import { useApi, useDebounced } from "../../lib/useApi";
import { avatarColor, initials } from "../../lib/format";
import type { ApiResponse, Company, User } from "../../lib/types";
import { LoadingBlock, ErrorBlock, EmptyBlock } from "../ui/States";
import { SearchInput, FilterSelect } from "../ui/PageHeader";

export const MAX_SELECTED_USERS = 1000;
// /admin/users isn't paginated, so cap how many rows we render at once.
const MAX_ROWS = 200;

interface UserPickerProps {
  companies: Company[];
  companyNames: Record<string, string>;
  selected: Map<string, User>;
  onChange: (next: Map<string, User>) => void;
}

export function UserPicker({ companies, companyNames, selected, onChange }: UserPickerProps) {
  const [search, setSearch] = useState("");
  const [companyId, setCompanyId] = useState("");
  const q = useDebounced(search);

  // Mobile users only (role=user). Inactive accounts are skipped by the backend, so hide them here too.
  const { data, loading, error, reload } = useApi<ApiResponse<User[]>>("/admin/users", { role: "user", search: q, companyId });
  const all = (data?.data ?? []).filter((u) => u.isActive !== false);
  const shown = all.slice(0, MAX_ROWS);
  const full = selected.size >= MAX_SELECTED_USERS;

  const toggle = (u: User) => {
    const next = new Map(selected);
    if (next.has(u._id)) next.delete(u._id);
    else if (!full) next.set(u._id, u);
    onChange(next);
  };

  const selectShown = () => {
    const next = new Map(selected);
    for (const u of shown) {
      if (next.size >= MAX_SELECTED_USERS) break;
      next.set(u._id, u);
    }
    onChange(next);
  };

  const allShownSelected = shown.length > 0 && shown.every((u) => selected.has(u._id));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name or email…" />
        <FilterSelect
          value={companyId}
          onChange={setCompanyId}
          options={[{ value: "", label: "All companies" }, ...companies.map((c) => ({ value: c._id, label: c.name }))]}
        />
      </div>

      <div className="max-h-72 overflow-y-auto rounded-lg border border-gray-200">
        {loading ? <LoadingBlock /> : error ? <ErrorBlock message={error} onRetry={reload} /> : shown.length === 0 ? (
          <EmptyBlock label="No active mobile users match." />
        ) : (
          <>
            <div className="sticky top-0 flex items-center justify-between gap-2 border-b border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-500">
              <span>
                {all.length > MAX_ROWS ? `Showing ${MAX_ROWS} of ${all.length}. Search or pick a company to narrow down.` : `${all.length} user${all.length === 1 ? "" : "s"}`}
              </span>
              {!allShownSelected && (
                <button type="button" onClick={selectShown} disabled={full} className="font-semibold text-blue-600 hover:text-blue-800 disabled:opacity-40">
                  Select all shown
                </button>
              )}
            </div>
            <ul className="divide-y divide-gray-50">
              {shown.map((u) => {
                const checked = selected.has(u._id);
                return (
                  <li key={u._id}>
                    <label className={`flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-gray-50 ${!checked && full ? "cursor-not-allowed opacity-50" : ""}`}>
                      <input type="checkbox" checked={checked} disabled={!checked && full} onChange={() => toggle(u)} className="h-4 w-4 rounded border-gray-300 text-blue-600" />
                      <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${avatarColor(u.name)}`}>{initials(u.name)}</div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-gray-800">{u.name}</p>
                        <p className="truncate text-xs text-gray-400">{u.email}{u.companyId ? ` · ${companyNames[u.companyId] ?? "Unknown company"}` : ""}</p>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className={`text-xs font-medium ${full ? "text-amber-600" : "text-gray-500"}`}>
          {selected.size} selected{full ? ` (maximum ${MAX_SELECTED_USERS.toLocaleString()})` : ""}
        </span>
        {selected.size > 0 && (
          <button type="button" onClick={() => onChange(new Map())} className="text-xs font-semibold text-gray-500 hover:text-gray-800">Clear</button>
        )}
      </div>
      {selected.size > 0 && selected.size <= 30 && (
        <div className="flex flex-wrap gap-1.5">
          {[...selected.values()].map((u) => (
            <span key={u._id} className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-700">
              {u.name}
              <button type="button" onClick={() => toggle(u)} aria-label={`Remove ${u.name}`} className="text-blue-400 hover:text-blue-700"><FaTimes size={9} /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
