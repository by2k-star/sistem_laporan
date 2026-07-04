import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, ActivityWithRelations, Division } from '../lib/supabase';
import { format } from 'date-fns';
import {
  Plus,
  Search,
  Calendar,
  Edit3,
  Eye,
  Trash2,
  Send,
  FileText,
  Loader2,
} from 'lucide-react';
import { ActivityFormModal } from '../components/ActivityFormModal';
import { ActivityDetailModal } from '../components/ActivityDetailModal';

export function ActivitiesPage() {
  const { profile, user, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [activities, setActivities] = useState<ActivityWithRelations[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showForm, setShowForm] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<ActivityWithRelations | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [viewActivity, setViewActivity] = useState<ActivityWithRelations | null>(null);

  useEffect(() => {
    fetchDivisions();
    fetchActivities();
  }, [profile]);

  const fetchDivisions = async () => {
    const { data } = await supabase.from('divisions').select('*').order('name');
    setDivisions(data || []);
  };

  const fetchActivities = async () => {
    if (!profile || !user) return;

    setLoading(true);
    try {
      let query = supabase
        .from('activities')
        .select('*, profiles!activities_user_id_fkey(full_name, division_id), divisions(name, code), attachments(*)')
        .order('activity_date', { ascending: false });

      // Staff only sees their own activities
      if (!isAdmin && profile.roles?.level < 80) {
        query = query.eq('user_id', user.id);
      }

      const { data } = await query;
      setActivities((data as ActivityWithRelations[]) || []);
    } catch (err) {
      console.error('Error fetching activities:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (activity: ActivityWithRelations) => {
    if (activity.status !== 'draft') {
      alert('Hanya kegiatan dengan status draft yang dapat dihapus');
      return;
    }

    if (!confirm('Yakin ingin menghapus kegiatan ini?')) return;

    const { error } = await supabase.from('activities').delete().eq('id', activity.id);
    if (!error) {
      fetchActivities();
    }
  };

  const handleSubmit = async (activity: ActivityWithRelations) => {
    if (activity.status !== 'draft') {
      alert('Hanya draft yang dapat disubmit');
      return;
    }

    const { error } = await supabase
      .from('activities')
      .update({
        status: 'submitted',
        submitted_at: new Date().toISOString(),
      })
      .eq('id', activity.id);

    if (!error) {
      // Log the action
      await supabase.from('activity_logs').insert({
        activity_id: activity.id,
        action: 'submit',
        old_status: 'draft',
        new_status: 'submitted',
        notes: 'Kegiatan disubmit untuk approval',
        performed_by: user?.id,
      });
      fetchActivities();
    }
  };

  const getStatusStyle = (status: string) => {
    const styles: Record<string, { bg: string; text: string }> = {
      draft: { bg: 'bg-slate-100', text: 'text-slate-600' },
      submitted: { bg: 'bg-amber-100', text: 'text-amber-700' },
      approved: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
      rejected: { bg: 'bg-red-100', text: 'text-red-700' },
      revised: { bg: 'bg-blue-100', text: 'text-blue-700' },
    };
    return styles[status] || styles.draft;
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      draft: 'Draft',
      submitted: 'Menunggu',
      approved: 'Disetujui',
      rejected: 'Ditolak',
      revised: 'Revisi',
    };
    return labels[status] || status;
  };

  const filteredActivities = activities.filter((a) => {
    const matchSearch =
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.description.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'all' || a.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const handleViewDetail = (activity: ActivityWithRelations) => {
    setViewActivity(activity);
    setShowDetail(true);
  };

  const handleEdit = (activity: ActivityWithRelations) => {
    setSelectedActivity(activity);
    setShowForm(true);
  };

  const handleFormClose = (refresh?: boolean) => {
    setShowForm(false);
    setSelectedActivity(null);
    if (refresh) fetchActivities();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kegiatan Saya</h1>
          <p className="text-slate-500">Kelola dan input kegiatan harian</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-medium rounded-lg shadow-lg shadow-emerald-500/25 transition-all"
        >
          <Plus className="w-5 h-5" />
          <span>Tambah Kegiatan</span>
        </button>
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
              placeholder="Cari kegiatan..."
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white min-w-[160px]"
          >
            <option value="all">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="submitted">Menunggu Approval</option>
            <option value="approved">Disetujui</option>
            <option value="rejected">Ditolak</option>
          </select>
        </div>
      </div>

      {/* Activities List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
          </div>
        ) : filteredActivities.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-400">
            <FileText className="w-12 h-12 mb-4" />
            <p>Belum ada kegiatan</p>
            <p className="text-sm">Klik tombol "Tambah Kegiatan" untuk memulai</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left py-4 px-4 text-sm font-semibold text-slate-600">Tanggal</th>
                  <th className="text-left py-4 px-4 text-sm font-semibold text-slate-600">Kegiatan</th>
                  <th className="text-left py-4 px-4 text-sm font-semibold text-slate-600 hidden md:table-cell">Output</th>
                  <th className="text-left py-4 px-4 text-sm font-semibold text-slate-600">Status</th>
                  <th className="text-center py-4 px-4 text-sm font-semibold text-slate-600">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredActivities.map((activity) => {
                  const statusStyle = getStatusStyle(activity.status);
                  return (
                    <tr key={activity.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-slate-400" />
                          <span className="text-sm text-slate-600">
                            {format(new Date(activity.activity_date), 'dd MMM yyyy')}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-medium text-slate-900">{activity.title}</p>
                        <p className="text-sm text-slate-500 line-clamp-1">{activity.description}</p>
                        {activity.attachments && activity.attachments.length > 0 && (
                          <p className="text-xs text-slate-400 mt-1">
                            {activity.attachments.length} lampiran
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 hidden md:table-cell">
                        <p className="text-sm text-slate-600 line-clamp-2">{activity.output || '-'}</p>
                      </td>
                      <td className="py-4 px-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${statusStyle.bg} ${statusStyle.text}`}>
                          {getStatusLabel(activity.status)}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleViewDetail(activity)}
                            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Lihat Detail"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {activity.status === 'draft' && (
                            <>
                              <button
                                onClick={() => handleEdit(activity)}
                                className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                                title="Edit"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(activity)}
                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Hapus"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleSubmit(activity)}
                                className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                title="Submit untuk Approval"
                              >
                                <Send className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Form Modal */}
      {showForm && (
        <ActivityFormModal
          activity={selectedActivity}
          divisions={divisions}
          userId={user?.id || ''}
          divisionId={profile?.division_id || ''}
          onClose={handleFormClose}
        />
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
