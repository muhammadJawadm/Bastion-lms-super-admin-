import { useSearchParams } from "react-router";
import { PageHeader } from "../components/ui/PageHeader";
import { UsersTable } from "../components/data/UsersTable";
import { useCompanyNames } from "../lib/useApi";

export default function Users() {
  const { names } = useCompanyNames();
  // Lets links like /users?role=client_admin (e.g. from the Dashboard) land pre-filtered.
  const [params] = useSearchParams();
  const defaultRole = params.get("role") ?? "";

  return (
    <div className="space-y-5">
      <PageHeader title="Users" subtitle="Every account on the platform: Company Admins, employees and Super Admins." />
      <UsersTable key={defaultRole} companyNames={names} defaultRole={defaultRole} />
    </div>
  );
}
