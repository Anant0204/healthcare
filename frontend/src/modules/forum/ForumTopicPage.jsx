import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Send, Trash2 } from 'lucide-react';
import {
  deleteForumMessage,
  deleteForumTopic,
  fetchForumMessages,
  sendForumMessage,
} from '@/services/forumService';
import { useAuth } from '@/hooks/useAuth';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/utils/cn';
import { ErrorNotice, LiveBadge, PrivacyNotice } from './ForumNotices';
import { formatDateTime, formatName, formatRole, mergeMessages } from './forumUtils';
import { useForumSocket } from './useForumSocket';

const NEAR_BOTTOM_PX = 120;

function MessageBubble({ message, isOwn, canDelete, onDelete }) {
  return (
    <li className={cn('flex', isOwn ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[88%] rounded-xl border px-3.5 py-2.5 sm:max-w-[75%]',
          isOwn ? 'border-teal-200 bg-teal-50' : 'border-slate-200 bg-white'
        )}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs font-semibold text-navy-900">
            {isOwn ? 'You' : formatName(message.author)}
          </span>
          <Badge variant="neutral" className="px-2 py-0 text-[10px]">
            {formatRole(message.author)}
          </Badge>
          <time dateTime={message.createdAt} className="text-[11px] text-slate-500">
            {formatDateTime(message.createdAt)}
          </time>
          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(message)}
              aria-label={`Delete message from ${isOwn ? 'you' : formatName(message.author)}`}
              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">{message.body}</p>
      </div>
    </li>
  );
}

