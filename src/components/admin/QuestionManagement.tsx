import React, { useEffect, useState, useRef } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { Course, Question } from '../../lib/types';
import { Plus, Edit2, Trash2, X, Save, FileQuestion, ChevronDown } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import * as mammoth from 'mammoth/mammoth.browser';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export default function QuestionManagement() {
    const [courses, setCourses] = useState<Course[]>([]);
    const [selectedCourseId, setSelectedCourseId] = useState<string>('');
    const [questions, setQuestions] = useState<Question[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
    const [formData, setFormData] = useState({
        question_text: '',
        option_a: '',
        option_b: '',
        option_c: '',
        option_d: '',
        correct_answer: 'A' as 'A' | 'B' | 'C' | 'D',
        explanation: '',
    });
    const [importing, setImporting] = useState(false);
    const [importError, setImportError] = useState('');
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        fetchCourses();
    }, []);

    useEffect(() => {
        if (selectedCourseId) fetchQuestions();
    }, [selectedCourseId]);

    const fetchCourses = async () => {
        const { data } = await supabase.from('courses').select('*').order('title');
        if (data) {
            setCourses(data);
            if (data.length > 0) setSelectedCourseId(data[0].id);
        }
        setLoading(false);
    };

    const fetchQuestions = async () => {
        const { data } = await supabase
            .from('questions')
            .select('*')
            .eq('course_id', selectedCourseId)
            .order('created_at', { ascending: true });
        setQuestions(data || []);
    };

    const parseQuestionsFromText = (raw: string) => {
        // Normalize text so that questions, options, and answers are on their own lines
        const normalized = raw
            .replace(/\r/g, '')
            .replace(/\u0000/g, '')
            // Put a newline before each option marker like "A)" "B)" etc.
            .replace(/\s+([A-D])\)/g, '\n$1)')
            // Ensure "Answer:" starts on its own line
            .replace(/\s+(Answer\s*:)/gi, '\n$1')
            // Put newlines after question marks so questions become separate lines
            .replace(/\?+/g, '?\n');

        const lines = normalized
            .split('\n')
            .map((l) => l.trim())
            .filter((l) => l.length > 0);

        const parsed: Omit<Question, 'id' | 'course_id' | 'created_at'>[] = [];

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            // Detect start of options block
            if (!/^[Aa]\)/.test(line)) continue;

            // Find question text: previous non-empty line above options
            let qIndex = i - 1;
            while (qIndex >= 0 && !lines[qIndex]) qIndex -= 1;
            if (qIndex < 0) continue;

            const questionLine = lines[qIndex];
            if (!questionLine.includes('?')) continue;

            const question_text = questionLine.replace(/^[\d\.\s]*/, '').trim();

            // Read A) .. D)
            let a = '';
            let b = '';
            let c = '';
            let d = '';

            let j = i;
            for (; j < lines.length; j++) {
                const l = lines[j];
                if (/^[Aa]\)/.test(l)) {
                    a = l.replace(/^[Aa]\)\s*/, '').trim();
                } else if (/^[Bb]\)/.test(l)) {
                    b = l.replace(/^[Bb]\)\s*/, '').trim();
                } else if (/^[Cc]\)/.test(l)) {
                    c = l.replace(/^[Cc]\)\s*/, '').trim();
                } else if (/^[Dd]\)/.test(l)) {
                    d = l.replace(/^[Dd]\)\s*/, '').trim();
                } else {
                    break;
                }
            }

            if (!a || !b || !c || !d) continue;

            // Look for answer line after options
            let answerLetter: 'A' | 'B' | 'C' | 'D' = 'A';
            let explanation = '';
            let k = j;

            for (; k < lines.length; k++) {
                const l = lines[k];
                const answerMatch = l.match(/answer[:\-]\s*([A-D])/i);
                if (answerMatch) {
                    answerLetter = answerMatch[1].toUpperCase() as 'A' | 'B' | 'C' | 'D';

                    const next = lines[k + 1];
                    if (next && !next.includes('?') && !/^[A-Da-d]\)/.test(next)) {
                        explanation = next;
                    }

                    break;
                }

                if (l.includes('?')) break;
            }

            parsed.push({
                question_text,
                option_a: a,
                option_b: b,
                option_c: c,
                option_d: d,
                correct_answer: answerLetter,
                explanation,
            });

            // Skip ahead to after the answer / next question block
            i = Math.max(i, k);
        }

        return parsed;
    };

    const handlePdfImportClick = () => {
        if (!selectedCourseId) return;
        setImportError('');
        fileInputRef.current?.click();
    };

    const handlePdfSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !selectedCourseId) return;

        setImportError('');
        setImporting(true);

        try {
            // Upload the original file to Supabase Storage so we can attach it to the imported questions
            const bucket = 'question-attachments';
            const safeName = file.name.replace(/\s+/g, '_');
            const filePath = `${selectedCourseId}/${Date.now()}_${safeName}`;
            const uploadRes = await supabase.storage.from(bucket).upload(filePath, file, { cacheControl: '3600', upsert: false });
            if (uploadRes.error) {
                const msg = String(uploadRes.error.message || uploadRes.error);
                if (/bucket/i.test(msg) && /not found|does not exist|404/i.test(msg)) {
                    setImportError(
                        `Storage bucket "${bucket}" not found. Create a bucket named "${bucket}" in Supabase Storage (public or with public URLs enabled), or change the bucket name in src/components/admin/QuestionManagement.tsx.`
                    );
                    setImporting(false);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                    return;
                }
                throw uploadRes.error;
            }

            const { data: publicData, error: publicUrlError } = supabase.storage.from(bucket).getPublicUrl(filePath);
            const publicUrl = publicData?.publicUrl || '';
            if (publicUrlError) {
                const msg = String(publicUrlError.message || publicUrlError);
                if (/bucket/i.test(msg) && /not found|does not exist|404/i.test(msg)) {
                    setImportError(
                        `Storage bucket "${bucket}" not found when getting public URL. Create a bucket named "${bucket}" in Supabase Storage, or change the bucket name in src/components/admin/QuestionManagement.tsx.`
                    );
                    setImporting(false);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                    return;
                }
                throw publicUrlError;
            }

            const arrayBuffer = await file.arrayBuffer();
            let text = '';

            if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
                const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
                for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
                    const page = await pdf.getPage(pageNum);
                    const content = await page.getTextContent();
                    const pageText = (content.items as any[])
                        .map((item) => item.str)
                        .join(' ');
                    text += pageText + '\n';
                }
            } else if (
                file.type ===
                    'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
                file.name.toLowerCase().endsWith('.docx')
            ) {
                const result = await mammoth.extractRawText({ arrayBuffer });
                text = result.value || '';
            } else {
                throw new Error('Unsupported file type. Please upload a PDF or DOCX file.');
            }

            const parsed = parseQuestionsFromText(text);

            if (parsed.length === 0) {
                setImportError('Could not detect any questions in this file. Please check that it has MCQs with A)–D) options and an Answer line.');
                setImporting(false);
                return;
            }

            // Attach uploaded file public URL to each question record
            const { error } = await supabase.from('questions').insert(
                parsed.map((q) => ({
                    ...q,
                    course_id: selectedCourseId,
                    attachment_url: publicUrl,
                }))
            );

            if (error) {
                setImportError(error.message);
            } else {
                await fetchQuestions();
            }
        } catch (err: any) {
            setImportError(err?.message || 'Failed to read file.');
        } finally {
            setImporting(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const openCreateForm = () => {
        setEditingQuestion(null);
        setFormData({
            question_text: '',
            option_a: '',
            option_b: '',
            option_c: '',
            option_d: '',
            correct_answer: 'A',
            explanation: '',
        });
        setShowForm(true);
    };

    const openEditForm = (question: Question) => {
        setEditingQuestion(question);
        setFormData({
            question_text: question.question_text,
            option_a: question.option_a,
            option_b: question.option_b,
            option_c: question.option_c,
            option_d: question.option_d,
            correct_answer: question.correct_answer,
            explanation: question.explanation,
        });
        setShowForm(true);
    };

    const handleSave = async () => {
        if (!formData.question_text.trim() || !formData.option_a || !formData.option_b || !formData.option_c || !formData.option_d) return;

        if (editingQuestion) {
            const { error } = await supabase
                .from('questions')
                .update(formData)
                .eq('id', editingQuestion.id);
            if (!error) fetchQuestions();
        } else {
            const { error } = await supabase
                .from('questions')
                .insert({ ...formData, course_id: selectedCourseId });
            if (!error) fetchQuestions();
        }
        setShowForm(false);
    };

    const deleteQuestion = async (questionId: string) => {
        if (!window.confirm('Delete this question?')) return;
        const { error } = await supabase.from('questions').delete().eq('id', questionId);
        if (!error) fetchQuestions();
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
            <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white">Question Management</h1>
                    <p className="text-purple-200/60">Add and manage questions for each course</p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <button
                        onClick={handlePdfImportClick}
                        disabled={!selectedCourseId || importing}
                        className="px-4 py-2.5 bg-white/10 border border-white/15 text-white rounded-xl text-sm font-medium hover:bg-white/15 transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                        <FileQuestion className="w-4 h-4" />
                        {importing ? 'Importing...' : 'Import from PDF'}
                    </button>
                    <button
                        onClick={openCreateForm}
                        disabled={!selectedCourseId}
                        className="px-4 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-xl font-medium hover:from-violet-500 hover:to-purple-500 transition-all flex items-center gap-2 shadow-lg shadow-purple-500/20 disabled:opacity-50"
                    >
                        <Plus className="w-5 h-5" />
                        Add Question
                    </button>
                </div>
            </div>

            {importError && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-300 text-sm">
                    {importError}
                </div>
            )}

            <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={handlePdfSelected}
            />

            {/* Course Selector */}
            <div className="relative">
                <select
                    value={selectedCourseId}
                    onChange={(e) => setSelectedCourseId(e.target.value)}
                    className="w-full md:w-80 px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent appearance-none cursor-pointer"
                >
                    {courses.map((course) => (
                        <option key={course.id} value={course.id} className="bg-slate-900">
                            {course.title}
                        </option>
                    ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300/50 pointer-events-none" />
            </div>

            {/* Modal Form */}
            {showForm && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-white">
                                {editingQuestion ? 'Edit Question' : 'Add Question'}
                            </h2>
                            <button onClick={() => setShowForm(false)} className="text-purple-200/50 hover:text-white transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-purple-200 mb-1.5">Question Text</label>
                                <textarea
                                    value={formData.question_text}
                                    onChange={(e) => setFormData({ ...formData, question_text: e.target.value })}
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-purple-300/30 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
                                    rows={3}
                                    placeholder="Enter the question..."
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {(['A', 'B', 'C', 'D'] as const).map((option) => (
                                    <div key={option}>
                                        <label className="block text-sm font-medium text-purple-200 mb-1.5">
                                            Option {option}
                                            {formData.correct_answer === option && (
                                                <span className="ml-2 text-green-400 text-xs">✓ Correct</span>
                                            )}
                                        </label>
                                        <input
                                            type="text"
                                            value={formData[`option_${option.toLowerCase()}` as keyof typeof formData] as string}
                                            onChange={(e) =>
                                                setFormData({ ...formData, [`option_${option.toLowerCase()}`]: e.target.value })
                                            }
                                            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-purple-300/30 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                                            placeholder={`Option ${option}`}
                                        />
                                    </div>
                                ))}
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-purple-200 mb-1.5">Correct Answer</label>
                                <div className="flex items-center gap-3">
                                    {(['A', 'B', 'C', 'D'] as const).map((option) => (
                                        <button
                                            key={option}
                                            type="button"
                                            onClick={() => setFormData({ ...formData, correct_answer: option })}
                                            className={`w-12 h-12 rounded-xl font-bold text-lg transition-all ${formData.correct_answer === option
                                                    ? 'bg-green-500 text-white shadow-lg shadow-green-500/30'
                                                    : 'bg-white/5 border border-white/10 text-purple-200/50 hover:bg-white/10'
                                                }`}
                                        >
                                            {option}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-purple-200 mb-1.5">
                                    Explanation <span className="text-purple-200/40">(optional)</span>
                                </label>
                                <textarea
                                    value={formData.explanation}
                                    onChange={(e) => setFormData({ ...formData, explanation: e.target.value })}
                                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-purple-300/30 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
                                    rows={2}
                                    placeholder="Why is this the correct answer?"
                                />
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
                                {editingQuestion ? 'Update' : 'Add'} Question
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Questions List */}
            {questions.length === 0 ? (
                <div className="text-center py-16 bg-white/5 border border-white/10 rounded-2xl">
                    <FileQuestion className="w-16 h-16 text-purple-300/30 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-white mb-2">No Questions Yet</h3>
                    <p className="text-purple-200/50 mb-6">Add questions for the selected course</p>
                    <button
                        onClick={openCreateForm}
                        className="px-6 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-xl font-medium hover:from-violet-500 hover:to-purple-500 transition-all inline-flex items-center gap-2"
                    >
                        <Plus className="w-5 h-5" />
                        Add Question
                    </button>
                </div>
            ) : (
                <div className="space-y-4">
                    {questions.map((question, index) => (
                        <div
                            key={question.id}
                            className="bg-white/5 border border-white/10 rounded-2xl p-6 hover:border-purple-500/20 transition-all"
                        >
                            <div className="flex items-start justify-between gap-4 mb-4">
                                <div className="flex items-start gap-3">
                                    <span className="shrink-0 w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center text-purple-300 text-sm font-bold">
                                        {index + 1}
                                    </span>
                                    <p className="text-white font-medium">{question.question_text}</p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                    <button
                                        onClick={() => openEditForm(question)}
                                        className="p-2 text-purple-200/50 hover:text-white hover:bg-white/10 rounded-lg transition-all"
                                    >
                                        <Edit2 className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={() => deleteQuestion(question.id)}
                                        className="p-2 text-red-400/50 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 ml-11">
                                {(['A', 'B', 'C', 'D'] as const).map((option) => {
                                    const optionKey = `option_${option.toLowerCase()}` as keyof Question;
                                    const isCorrect = question.correct_answer === option;
                                    return (
                                        <div
                                            key={option}
                                            className={`px-3 py-2 rounded-lg text-sm flex items-center gap-2 ${isCorrect
                                                    ? 'bg-green-500/10 border border-green-500/20 text-green-400'
                                                    : 'bg-white/5 text-purple-200/60'
                                                }`}
                                        >
                                            <span className={`font-bold ${isCorrect ? 'text-green-400' : 'text-purple-200/40'}`}>
                                                {option}.
                                            </span>
                                            {question[optionKey] as string}
                                        </div>
                                    );
                                })}
                            </div>

                            {question.explanation && (
                                <p className="text-sm text-purple-200/40 mt-3 ml-11 italic">
                                    💡 {question.explanation}
                                </p>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
