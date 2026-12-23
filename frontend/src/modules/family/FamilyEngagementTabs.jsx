import React from 'react';
import { Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

export function FamilyFeedbackTab({
  isConcerns,
  fbForm,
  setFbForm,
  tabLoading,
  items,
  onSubmit,
}) {
  return (
    <Card className="border-slate-200 bg-white shadow-xs">
      <CardHeader>
        <CardTitle className="text-navy-900">
          {isConcerns ? 'Make a Complaint or Ask a Question' : 'Send a Compliment or Suggestion'}
        </CardTitle>
        <CardDescription>
          {isConcerns
            ? 'Your complaint is sent privately to the management team for review and follow-up.'
            : 'Share compliments or suggestions with the Beaumont Connect team.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form onSubmit={(e) => onSubmit(e, isConcerns)} className="space-y-4">
          <FormField id="fb-type" label="Type">
            <Select
              id="fb-type"
              value={fbForm.type}
              onChange={(e) => setFbForm({ ...fbForm, type: e.target.value })}
            >
              {isConcerns ? (
                <>
                  <option value="CONCERN">Complaint</option>
                  <option value="QUESTION">Question</option>
                </>
              ) : (
                <>
                  <option value="COMPLIMENT">Compliment</option>
                  <option value="SUGGESTION">Suggestion</option>
                </>
              )}
            </Select>
          </FormField>
          <FormField id="fb-subj" label="Subject" required>
            <Input
              id="fb-subj"
              value={fbForm.subject}
              onChange={(e) => setFbForm({ ...fbForm, subject: e.target.value })}
              required
            />
          </FormField>
          <FormField id="fb-desc" label="Details" required>
            <Textarea
              id="fb-desc"
              rows={3}
              value={fbForm.description}
              onChange={(e) => setFbForm({ ...fbForm, description: e.target.value })}
              required
            />
          </FormField>
          <Button type="submit" className="min-h-[44px]">Send</Button>
        </form>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-navy-900">What you have sent</h3>
          {tabLoading ? (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
              Loading submissions...
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-slate-500">You have not sent anything yet.</p>
          ) : (
            items.map((f) => (
              <div key={f.id} className="rounded-xl border border-slate-200 p-3.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-navy-900">{f.subject}</span>
                  <Badge variant="neutral">{f.status}</Badge>
                </div>
                <p className="mt-1 text-slate-600">{f.description}</p>
                {f.staffResponse && (
                  <p className="mt-2 rounded-lg bg-teal-50 p-2 text-xs text-teal-800 font-medium">
                    Staff Response: {f.staffResponse}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function FamilyNotificationsTab({ tabLoading, notifications, onMarkRead }) {
  return (
    <Card className="border-slate-200 bg-white shadow-xs">
      <CardHeader>
        <CardTitle className="text-navy-900">Notifications</CardTitle>
        <CardDescription>Updates and alerts for your authorised family links.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {tabLoading ? (
          <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <p className="text-sm text-slate-600">You are all caught up — no notifications right now.</p>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                n.readAt ? 'border-slate-200 bg-white' : 'border-teal-200 bg-teal-50/40'
              }`}
            >
              <div>
                <p className="font-semibold text-sm text-navy-900">{n.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
              </div>
              {!n.readAt && (
                <Button size="sm" variant="outline" onClick={() => onMarkRead(n.id)}>
                  Mark Read
                </Button>
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function FamilyContactTab({ profileForm, setProfileForm, onSaveProfile }) {
  return (
    <Card className="border-slate-200 bg-white shadow-xs">
      <CardHeader>
        <CardTitle className="text-navy-900">Your Contact Details &amp; Preferences</CardTitle>
        <CardDescription>Keep your phone number, address, and contact preferences up to date.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField id="fp-phone" label="Phone">
            <Input
              id="fp-phone"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
            />
          </FormField>
          <FormField id="fp-pref" label="Preferred Contact">
            <Select
              id="fp-pref"
              value={profileForm.preferredContactMethod}
              onChange={(e) =>
                setProfileForm({ ...profileForm, preferredContactMethod: e.target.value })
              }
            >
              <option value="EMAIL">Email</option>
              <option value="PHONE">Phone</option>
              <option value="PORTAL">Portal</option>
            </Select>
          </FormField>
          <FormField id="fp-addr" label="Address">
            <Input
              id="fp-addr"
              value={profileForm.addressLine1}
              onChange={(e) => setProfileForm({ ...profileForm, addressLine1: e.target.value })}
            />
          </FormField>
          <FormField id="fp-city" label="City">
            <Input
              id="fp-city"
              value={profileForm.city}
              onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
            />
          </FormField>
          <FormField id="fp-post" label="Postcode">
            <Input
              id="fp-post"
              value={profileForm.postcode}
              onChange={(e) => setProfileForm({ ...profileForm, postcode: e.target.value })}
            />
          </FormField>
          <div className="sm:col-span-2">
            <Button type="submit">Save Contact Details</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

