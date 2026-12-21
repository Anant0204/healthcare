import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, AlertCircle, Loader2 } from 'lucide-react';
import { createDailyCareNote } from '@/services/dailyCareNoteService';
import { fetchServiceUsers } from '@/services/serviceUserService';
import { fetchCarePlans } from '@/services/carePlanService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { PendingFilePicker, uploadPendingFiles } from '@/components/attachments/PendingFilePicker';
import { toLocalDateTimeInput } from '@/utils/dateTime';

export function DailyCareNoteFormPage() {
  const navigate = useNavigate();
  const { hasPermission, isDemoMode } = useAuth();
  const canListAllServiceUsers = hasPermission('service_users:view');

  const [serviceUsers, setServiceUsers] = useState([]);
  const [form, setForm] = useState({
    serviceUserId: '',
    activityAt: toLocalDateTimeInput(),
    shiftType: 'MORNING',
    category: 'Personal Care',
    noteText: '',
    hasConcern: false,
    escalationRequired: false,
    escalationNotes: '',
    handoverHighlight: false,
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        let suList = [];
        if (canListAllServiceUsers) {
          const data = await fetchServiceUsers({ status: 'ACTIVE', limit: 50 });
          suList = data.items || [];
        } else {
          // CARE_WORKER derives assigned service users from permitted Care Plans
          const cpData = await fetchCarePlans({ limit: 50 });
          const map = new Map();
          for (const cp of cpData.items || []) {
            if (cp.serviceUser && !map.has(cp.serviceUser.id)) {
              map.set(cp.serviceUser.id, cp.serviceUser);
            }
          }
          suList = Array.from(map.values());
        }
        if (active) {
          setServiceUsers(suList);
          if (suList.length > 0) {
            setForm((prev) => ({ ...prev, serviceUserId: suList[0].id }));
          }
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load assigned service users.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [canListAllServiceUsers]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const saved = await createDailyCareNote({
        ...form,
        activityAt: new Date(form.activityAt).toISOString(),
        escalationNotes: form.escalationNotes || null,
      });

      let uploadWarning = '';
      if (pendingPhotos.length > 0) {
        const res = await uploadPendingFiles({
          files: pendingPhotos,
          entityType: 'DAILY_CARE_NOTE',
          entityId: saved.id,
          category: 'PHOTO',
        });
        if (!res.ok) {
          uploadWarning = `Saved, but the photo/file could not be uploaded: ${res.error}. You can add it on this page.`;
        }
      }

      navigate(`/daily-care-notes/${saved.id}`, {
        replace: true,
        state: {
          flash: 'Daily care note recorded.',
          ...(uploadWarning ? { warningMessage: uploadWarning } : {}),
        },
      });
    } catch (err) {
      setError(err.message || 'Failed to record daily care note.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Record Daily Care Note"
        description="Care notes are immutable once recorded; subsequent corrections are logged as amendments."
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

      {loading ? (
        <p className="text-sm text-slate-500">Loading form...</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Activity &amp; Observations</CardTitle>
              <CardDescription>Select service user, time, shift, and care activity category.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField id="dcn-su" label="Service User" required>
                  <Select
                    id="dcn-su"
                    value={form.serviceUserId}
                    onChange={(e) => setForm({ ...form, serviceUserId: e.target.value })}
                    required
                  >
                    <option value="" disabled>
                      Select service user...
                    </option>
                    {serviceUsers.map((su) => (
                      <option key={su.id} value={su.id}>
                        {su.firstName} {su.lastName} ({su.referenceCode})
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="dcn-time" label="Activity Date &amp; Time" required>
                  <Input
                    id="dcn-time"
                    type="datetime-local"
                    value={form.activityAt}
                    onChange={(e) => setForm({ ...form, activityAt: e.target.value })}
                    required
                  />
                </FormField>

                <FormField id="dcn-shift" label="Shift">
                  <Select
                    id="dcn-shift"
                    value={form.shiftType}
                    onChange={(e) => setForm({ ...form, shiftType: e.target.value })}
                  >
                    <option value="MORNING">Morning</option>
                    <option value="AFTERNOON">Afternoon</option>
                    <option value="EVENING">Evening</option>
                    <option value="NIGHT">Night</option>
                  </Select>
                </FormField>

                <FormField id="dcn-cat" label="Category" required>
                  <Input
                    id="dcn-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="Personal Care, Nutrition, Mobility..."
                    required
                  />
                </FormField>
              </div>

              <FormField id="dcn-text" label="Care Activity &amp; Observations" required>
                <Textarea
                  id="dcn-text"
                  value={form.noteText}
                  onChange={(e) => setForm({ ...form, noteText: e.target.value })}
                  placeholder="Record support provided, nutrition/hydration, mobility, mood, and observations..."
                  className="min-h-[120px]"
                  required
                />
              </FormField>

              <div className="flex flex-wrap gap-5 pt-1 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.hasConcern}
                    onChange={(e) => setForm({ ...form, hasConcern: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600"
                  />
                  <span>Flag Concern</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.escalationRequired}
                    onChange={(e) => setForm({ ...form, escalationRequired: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600"
                  />
                  <span>Escalation Required</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.handoverHighlight}
                    onChange={(e) => setForm({ ...form, handoverHighlight: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600"
                  />
                  <span>Highlight for Shift Handover</span>
                </label>
              </div>

              {(form.hasConcern || form.escalationRequired) && (
                <FormField id="dcn-esc" label="Concern / Escalation Notes">
                  <Textarea
                    id="dcn-esc"
                    value={form.escalationNotes}
                    onChange={(e) => setForm({ ...form, escalationNotes: e.target.value })}
                    placeholder="Describe who was notified and follow-up actions..."
                  />
                </FormField>
              )}

              <PendingFilePicker
                id="dcn-pending-photos"
                label="Add photos"
                accept="images"
                multiple
                maxFiles={5}
                files={pendingPhotos}
                onChange={setPendingPhotos}
                disabled={isDemoMode || submitting}
                helperText="Optional. Up to 5 images (JPG, PNG, or WEBP)."
              />
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={isDemoMode || submitting || !form.serviceUserId}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Recording...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>{isDemoMode ? 'Read-Only in Demo Mode' : 'Save Care Note'}</span>
                </>
              )}
            </Button>
            <Link to="/daily-care-notes">
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}

