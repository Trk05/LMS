import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { BookOpen, Users, ClipboardList, TrendingUp, FileQuestion, Medal, Award } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Stats {
    totalCourses: number;
    totalUsers: number;
    totalAttempts: number;
    totalQuestions: number;
    passRate: number;
}

interface LeaderboardUser {
    id: string;
    full_name: string;
    role: string;
    totalAttempts: number;
    passedAttempts: number;
    totalScore: number;
    passRate: number;
}

export default function AdminDashboard() {
    const navigate = useNavigate();
    const [stats, setStats] = useState<Stats>({
        totalCourses: 0,
        totalUsers: 0,
        totalAttempts: 0,
        totalQuestions: 0,
        passRate: 0,
    });
    const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [coursesRes, usersRes, attemptsRes, questionsRes, passedRes, profilesRes] = await Promise.all([
                supabase.from('courses').select('id', { count: 'exact', head: true }),
                supabase.from('profiles').select('id', { count: 'exact', head: true }),
                supabase.from('quiz_attempts').select('id', { count: 'exact', head: true }),
                supabase.from('questions').select('id', { count: 'exact', head: true }),
                supabase.from('quiz_attempts').select('id', { count: 'exact', head: true }).eq('passed', true),
                supabase.from('profiles').select('id, full_name, role, quiz_attempts(id, passed, score)')
            ]);

            const totalAttempts = attemptsRes.count || 0;
            const passedAttempts = passedRes.count || 0;
            const passRate = totalAttempts > 0 ? Math.round((passedAttempts / totalAttempts) * 100) : 0;

            setStats({
                totalCourses: coursesRes.count || 0,
                totalUsers: usersRes.count || 0,
                totalAttempts,
                totalQuestions: questionsRes.count || 0,
                passRate,
            });

            if (profilesRes.data) {
                const lbData: LeaderboardUser[] = profilesRes.data.map((profile: any) => {
                    const attempts = profile.quiz_attempts || [];
                    const passed = attempts.filter((a: any) => a.passed).length;
                    const score = attempts.reduce((acc: number, curr: any) => acc + (curr.score || 0), 0);
                    const userPassRate = attempts.length > 0 ? Math.round((passed / attempts.length) * 100) : 0;
                    return {
                        id: profile.id,
                        full_name: profile.full_name,
                        role: profile.role,
                        totalAttempts: attempts.length,
                        passedAttempts: passed,
                        totalScore: score,
                        passRate: userPassRate
                    };
                });

                // Sort by passedAttempts descending, then totalScore descending
                lbData.sort((a, b) => {
                    if (b.passedAttempts !== a.passedAttempts) {
                        return b.passedAttempts - a.passedAttempts;
                    }
                    return b.totalScore - a.totalScore;
                });
                setLeaderboard(lbData);
            }
        } catch (error) {
            console.error('Error fetching admin stats:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="w-8 h-8 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
            </div>
        );
    }

    const statCards = [
        {
            label: 'Total Courses',
            value: stats.totalCourses,
            icon: BookOpen,
            color: 'blue',
            bg: 'bg-blue-500/20',
            text: 'text-blue-400',
            link: '/app/admin/courses',
        },
        {
            label: 'Total Users',
            value: stats.totalUsers,
            icon: Users,
            color: 'green',
            bg: 'bg-green-500/20',
            text: 'text-green-400',
            link: '/app/admin/users',
        },
        {
            label: 'Total Questions',
            value: stats.totalQuestions,
            icon: FileQuestion,
            color: 'violet',
            bg: 'bg-violet-500/20',
            text: 'text-violet-400',
            link: '/app/admin/questions',
        },
        {
            label: 'Quiz Attempts',
            value: stats.totalAttempts,
            icon: ClipboardList,
            color: 'amber',
            bg: 'bg-amber-500/20',
            text: 'text-amber-400',
            link: '/app/admin/attempts',
        },
        {
            label: 'Pass Rate',
            value: `${stats.passRate}%`,
            icon: TrendingUp,
            color: 'emerald',
            bg: 'bg-emerald-500/20',
            text: 'text-emerald-400',
            link: '/app/admin/attempts',
        },
    ];

    return (
        <div className="space-y-8 pb-10">
            <div>
                <h1 className="text-2xl font-bold text-white mb-1">Admin Dashboard</h1>
                <p className="text-purple-200/60">Overview of your learning platform</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {statCards.map((stat) => (
                    <button
                        key={stat.label}
                        onClick={() => navigate(stat.link)}
                        className="bg-white/5 border border-white/10 rounded-2xl p-6 flex items-center gap-4 hover:bg-white/10 hover:border-purple-500/30 transition-all text-left group"
                    >
                        <div className={`w-14 h-14 rounded-xl ${stat.bg} flex items-center justify-center`}>
                            <stat.icon className={`w-7 h-7 ${stat.text}`} />
                        </div>
                        <div>
                            <p className="text-3xl font-bold text-white">{stat.value}</p>
                            <p className="text-sm text-purple-200/50 group-hover:text-purple-200/70 transition-colors">
                                {stat.label}
                            </p>
                        </div>
                    </button>
                ))}
            </div>

            {/* Leaderboard Section */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6 md:p-8 mt-8">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 rounded-xl bg-orange-500/20 flex items-center justify-center">
                        <Medal className="w-6 h-6 text-orange-400" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-white">Platform Leaderboard</h2>
                        <p className="text-sm text-purple-200/60">Track user progress and achievements</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                        <thead>
                            <tr className="border-b border-white/10 text-sm font-medium text-purple-200/60">
                                <th className="pb-4 pl-4">Rank</th>
                                <th className="pb-4">User</th>
                                <th className="pb-4">Role</th>
                                <th className="pb-4">Passed / Attempts</th>
                                <th className="pb-4">Pass Rate</th>
                                <th className="pb-4 text-right pr-4">Total Score</th>
                            </tr>
                        </thead>
                        <tbody className="text-sm divide-y divide-white/5">
                            {leaderboard.map((user, index) => (
                                <tr key={user.id} className="hover:bg-white/5 transition-colors group">
                                    <td className="py-4 pl-4">
                                        <div className="flex items-center justify-center w-8 h-8 rounded-lg font-bold
                                            bg-white/5 text-white/40 group-hover:text-white/80"
                                            style={index === 0 ? { background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: 'white' } :
                                                index === 1 ? { background: 'linear-gradient(135deg, #9ca3af 0%, #4b5563 100%)', color: 'white' } :
                                                    index === 2 ? { background: 'linear-gradient(135deg, #b45309 0%, #78350f 100%)', color: 'white' } : {}}
                                        >
                                            {index + 1}
                                        </div>
                                    </td>
                                    <td className="py-4 font-medium text-purple-100 flex items-center gap-2">
                                        {user.full_name || 'Unknown User'}
                                        {index < 3 && <Award className={`w-4 h-4 ${index === 0 ? 'text-yellow-400' : index === 1 ? 'text-gray-300' : 'text-orange-600'}`} />}
                                    </td>
                                    <td className="py-4 text-purple-200/70 capitalize">
                                        {user.role}
                                    </td>
                                    <td className="py-4">
                                        <div className="flex items-center gap-2">
                                            <span className="text-emerald-400 font-medium">{user.passedAttempts}</span>
                                            <span className="text-white/30">/</span>
                                            <span className="text-white/60">{user.totalAttempts}</span>
                                        </div>
                                    </td>
                                    <td className="py-4">
                                        <div className="flex items-center gap-2">
                                            <div className="w-16 h-2 rounded-full bg-white/10 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${user.passRate >= 80 ? 'bg-emerald-500' : user.passRate >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
                                                    style={{ width: `${user.passRate}%` }}
                                                />
                                            </div>
                                            <span className="text-xs text-white/50">{user.passRate}%</span>
                                        </div>
                                    </td>
                                    <td className="py-4 text-right pr-4">
                                        <div className="font-mono text-purple-300 bg-purple-500/10 inline-block px-3 py-1 rounded-lg">
                                            {user.totalScore} pts
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {leaderboard.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="py-8 text-center text-purple-200/50">
                                        No users found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
