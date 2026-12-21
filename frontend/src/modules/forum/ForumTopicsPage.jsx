import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, MessagesSquare, Plus } from 'lucide-react';
import { createForumTopic, fetchForumDepartments, fetchForumTopics } from '@/services/forumService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { FormField } from '@/components/forms/FormField';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ErrorNotice, LiveBadge, PrivacyNotice } from './ForumNotices';
import { applyTopicUpdate, formatName, formatRelative } from './forumUtils';
import { useForumSocket } from './useForumSocket';

const PAGE_SIZE = 20;

function NewTopicForm({ onCancel }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [departments, setDepartments] = useState([]);
  const [selectedDepartments, setSelectedDepartments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchForumDepartments()
      .then((list) => setDepartments(list))
      .catch(() => setDepartments([]));
  }, []);

  const toggleDept = (dept) => {
    setSelectedDepartments((prev) =>
      prev.includes(dept) ? prev.filter((d) => d !== dept) : [...prev, dept]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const topic = await createForumTopic({
        title,
        body,
        allowedDepartments: selectedDepartments,
      });
      navigate(`/forum/${topic.id}`);
    } catch (err) {
      setError(err.details?.[0]?.message || err.message);
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>New Topic</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <ErrorNotice>{error}</ErrorNotice>}
          <FormField id="topic-title" label="Title" required>
            <Input
              id="topic-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Christmas rota"
              minLength={3}
              maxLength={150}
              required
              autoFocus
            />
          </FormField>
          <FormField id="topic-body" label="Message" required>
            <Textarea
              id="topic-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={2000}
              required
            />
          </FormField>
          {departments.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-700">
                Restrict to departments (optional — leave empty for everyone)
              </p>
              <div className="flex flex-wrap gap-2">
                {departments.map((dept) => {
                  const active = selectedDepartments.includes(dept);
                  return (
                    <Button
                      key={dept}
                      type="button"
                      size="sm"
                      variant={active ? 'default' : 'outline'}
                      onClick={() => toggleDept(dept)}
                      disabled={submitting}
                    >
                      {dept}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={onCancel} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || title.trim().length < 3 || !body.trim()}>
              {submitting ? 'Posting...' : 'Post Topic'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export function ForumTopicsPage() {
  const { isDemoMode } = useAuth();
  const [topics, setTopics] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [now, setNow] = useState(Date.now());
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const data = await fetchForumTopics({ page, limit: PAGE_SIZE });
      if (id !== requestId.current) return;
      setTopics(data.items);
      setPagination(data.pagination);
      setError('');
    } catch (err) {
      if (id === requestId.current) setError(err.message || 'Unable to load forum topics.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    setLoading(true);
    load();
    return () => {
      requestId.current += 1;
    };
  }, [load]);

  // Keeps "2 min ago" labels current.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const connected = useForumSocket({
    onConnect: load,
    events: {
      'forum:topic': (update) => {
        setNow(Date.now());
        setTopics((current) => {
          if (page === 1) return applyTopicUpdate(current, update, PAGE_SIZE);
          // Older pages only refresh the topics they already show; order is corrected on next load.
          return current
            .map((t) => (t.id === update.topicId ? update.topic : t))
            .filter(Boolean);
        });
      },
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Forum"
        description="Ask questions, share updates and talk with the whole team."
        badge={<LiveBadge connected={connected} />}
        actions={
          !isDemoMode &&
          !showForm && (
            <Button onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Topic</span>
            </Button>
          )
        }
      />

      <PrivacyNotice />
      {showForm && <NewTopicForm onCancel={() => setShowForm(false)} />}
      {error && <ErrorNotice>{error}</ErrorNotice>}

      {loading ? (
        <div className="space-y-2" aria-label="Loading topics">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-16 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : topics.length === 0 ? (
        !error && (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-600">
            <MessagesSquare className="mx-auto mb-2 h-6 w-6 text-slate-400" aria-hidden="true" />
            No topics yet. Start the first conversation.
          </div>
        )
      ) : (
        <Card>
          <ul className="divide-y divide-slate-100">
            {topics.map((topic) => (
              <li key={topic.id}>
                <Link
                  to={`/forum/${topic.id}`}
                  className="flex flex-col gap-1 px-4 py-3 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-words font-medium text-navy-900">{topic.title}</p>
                      {topic.allowedDepartments?.length > 0 && (
                        <Badge variant="warning">
                          Departments: {topic.allowedDepartments.join(', ')}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">Started by {formatName(topic.createdBy)}</p>
                  </div>
                  <p className="shrink-0 text-xs text-slate-500">
                    {topic.replyCount} {topic.replyCount === 1 ? 'reply' : 'replies'} ·{' '}
                    {formatRelative(topic.lastActivityAt, now)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(pagination.totalPages > 1 || page > 1) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Page {page} of {pagination.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => p - 1)}
              disabled={page <= 1 || loading}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= pagination.totalPages || loading}
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
