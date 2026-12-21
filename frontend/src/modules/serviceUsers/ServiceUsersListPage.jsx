import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, AlertCircle, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { fetchServiceUsers } from '@/services/serviceUserService';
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

function getStatusVariant(status) {
  if (status === 'ACTIVE') return 'teal';
  if (status === 'INACTIVE') return 'warning';
  return 'neutral';
}

export function ServiceUsersListPage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canCreate = hasPermission('service_users:create');

  const [items, setItems] = useState([]);
  const [photos, setPhotos] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchServiceUsers({
          page,
          limit: 10,
          search: searchQuery,
          status: statusFilter,
        });
        if (active) {
          setItems(data.items);
          setPagination(data.pagination);
          const ids = (data.items || []).map((r) => r.id);
          if (ids.length > 0) {
            getProfilePhotos('SERVICE_USER', ids)
              .then((map) => active && setPhotos(map))
              .catch(() => active && setPhotos({}));
          } else {
            setPhotos({});
          }
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load service users.');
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
  }, [page, searchQuery, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const columns = [
    {
      key: 'referenceCode',
      header: 'Reference',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.referenceCode}</span>
      ),
    },
    {
      key: 'name',
      header: 'Full Name',
      render: (row) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar src={photos[row.id]?.url} name={`${row.firstName} ${row.lastName}`} />
          <div className="min-w-0">
            <p className="truncate font-medium text-navy-900">
              {row.firstName} {row.lastName}
            </p>
            {row.preferredName && (
              <p className="truncate text-xs text-slate-500">Known as: {row.preferredName}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'dateOfBirth',
      header: 'Date of Birth',
      render: (row) => (row.dateOfBirth ? String(row.dateOfBirth).slice(0, 10) : '--'),
    },
    {
      key: 'city',
      header: 'Location',
      render: (row) => `${row.city}, ${row.postcode}`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={getStatusVariant(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Profile',
      render: (row) => (
        <Link to={`/service-users/${row.id}`}>
          <Button variant="outline" size="sm">
            <Eye className="h-3.5 w-3.5" />
            <span>View</span>
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Users"
        description="Central directory of care recipients, contact details, and emergency contacts."
        badge={<Badge variant="teal">{pagination.total} Total</Badge>}
        actions={
          canCreate && (
            <Link to={isDemoMode ? '#' : '/service-users/new'} onClick={(e) => isDemoMode && e.preventDefault()}>
              <Button variant="default" size="sm" disabled={isDemoMode}>
                <Plus className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only (Demo)' : 'Add Service User'}</span>
              </Button>
            </Link>
          )
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Directory</CardTitle>
          <CardDescription>Search by name or reference code, or filter by status.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by reference code or name..."
                className="pl-9"
                aria-label="Search service users"
              />
            </div>

            <div className="w-full sm:w-44">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="ARCHIVED">Archived</option>
              </Select>
            </div>

            <Button type="submit" variant="secondary" className="shrink-0">
              Search
            </Button>
          </form>

          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading service users...</p>
          ) : (
            <ResponsiveTable
              columns={columns}
              data={items}
              emptyMessage="No service users match your current search or filter."
            />
          )}

          {pagination.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs sm:text-sm text-slate-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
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

