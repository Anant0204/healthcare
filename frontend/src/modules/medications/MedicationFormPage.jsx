import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, AlertCircle, Loader2 } from 'lucide-react';
import { createMedication } from '@/services/medicationService';
import { fetchServiceUsers } from '@/services/serviceUserService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

export function MedicationFormPage() {
  const navigate = useNavigate();
  const { isDemoMode } = useAuth();

  const [serviceUsers, setServiceUsers] = useState([]);
  const [form, setForm] = useState({
    serviceUserId: '',
    medicationName: '',
    dose: '',
    route: 'Oral',
    frequency: '',
    instructions: '',
    isPrn: false,
    prnIndication: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const data = await fetchServiceUsers({ status: 'ACTIVE', limit: 50 });
        if (active) {
          setServiceUsers(data.items || []);
          if (data.items?.length) {
            setForm((prev) => ({ ...prev, serviceUserId: data.items[0].id }));
          }
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load service users.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const saved = await createMedication({
        ...form,
        instructions: form.instructions || null,
        prnIndication: form.isPrn ? form.prnIndication : null,
        endDate: form.endDate || null,
      });
      navigate(`/medication-records/${saved.id}`, {
        replace: true,
        state: { flash: 'Medication record added.' },
      });
    } catch (err) {
      setError(err.message || 'Failed to add medication record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add Medication Record"
        description="Enter prescribed medication details exactly as authorized."
        actions={
          <Link to="/medication-records">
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
              <CardTitle>Medication Details</CardTitle>
              <CardDescription>Service user, dose, route, frequency, and schedule.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <FormField id="med-su" label="Service User" required>
                  <Select
                    id="med-su"
                    value={form.serviceUserId}
                    onChange={(e) => setForm({ ...form, serviceUserId: e.target.value })}
                    required
                  >
                    <option value="" disabled>
                      Select active service user...
                    </option>
                    {serviceUsers.map((su) => (
                      <option key={su.id} value={su.id}>
                        {su.firstName} {su.lastName} ({su.referenceCode})
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="med-name" label="Medication Name" required>
                  <Input
                    id="med-name"
                    value={form.medicationName}
                    onChange={(e) => setForm({ ...form, medicationName: e.target.value })}
                    required
                  />
                </FormField>

                <FormField id="med-dose" label="Dose" required>
                  <Input
                    id="med-dose"
                    value={form.dose}
                    onChange={(e) => setForm({ ...form, dose: e.target.value })}
                    placeholder="e.g. 500mg"
                    required
                  />
                </FormField>

                <FormField id="med-route" label="Route" required>
                  <Input
                    id="med-route"
                    value={form.route}
                    onChange={(e) => setForm({ ...form, route: e.target.value })}
                    required
                  />
                </FormField>

                <FormField id="med-freq" label="Frequency" required>
                  <Input
                    id="med-freq"
                    value={form.frequency}
                    onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                    placeholder="e.g. Twice daily, PRN"
                    required
                  />
                </FormField>

                <FormField id="med-start" label="Start Date" required>
                  <Input
                    id="med-start"
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    required
                  />
                </FormField>

                <FormField id="med-end" label="End Date (Optional)">
                  <Input
                    id="med-end"
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  />
                </FormField>
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPrn}
                  onChange={(e) => setForm({ ...form, isPrn: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                <span>PRN (As Required) Medication</span>
              </label>

              {form.isPrn && (
                <FormField id="med-prn" label="PRN Indication" required>
                  <Input
                    id="med-prn"
                    value={form.prnIndication}
                    onChange={(e) => setForm({ ...form, prnIndication: e.target.value })}
                    placeholder="Approved clinical indication for PRN use..."
                    required
                  />
                </FormField>
              )}

              <FormField id="med-inst" label="Administration Instructions (Optional)">
                <Textarea
                  id="med-inst"
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                />
              </FormField>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={isDemoMode || submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>{isDemoMode ? 'Read-Only in Demo Mode' : 'Save Medication'}</span>
                </>
              )}
            </Button>
            <Link to="/medication-records">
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

