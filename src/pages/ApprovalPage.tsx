import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, ActivityWithRelations } from '../lib/supabase';
import { format } from 'date-fns';
import {
  CheckCircle2,
  XCircle,
  Eye,
  Clock,
  Search,
  FileText,
  Loader2,
} from 'lucide-react';
import { ActivityDetailModal } from '../components/ActivityDetailModal';

export function ApprovalPage() {
  const { profile, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [activities, setActivities] = useState<ActivityWithRelations[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('submitted');
  const [search, setSearch] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<ActivityWithRelations | null>(null);
  const [reviewAction, setReviewAction] = useState<'approve' | 'reject' | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [showDetail, setShowDetail] = useState(false);
  const [viewActivity, setViewActivity] = useState<ActivityWithRelations | null>(null);

  useEffect(() => {
    fetchActivities();
  }, [profile]);

  const fetchActivities = async () => {
    if (!profile || !user) return;
    if (profile.roles?.level < 60) return; // Only Kepala Bidang and above

    setLoading(true);
    try {
      let query = supabase
        .from('activities')
        .select('*, profiles!activities_user_id_fkey(full_name, division_id), divisions(name, code), attachments(*)')
        .order('submitted_at', { ascending: false });

      // Kepala Bidang only sees their division
      if (profile.roles?.level === 60 && profile.division_id) {
        query = query.eq('division_id', profile.division_id);
      }

      const { data } = await query;
      setActivities((data as ActivityWithRelations[]) || []);
    } catch (err) {
      console.error('Error fetching activities:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async () => {
    if (!selectedActivity || !reviewAction || !user) return;

    setActionLoading(selectedActivity.id);
    try {
      const newStatus = reviewAction === 'approve' ? 'approved' : 'rejected';

      const { error } = await supabase
        .from('activities')
        .update({
          status: newStatus,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
          review_notes: reviewNotes || null,
        })
        .eq('id', selectedActivity.id);

      if (!error) {
        // Log the action
        await supabase.from('activity_logs').insert({
          activity_id: selectedActivity.id,
          action: reviewAction,
          old_status: 'submitted',
          new_status: newStatus,
          notes: reviewNotes || (reviewAction === 'approve' ? 'Kegiatan disetujui' : 'Kegiatan ditolak'),
          performed_by: user.id,
        });

        fetchActivities();
      }

      setShowReviewModal(false);
      setSelectedActivity(null);
      setReviewAction(null);
      setReviewNotes('');
    } catch (err) {
      console.error('Error reviewing activity:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const openReviewModal = (activity: ActivityWithRelations, action: 'approve' | 'reject') => {
    setSelectedActivity(activity);
    setReviewAction(action);
    setShowReviewModal(true);
  };

  const filteredActivities = activities.filter((a) => {
    const matchSearch =
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.profiles?.full_name?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || a.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const getStatusStyle = (status: string) => {
    const styles: Record<string, { bg: string; text: string; border: string }> = {
      draft: { bg: 'bg-slate-50', text: 'text-slate-600', border: 'border-slate-200' },
      submitted: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
      approved: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
      rejected: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
      revised: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
    };
    return styles[status] || styles.draft;
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      draft: 'Draft',
      submitted: 'Menunggu Approval',
      approved: 'Disetujui',
      rejected: 'Ditolak',
      revised: 'Revisi',
    };
    return labels[status] || status;
  };

  const pendingCount = activities.filter((a) => a.status === 'submitted').length;
  const approvedCount = activities.filter((a) => a.status === 'approved').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Approval Kegiatan</h1>
          <p className="text-slate-500">Review dan setujui laporan kegiatan</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="px-4 py-2 bg-amber-50 border border-amber-200 rounded-lg">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <span className="text-sm font-medium text-amber-700">{pendingCount} Menunggu</span>
            </div>
          </div>
          <div className="px-4 py-2 bg-emerald-50 border border-emerald-200 rounded-lg">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span className="text-sm font-medium text-emerald-700">{approvedCount} Disetujui</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kegiatan atau pelapor..."
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white min-w-[180px]"
          >
            <option value="all">Semua Status</option>
            <option value="submitted">Menunggu Approval</option>
            <option value="approved">Disetujui</option>
            <option value="rejected">Ditolak</option>
          </select>
        </div>
      </div>

      {/* Activities List */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
          </div>
        ) : filteredActivities.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col items-center justify-center h-64 text-slate-400">
            <FileText className="w-12 h-12 mb-4" />
            <p>Tidak ada kegiatan untuk direview</p>
          </div>
        ) : (
          filteredActivities.map((activity) => {
            const statusStyle = getStatusStyle(activity.status);
            return (
              <div
                key={activity.id}
                className={`bg-white rounded-xl border ${statusStyle.border} shadow-sm p-5 hover:shadow-md transition-shadow`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${statusStyle.bg} ${statusStyle.text}`}>
                        {getStatusLabel(activity.status)}
                      </span>
                      <span className="text-sm text-slate-500">
                        {format(new Date(activity.activity_date), 'dd MMM yyyy')}
                      </span>
                    </div>
                    <h3 className="font-semibold text-slate-900 mb-1">{activity.title}</h3>
                    <p className="text-sm text-slate-600 line-clamp-2">{activity.description}</p>
                    <div className="flex items-center gap-4 mt-3">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 bg-slate-200 rounded-full flex items-center justify-center">
                          <span className="text-xs font-medium text-slate-600">
                            {activity.profiles?.full_name?.charAt(0)?.toUpperCase() || 'U'}
                          </span>
                        </div>
                        <span className="text-sm text-slate-600">{activity.profiles?.full_name}</span>
                      </div>
                      {activity.divisions && (
                        <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded">
                          {activity.divisions.name}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setViewActivity(activity);
                        setShowDetail(true);
                      }}
                      className="flex items-center gap-2 px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                      <span className="text-sm font-medium">Detail</span>
                    </button>
                    {activity.status === 'submitted' && (
                      <>
                        <button
                          onClick={() => openReviewModal(activity, 'approve')}
                          disabled={actionLoading === activity.id}
                          className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg transition-colors disabled:opacity-50"
                        >
                          {actionLoading === activity.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                          <span className="text-sm font-medium">Setujui</span>
                        </button>
                        <button
                          onClick={() => openReviewModal(activity, 'reject')}
                          disabled={actionLoading === activity.id}
                          className="flex items-center gap-2 px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" />
                          <span className="text-sm font-medium">Tolak</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Review Modal */}
      {showReviewModal && selectedActivity && reviewAction && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md">
            <div className="p-6 border-b border-slate-200">
              <div className="flex items-center gap-3">
                {reviewAction === 'approve' ? (
                  <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                  </div>
                ) : (
                  <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                    <XCircle className="w-6 h-6 text-red-600" />
                  </div>
                )}
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {reviewAction === 'approve' ? 'Setujui Kegiatan' : 'Tolak Kegiatan'}
                  </h3>
                  <p className="text-sm text-slate-500">{selectedActivity.title}</p>
                </div>
              </div>
            </div>

            <div className="p-6">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Catatan Review (Opsional)
              </label>
              <textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={
                  reviewAction === 'approve'
                    ? 'Tambahkan catatan atau apresiasi...'
                    : 'Jelaskan alasan penolakan...'
                }
                rows={4}
                className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
              />
            </div>

            <div className="p-6 border-t border-slate-200 flex gap-3">
              <button
                onClick={() => {
                  setShowReviewModal(false);
                  setSelectedActivity(null);
                  setReviewAction(null);
                  setReviewNotes('');
                }}
                className="flex-1 px-4 py-3 border border-slate-200 text-slate-600 font-medium rounded-lg hover:bg-slate-50 transition-colors"
              >
                Batal
              </button>
              <button
                onClick={handleReview}
                disabled={actionLoading === selectedActivity.id}
                className={`flex-1 px-4 py-3 font-medium rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2 ${
                  reviewAction === 'approve'
                    ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                    : 'bg-red-500 hover:bg-red-600 text-white'
                }`}
              >
                {actionLoading === selectedActivity.id ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <span>{reviewAction === 'approve' ? 'Setujui' : 'Tolak'}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetail && viewActivity && (
        <ActivityDetailModal
          activity={viewActivity}
          onClose={() => {
            setShowDetail(false);
            setViewActivity(null);
          }}
        />
      )}
    </div>
  );
}