function ForumConversation({ topicId }) {
  const { user, hasPermission, isDemoMode } = useAuth();
  const canModerate = hasPermission('users:manage');

  const [topic, setTopic] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [gone, setGone] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmTopicDelete, setConfirmTopicDelete] = useState(false);
  const [deletingTopic, setDeletingTopic] = useState(false);
  const navigate = useNavigate();

  const requestId = useRef(0);
  // Live changes that arrive while a load is in flight, so its older snapshot cannot undo them.
  const liveDuringLoad = useRef({ added: [], deleted: new Set() });
  const listRef = useRef(null);
  const stickToBottom = useRef(true);
  const heightBeforeOlder = useRef(null);

  const addMessage = useCallback((message) => {
    liveDuringLoad.current.added.push(message);
    setMessages((current) => mergeMessages(current, [message]));
  }, []);

  const removeMessage = useCallback((messageId) => {
    liveDuringLoad.current.deleted.add(messageId);
    setMessages((current) => current.filter((m) => m.id !== messageId));
    setPendingDelete((current) => (current?.id === messageId ? null : current));
  }, []);

  // Replaces the list with the newest page, which also clears messages deleted while offline.
  const load = useCallback(async () => {
    const id = ++requestId.current;
    liveDuringLoad.current = { added: [], deleted: new Set() };
    try {
      const data = await fetchForumMessages(topicId);
      if (id !== requestId.current) return;
      const { added, deleted } = liveDuringLoad.current;
      setTopic(data.topic);
      setMessages(mergeMessages(data.messages, added).filter((m) => !deleted.has(m.id)));
      setHasMore(data.hasMore);
      setError('');
    } catch (err) {
      if (id !== requestId.current) return;
      if (err.status === 404 || err.status === 400) setGone(true);
      else setError(err.message || 'Unable to load this topic.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [topicId]);

  useEffect(() => {
    load();
    return () => {
      requestId.current += 1;
    };
  }, [load]);

  const connected = useForumSocket({
    topicId,
    onConnect: load,
    events: {
      'forum:message': (message) => {
        if (message.topicId === topicId) addMessage(message);
      },
      'forum:message-deleted': (event) => {
        if (event.topicId === topicId) removeMessage(event.messageId);
      },
      'forum:topic': (update) => {
        if (update.topicId === topicId && !update.topic) setGone(true);
      },
    },
  });

  // Follow new messages only when the reader is already at the bottom; keep position when older ones load.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    if (heightBeforeOlder.current !== null) {
      list.scrollTop += list.scrollHeight - heightBeforeOlder.current;
      heightBeforeOlder.current = null;
    } else if (stickToBottom.current) {
      list.scrollTop = list.scrollHeight;
    }
  }, [messages]);

  const handleScroll = (e) => {
    const { scrollHeight, scrollTop, clientHeight } = e.currentTarget;
    stickToBottom.current = scrollHeight - scrollTop - clientHeight < NEAR_BOTTOM_PX;
  };

  const loadOlder = async () => {
    const id = requestId.current;
    setLoadingOlder(true);
    try {
      const data = await fetchForumMessages(topicId, { before: messages[0].id });
      // A reconnect replaced the list meanwhile; merging now could leave a gap.
      if (id !== requestId.current) return;
      const { deleted } = liveDuringLoad.current;
      heightBeforeOlder.current = listRef.current?.scrollHeight ?? null;
      setMessages((current) =>
        mergeMessages(current, data.messages).filter((m) => !deleted.has(m.id))
      );
      setHasMore(data.hasMore);
    } catch (err) {
      setError(err.message || 'Unable to load older messages.');
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setError('');
    try {
      const message = await sendForumMessage(topicId, draft);
      stickToBottom.current = true;
      setDraft('');
      addMessage(message);
    } catch (err) {
      // The draft is kept so nothing typed is lost.
      setError(err.details?.[0]?.message || err.message);
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      const result = await deleteForumMessage(pendingDelete.id);
      removeMessage(result.deletedId);
      if (result.topicDeleted) setGone(true);
    } catch (err) {
      if (err.status === 404) removeMessage(pendingDelete.id);
      else setError(err.message);
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  const handleDeleteTopic = async () => {
    setDeletingTopic(true);
    setError('');
    try {
      await deleteForumTopic(topicId);
      navigate('/forum');
    } catch (err) {
      setError(err.message || 'Unable to delete this topic.');
      setDeletingTopic(false);
      setConfirmTopicDelete(false);
    }
  };

  const canDeleteTopic =
    !isDemoMode && Boolean(topic) && (canModerate || topic.createdById === user?.id);

  const backLink = (
    <Button variant="outline" size="sm" asChild>
      <Link to="/forum">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>All Topics</span>
      </Link>
    </Button>
  );

  if (gone) {
    return (
      <div className="space-y-4">
        <PageHeader title="Staff Forum" actions={backLink} />
        <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-600">
          This topic does not exist or has been removed.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={topic?.title || 'Staff Forum'}
        description={topic ? `Started by ${formatName(topic.createdBy)}` : undefined}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <LiveBadge connected={connected} />
            {topic?.allowedDepartments?.length > 0 && (
              <Badge variant="warning">
                Departments: {topic.allowedDepartments.join(', ')}
              </Badge>
            )}
          </div>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {canDeleteTopic && (
              <Button variant="outline" onClick={() => setConfirmTopicDelete(true)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete Topic</span>
              </Button>
            )}
            {backLink}
          </div>
        }
      />
      <PrivacyNotice />
      {error && <ErrorNotice>{error}</ErrorNotice>}

      <Card className="flex h-[60vh] min-h-[360px] flex-col overflow-hidden">
        <div
          ref={listRef}
          onScroll={handleScroll}
          tabIndex={0}
          role="region"
          aria-label="Messages"
          className="flex-1 overflow-y-auto bg-slate-50 p-3 sm:p-4"
        >
          {hasMore && (
            <div className="pb-3 text-center">
              <Button variant="outline" size="sm" onClick={loadOlder} disabled={loadingOlder}>
                {loadingOlder ? 'Loading...' : 'Load older messages'}
              </Button>
            </div>
          )}
          {loading ? (
            <p className="p-6 text-center text-sm text-slate-500">Loading messages...</p>
          ) : (
            <ul className="space-y-3" aria-live="polite">
              {messages.map((message) => {
                const isOwn = message.author.id === user?.id;
                return (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    isOwn={isOwn}
                    canDelete={!isDemoMode && (isOwn || canModerate)}
                    onDelete={setPendingDelete}
                  />
                );
              })}
            </ul>
          )}
        </div>

        {isDemoMode ? (
          <p className="border-t border-slate-200 p-4 text-center text-sm text-slate-500">
            Demo accounts are read-only and cannot post messages.
          </p>
        ) : (
          <form onSubmit={handleSend} className="flex items-end gap-2 border-t border-slate-200 p-3">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              aria-label="Write a message"
              placeholder="Write a message..."
              maxLength={2000}
              rows={2}
              className="min-h-[44px] resize-none"
            />
            <Button type="submit" disabled={sending || loading || !draft.trim()}>
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
            </Button>
          </form>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this message?"
        description="It will be removed from the forum for everyone."
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmDialog
        open={confirmTopicDelete}
        title="Delete this topic?"
        description="The topic and all its messages will be removed for everyone."
        loading={deletingTopic}
        onConfirm={handleDeleteTopic}
        onCancel={() => setConfirmTopicDelete(false)}
      />
    </div>
  );
}

export function ForumTopicPage() {
  const { id } = useParams();
  // Keyed so switching topics starts from a clean state.
  return <ForumConversation key={id} topicId={id} />;
}
