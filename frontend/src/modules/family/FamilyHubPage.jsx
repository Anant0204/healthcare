import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  ThumbsUp,
  Users,
  X,
} from 'lucide-react';
import {
  staffCreateFamilyLink,
  staffCreateFamilyResetLink,
  staffFetchAllFamilyLinks,
  staffFetchConversation,
  staffFetchFamilyFeedback,
  staffFetchFamilyInbox,
  staffReplyConversation,
  staffResendFamilyInvite,
  staffRespondFamilyFeedback,
} from '@/services/familyPortalService';
import { apiGet } from '@/services/apiClient';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import {
  FAMILY_RELATIONSHIP_OPTIONS,
  FamilyActionLinkBanner,
  formatFamilyRelationship,
} from './FamilyActionLinkBanner';
import { FamilyContactDetails } from './FamilyContactDetails';

const LINK_STATUS_BADGE = {
  PENDING_INVITE: { label: 'Invited', variant: 'warning' },
  ACTIVE: { label: 'Active', variant: 'teal' },
  SUSPENDED: { label: 'Suspended', variant: 'neutral' },
  REVOKED: { label: 'Revoked', variant: 'danger' },
};

const CONSENT_BADGE = {
  GRANTED: { label: 'Granted', variant: 'teal' },
  PENDING: { label: 'Pending', variant: 'warning' },
  DECLINED: { label: 'Declined', variant: 'danger' },
  WITHDRAWN: { label: 'Withdrawn', variant: 'danger' },
};

function formatDateTime(value) {
  if (!value) return '--';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '--' : d.toLocaleString();
}

