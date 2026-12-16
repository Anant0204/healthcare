import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  HeartHandshake,
  Bell,
  CalendarClock,
  FileText,
  MessageSquare,
  Sparkles,
  ThumbsUp,
  HelpCircle,
  User,
  LogOut,
  AlertCircle,
  CheckCircle2,
  Send,
} from 'lucide-react';
import {
  createFamilyConcern,
  createFamilyConversation,
  createFamilyFeedback,
  fetchFamilyActivities,
  fetchFamilyAppointments,
  fetchFamilyCarePlans,
  fetchFamilyCareUpdates,
  fetchFamilyConcerns,
  fetchFamilyConversations,
  fetchFamilyDashboard,
  fetchFamilyDocuments,
  fetchFamilyFeedback,
  fetchFamilyMessages,
  fetchFamilyNotifications,
  familyLogout,
  familyRefresh,
  markFamilyNotificationRead,
  sendFamilyMessage,
  updateFamilyProfile,
} from '@/services/familyPortalService';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

const TABS = [
  { id: 'overview', label: 'Family Dashboard', icon: HeartHandshake },
  { id: 'updates', label: 'Care Updates', icon: Sparkles, perm: 'CARE_UPDATES' },
  { id: 'appointments', label: 'Appointments', icon: CalendarClock, perm: 'APPOINTMENTS' },
  { id: 'care-plans', label: 'Care Plans', icon: FileText, perm: 'CARE_PLANS' },
  { id: 'activities', label: 'Activities', icon: Sparkles, perm: 'ACTIVITIES' },
  { id: 'messages', label: 'Communication', icon: MessageSquare, perm: 'MESSAGES' },
  { id: 'documents', label: 'Documents', icon: FileText, perm: 'DOCUMENTS' },
  { id: 'feedback', label: 'Feedback', icon: ThumbsUp, perm: 'FEEDBACK' },
  { id: 'concerns', label: 'Concerns', icon: HelpCircle, perm: 'CONCERNS' },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'contact', label: 'Contact Details', icon: User },
];

