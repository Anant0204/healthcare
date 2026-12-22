import React, { useEffect, useState } from 'react';
import { UserPlus, UserMinus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createAssignment,
  fetchAssignableWorkers,
  fetchAssignmentsForServiceUser,
  revokeAssignment,
} from '@/services/assignmentService';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Drawer } from '@/components/common/Drawer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

export function ServiceUserAssignmentsCard({ serviceUserId, serviceUserStatus }) {
  const { isDemoMode } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [assignList, workerList] = await Promise.all([
        fetchAssignmentsForServiceUser(serviceUserId),
        fetchAssignableWorkers(),
      ]);
      setAssignments(assignList);
      setWorkers(workerList);
      if (workerList.length > 0 && !selectedWorkerId) {
        setSelectedWorkerId(workerList[0].id);
      }
    } catch (err) {
      setError(err.message || 'Unable to load support worker assignments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [serviceUserId]);

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedWorkerId) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await createAssignment({ serviceUserId, userId: selectedWorkerId });
      setSuccess('Support worker assigned.');
      setAssignOpen(false);
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not assign worker.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (assignmentId) => {
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await revokeAssignment(assignmentId);
      setSuccess('Assignment revoked (historical record preserved).');
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not revoke assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'worker',
      header: 'Support Worker',
      render: (row) => `${row.user?.firstName || ''} ${row.user?.lastName || ''}`.trim(),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={row.isActive ? 'teal' : 'neutral'}>
          {row.isActive ? 'Active' : 'Revoked'}
        </Badge>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      render: (row) => (
        <span className="text-xs text-slate-600">{row.assignmentSource}</span>
      ),
    },
    {
      key: 'dates',
      header: 'Period',
      render: (row) => (
        <span className="text-xs text-slate-600">
          {row.startsAt ? new Date(row.startsAt).toLocaleDateString() : '--'}
          {row.endsAt ? ` – ${new Date(row.endsAt).toLocaleDateString()}` : ''}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      render: (row) =>
        row.isActive ? (
          <Button
            variant="outline"
            size="sm"
            disabled={isDemoMode || submitting}
            onClick={() => handleRevoke(row.id)}
          >
            <UserMinus className="h-3.5 w-3.5" />
            <span>Revoke</span>
          </Button>
        ) : (
          <span className="text-xs text-slate-400">Closed</span>
        ),
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div>
          <CardTitle>Assigned Support Workers</CardTitle>
          <CardDescription>
            Manage support worker access to this service user&apos;s active care plans. Historical assignments are preserved.
          </CardDescription>
        </div>
        {serviceUserStatus !== 'ARCHIVED' && !isDemoMode && (
          <Button size="sm" onClick={() => { setError(''); setAssignOpen(true); }}>
            <UserPlus className="h-4 w-4" />
            <span>Assign Worker</span>
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        <Drawer
          open={assignOpen && serviceUserStatus !== 'ARCHIVED'}
          onClose={() => setAssignOpen(false)}
          busy={submitting}
          title={'Assign Support Worker'}
        >
          {error && (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {assignOpen && serviceUserStatus !== 'ARCHIVED' && (
          <form onSubmit={handleAssign} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <Select
                value={selectedWorkerId}
                onChange={(e) => setSelectedWorkerId(e.target.value)}
                disabled={isDemoMode || submitting || workers.length === 0}
                aria-label="Select support worker"
              >
                {workers.length === 0 ? (
                  <option value="">No active Care Workers available</option>
                ) : (
                  workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.firstName} {w.lastName}
                    </option>
                  ))
                )}
              </Select>
            </div>
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              disabled={isDemoMode || submitting || !selectedWorkerId}
              className="shrink-0"
            >
              <UserPlus className="h-4 w-4" />
              <span>{isDemoMode ? 'Read-Only (Demo)' : 'Assign Worker'}</span>
            </Button>
          </form>
          )}
        </Drawer>

        {loading ? (
          <p className="text-sm text-slate-500">Loading assignments...</p>
        ) : (
          <ResponsiveTable
            columns={columns}
            data={assignments}
            emptyMessage="No support workers assigned yet."
          />
        )}
      </CardContent>
    </Card>
  );
}

