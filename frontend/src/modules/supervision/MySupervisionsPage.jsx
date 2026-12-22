import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, BellRing, CheckCircle2, Eye } from 'lucide-react';
import { acknowledgeSupervision, fetchMySupervisions } from '@/services/supervisionService';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

export function MySupervisionsPage() {
  const { isDemoMode } = useAuth();
  const [items, setItems] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [linked, setLinked] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [ackTarget, setAckTarget] = useState(null);
  const [hasRead, setHasRead] = useState(false);
  const [staffAgrees, setStaffAgrees] = useState(true);
  const [staffComments, setStaffComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchMySupervisions();
      setItems(data.items || []);
      setPendingCount(data.pendingCount || 0);
      setLinked(data.linked !== false);
    } catch (err) {
      setError(err.message || 'Unable to load your supervisions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const firstPending = items.find((i) => i.status === 'SUBMITTED');

  const handleAck = async (e) => {
    e.preventDefault();
    if (!ackTarget || !hasRead || submitting || isDemoMode) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await acknowledgeSupervision(ackTarget.id, {
        hasRead: true,
        staffAgrees,
        staffComments: staffComments.trim() || null,
      });
      setAckTarget(null);
      setHasRead(false);
      setStaffAgrees(true);
      setStaffComments('');
      setSuccess('Supervision record acknowledged.');
      await load();
    } catch (err) {
      setError(err.message || 'Unable to acknowledge supervision.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Supervisions"
        description="View your supervision and appraisal records and complete acknowledgements."
        badge={
          pendingCount > 0 ? (
            <Badge variant="warning">{pendingCount} Awaiting Acknowledgement</Badge>
          ) : (
            <Badge variant="teal">Up to Date</Badge>
          )
        }
      />

      {pendingCount > 0 && firstPending && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <BellRing className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
            <div>
              <p className="font-semibold">
                You have {pendingCount} supervision{pendingCount === 1 ? '' : 's'} awaiting acknowledgement
              </p>
              <p className="text-xs text-amber-800">
                Please read the submitted record and confirm your acknowledgement.
              </p>
            </div>
          </div>
          {!isDemoMode && (
            <Button
              size="sm"
              onClick={() => {
                setAckTarget(firstPending);
                setHasRead(false);
                setStaffAgrees(true);
                setStaffComments('');
              }}
            >
              Acknowledge Now
            </Button>
          )}
        </div>
      )}

      {success && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && !ackTarget && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <Drawer
        open={Boolean(ackTarget)}
        onClose={() => setAckTarget(null)}
        busy={submitting}
        title={`Acknowledge ${ackTarget?.sessionType?.replaceAll('_', ' ') || ''} (${String(ackTarget?.sessionDate || '').slice(0, 10)})`}
        description="Read the record below, then confirm your acknowledgement."
      >
        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {ackTarget && (
          <div className="mb-5 space-y-3 text-sm">
            <p className="text-xs text-slate-500">
              Supervisor: {ackTarget.supervisor ? `${ackTarget.supervisor.firstName} ${ackTarget.supervisor.lastName}` : '--'}
              {ackTarget.outcome ? ` · Outcome: ${ackTarget.outcome.replaceAll('_', ' ')}` : ''}
            </p>
            {[
              ['Discussion Notes', ackTarget.discussionNotes],
              ['Wellbeing', ackTarget.wellbeing],
              ['Performance', ackTarget.performance],
              ['Training Needs', ackTarget.trainingNeeds],
              ['Agreed Actions', ackTarget.agreedActions],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="rounded-lg border border-slate-200 p-3">
                  <p className="text-xs font-semibold uppercase text-slate-500">{label}</p>
                  <p className="mt-1 whitespace-pre-line break-words text-navy-900">{value}</p>
                </div>
              ))}
          </div>
        )}
            <form onSubmit={handleAck} className="space-y-4">
              <label className="flex items-center gap-2 text-sm font-medium text-navy-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasRead}
                  onChange={(e) => setHasRead(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600"
                  required
                />
                <span>I have read this record</span>
              </label>

              <div className="space-y-1.5">
                <p className="text-sm font-medium text-navy-900">I agree with this record</p>
                <div className="flex gap-4 text-sm">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="myStaffAgrees"
                      checked={staffAgrees === true}
                      onChange={() => setStaffAgrees(true)}
                    />
                    <span>Yes</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="myStaffAgrees"
                      checked={staffAgrees === false}
                      onChange={() => setStaffAgrees(false)}
                    />
                    <span>No</span>
                  </label>
                </div>
              </div>

              <FormField id="my-ack-comments" label="Comments (Optional)">
                <Textarea
                  id="my-ack-comments"
                  rows={2}
                  value={staffComments}
                  onChange={(e) => setStaffComments(e.target.value)}
                />
              </FormField>

              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setAckTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={!hasRead || submitting}>
                  {submitting ? 'Submitting...' : 'Submit Acknowledgement'}
                </Button>
              </div>
            </form>
      </Drawer>

      <Card>
        <CardHeader>
          <CardTitle>Your Supervision History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading your supervisions...</p>
          ) : !linked ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Your login is not linked to a staff record yet. Ask HR to link it in Staff Records, then your supervisions
              will show here.
            </p>
          ) : items.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No supervision records yet.</p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-navy-900">
                      {item.sessionType.replaceAll('_', ' ')}
                    </p>
                    <Badge variant={item.status === 'ACKNOWLEDGED' ? 'teal' : 'warning'}>
                      {item.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    Date: {String(item.sessionDate).slice(0, 10)} · Supervisor:{' '}
                    {item.supervisor ? `${item.supervisor.firstName} ${item.supervisor.lastName}` : '--'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {item.status === 'SUBMITTED' && !isDemoMode && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setAckTarget(item);
                        setHasRead(false);
                        setStaffAgrees(true);
                        setStaffComments('');
                      }}
                    >
                      Acknowledge
                    </Button>
                  )}
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/supervisions/${item.id}`}>
                      <Eye className="h-3.5 w-3.5" />
                      <span>View</span>
                    </Link>
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
