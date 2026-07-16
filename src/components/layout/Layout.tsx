import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
    GraduationCap,
    LayoutDashboard,
    BookOpen,
    Users,
    FileQuestion,
    ClipboardList,
    LogOut,
    Menu,
    X,
    Shield,
    ChevronRight,
} from 'lucide-react';

export default function Layout() {
    const { profile, isAdmin, signOut } = useAuth();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const handleSignOut = async () => {
        await signOut();
        navigate('/login');
    };

    const userLinks = [
        { to: '/app/dashboard', label: 'My Courses', icon: LayoutDashboard },
    ];

    const adminLinks = [
        { to: '/app/admin', label: 'Admin Overview', icon: Shield },
        { to: '/app/admin/courses', label: 'Manage Courses', icon: BookOpen },
        { to: '/app/admin/questions', label: 'Manage Questions', icon: FileQuestion },
        { to: '/app/admin/access', label: 'Course Access', icon: Users },
        { to: '/app/admin/attempts', label: 'Quiz Attempts', icon: ClipboardList },
    ];

    const links = isAdmin ? [...userLinks, ...adminLinks] : userLinks;

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex">
            {/* Mobile overlay */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside
                className={`fixed lg:static inset-y-0 left-0 z-50 w-72 bg-black/30 backdrop-blur-xl border-r border-white/10 flex flex-col transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                    }`}
            >
                {/* Logo */}
                <div className="p-6 border-b border-white/10">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
                            <GraduationCap className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h1 className="text-lg font-bold text-white">Quiz Portal</h1>
                            <p className="text-xs text-purple-200/50 capitalize">{profile?.role} Account</p>
                        </div>
                    </div>
                </div>

                {/* Navigation */}
                <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                    {isAdmin && (
                        <p className="text-xs font-semibold text-purple-300/40 uppercase tracking-wider px-3 mb-2">
                            User
                        </p>
                    )}
                    {userLinks.map((link) => (
                        <NavLink
                            key={link.to}
                            to={link.to}
                            onClick={() => setSidebarOpen(false)}
                            className={({ isActive }) =>
                                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${isActive
                                    ? 'bg-purple-500/20 text-white shadow-lg shadow-purple-500/10'
                                    : 'text-purple-200/60 hover:text-white hover:bg-white/5'
                                }`
                            }
                        >
                            <link.icon className="w-5 h-5" />
                            {link.label}
                        </NavLink>
                    ))}

                    {isAdmin && (
                        <>
                            <div className="pt-4 pb-2">
                                <p className="text-xs font-semibold text-purple-300/40 uppercase tracking-wider px-3">
                                    Administration
                                </p>
                            </div>
                            {adminLinks.map((link) => (
                                <NavLink
                                    key={link.to}
                                    to={link.to}
                                    end={link.to === '/app/admin'}
                                    onClick={() => setSidebarOpen(false)}
                                    className={({ isActive }) =>
                                        `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${isActive
                                            ? 'bg-purple-500/20 text-white shadow-lg shadow-purple-500/10'
                                            : 'text-purple-200/60 hover:text-white hover:bg-white/5'
                                        }`
                                    }
                                >
                                    <link.icon className="w-5 h-5" />
                                    {link.label}
                                </NavLink>
                            ))}
                        </>
                    )}
                </nav>

                {/* User section */}
                <div className="p-4 border-t border-white/10">
                    <div className="flex items-center gap-3 px-3 py-2 mb-2">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white text-sm font-bold">
                            {profile?.full_name?.charAt(0)?.toUpperCase() || 'U'}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{profile?.full_name}</p>
                            <p className="text-xs text-purple-200/40 capitalize">{profile?.role}</p>
                        </div>
                    </div>
                    <button
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition-all"
                    >
                        <LogOut className="w-5 h-5" />
                        Sign Out
                    </button>
                </div>
            </aside>

            {/* Main content */}
            <main className="flex-1 flex flex-col min-h-screen">
                {/* Mobile header */}
                <div className="lg:hidden flex items-center justify-between p-4 border-b border-white/10 bg-black/20 backdrop-blur-xl">
                    <button
                        onClick={() => setSidebarOpen(true)}
                        className="text-white p-2 hover:bg-white/10 rounded-xl transition-all"
                    >
                        <Menu className="w-6 h-6" />
                    </button>
                    <div className="flex items-center gap-2">
                        <GraduationCap className="w-5 h-5 text-purple-400" />
                        <span className="text-white font-semibold">Quiz Portal</span>
                    </div>
                    <div className="w-10" />
                </div>

                {/* Content */}
                <div className="flex-1 p-4 md:p-8 overflow-y-auto">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
