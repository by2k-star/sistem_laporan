import { format } from 'date-fns';
import { X, Calendar, Building2, CheckCircle2, XCircle, FileText, Download } from 'lucide-react';
import { ActivityWithRelations } from '../lib/supabase';

interface ActivityDetailModalProps {
  activity: ActivityWithRelations;
  onClose: () => void;
}

export function ActivityDetailModal({ activity, onClose }: ActivityDetailModalProps) {
  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      draft: 'bg-slate-100 text-slate-600',
      submitted: 'bg-amber-100 text-amber-700',
      approved: 'bg-emerald-100 text-emerald-700',
      rejected: 'bg-red-100 text-red-700',
      revised: 'bg-blue-100 text-blue-700',
    };
    const labels: Record<string, string> = {
      draft: 'Draft',
      submitted: 'Menunggu Approval',
      approved: 'Disetujui',
      rejected: 'Ditolak',
      revised: 'Revisi',
    };
    return (
      <span className={`px-3 py-1.5 rounded-full text-sm font-medium ${styles[status] || 'bg-gray-100'}`}>
        {labels[status] || status}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-200 p-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">Detail Kegiatan</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Status */}
          <div className="flex items-center justify-between">
            {getStatusBadge(activity.status)}
            {activity.reviewed_at && (
              <span className="text-sm text-slate-500">
                Direview: {format(new Date(activity.reviewed_at), 'dd MMM yyyy HH:mm')}
              </span>
            )}
          </div>

          {/* Info Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-50 rounded-xl">
              <div className="flex items-center gap-2 text-slate-500 mb-1">
                <Calendar className="w-4 h-4" />
                <span className="text-sm font-medium">Tanggal Kegiatan</span>
              </div>
              <p className="text-slate-900 font-medium">
                {format(new Date(activity.activity_date), 'EEEE, dd MMMM yyyy')}
              </p>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl">
              <div className="flex items-center gap-2 text-slate-500 mb-1">
                <Building2 className="w-4 h-4" />
                <span className="text-sm font-medium">Divisi</span>
              </div>
              <p className="text-slate-900 font-medium">{activity.divisions?.name || '-'}</p>
            </div>
          </div>

          {/* Title & Description */}
          <div>
            <label className="block text-sm font-medium text-slate-500 mb-2">Nama Kegiatan</label>
            <h3 className="text-lg font-semibold text-slate-900">{activity.title}</h3>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-500 mb-2">Deskripsi</label>
            <p className="text-slate-700 whitespace-pre-wrap">{activity.description}</p>
          </div>

          {/* Output */}
          {activity.output && (
            <div>
              <label className="block text-sm font-medium text-slate-500 mb-2">Output/Bukti</label>
              <p className="text-slate-700 whitespace-pre-wrap">{activity.output}</p>
            </div>
          )}

          {/* Review Notes */}
          {activity.review_notes && (
            <div className={`p-4 rounded-xl ${activity.status === 'approved' ? 'bg-emerald-50' : 'bg-red-50'}`}>
              <div className="flex items-center gap-2 mb-2">
                {activity.status === 'approved' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-600" />
                )}
                <span className="text-sm font-medium text-slate-600">Catatan Review</span>
              </div>
              <p className="text-slate-700">{activity.review_notes}</p>
            </div>
          )}

          {/* Attachments */}
          {activity.attachments && activity.attachments.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-500 mb-3">Lampiran</label>
              <div className="space-y-2">
                {activity.attachments.map((attach) => (
                  <div
                    key={attach.id}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-slate-400" />
                      <div>
                        <p className="text-sm font-medium text-slate-700">{attach.file_name}</p>
                        {attach.file_size && (
                          <p className="text-xs text-slate-400">
                            {(attach.file_size / 1024).toFixed(1)} KB
                          </p>
                        )}
                      </div>
                    </div>
                    <a
                      href={`${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/attachments/${attach.file_path}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                    >
                      <Download className="w-5 h-5" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reporter Info */}
          <div className="pt-4 border-t border-slate-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center">
                <span className="text-sm font-medium text-slate-600">
                  {activity.profiles?.full_name?.charAt(0)?.toUpperCase() || 'U'}
                </span>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900">{activity.profiles?.full_name}</p>
                <p className="text-xs text-slate-500">Pelapor</p>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="sticky bottom-0 bg-white border-t border-slate-200 p-4">
          <button
            onClick={onClose}
            className="w-full py-3 px-4 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
