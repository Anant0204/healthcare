import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, AlertCircle, CheckCircle2, FilePlus2 } from 'lucide-react';
import { addDailyCareNoteAmendment, fetchDailyCareNoteById } from '@/services/dailyCareNoteService';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { PageHeader } from '@/components/common/PageHeader';
import { AttachmentsPanel } from '@/components/attachments/AttachmentsPanel';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

export function DailyCareNoteDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user, hasPermission, isDemoMode } = useAuth();

  const [note, setNote] = useState(null);
  const [amendmentText, setAmendmentText] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [amendOpen, setAmendOpen] = useState(false);
  const [error, setError] = useState(location.state?.warningMessage || '');
  const [success, setSuccess] = useState(location.state?.flash || '');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchDailyCareNoteById(id);
        if (active) setNote(data);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load daily care note.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const canAmend =
    hasPermission('daily_care_notes:amend') &&
    note &&
    (user?.role?.name !== 'CARE_WORKER' || note.recordedById === user?.id);

  const handleAmend = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const updated = await addDailyCareNoteAmendment(id, { amendmentText, reason });
      setNote(updated);
      setAmendmentText('');
      setReason('');
      setSuccess('Amendment appended to care note.');
      setAmendOpen(false);
    } catch (err) {
      setError(err.message || 'Unable to append amendment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading care note...</p>;
  if (!note) {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error || 'Daily care note not found.'}
        </div>
        <Link to="/daily-care-notes">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${note.category} — Daily Care Note`}
        description={`Service User: ${note.serviceUser?.firstName} ${note.serviceUser?.lastName} (${note.serviceUser?.referenceCode})`}
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            {note.escalationRequired && <Badge variant="danger">Escalation</Badge>}
            {note.hasConcern && <Badge variant="warning">Concern</Badge>}
            {note.isAmended && <Badge variant="neutral">Amended</Badge>}
          </div>
        }
        actions={
          <Link to="/daily-care-notes">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>
          </Link>
        }
      />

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

      <Card>
        <CardHeader>
          <CardTitle>Original Care Note (Immutable)</CardTitle>
          <CardDescription>
            Recorded by {note.recordedBy?.firstName} {note.recordedBy?.lastName} on{' '}
            {new Date(note.createdAt).toLocaleString()} · Activity:{' '}
            {new Date(note.activityAt).toLocaleString()}
            {note.shiftType ? ` (${note.shiftType})` : ''}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p className="whitespace-pre-line text-navy-900">{note.noteText}</p>
          {note.escalationNotes && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
              <p className="text-xs font-semibold">Concern / Escalation Notes</p>
              <p className="mt-1 whitespace-pre-line">{note.escalationNotes}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Amendments / Corrections ({note.amendments?.length || 0})</CardTitle>
            <CardDescription>Sequenced append-only corrections preserving original note text.</CardDescription>
          </div>
          {canAmend && !isDemoMode && (
            <Button size="sm" variant="secondary" onClick={() => { setError(''); setAmendOpen(true); }}>
              <FilePlus2 className="h-4 w-4" />
              <span>Append Amendment</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {!note.amendments?.length ? (
            <p className="text-sm text-slate-500">No amendments recorded.</p>
          ) : (
            <div className="space-y-3">
              {note.amendments.map((am) => (
                <div key={am.id} className="rounded-lg border border-slate-200 p-3 text-sm space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="neutral">Amendment #{am.amendmentNumber}</Badge>
                    <span className="text-xs text-slate-500">{new Date(am.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-navy-900 whitespace-pre-line">{am.amendmentText}</p>
                  <p className="text-xs text-slate-500">
                    Reason: {am.reason} · By {am.amendedBy?.firstName} {am.amendedBy?.lastName}
                  </p>
                </div>
              ))}
            </div>
          )}

          <Drawer
            open={amendOpen && canAmend}
            onClose={() => setAmendOpen(false)}
            busy={submitting}
            title={'Append Amendment'}
          >
            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {amendOpen && canAmend && (
            <form onSubmit={handleAmend} className="space-y-3">
              <FormField id="am-text" label="Amendment Text" required>
                <Textarea
                  id="am-text"
                  value={amendmentText}
                  onChange={(e) => setAmendmentText(e.target.value)}
                  disabled={isDemoMode || submitting}
                  placeholder="Enter additional clarification or correction..."
                  required
                />
              </FormField>
              <FormField id="am-reason" label="Reason for Correction" required>
                <Input
                  id="am-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={isDemoMode || submitting}
                  placeholder="Reason for appending amendment..."
                  required
                />
              </FormField>
              <Button type="submit" variant="secondary" size="sm" disabled={isDemoMode || submitting}>
                <FilePlus2 className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only (Demo)' : 'Append Amendment'}</span>
              </Button>
            </form>
            )}
          </Drawer>
        </CardContent>
      </Card>

      <AttachmentsPanel
        entityType="DAILY_CARE_NOTE"
        entityId={note.id}
        title="Photos"
        accept="images"
        defaultCategory="PHOTO"
        categories={[
          { value: 'PHOTO', label: 'Photo' },
          { value: 'GENERAL', label: 'General' },
        ]}
        canEdit={(hasPermission('daily_care_notes:create') || canAmend) && !isDemoMode}
      />
    </div>
  );
}