export function FamilyPortalPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [selectedSuId, setSelectedSuId] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [tabData, setTabData] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [profileForm, setProfileForm] = useState({ phone: '', addressLine1: '', city: '', postcode: '', preferredContactMethod: 'EMAIL' });
  const [msgForm, setMsgForm] = useState({ subject: '', body: '' });
  const [activeConvId, setActiveConvId] = useState('');
  const [messages, setMessages] = useState([]);
  const [fbForm, setFbForm] = useState({ type: 'COMPLIMENT', subject: '', description: '' });

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      let data;
      try {
        data = await fetchFamilyDashboard();
      } catch (err) {
        if (err.status === 401) {
          await familyRefresh();
          data = await fetchFamilyDashboard();
        } else {
          throw err;
        }
      }
      setDashboard(data);
      const links = data?.authorisedServiceUsers || [];
      if (links.length > 0 && !selectedSuId) {
        setSelectedSuId(links[0].serviceUser.id);
      }
      const acc = data?.familyAccount;
      if (acc) {
        setProfileForm({
          phone: acc.phone || '',
          addressLine1: acc.addressLine1 || '',
          city: acc.city || '',
          postcode: acc.postcode || '',
          preferredContactMethod: acc.preferredContactMethod || 'EMAIL',
        });
      }
      const notifRes = await fetchFamilyNotifications().catch(() => ({ data: { items: [] } }));
      setNotifications(notifRes.data?.items || []);
    } catch {
      navigate('/family/login', { replace: true });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const currentLink = (dashboard?.authorisedServiceUsers || []).find((l) => l.serviceUser.id === selectedSuId);
  const hasModulePerm = (permKey) => {
    if (!permKey) return true;
    const p = currentLink?.modulePermissions?.find((m) => m.module === permKey);
    return Boolean(p?.canView);
  };

  const loadTabData = async (tab = activeTab, suId = selectedSuId) => {
    setError('');
    if (tab === 'notifications') {
      const res = await fetchFamilyNotifications();
      setNotifications(res.data?.items || []);
      return;
    }
    if (!suId || tab === 'overview' || tab === 'contact') return;

    try {
      let res;
      if (tab === 'updates') res = await fetchFamilyCareUpdates(suId);
      else if (tab === 'care-plans') res = await fetchFamilyCarePlans(suId);
      else if (tab === 'appointments') res = await fetchFamilyAppointments(suId);
      else if (tab === 'activities') res = await fetchFamilyActivities(suId);
      else if (tab === 'documents') res = await fetchFamilyDocuments(suId);
      else if (tab === 'messages') res = await fetchFamilyConversations(suId);
      else if (tab === 'feedback') res = await fetchFamilyFeedback(suId);
      else if (tab === 'concerns') res = await fetchFamilyConcerns(suId);
      setTabData(res?.data?.items || []);
    } catch (err) {
      setTabData([]);
      setError(err.message || 'Access is not currently enabled for this section.');
    }
  };

  useEffect(() => {
    loadTabData(activeTab, selectedSuId);
  }, [activeTab, selectedSuId]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await updateFamilyProfile(profileForm);
      setSuccess('Your contact details have been updated.');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!selectedSuId || !msgForm.body.trim()) return;
    setError('');
    try {
      if (activeConvId) {
        await sendFamilyMessage(selectedSuId, activeConvId, { body: msgForm.body });
        const res = await fetchFamilyMessages(selectedSuId, activeConvId);
        setMessages(res.data?.items || []);
      } else {
        const res = await createFamilyConversation(selectedSuId, {
          subject: msgForm.subject || 'Family Message',
          body: msgForm.body,
        });
        setActiveConvId(res.data?.conversation?.id || '');
        await loadTabData('messages', selectedSuId);
      }
      setMsgForm({ subject: '', body: '' });
      setSuccess('Message sent to the care team.');
    } catch (err) {
      setError(err.message || 'Could not send message.');
    }
  };

  const handleSubmitFeedback = async (e, isConcern) => {
    e.preventDefault();
    if (!selectedSuId) return;
    setError('');
    try {
      const payload = {
        type: isConcern ? (fbForm.type === 'QUESTION' ? 'QUESTION' : 'CONCERN') : (fbForm.type === 'SUGGESTION' ? 'SUGGESTION' : 'COMPLIMENT'),
        subject: fbForm.subject,
        description: fbForm.description,
      };
      if (isConcern) await createFamilyConcern(selectedSuId, payload);
      else await createFamilyFeedback(selectedSuId, payload);
      setFbForm({ type: isConcern ? 'CONCERN' : 'COMPLIMENT', subject: '', description: '' });
      setSuccess(isConcern ? 'Your concern has been submitted.' : 'Thank you for your feedback.');
      await loadTabData(activeTab, selectedSuId);
    } catch (err) {
      setError(err.message || 'Could not submit entry.');
    }
  };

  const handleLogout = async () => {
    await familyLogout();
    navigate('/family/login', { replace: true });
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">Loading Beaumont Connect Family Portal...</div>;
  }

  const acc = dashboard?.familyAccount;
  const links = dashboard?.authorisedServiceUsers || [];

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/50 to-slate-50">
      <header className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-600 text-white">
              <HeartHandshake className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-navy-900">Beaumont Connect Family Portal</h1>
              <p className="text-xs text-slate-500">Welcome, {acc?.firstName} {acc?.lastName}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {links.length > 0 && (
              <Select value={selectedSuId} onChange={(e) => setSelectedSuId(e.target.value)} className="w-56">
                {links.map((l) => (
                  <option key={l.serviceUser.id} value={l.serviceUser.id}>
                    {l.serviceUser.firstName} {l.serviceUser.lastName}
                  </option>
                ))}
              </Select>
            )}
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        <nav aria-label="Family Portal Navigation" className="flex flex-wrap gap-2">
          {TABS.filter((t) => hasModulePerm(t.perm)).map((t) => {
            const Icon = t.icon;
            return (
              <Button
                key={t.id}
                size="sm"
                variant={activeTab === t.id ? 'default' : 'outline'}
                onClick={() => {
                  setActiveTab(t.id);
                  setActiveConvId('');
                  setSuccess('');
                }}
              >
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
                {t.id === 'notifications' && dashboard?.unreadNotifications > 0 && (
                  <Badge variant="danger" className="ml-1">{dashboard.unreadNotifications}</Badge>
                )}
              </Button>
            );
          })}
        </nav>

        {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
        {success && <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span>{success}</span></div>}

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Authorised Access</CardTitle>
                <CardDescription>Only sections explicitly consented and enabled by the care team are shown.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {links.length === 0 ? (
                  <p className="text-slate-500">No active consented relative links yet. Please contact the care team.</p>
                ) : (
                  links.map((l) => (
                    <div key={l.id} className="rounded-lg border border-slate-200 p-3">
                      <p className="font-semibold text-navy-900">{l.serviceUser.firstName} {l.serviceUser.lastName}</p>
                      <p className="text-xs text-slate-500">{l.relationshipType.replace(/_/g, ' ')}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Unread Notifications</CardTitle></CardHeader>
              <CardContent><p className="text-3xl font-bold text-teal-700">{dashboard?.unreadNotifications || 0}</p></CardContent>
            </Card>
          </div>
        )}

        {(activeTab === 'updates' || activeTab === 'care-plans' || activeTab === 'appointments' || activeTab === 'activities' || activeTab === 'documents') && (
          <Card>
            <CardHeader><CardTitle>{TABS.find((t) => t.id === activeTab)?.label}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {tabData.length === 0 ? (
                <p className="text-sm text-slate-500">No shared items available yet.</p>
              ) : (
                tabData.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-navy-900">{item.title}</p>
                      <Badge variant="teal">{item.category || item.appointmentType || item.status || 'Shared'}</Badge>
                    </div>
                    <p className="text-sm text-slate-700 whitespace-pre-line">
                      {item.summaryText || item.approvedSummary || item.description || item.familyVisibleNote || item.originalFilename}
                    </p>
                    {item.goalsSummary && <p className="text-xs text-slate-500">Goals: {item.goalsSummary}</p>}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === 'messages' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Conversations with Care Team</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {tabData.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={async () => {
                      setActiveConvId(c.id);
                      const res = await fetchFamilyMessages(selectedSuId, c.id);
                      setMessages(res.data?.items || []);
                    }}
                    className={`w-full rounded-lg border p-3 text-left ${activeConvId === c.id ? 'border-teal-500 bg-teal-50/50' : 'border-slate-200'}`}
                  >
                    <p className="font-semibold text-sm text-navy-900">{c.subject}</p>
                    <p className="text-xs text-slate-500 truncate">{c.messages?.[0]?.body || ''}</p>
                  </button>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>{activeConvId ? 'Conversation Thread' : 'Start New Message'}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {activeConvId && (
                  <div className="max-h-60 space-y-2 overflow-y-auto rounded-lg border border-slate-200 p-3 bg-slate-50">
                    {messages.map((m) => (
                      <div key={m.id} className={`rounded-lg p-2 text-xs ${m.senderType === 'FAMILY' ? 'bg-teal-600 text-white ml-6' : 'bg-white border border-slate-200 mr-6'}`}>
                        <p>{m.body}</p>
                      </div>
                    ))}
                  </div>
                )}
                <form onSubmit={handleSendMessage} className="space-y-3">
                  {!activeConvId && (
                    <FormField id="fm-subj" label="Subject" required>
                      <Input id="fm-subj" value={msgForm.subject} onChange={(e) => setMsgForm({ ...msgForm, subject: e.target.value })} required />
                    </FormField>
                  )}
                  <FormField id="fm-body" label="Message" required>
                    <Textarea id="fm-body" rows={3} value={msgForm.body} onChange={(e) => setMsgForm({ ...msgForm, body: e.target.value })} required />
                  </FormField>
                  <Button type="submit"><Send className="h-4 w-4" /><span>Send Message</span></Button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}

        {(activeTab === 'feedback' || activeTab === 'concerns') && (
          <Card>
            <CardHeader><CardTitle>{activeTab === 'concerns' ? 'Raise a Question or Concern' : 'Submit Feedback'}</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              <form onSubmit={(e) => handleSubmitFeedback(e, activeTab === 'concerns')} className="space-y-4">
                <FormField id="fb-type" label="Type">
                  <Select id="fb-type" value={fbForm.type} onChange={(e) => setFbForm({ ...fbForm, type: e.target.value })}>
                    {activeTab === 'concerns' ? (
                      <>
                        <option value="CONCERN">Concern</option>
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
                  <Input id="fb-subj" value={fbForm.subject} onChange={(e) => setFbForm({ ...fbForm, subject: e.target.value })} required />
                </FormField>
                <FormField id="fb-desc" label="Details" required>
                  <Textarea id="fb-desc" rows={3} value={fbForm.description} onChange={(e) => setFbForm({ ...fbForm, description: e.target.value })} required />
                </FormField>
                <Button type="submit">Submit</Button>
              </form>
              <div className="space-y-2">
                {tabData.map((f) => (
                  <div key={f.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <div className="flex justify-between"><span className="font-semibold">{f.subject}</span><Badge variant="neutral">{f.status}</Badge></div>
                    <p className="text-slate-600">{f.description}</p>
                    {f.staffResponse && <p className="mt-1 text-xs text-teal-700 font-medium">Staff Response: {f.staffResponse}</p>}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {activeTab === 'notifications' && (
          <Card>
            <CardHeader><CardTitle>Notifications</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {notifications.length === 0 ? <p className="text-sm text-slate-500">No notifications.</p> : notifications.map((n) => (
                <div key={n.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                  <div>
                    <p className="font-semibold text-sm">{n.title}</p>
                    <p className="text-xs text-slate-500">{n.message}</p>
                  </div>
                  {!n.readAt && (
                    <Button size="sm" variant="outline" onClick={async () => { await markFamilyNotificationRead(n.id); await loadTabData('notifications'); }}>
                      Mark Read
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {activeTab === 'contact' && (
          <Card>
            <CardHeader><CardTitle>Your Contact Details &amp; Preferences</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="fp-phone" label="Phone"><Input id="fp-phone" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} /></FormField>
                <FormField id="fp-pref" label="Preferred Contact">
                  <Select id="fp-pref" value={profileForm.preferredContactMethod} onChange={(e) => setProfileForm({ ...profileForm, preferredContactMethod: e.target.value })}>
                    <option value="EMAIL">Email</option>
                    <option value="PHONE">Phone</option>
                    <option value="PORTAL">Portal</option>
                  </Select>
                </FormField>
                <FormField id="fp-addr" label="Address"><Input id="fp-addr" value={profileForm.addressLine1} onChange={(e) => setProfileForm({ ...profileForm, addressLine1: e.target.value })} /></FormField>
                <FormField id="fp-city" label="City"><Input id="fp-city" value={profileForm.city} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} /></FormField>
                <FormField id="fp-post" label="Postcode"><Input id="fp-post" value={profileForm.postcode} onChange={(e) => setProfileForm({ ...profileForm, postcode: e.target.value })} /></FormField>
                <div className="sm:col-span-2"><Button type="submit">Save Contact Details</Button></div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
