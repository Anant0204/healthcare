import React, { useState } from 'react';
import { ClipboardCheck, Loader2, AlertCircle } from 'lucide-react';
import { addCarePlanReview } from '@/services/carePlanService';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

export function CarePlanReviewForm({ carePlanId, defaultNextReviewDate, onSuccess }) {
  const { isDemoMode } = useAuth();
  const [outcome, setOutcome] = useState('NO_CHANGES_REQUIRED');
  const [notes, setNotes] = useState('');
  const [nextReviewDate, setNextReviewDate] = useState(defaultNextReviewDate || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const updatedPlan = await addCarePlanReview(carePlanId, {
        outcome,
        notes,
        nextReviewDate,
      });
      setNotes('');
      if (onSuccess) onSuccess(updatedPlan);
    } catch (err) {
      setError(err.message || 'Unable to record review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Record Care Plan Review</CardTitle>
        <CardDescription>
          Appends an immutable review entry and updates the next scheduled review date.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="review-outcome" label="Review Outcome" required>
              <Select
                id="review-outcome"
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                disabled={isDemoMode || submitting}
              >
                <option value="NO_CHANGES_REQUIRED">No Changes Required</option>
                <option value="UPDATED">Updated (Schedule Follow-up)</option>
                <option value="ESCALATED_FOR_CLINICAL_REVIEW">Escalated for Clinical Review</option>
              </Select>
            </FormField>

            <FormField id="review-next-date" label="Next Review Date" required>
              <Input
                id="review-next-date"
                type="date"
                value={nextReviewDate}
                onChange={(e) => setNextReviewDate(e.target.value)}
                disabled={isDemoMode || submitting}
                required
              />
            </FormField>
          </div>

          <FormField id="review-notes" label="Review Notes" required>
            <Textarea
              id="review-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Summarize review findings and rationale..."
              disabled={isDemoMode || submitting}
              required
            />
          </FormField>

          <Button type="submit" variant="secondary" disabled={isDemoMode || submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Recording...</span>
              </>
            ) : (
              <>
                <ClipboardCheck className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only in Demo Mode' : 'Record Review'}</span>
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

