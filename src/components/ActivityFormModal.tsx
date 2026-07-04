import { useState, useEffect } from 'react';
import { supabase, ActivityWithRelations, Division } from '../lib/supabase';
import { X, Upload, Loader2, Trash2, FileText } from 'lucide-react';
import { format } from 'date-fns';

interface ActivityFormModalProps {
  activity: ActivityWithRelations | null;
  divisions: Division[];
  userId: string;
  divisionId: string;
  onClose: (refresh?: boolean) => void;
}

export function ActivityFormModal({ activity, divisions, userId, divisionId, onClose }: ActivityFormModalProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    output: '',
    activity_date: format(new Date(), 'yyyy-MM-dd'),
    division_id: divisionId,
  });
  const [attachments, setAttachments] = useState<File[]>([]);
  const [existingAttachments, setExistingAttachments] = useState(activity?.attachments || []);
  const [toDeleteAttachments, setToDeleteAttachments] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const isEditing = !!activity;

  useEffect(() => {
    if (activity) {
      setFormData({
        title: activity.title,
        description: activity.description,
        output: activity.output || '',
        activity_date: activity.activity_date,
        division_id: activity.division_id,
      });
      setExistingAttachments(activity.attachments || []);
    }
  }, [activity]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isEditing) {
        // Update existing activity
        const { error: updateError } = await supabase
          .from('activities')
          .update({
            ...formData,
            updated_at: new Date().toISOString(),
          })
          .eq('id', activity.id);

        if (updateError) throw updateError;

        // Delete marked attachments
        if (toDeleteAttachments.length > 0) {
          await supabase.storage.from('attachments').remove(toDeleteAttachments);
          await supabase.from('attachments').delete().in('id', toDeleteAttachments);
        }

        // Upload new attachments
        for (const file of attachments) {
          await uploadAttachment(file, activity.id);
        }
      } else {
        // Create new activity
        const { data: newActivity, error: insertError } = await supabase
          .from('activities')
          .insert({
            ...formData,
            user_id: userId,
            status: 'draft',
          })
          .select()
          .single();

        if (insertError) throw insertError;

        // Upload attachments
        for (const file of attachments) {
          await uploadAttachment(file, newActivity.id);
        }
      }

      onClose(true);
    } catch (err: any) {
      console.error('Error saving activity:', err);
      setError(err.message || 'Gagal menyimpan kegiatan');
    } finally {
      setLoading(false);
    }
  };

  const uploadAttachment = async (file: File, activityId: string) => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${userId}/${activityId}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('attachments')
      .upload(fileName, file);

    if (!uploadError) {
      await supabase.from('attachments').insert({
        activity_id: activityId,
        file_name: file.name,
        file_path: fileName,
        file_type: file.type,
        file_size: file.size,
        uploaded_by: userId,
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setAttachments([...attachments, ...Array.from(e.target.files)]);
    }
  };

  const removeNewAttachment = (index: number) => {
    setAttachments(attachments.filter((_, i) => i !== index));
  };

  const markDeleteExisting = (attachId: string) => {
    setToDeleteAttachments([...toDeleteAttachments, attachId]);
    setExistingAttachments(existingAttachments.filter((a) => a.id !== attachId));
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-200 p-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">
            {isEditing ? 'Edit Kegiatan' : 'Tambah Kegiatan Baru'}
          </h2>
          <button onClick={() => onClose()} className="p-2 hover:bg-slate-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Tanggal Kegiatan <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={formData.activity_date}
              onChange={(e) => setFormData({ ...formData, activity_date: e.target.value })}
              className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Divisi <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.division_id}
              onChange={(e) => setFormData({ ...formData, division_id: e.target.value })}
              className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
              required
            >
              <option value="">Pilih Divisi</option>
              {divisions.map((div) => (
                <option key={div.id} value={div.id}>
                  {div.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Nama Kegiatan <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="Masukkan nama kegiatan"
              className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Deskripsi Kegiatan <span className="text-red-500">*</span>
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Jelaskan detail kegiatan..."
              rows={4}
              className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Output/Bukti Kegiatan
            </label>
            <textarea
              value={formData.output}
              onChange={(e) => setFormData({ ...formData, output: e.target.value })}
              placeholder="Hasil atau output dari kegiatan..."
              rows={3}
              className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>

          {/* Attachments */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Lampiran (Foto/Dokumen)
            </label>

            {/* Existing attachments */}
            {existingAttachments.length > 0 && (
              <div className="space-y-2 mb-3">
                {existingAttachments.map((attach) => (
                  <div key={attach.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-slate-400" />
                      <span className="text-sm text-slate-600">{attach.file_name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => markDeleteExisting(attach.id)}
                      className="p-1 text-red-500 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* New attachments */}
            {attachments.length > 0 && (
              <div className="space-y-2 mb-3">
                {attachments.map((file, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-emerald-500" />
                      <span className="text-sm text-slate-600">{file.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeNewAttachment(index)}
                      className="p-1 text-red-500 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-emerald-500 hover:bg-emerald-50/50 transition-colors">
              <Upload className="w-8 h-8 text-slate-400 mb-2" />
              <span className="text-sm text-slate-600">Klik untuk upload file</span>
              <span className="text-xs text-slate-400 mt-1">PNG, JPG, PDF (maks. 5MB)</span>
              <input
                type="file"
                className="hidden"
                onChange={handleFileChange}
                multiple
                accept="image/*,.pdf"
              />
            </label>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => onClose()}
              className="flex-1 px-4 py-3 border border-slate-200 text-slate-600 font-medium rounded-lg hover:bg-slate-50 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-3 bg-emerald-500 text-white font-medium rounded-lg hover:bg-emerald-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <span>{isEditing ? 'Simpan Perubahan' : 'Simpan Draft'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
