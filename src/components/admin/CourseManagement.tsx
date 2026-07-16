import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { Course } from '../../lib/types';
import { Plus, Edit2, Trash2, ToggleLeft, ToggleRight, X, Save, BookOpen } from 'lucide-react';

export default function CourseManagement() {
    const [courses, setCourses] = useState<Course[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingCourse, setEditingCourse] = useState<Course | null>(null);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        duration_minutes: 30,
        passing_score: 70,
        is_active: true,
    });

    useEffect(() => {
        fetchCourses();
    }, []);

    const fetchCourses = async () => {
        const { data, error } = await supabase
            .from('courses')
            .select('*')
            .order('created_at', { ascending: false });

        if (!error && data) setCourses(data);
        setLoading(false);
    };

    const openCreateForm = () => {
        setEditingCourse(null);
        setFormData({ title: '', description: '', duration_minutes: 30, passing_score: 70, is_active: true });
        setShowForm(true);
    };

    const openEditForm = (course: Course) => {
        setEditingCourse(course);
        setFormData({
            title: course.title,
            description: course.description,
            duration_minutes: course.duration_minutes,
            passing_score: course.passing_score,
            is_active: course.is_active,
        });
        setShowForm(true);
    };

    const handleSave = async () => {
        if (!formData.title.trim()) return;

        if (editingCourse) {
            const { error } = await supabase
                .from('courses')
                .update({ ...formData, updated_at: new Date().toISOString() })
                .eq('id', editingCourse.id);
            if (!error) fetchCourses();
        } else {
            const { error } = await supabase.from('courses').insert(formData);
            if (!error) fetchCourses();
        }
        setShowForm(false);
    };

    const toggleActive = async (course: Course) => {
        const { error } = await supabase
            .from('courses')
            .update({ is_active: !course.is_active, updated_at: new Date().toISOString() })
            .eq('id', course.id);
        if (!error) fetchCourses();
    };

    const deleteCourse = async (courseId: string) => {
        if (!window.confirm('Are you sure? This will also delete all questions, access, and attempts for this course.')) return;
        const { error } = await supabase.from('courses').delete().eq('id', courseId);
        if (!error) fetchCourses();
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="w-8 h-8 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Course Management</h1>
                    <p className="text-purple-200/60">Create and manage your courses</p>
                </div>
                <button
                    onClick={openCreateForm}
                    className="px-4 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-xl font-medium hover:from-violet-500 hover:to-purple-500 transition-all flex items-center gap-2 shadow-lg shadow-purple-500/20"
                >
                    <Plus className="w-5 h-5" />
                    New Course
                </button>
            </div>

            {/* Modal Form */}
            {showForm && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-lg">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-white">
                                {editingCourse ? 'Edit Course' : 'New Course'}
                            </h2>
                            <button onClick={() => setShowForm(false)} className="text-purple-200/50 hover:text-white transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-purple-200 mb-1.5">Title</label>
                                <input
                                    type="text"
                                    value={formData.title}
                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-purple-300/30 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                                    placeholder="Course title"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-purple-200 mb-1.5">Description</label>
                                <textarea
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-purple-300/30 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
                                    rows={3}
                                    placeholder="Course description"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-purple-200 mb-1.5">Duration (minutes)</label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={formData.duration_minutes}
                                        onChange={(e) => setFormData({ ...formData, duration_minutes: parseInt(e.target.value) || 1 })}
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-purple-200 mb-1.5">Passing Score (%)</label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={100}
                                        value={formData.passing_score}
                                        onChange={(e) => setFormData({ ...formData, passing_score: parseInt(e.target.value) || 1 })}
                                        className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, is_active: !formData.is_active })}
                                    className="text-purple-200/50 hover:text-white transition-colors"
                                >
                                    {formData.is_active ? (
                                        <ToggleRight className="w-8 h-8 text-green-400" />
                                    ) : (
                                        <ToggleLeft className="w-8 h-8" />
                                    )}
                                </button>
                                <span className="text-sm text-purple-200">{formData.is_active ? 'Active' : 'Inactive'}</span>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-3 mt-6">
                            <button
                                onClick={() => setShowForm(false)}
                                className="px-5 py-2.5 bg-white/10 border border-white/10 text-white rounded-xl font-medium hover:bg-white/20 transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSave}
                                className="px-5 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-xl font-medium hover:from-violet-500 hover:to-purple-500 transition-all flex items-center gap-2"
                            >
                                <Save className="w-4 h-4" />
                                {editingCourse ? 'Update' : 'Create'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Courses Table */}
            {courses.length === 0 ? (
                <div className="text-center py-16 bg-white/5 border border-white/10 rounded-2xl">
                    <BookOpen className="w-16 h-16 text-purple-300/30 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-white mb-2">No Courses Yet</h3>
                    <p className="text-purple-200/50 mb-6">Create your first course to get started</p>
                    <button
                        onClick={openCreateForm}
                        className="px-6 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-xl font-medium hover:from-violet-500 hover:to-purple-500 transition-all inline-flex items-center gap-2"
                    >
                        <Plus className="w-5 h-5" />
                        Create Course
                    </button>
                </div>
            ) : (
                <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-white/10">
                                    <th className="text-left text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-6 py-4">
                                        Course
                                    </th>
                                    <th className="text-center text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-4 py-4">
                                        Duration
                                    </th>
                                    <th className="text-center text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-4 py-4">
                                        Pass Score
                                    </th>
                                    <th className="text-center text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-4 py-4">
                                        Status
                                    </th>
                                    <th className="text-right text-xs font-semibold text-purple-200/50 uppercase tracking-wider px-6 py-4">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {courses.map((course) => (
                                    <tr key={course.id} className="hover:bg-white/5 transition-colors">
                                        <td className="px-6 py-4">
                                            <p className="text-white font-medium">{course.title}</p>
                                            {course.description && (
                                                <p className="text-sm text-purple-200/40 line-clamp-1 mt-0.5">{course.description}</p>
                                            )}
                                        </td>
                                        <td className="px-4 py-4 text-center text-purple-200/60 text-sm">
                                            {course.duration_minutes} min
                                        </td>
                                        <td className="px-4 py-4 text-center text-purple-200/60 text-sm">
                                            {course.passing_score}%
                                        </td>
                                        <td className="px-4 py-4 text-center">
                                            <button
                                                onClick={() => toggleActive(course)}
                                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all ${course.is_active
                                                        ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
                                                        : 'bg-gray-500/20 text-gray-400 hover:bg-gray-500/30'
                                                    }`}
                                            >
                                                {course.is_active ? 'Active' : 'Inactive'}
                                            </button>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => openEditForm(course)}
                                                    className="p-2 text-purple-200/50 hover:text-white hover:bg-white/10 rounded-lg transition-all"
                                                    title="Edit"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => deleteCourse(course.id)}
                                                    className="p-2 text-red-400/50 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                                                    title="Delete"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
