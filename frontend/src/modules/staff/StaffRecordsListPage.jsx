import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit3,
} from 'lucide-react';
import { fetchStaffList } from '@/services/staffService';
import { getProfilePhotos } from '@/services/attachmentService';
import { Avatar } from '@/components/attachments/Avatar';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function getEmploymentStatusVariant(status) {
  if (status === 'ACTIVE') return 'teal';
  if (status === 'ON_LEAVE') return 'warning';
  if (status === 'SUSPENDED') return 'danger';
  return 'neutral';
}

export function StaffRecordsListPage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('staff_records:manage');

  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [photos, setPhotos] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || '');
  const [departmentInput, setDepartmentInput] = useState('');
  const [departmentQuery, setDepartmentQuery] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchStaffList({
          page,
          limit: 10,
          search: searchQuery,
          employmentStatus: statusFilter,
          department: departmentQuery,
        });
        if (active) {
          setItems(data.items);
          setPagination(data.pagination);
          const ids = (data.items || []).map((r) => r.id);
          if (ids.length > 0) {
            getProfilePhotos('STAFF_PROFILE', ids)
              .then((map) => active && setPhotos(map))
              .catch(() => active && setPhotos({}));
          } else {
            setPhotos({});
          }
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load staff records.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, searchQuery, statusFilter, departmentQuery]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
    setDepartmentQuery(departmentInput);
  };

  const columns = [
    {
      key: 'employeeCode',
      header: 'Employee Code',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.employeeCode}</span>
      ),
    },
    {
      key: 'name',
      header: 'Staff Member',
      render: (row) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar src={photos[row.id]?.url} name={`${row.firstName} ${row.lastName}`} />
          <div className="min-w-0">
            <p className="truncate font-medium text-navy-900">
              {row.firstName} {row.lastName}
            </p>
            <p className="truncate text-xs text-slate-500">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'jobTitle',
      header: 'Role & Department',
      render: (row) => (
        <div>
          <p className="text-sm text-navy-900">{row.jobTitle}</p>
          <p className="text-xs text-slate-500">{row.department || 'Unassigned'}</p>
        </div>
      ),
    },
    {
      key: 'user',
      header: 'Login Account',
      render: (row) =>
        row.user ? (
          <Badge variant="teal">Linked ({row.user.role?.name || 'User'})</Badge>
        ) : (
          <Badge variant="neutral">No Login</Badge>
        ),
    },
    {
      key: 'employmentStatus',
      header: 'Status',
      render: (row) => (
        <Badge variant={getEmploymentStatusVariant(row.employmentStatus)}>
          {row.employmentStatus}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/staff-records/${row.id}`}>
              <Eye className="h-3.5 w-3.5" />
              <span>View</span>
            </Link>
          </Button>
          {canManage && !isDemoMode && (
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/staff-records/${row.id}/edit`}>
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Link>
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Records"
        description="Manage employee profiles, compliance documents, and login account links."
        badge={<Badge variant="teal">{pagination.total} Records</Badge>}
        actions={
          canManage &&
          !isDemoMode && (
            <Button asChild>
              <Link to="/staff-records/new">
                <Plus className="h-4 w-4" />
                <span>Add Staff Profile</span>
              </Link>
            </Button>
          )
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Staff Directory</CardTitle>
          <CardDescription>
            Search by employee code, name, email, or job title and filter by employment status.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search code, name, email, or job title..."
                className="pl-9"
                aria-label="Search staff records"
              />
            </div>
            <Input
              value={departmentInput}
              onChange={(e) => setDepartmentInput(e.target.value)}
              placeholder="Filter department..."
              aria-label="Filter by department"
            />
            <div className="flex gap-2">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setStatusFilter(next);
                  setPage(1);
                  setSearchParams((prev) => {
                    const p = new URLSearchParams(prev);
                    if (next) p.set('status', next);
                    else p.delete('status');
                    return p;
                  });
                }}
                aria-label="Filter by employment status"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="ON_LEAVE">ON_LEAVE</option>
                <option value="SUSPENDED">SUSPENDED</option>
                <option value="TERMINATED">TERMINATED</option>
              </Select>
              <Button type="submit" variant="outline">
                Filter
              </Button>
            </div>
          </form>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-12 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <p className="text-sm font-medium text-navy-900">No staff profiles found</p>
              <p className="mt-1 text-xs text-slate-500">
                Try adjusting your search or filter criteria, or create a new staff profile.
              </p>
            </div>
          ) : (
            <ResponsiveTable columns={columns} data={items} />
          )}

          {pagination.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={pagination.page <= 1 || loading}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={pagination.page >= pagination.totalPages || loading}
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

