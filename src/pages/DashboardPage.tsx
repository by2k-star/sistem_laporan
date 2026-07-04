import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase, ActivityWithRelations, MonthlyReport } from '../lib/supabase';
import {
  Activity,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  Calendar,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import { format, subMonths } from 'date-fns';

interface StatCardData {
  title: string;
  value: number;
  icon: React.ElementType;
  color: string;
  change?: string;
}

const COLORS = ['#10b981', '#f59e0b', '#ef4444', '#6366f1'];

export function DashboardPage() {
  const { profile, isPimpinan, isKepalaBidang, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<StatCardData[]>([]);
  const [recentActivities, setRecentActivities] = useState<ActivityWithRelations[]>([]);
  const [divisionStats, setDivisionStats] = useState<{ name: string; total: number; approved: number }[]>([]);
  const [monthlyTrend, setMonthlyTrend] = useState<{ month: string; total: number }[]>([]);
  const [statusDistribution, setStatusDistribution] = useState<{ name: string; value: number }[]>([]);

  useEffect(() => {
    fetchDashboardData();
  }, [profile]);

  const fetchDashboardData = async () => {
    if (!profile || !user) return;

    setLoading(true);
    try {
      const now = new Date();
      const sixMonthsAgo = subMonths(now, 6);

      // Fetch divisions
      const { data: divisionsData } = await supabase
        .from('divisions')
        .select('*')
        .order('name');

      // Build base query
      let activitiesQuery = supabase
        .from('activities')
        .select('*, profiles!activities_user_id_fkey(full_name, division_id), divisions(name, code), attachments(*)')
        .order('created_at', { ascending: false });

      // Filter by division for Kepala Bidang
      if (isKepalaBidang && !isPimpinan && profile.division_id) {
        activitiesQuery = activitiesQuery.eq('division_id', profile.division_id);
      } else if (!isKepalaBidang && !isPimpinan) {
        // Staff only see their own
        activitiesQuery = activitiesQuery.eq('user_id', user.id);
      }

      const { data: activitiesData } = await activitiesQuery;
      const activities = activitiesData as ActivityWithRelations[] || [];

      // Calculate stats
      const total = activities.length;
      const approved = activities.filter((a) => a.status === 'approved').length;
      const pending = activities.filter((a) => a.status === 'submitted').length;
      const rejected = activities.filter((a) => a.status === 'rejected').length;

      setStats([
        {
          title: 'Total Kegiatan',
          value: total,
          icon: Activity,
          color: 'bg-blue-500',
        },
        {
          title: 'Disetujui',
          value: approved,
          icon: CheckCircle2,
          color: 'bg-emerald-500',
        },
        {
          title: 'Menunggu Approval',
          value: pending,
          icon: Clock,
          color: 'bg-amber-500',
        },
        {
          title: 'Ditolak',
          value: rejected,
          icon: XCircle,
          color: 'bg-red-500',
        },
      ]);

      // Recent activities (latest 5)
      setRecentActivities(activities.slice(0, 5));

      // Status distribution
      setStatusDistribution([
        { name: 'Disetujui', value: approved },
        { name: 'Menunggu', value: pending },
        { name: 'Ditolak', value: rejected },
        { name: 'Draft', value: activities.filter((a) => a.status === 'draft').length },
      ]);

      // Monthly trend (last 6 months)
      if (isPimpinan || isKepalaBidang) {
        const { data: monthlyData } = await supabase
          .from('monthly_report_view')
          .select('*')
          .gte('year', sixMonthsAgo.getFullYear())
          .order('year', { ascending: true })
          .order('month', { ascending: true });

        if (monthlyData) {
          const trendData = monthlyData.map((m: MonthlyReport) => ({
            month: format(new Date(m.year, m.month - 1, 1), 'MMM'),
            total: m.total_activities,
          }));
          setMonthlyTrend(trendData.slice(-6));
        }

        // Division stats
        const divStats = (divisionsData || []).map((div) => {
          const divActivities = activities.filter((a) => a.division_id === div.id);
          return {
            name: div.name.replace('Bagian ', ''),
            total: divActivities.length,
            approved: divActivities.filter((a) => a.status === 'approved').length,
          };
        }).filter((d) => d.total > 0);

        setDivisionStats(divStats);
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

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
      submitted: 'Menunggu',
      approved: 'Disetujui',
      rejected: 'Ditolak',
      revised: 'Revisi',
    };
    return (
      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100'}`}>
        {labels[status] || status}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500">
            Selamat datang, {profile?.full_name} ({profile?.roles?.name?.replace('_', ' ')})
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-600 bg-white px-4 py-2 rounded-lg border border-slate-200">
          <Calendar className="w-4 h-4" />
          <span>
            {format(new Date(), 'MMMM yyyy')}
          </span>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => (
          <div
            key={index}
            className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">{stat.title}</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{stat.value}</p>
              </div>
              <div className={`w-12 h-12 ${stat.color} rounded-xl flex items-center justify-center`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Distribution */}
        <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Distribusi Status Kegiatan</h2>
          {statusDistribution.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={statusDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {statusDistribution.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[250px] flex items-center justify-center text-slate-400">
              Belum ada data kegiatan
            </div>
          )}
        </div>

        {/* Division Stats (Pimpinan/Kepala Bidang only) */}
        {(isPimpinan || isKepalaBidang) && (
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              {isPimpinan ? 'Statistik per Divisi' : 'Statistik Divisi'}
            </h2>
            {divisionStats.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={divisionStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="total" name="Total" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="approved" name="Disetujui" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-slate-400">
                Belum ada data statistik divisi
              </div>
            )}
          </div>
        )}
      </div>

      {/* Monthly Trend (Pimpinan only) */}
      {isPimpinan && (
        <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Tren Kegiatan Bulanan</h2>
          {monthlyTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="total"
                  name="Jumlah Kegiatan"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ fill: '#10b981', r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-slate-400">
              Belum ada data tren bulanan
            </div>
          )}
        </div>
      )}

      {/* Recent Activities */}
      <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Kegiatan Terbaru</h2>
          <FileText className="w-5 h-5 text-slate-400" />
        </div>

        {recentActivities.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-600">Tanggal</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-600">Kegiatan</th>
                  {isPimpinan && (
                    <th className="text-left py-3 px-4 text-sm font-semibold text-slate-600">Divisi</th>
                  )}
                  <th className="text-left py-3 px-4 text-sm font-semibold text-slate-600">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentActivities.map((activity) => (
                  <tr key={activity.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-4 text-sm text-slate-600">
                      {format(new Date(activity.activity_date), 'dd MMM yyyy')}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-sm font-medium text-slate-900">{activity.title}</p>
                      <p className="text-xs text-slate-500 line-clamp-1">{activity.description}</p>
                    </td>
                    {isPimpinan && (
                      <td className="py-3 px-4 text-sm text-slate-600">
                        {activity.divisions?.name}
                      </td>
                    )}
                    <td className="py-3 px-4">{getStatusBadge(activity.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 text-slate-400">
            Belum ada kegiatan yang tercatat
          </div>
        )}
      </div>
    </div>
  );
}