export function FamilyHubPage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canReply = hasPermission('service_users:edit') && !isDemoMode;

  const [searchParams] = useSearchParams();
  // ?tab=feedback lets the Complaints / Compliments pages link straight to the reply screen.
  const [activeTab, setActiveTab] = useState(() => (searchParams.get('tab') === 'feedback' ? 'feedback' : 'messages'));
  const [conversations, setConversations] = useState([]);
  const [feedbackItems, setFeedbackItems] = useState([]);
  const [familyLinks, setFamilyLinks] = useState([]);
  const [linksMeta, setLinksMeta] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [linksLoading, setLinksLoading] = useState(false);
  const [linkSearch, setLinkSearch] = useState('');
  const [linkStatusFilter, setLinkStatusFilter] = useState('');
  const [linkPage, setLinkPage] = useState(1);

  const [selectedConvId, setSelectedConvId] = useState('');
  const [activeConv, setActiveConv] = useState(null);
  const [convLoading, setConvLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [actionLinkInfo, setActionLinkInfo] = useState(null);

  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const [respondingId, setRespondingId] = useState('');
  const [responseForms, setResponseForms] = useState({});
  const [savingFeedbackId, setSavingFeedbackId] = useState('');

  // Invite Family Modal state
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [serviceUsers, setServiceUsers] = useState([]);
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    serviceUserId: '',
    firstName: '',
    lastName: '',
    email: '',
    relationshipType: 'NEXT_OF_KIN',
    isPrimaryNextOfKin: true,
  });

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [inboxRes, fbRes] = await Promise.all([
        staffFetchFamilyInbox(),
        staffFetchFamilyFeedback(),
      ]);
      setConversations(inboxRes.data?.items || []);
      setFeedbackItems(fbRes.data?.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load Family Hub.');
    } finally {
      setLoading(false);
    }
  };

  const loadFamilyLinks = async (opts = {}) => {
    setLinksLoading(true);
    try {
      const res = await staffFetchAllFamilyLinks({
        search: opts.search !== undefined ? opts.search : linkSearch,
        status: opts.status !== undefined ? opts.status : linkStatusFilter,
        page: opts.page !== undefined ? opts.page : linkPage,
        limit: 20,
      });
      setFamilyLinks(res.data || []);
      setLinksMeta(res.meta || { page: 1, limit: 20, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || 'Unable to load family members.');
    } finally {
      setLinksLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    loadFamilyLinks({ page: 1 });
  }, []);

  const openInviteModal = async () => {
    setError('');
    setInviteModalOpen(true);
    if (serviceUsers.length === 0) {
      try {
        const res = await apiGet('/care/service-users');
        const list = res.data?.items || [];
        setServiceUsers(list);
        if (list.length > 0 && !inviteForm.serviceUserId) {
          setInviteForm((prev) => ({ ...prev, serviceUserId: list[0].id }));
        }
      } catch (err) {
        setError(err.message || 'Unable to load authorised service users.');
      }
    }
  };

  const handleInviteSubmit = async (e) => {
    e.preventDefault();
    if (!canReply || !inviteForm.serviceUserId || inviteSubmitting) return;
    setInviteSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const res = await staffCreateFamilyLink(inviteForm.serviceUserId, {
        firstName: inviteForm.firstName.trim(),
        lastName: inviteForm.lastName.trim(),
        email: inviteForm.email.trim(),
        relationshipType: inviteForm.relationshipType,
        isPrimaryNextOfKin: inviteForm.isPrimaryNextOfKin,
      });
      if (res.data?.inviteToken) {
        setActionLinkInfo({
          label: 'Invitation Link',
          url: `${window.location.origin}/family/accept-invite?token=${encodeURIComponent(res.data.inviteToken)}`,
          expiresAt: res.data.expiresAt,
        });
      }
      setSuccess('Family member invited. Share the link below with them.');
      setInviteForm((prev) => ({
        ...prev,
        firstName: '',
        lastName: '',
        email: '',
      }));
      setInviteModalOpen(false);
      setActiveTab('members');
      await loadFamilyLinks({ page: 1 });
    } catch (err) {
      setError(err.message || 'Could not create family invitation.');
    } finally {
      setInviteSubmitting(false);
    }
  };

  const handleResendInvite = async (linkId) => {
    if (!canReply) return;
    setError('');
    setSuccess('');
    try {
      const res = await staffResendFamilyInvite(linkId);
      setActionLinkInfo({
        label: 'Invitation Link',
        url: `${window.location.origin}/family/accept-invite?token=${encodeURIComponent(res.data.inviteToken)}`,
        expiresAt: res.data.expiresAt,
      });
      setSuccess('New invitation link generated (valid for 72 hours).');
      await loadFamilyLinks();
    } catch (err) {
      setError(err.message || 'Could not resend invitation link.');
    }
  };

  const handleCreateResetLink = async (linkId) => {
    if (!canReply) return;
    setError('');
    setSuccess('');
    try {
      const res = await staffCreateFamilyResetLink(linkId);
      setActionLinkInfo({
        label: 'Password Reset Link',
        url: `${window.location.origin}/family/reset-password?token=${encodeURIComponent(res.data.resetToken)}`,
        expiresAt: res.data.expiresAt,
      });
      setSuccess('Password reset link generated (valid for 72 hours).');
    } catch (err) {
      setError(err.message || 'Could not generate password reset link.');
    }
  };

  const openConversation = async (convId) => {
    setSelectedConvId(convId);
    setConvLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await staffFetchConversation(convId);
      const conv = res.data?.conversation || null;
      setActiveConv(conv);
      // Clear unread indicator locally and refresh inbox counts from server
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          const latest = c.messages?.[0];
          if (!latest || latest.senderType !== 'FAMILY' || latest.readByStaffAt) return c;
          return {
            ...c,
            messages: [{ ...latest, readByStaffAt: new Date().toISOString() }, ...c.messages.slice(1)],
          };
        })
      );
    } catch (err) {
      setError(err.message || 'Unable to open conversation.');
    } finally {
      setConvLoading(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!canReply || !selectedConvId || !replyText.trim()) return;
    setSendingReply(true);
    setError('');
    setSuccess('');
    try {
      await staffReplyConversation(selectedConvId, { body: replyText.trim() });
      setReplyText('');
      setSuccess('Reply sent to family member.');
      await Promise.all([openConversation(selectedConvId), loadAll()]);
    } catch (err) {
      setError(err.message || 'Unable to send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleRespondFeedback = async (itemId) => {
    if (!canReply) return;
    const form = responseForms[itemId] || {};
    if (!form.staffResponse?.trim()) {
      setError('Please enter a response before saving.');
      return;
    }
    setSavingFeedbackId(itemId);
    setError('');
    setSuccess('');
    try {
      await staffRespondFamilyFeedback(itemId, {
        status: form.status || 'RESPONDED',
        staffResponse: form.staffResponse.trim(),
      });
      setRespondingId('');
      setSuccess('Response saved and shared with the family member.');
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to save response.');
    } finally {
      setSavingFeedbackId('');
    }
  };

  const unreadMessagesCount = conversations.filter((c) => {
    const latest = c.messages?.[0];
    return latest && latest.senderType === 'FAMILY' && !latest.readByStaffAt;
  }).length;

  const openFeedbackCount = feedbackItems.filter(
    (f) => f.status === 'OPEN' || f.status === 'IN_REVIEW'
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Family Hub"
        description="Inbox for authorised family messages, feedback, concerns, and family portal access links."
        badge={
          <Badge variant="teal">
            {unreadMessagesCount + openFeedbackCount} Open
          </Badge>
        }
        actions={
          canReply && (
            <Button type="button" onClick={openInviteModal} className="min-h-[44px] gap-1.5">
              <Plus className="h-4 w-4" />
              <span>+ Invite Family</span>
            </Button>
          )
        }
      />

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={activeTab === 'messages' ? 'default' : 'outline'}
          onClick={() => setActiveTab('messages')}
          className="min-h-[44px] gap-2"
        >
          <MessageSquare className="h-4 w-4" />
          <span>Messages</span>
          {unreadMessagesCount > 0 && <Badge variant="danger">{unreadMessagesCount}</Badge>}
        </Button>
        <Button
          type="button"
          variant={activeTab === 'feedback' ? 'default' : 'outline'}
          onClick={() => setActiveTab('feedback')}
          className="min-h-[44px] gap-2"
        >
          <ThumbsUp className="h-4 w-4" />
          <span>Feedback &amp; Concerns</span>
          {openFeedbackCount > 0 && <Badge variant="warning">{openFeedbackCount}</Badge>}
        </Button>
        <Button
          type="button"
          variant={activeTab === 'members' ? 'default' : 'outline'}
          onClick={() => {
            setActiveTab('members');
            loadFamilyLinks();
          }}
          className="min-h-[44px] gap-2"
        >
          <Users className="h-4 w-4" />
          <span>Family Members</span>
          <Badge variant="neutral">{linksMeta.total}</Badge>
        </Button>
      </div>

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

      <FamilyActionLinkBanner linkInfo={actionLinkInfo} onDismiss={() => setActionLinkInfo(null)} />

      {loading && activeTab !== 'members' ? (
        <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
          <span>Loading Family Hub...</span>
        </div>
      ) : activeTab === 'messages' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Family Conversations</CardTitle>
              <CardDescription>Scoped to your authorised service users.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {conversations.length === 0 ? (
                <p className="text-sm text-slate-500">No family conversations yet.</p>
              ) : (
                conversations.map((c) => {
                  const latest = c.messages?.[0];
                  const isUnread = latest && latest.senderType === 'FAMILY' && !latest.readByStaffAt;
                  const fam = c.link?.familyAccount;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => openConversation(c.id)}
                      className={`w-full min-h-[44px] rounded-lg border p-3 text-left transition-colors ${
                        selectedConvId === c.id
                          ? 'border-teal-500 bg-teal-50/60'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-sm text-navy-900">{c.subject}</p>
                        {isUnread && <Badge variant="danger">Unread</Badge>}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {c.serviceUser?.firstName} {c.serviceUser?.lastName} ({c.serviceUser?.referenceCode}) •{' '}
                        {fam ? `${fam.firstName} ${fam.lastName}` : 'Family member'}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-1">{latest?.body || 'No messages'}</p>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{activeConv ? activeConv.subject : 'Select a Conversation'}</CardTitle>
              {activeConv && (
                <CardDescription>
                  {activeConv.serviceUser?.firstName} {activeConv.serviceUser?.lastName} •{' '}
                  {activeConv.link?.familyAccount?.firstName} {activeConv.link?.familyAccount?.lastName}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {convLoading ? (
                <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                  <span>Loading thread...</span>
                </div>
              ) : !activeConv ? (
                <p className="text-sm text-slate-500">Select a conversation on the left to read and reply.</p>
              ) : (
                <>
                  <div className="max-h-72 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
                    {(activeConv.messages || []).map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-lg p-2.5 text-xs ${
                          m.senderType === 'STAFF'
                            ? 'bg-teal-600 text-white ml-6'
                            : 'bg-white border border-slate-200 text-slate-800 mr-6'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between opacity-80 text-[10px]">
                          <span className="font-semibold">
                            {m.senderType === 'STAFF' ? 'Care Team' : 'Family Member'}
                          </span>
                          <span>{formatDateTime(m.createdAt)}</span>
                        </div>
                        <p className="whitespace-pre-line">{m.body}</p>
                      </div>
                    ))}
                  </div>

                  {canReply ? (
                    <form onSubmit={handleSendReply} className="space-y-3">
                      <FormField id="hub-reply" label="Reply to Family" required>
                        <Textarea
                          id="hub-reply"
                          rows={3}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Write a clear, supportive reply..."
                          required
                        />
                      </FormField>
                      <Button type="submit" disabled={sendingReply} className="min-h-[44px] gap-1.5">
                        <Send className="h-4 w-4" />
                        <span>{sendingReply ? 'Sending...' : 'Send Reply'}</span>
                      </Button>
                    </form>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Read-only view (requires Service User Edit permission and non-demo account to reply).
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      ) : activeTab === 'feedback' ? (
        <Card>
          <CardHeader>
            <CardTitle>Feedback &amp; Concerns</CardTitle>
            <CardDescription>Review compliments, suggestions, questions, and concerns raised by families.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {feedbackItems.length === 0 ? (
              <p className="text-sm text-slate-500">No feedback or concerns submitted yet.</p>
            ) : (
              feedbackItems.map((item) => {
                const fam = item.link?.familyAccount;
                const isEditing = respondingId === item.id;
                const form = responseForms[item.id] || {
                  status: item.status === 'OPEN' ? 'RESPONDED' : item.status,
                  staffResponse: item.staffResponse || '',
                };
                return (
                  <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={item.type === 'CONCERN' ? 'danger' : 'teal'}>{item.type}</Badge>
                        <Badge variant={item.status === 'OPEN' ? 'warning' : 'neutral'}>{item.status}</Badge>
                        <span className="font-semibold text-sm text-navy-900">{item.subject}</span>
                      </div>
                      <span className="text-xs text-slate-400">{formatDateTime(item.createdAt)}</span>
                    </div>

                    <p className="text-xs text-slate-500">
                      {item.serviceUser?.firstName} {item.serviceUser?.lastName} •{' '}
                      {fam ? `${fam.firstName} ${fam.lastName}` : 'Family member'}
                    </p>
                    <p className="text-sm text-slate-700 whitespace-pre-line">{item.description}</p>

                    {item.staffResponse && (
                      <div className="rounded-lg bg-teal-50 p-2.5 text-xs text-teal-900">
                        <span className="font-semibold">Staff Response:</span> {item.staffResponse}
                      </div>
                    )}

                    {canReply && (
                      <div className="pt-1">
                        {!isEditing ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setRespondingId(item.id);
                              setResponseForms((prev) => ({
                                ...prev,
                                [item.id]: {
                                  status: item.status === 'OPEN' ? 'RESPONDED' : item.status,
                                  staffResponse: item.staffResponse || '',
                                },
                              }));
                            }}
                            className="min-h-[44px]"
                          >
                            {item.staffResponse ? 'Update Response' : 'Respond'}
                          </Button>
                        ) : (
                          <div className="mt-2 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                            <FormField id={`fb-status-${item.id}`} label="Status">
                              <Select
                                id={`fb-status-${item.id}`}
                                value={form.status}
                                onChange={(e) =>
                                  setResponseForms((prev) => ({
                                    ...prev,
                                    [item.id]: { ...form, status: e.target.value },
                                  }))
                                }
                              >
                                <option value="IN_REVIEW">In Review</option>
                                <option value="RESPONDED">Responded</option>
                                <option value="CLOSED">Closed</option>
                              </Select>
                            </FormField>
                            <FormField id={`fb-resp-${item.id}`} label="Staff Response" required>
                              <Textarea
                                id={`fb-resp-${item.id}`}
                                rows={3}
                                value={form.staffResponse}
                                onChange={(e) =>
                                  setResponseForms((prev) => ({
                                    ...prev,
                                    [item.id]: { ...form, staffResponse: e.target.value },
                                  }))
                                }
                              />
                            </FormField>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                size="sm"
                                disabled={savingFeedbackId === item.id}
                                onClick={() => handleRespondFeedback(item.id)}
                                className="min-h-[44px]"
                              >
                                {savingFeedbackId === item.id ? 'Saving...' : 'Save Response'}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setRespondingId('')}
                                className="min-h-[44px]"
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Family Members</CardTitle>
            <CardDescription>
              All linked family &amp; next-of-kin accounts scoped to your authorised service users.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setLinkPage(1);
                loadFamilyLinks({ page: 1, search: linkSearch, status: linkStatusFilter });
              }}
              className="flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={linkSearch}
                  onChange={(e) => setLinkSearch(e.target.value)}
                  placeholder="Search by service user, family name, or email..."
                  className="pl-9 min-h-[44px]"
                />
              </div>
              <Select
                aria-label="Filter family links by status"
                value={linkStatusFilter}
                onChange={(e) => {
                  const nextStatus = e.target.value;
                  setLinkStatusFilter(nextStatus);
                  setLinkPage(1);
                  loadFamilyLinks({ page: 1, status: nextStatus, search: linkSearch });
                }}
                className="w-full sm:w-44 min-h-[44px]"
              >
                <option value="">All Statuses</option>
                <option value="PENDING_INVITE">Invited</option>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="REVOKED">Revoked</option>
              </Select>
              <Button type="submit" variant="secondary" className="min-h-[44px]">
                Filter
              </Button>
            </form>

            {linksLoading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                <span>Loading family members...</span>
              </div>
            ) : familyLinks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                No family members found matching your filter.
              </div>
            ) : (
              <div className="space-y-3">
                {familyLinks.map((l) => {
                  const statusCfg = LINK_STATUS_BADGE[l.status] || { label: l.status, variant: 'neutral' };
                  const consent = l.consentRecords?.[0];
                  const consentCfg = CONSENT_BADGE[consent?.consentStatus || 'PENDING'] || {
                    label: consent?.consentStatus || 'Pending',
                    variant: 'warning',
                  };
                  return (
                    <div
                      key={l.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-navy-900">
                              {l.familyAccount?.firstName} {l.familyAccount?.lastName}
                            </span>
                            <Badge variant={statusCfg.variant}>{statusCfg.label}</Badge>
                            <Badge variant={consentCfg.variant}>Consent: {consentCfg.label}</Badge>
                          </div>
                          <p className="text-xs text-slate-600 break-all">{l.familyAccount?.email}</p>
                          <FamilyContactDetails account={l.familyAccount} />
                          <p className="text-xs text-slate-500">
                            Service User:{' '}
                            <span className="font-medium text-navy-900">
                              {l.serviceUser?.firstName} {l.serviceUser?.lastName} ({l.serviceUser?.referenceCode})
                            </span>{' '}
                            · {formatFamilyRelationship(l.relationshipType)}
                            {l.isPrimaryNextOfKin ? ' (Main contact)' : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Link to={`/service-users/${l.serviceUser?.id}`}>
                            <Button type="button" size="sm" variant="outline" className="min-h-[44px] gap-1.5">
                              <span>Manage Access</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                          {canReply && l.status === 'PENDING_INVITE' && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleResendInvite(l.id)}
                              className="min-h-[44px] gap-1.5"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>Resend Invite</span>
                            </Button>
                          )}
                          {canReply && l.familyAccount?.status === 'ACTIVE' && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleCreateResetLink(l.id)}
                              className="min-h-[44px] gap-1.5"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              <span>Password reset link</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {linksMeta.totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs text-slate-600">
                <span>
                  Page {linksMeta.page} of {linksMeta.totalPages} ({linksMeta.total} links)
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={linksMeta.page <= 1 || linksLoading}
                    onClick={() => {
                      const next = Math.max(1, linksMeta.page - 1);
                      setLinkPage(next);
                      loadFamilyLinks({ page: next });
                    }}
                    className="min-h-[44px]"
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={linksMeta.page >= linksMeta.totalPages || linksLoading}
                    onClick={() => {
                      const next = linksMeta.page + 1;
                      setLinkPage(next);
                      loadFamilyLinks({ page: next });
                    }}
                    className="min-h-[44px]"
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {inviteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-family-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <Card className="w-full max-w-lg bg-white shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle id="invite-family-title">Invite Family Member</CardTitle>
                <CardDescription>
                  Create a Family Portal invitation link for an authorised service user.
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label="Close invite dialog"
                onClick={() => setInviteModalOpen(false)}
                className="min-h-[44px] min-w-[44px] px-2"
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleInviteSubmit} className="space-y-4">
                <FormField id="hub-inv-su" label="Service User" required>
                  <Select
                    id="hub-inv-su"
                    value={inviteForm.serviceUserId}
                    onChange={(e) => setInviteForm({ ...inviteForm, serviceUserId: e.target.value })}
                    required
                  >
                    <option value="">Select service user...</option>
                    {serviceUsers.map((su) => (
                      <option key={su.id} value={su.id}>
                        {su.firstName} {su.lastName} ({su.referenceCode})
                      </option>
                    ))}
                  </Select>
                </FormField>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField id="hub-inv-fn" label="First Name" required>
                    <Input
                      id="hub-inv-fn"
                      value={inviteForm.firstName}
                      onChange={(e) => setInviteForm({ ...inviteForm, firstName: e.target.value })}
                      required
                    />
                  </FormField>
                  <FormField id="hub-inv-ln" label="Last Name" required>
                    <Input
                      id="hub-inv-ln"
                      value={inviteForm.lastName}
                      onChange={(e) => setInviteForm({ ...inviteForm, lastName: e.target.value })}
                      required
                    />
                  </FormField>
                </div>

                <FormField id="hub-inv-em" label="Email Address" required>
                  <Input
                    id="hub-inv-em"
                    type="email"
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                    required
                  />
                </FormField>

                <FormField id="hub-inv-rel" label="Relationship">
                  <Select
                    id="hub-inv-rel"
                    value={inviteForm.relationshipType}
                    onChange={(e) => setInviteForm({ ...inviteForm, relationshipType: e.target.value })}
                  >
                    {FAMILY_RELATIONSHIP_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <label className="flex min-h-[44px] items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inviteForm.isPrimaryNextOfKin}
                    onChange={(e) =>
                      setInviteForm({ ...inviteForm, isPrimaryNextOfKin: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span>Primary next of kin</span>
                </label>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setInviteModalOpen(false)}
                    className="min-h-[44px]"
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={inviteSubmitting} className="min-h-[44px]">
                    {inviteSubmitting ? 'Creating Invite...' : 'Create Invitation Link'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
