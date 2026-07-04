import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, Division, ActivityWithRelations } from '../lib/supabase';
import { format } from 'date-fns';
import {
  FileText,
  Calendar,
  Building2,
  Loader2,
  BarChart3,
  TrendingUp,
} from 'lucide-react';

type ReportPeriod = 'monthly' | 'quarterly' | 'semester';

export function ReportsPage() {
  const { profile, isPimpinan, isKepalaBidang } = useAuth();
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedDivision, setSelectedDivision] = useState<string>('all');
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [reportData, setReportData] = useState<any[]>([]);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedReport, setSelectedReport] = useState<any>(null);

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);

  // Period options
  const monthlyOptions = [
    { value: 1, label: 'Januari' },
    { value: 2, label: 'Februari' },
    { value: 3, label: 'Maret' },
    { value: 4, label: 'April' },
    { value: 5, label: 'Mei' },
    { value: 6, label: 'Juni' },
    { value: 7, label: 'Juli' },
    { value: 8, label: 'Agustus' },
    { value: 9, label: 'September' },
    { value: 10, label: 'Oktober' },
    { value: 11, label: 'November' },
    { value: 12, label: 'Desember' },
  ];

  const quarterOptions = [
    { value: 1, label: 'Triwulan I (Jan-Mar)', months: [1, 2, 3] },
    { value: 2, label: 'Triwulan II (Apr-Jun)', months: [4, 5, 6] },
    { value: 3, label: 'Triwulan III (Jul-Sep)', months: [7, 8, 9] },
    { value: 4, label: 'Triwulan IV (Okt-Des)', months: [10, 11, 12] },
  ];

  const semesterOptions = [
    { value: 1, label: 'Semester I (Jan-Jun)', months: [1, 2, 3, 4, 5, 6] },
    { value: 2, label: 'Semester II (Jul-Des)', months: [7, 8, 9, 10, 11, 12] },
  ];

  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedQuarter, setSelectedQuarter] = useState(Math.ceil((new Date().getMonth() + 1) / 3));
  const [selectedSemester, setSelectedSemester] = useState(new Date().getMonth() < 6 ? 1 : 2);

  useEffect(() => {
    fetchDivisions();
  }, []);

  useEffect(() => {
    fetchReport();
  }, [period, selectedYear, selectedMonth, selectedQuarter, selectedSemester, selectedDivision, profile]);

  const fetchDivisions = async () => {
    const { data } = await supabase.from('divisions').select('*').order('name');
    setDivisions(data || []);
  };

  const fetchReport = async () => {
    if (!profile) return;

    setLoading(true);
    try {
      let query = supabase
        .from('activities')
        .select('*, profiles!activities_user_id_fkey(full_name, division_id), divisions(name, code), attachments(*)')
        .eq('status', 'approved')
        .gte('activity_date', `${selectedYear}-01-01`)
        .lte('activity_date', `${selectedYear}-12-31`);

      // Apply period filter
      let periodStart: string;
      let periodEnd: string;

      if (period === 'monthly') {
        periodStart = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;
        const nextMonth = selectedMonth === 12 ? 1 : selectedMonth + 1;
        const nextYear = selectedMonth === 12 ? selectedYear + 1 : selectedYear;
        periodEnd = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
      } else if (period === 'quarterly') {
        const months = quarterOptions[selectedQuarter - 1].months;
        periodStart = `${selectedYear}-${String(months[0]).padStart(2, '0')}-01`;
        const lastMonth = months[months.length - 1];
        const nextMonth = lastMonth === 12 ? 1 : lastMonth + 1;
        const nextYear = lastMonth === 12 ? selectedYear + 1 : selectedYear;
        periodEnd = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
      } else {
        const months = semesterOptions[selectedSemester - 1].months;
        periodStart = `${selectedYear}-${String(months[0]).padStart(2, '0')}-01`;
        const lastMonth = months[months.length - 1];
        const nextMonth = lastMonth === 12 ? 1 : lastMonth + 1;
        const nextYear = lastMonth === 12 ? selectedYear + 1 : selectedYear;
        periodEnd = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
      }

      query = query.gte('activity_date', periodStart).lt('activity_date', periodEnd);

      // Division filter
      if (isKepalaBidang && !isPimpinan && profile.division_id) {
        query = query.eq('division_id', profile.division_id);
      } else if (selectedDivision !== 'all') {
        query = query.eq('division_id', selectedDivision);
      }

      const { data } = await query.order('activity_date', { ascending: true });
      const activities = (data as ActivityWithRelations[]) || [];

      // Group by division
      const groupedByDivision = activities.reduce((acc: any, activity) => {
        const divId = activity.division_id;
        if (!acc[divId]) {
          acc[divId] = {
            division_id: divId,
            division_name: activity.divisions?.name || 'Unknown',
            activities: [],
            total: 0,
          };
        }
        acc[divId].activities.push(activity);
        acc[divId].total++;
        return acc;
      }, {});

      setReportData(Object.values(groupedByDivision));
    } catch (err) {
      console.error('Error fetching report:', err);
    } finally {
      setLoading(false);
    }
  };

  const getPeriodLabel = () => {
    if (period === 'monthly') {
      return monthlyOptions.find((m) => m.value === selectedMonth)?.label + ` ${selectedYear}`;
    } else if (period === 'quarterly') {
      return quarterOptions.find((q) => q.value === selectedQuarter)?.label + ` ${selectedYear}`;
    } else {
      return semesterOptions.find((s) => s.value === selectedSemester)?.label + ` ${selectedYear}`;
    }
  };

  const handleViewDetail = (report: any) => {
    setSelectedReport(report);
    setShowDetail(true);
  };

  const totalActivities = reportData.reduce((sum, r) => sum + r.total, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Laporan Kegiatan</h1>
          <p className="text-slate-500">Laporan otomatis dari data kegiatan yang telah disetujui</p>
        </div>
        <div className="flex items-center gap-2 bg-slate-100 px-4 py-2 rounded-lg">
          <BarChart3 className="w-5 h-5 text-slate-600" />
          <span className="text-sm font-medium text-slate-700">{totalActivities} Kegiatan</span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Period Type */}
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">Jenis Laporan</label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as ReportPeriod)}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            >
              <option value="monthly">Bulanan</option>
              <option value="quarterly">Triwulanan</option>
              <option value="semester">Semesteran</option>
            </select>
          </div>

          {/* Year */}
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">Tahun</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* Period Selection */}
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">Periode</label>
            {period === 'monthly' && (
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
              >
                {monthlyOptions.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            )}
            {period === 'quarterly' && (
              <select
                value={selectedQuarter}
                onChange={(e) => setSelectedQuarter(Number(e.target.value))}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
              >
                {quarterOptions.map((q) => (
                  <option key={q.value} value={q.value}>
                    {q.label}
                  </option>
                ))}
              </select>
            )}
            {period === 'semester' && (
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(Number(e.target.value))}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
              >
                {semesterOptions.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Division Filter */}
          {isPimpinan && (
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">Divisi</label>
              <select
                value={selectedDivision}
                onChange={(e) => setSelectedDivision(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
              >
                <option value="all">Semua Divisi</option>
                {divisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Report Summary */}
      <div className="bg-gradient-to-r from-emerald-500 to-teal-600 rounded-xl p-6 text-white">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Laporan {getPeriodLabel()}</h2>
            <p className="text-emerald-100 text-sm">Ringkasan kegiatan yang telah disetujui</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white/10 rounded-lg p-4">
            <p className="text-emerald-100 text-sm">Total Kegiatan</p>
            <p className="text-3xl font-bold">{totalActivities}</p>
          </div>
          <div className="bg-white/10 rounded-lg p-4">
            <p className="text-emerald-100 text-sm">Divisi Aktif</p>
            <p className="text-3xl font-bold">{reportData.length}</p>
          </div>
          <div className="bg-white/10 rounded-lg p-4">
            <p className="text-emerald-100 text-sm">Periode</p>
            <p className="text-xl font-bold capitalize">{period}</p>
          </div>
          <div className="bg-white/10 rounded-lg p-4">
            <p className="text-emerald-100 text-sm">Tahun</p>
            <p className="text-xl font-bold">{selectedYear}</p>
          </div>
        </div>
      </div>

      {/* Report Cards */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
        </div>
      ) : reportData.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col items-center justify-center h-64 text-slate-400">
          <FileText className="w-12 h-12 mb-4" />
          <p>Tidak ada data laporan untuk periode ini</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reportData.map((report, index) => (
            <div
              key={report.division_id || index}
              className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900">{report.division_name}</h3>
                      <p className="text-sm text-slate-500">
                        {report.total} kegiatan
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {report.activities.slice(0, 3).map((activity: ActivityWithRelations) => (
                    <div key={activity.id} className="flex items-start gap-2">
                      <Calendar className="w-4 h-4 text-slate-400 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-700 truncate">{activity.title}</p>
                        <p className="text-xs text-slate-400">
                          {format(new Date(activity.activity_date), 'dd MMM yyyy')}
                        </p>
                      </div>
                    </div>
                  ))}
                  {report.activities.length > 3 && (
                    <p className="text-xs text-slate-400 text-center">
                      +{report.activities.length - 3} kegiatan lainnya
                    </p>
                  )}
                </div>

                <button
                  onClick={() => handleViewDetail(report)}
                  className="mt-4 w-full py-2.5 px-4 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition-colors flex items-center justify-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  <span>Lihat Detail</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {showDetail && selectedReport && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 p-4 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Detail Laporan - {selectedReport.division_name}
                </h2>
                <p className="text-sm text-slate-500">{getPeriodLabel()}</p>
              </div>
              <button
                onClick={() => {
                  setShowDetail(false);
                  setSelectedReport(null);
                }}
                className="p-2 hover:bg-slate-100 rounded-lg"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="text-left py-3 px-4 text-sm font-semibold text-slate-600">No</th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-slate-600">Tanggal</th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-slate-600">Kegiatan</th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-slate-600">Output</th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-slate-600">Pelapor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedReport.activities.map((activity: ActivityWithRelations, index: number) => (
                      <tr key={activity.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="py-3 px-4 text-sm text-slate-600">{index + 1}</td>
                        <td className="py-3 px-4 text-sm text-slate-600">
                          {format(new Date(activity.activity_date), 'dd MMM yyyy')}
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-sm font-medium text-slate-900">{activity.title}</p>
                          <p className="text-xs text-slate-500 line-clamp-1">{activity.description}</p>
                        </td>
                        <td className="py-3 px-4 text-sm text-slate-600">
                          {activity.output || '-'}
                        </td>
                        <td className="py-3 px-4 text-sm text-slate-600">
                          {activity.profiles?.full_name}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-slate-200 p-4">
              <button
                onClick={() => {
                  setShowDetail(false);
                  setSelectedReport(null);
                }}
                className="w-full py-3 px-4 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
